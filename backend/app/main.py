import os
import shutil
import uuid
import threading
from pathlib import Path
from datetime import datetime, timezone
from fastapi import FastAPI, UploadFile, File, Depends, HTTPException, BackgroundTasks, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from app.config.settings import get_settings
from app.auth.cognito import verify_token, get_user_id, is_local_request
from app.auth.local_accounts import create_local_account, authenticate_local_account
from app.models.analysis import *
from app.schemas.requests import *
from app.services.analysis_engine import analyse_audio_file

settings = get_settings()
app = FastAPI(title="ClearVoice AI")
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

jobs: dict[str, dict] = {}
history: dict[str, dict[str, AnalysisResult]] = {}
backup_settings: dict[str, BackupSettings] = {}
jobs_lock = threading.Lock()


async def get_current_user(claims: dict = Depends(verify_token)) -> str:
    return get_user_id(claims)


async def current_user(claims: dict = Depends(verify_token)) -> str:
    return get_user_id(claims)


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "ClearVoice AI"}


@app.post("/api/auth/profile", response_model=ProfileResponse)
async def profile(uid: str = Depends(current_user)):
    return ProfileResponse(user_id=uid, email="", name=None)


def require_local_auth(request: Request) -> None:
    if settings.cognito_user_pool_id:
        raise HTTPException(status_code=404, detail="Local account endpoints are disabled when Cognito is configured.")
    if not is_local_request(request):
        raise HTTPException(status_code=403, detail="Local accounts are only available on this computer.")


@app.post("/api/auth/register")
async def register_local_user(payload: LocalRegisterRequest, request: Request):
    require_local_auth(request)
    try:
        return create_local_account(payload.name, payload.email, payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/api/auth/login")
async def login_local_user(payload: LocalLoginRequest, request: Request):
    require_local_auth(request)
    try:
        return authenticate_local_account(payload.email, payload.password)
    except ValueError as exc:
        raise HTTPException(status_code=401, detail=str(exc))


@app.post("/api/audio/upload", response_model=UploadResponse)
async def upload_audio(file: UploadFile = File(...), uid: str = Depends(current_user)):
    suffix = Path(file.filename or "").suffix.lower()
    allowed = {".mp3", ".wav", ".m4a", ".flac", ".webm"}
    if suffix not in allowed:
        raise HTTPException(status_code=415, detail="Unsupported audio format.")

    job_id = str(uuid.uuid4())
    temp_root = Path(settings.temp_dir) / uid / job_id
    temp_root.mkdir(parents=True, exist_ok=True)
    original = temp_root / f"original{suffix}"
    size = 0
    with original.open("wb") as out:
        while True:
            chunk = await file.read(1024 * 1024)
            if not chunk:
                break
            size += len(chunk)
            if size > settings.max_file_size_mb * 1024 * 1024:
                original.unlink(missing_ok=True)
                raise HTTPException(status_code=413, detail="Audio file exceeds the size limit.")
            out.write(chunk)
    if size == 0:
        original.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="The uploaded audio file is empty.")

    with jobs_lock:
        jobs[job_id] = {
            "owner": uid,
            "status": JobStatus.QUEUED,
            "progress": 5,
            "filename": Path(file.filename).name,
            "original": str(original),
            "result": None,
            "error": None,
        }
    return UploadResponse(job_id=job_id)


def run_analysis(job_id: str):
    with jobs_lock:
        job = jobs[job_id]
        job["status"] = JobStatus.ANALYSING
        job["progress"] = 25
    try:
        def update_stage(status: JobStatus, progress: int):
            with jobs_lock:
                job["status"] = status
                job["progress"] = progress

        result = analyse_audio_file(job_id, job["filename"], job["original"], update_stage)
        with jobs_lock:
            # Account or history deletion can race a long-running model job.
            # Do not let a completed worker recreate data that was just erased.
            if jobs.get(job_id) is not job:
                return
            job["status"] = result.status
            job["progress"] = 100
            job["result"] = result
            uid = job["owner"]
            setting = backup_settings.get(uid, BackupSettings(save_history=True, save_audio=False))
            if setting.save_history:
                history.setdefault(uid, {})[job_id] = result
    except Exception as exc:
        with jobs_lock:
            if jobs.get(job_id) is not job:
                return
            job["status"] = JobStatus.FAILED
            job["progress"] = 100
            job["error"] = str(exc)


@app.post("/api/audio/analyze")
async def analyze_audio(request: AnalyzeRequest, background_tasks: BackgroundTasks, uid: str = Depends(current_user)):
    with jobs_lock:
        job = jobs.get(request.job_id)
        if not job or job["owner"] != uid:
            raise HTTPException(status_code=404, detail="Analysis job not found.")
    background_tasks.add_task(run_analysis, request.job_id)
    return {"job_id": request.job_id}


@app.get("/api/audio/status/{job_id}", response_model=JobStatusResponse)
async def job_status(job_id: str, uid: str = Depends(current_user)):
    with jobs_lock:
        job = jobs.get(job_id)
        if not job or job["owner"] != uid:
            raise HTTPException(status_code=404, detail="Analysis job not found.")
        return JobStatusResponse(status=job["status"], progress=job["progress"])


@app.get("/api/audio/result/{job_id}", response_model=AnalysisResult)
async def job_result(job_id: str, uid: str = Depends(current_user)):
    with jobs_lock:
        job = jobs.get(job_id)
        if not job or job["owner"] != uid:
            raise HTTPException(status_code=404, detail="Analysis job not found.")
        result = job["result"]
    if result is None:
        raise HTTPException(status_code=409, detail="Analysis is not complete.")
    return result


@app.get("/api/audio/download/{job_id}")
async def download_audio(job_id: str, type: str = Query("original"), uid: str = Depends(current_user)):
    with jobs_lock:
        job = jobs.get(job_id)
        if not job or job["owner"] != uid:
            raise HTTPException(status_code=404, detail="Recording not found.")
        original = job["original"]
        result = job["result"]
    if type not in {"original", "enhanced"}:
        raise HTTPException(status_code=400, detail="Invalid download type.")
    if type == "enhanced" and result and result.enhancement and result.enhancement.enhanced_available:
        path = str(Path(original).with_name("enhanced.wav"))
    else:
        path = original
    if not Path(path).is_file():
        raise HTTPException(status_code=404, detail="Requested audio is unavailable.")
    return FileResponse(path, filename=Path(path).name, media_type="application/octet-stream")


@app.get("/api/transcript/download/{job_id}")
async def download_transcript(job_id: str, format: str = Query("txt"), uid: str = Depends(current_user)):
    with jobs_lock:
        job = jobs.get(job_id)
        if not job or job["owner"] != uid:
            raise HTTPException(status_code=404, detail="Analysis job not found.")
        result = job["result"]
    if result is None or result.transcript is None or not result.transcript.available:
        raise HTTPException(status_code=404, detail="Transcript is unavailable.")
    text = result.transcript.readable or result.transcript.verbatim
    if format == "txt":
        path = Path(job["original"]).with_name("transcript.txt")
        path.write_text(text, encoding="utf-8")
        return FileResponse(path, filename="transcript.txt", media_type="text/plain")
    if format == "pdf":
        try:
            from reportlab.lib.pagesizes import letter
            from reportlab.pdfgen import canvas
            path = Path(job["original"]).with_name("transcript.pdf")
            pdf = canvas.Canvas(str(path), pagesize=letter)
            pdf.drawString(72, 750, "ClearVoice AI Transcript")
            y = 720
            for line in text.splitlines() or [""]:
                pdf.drawString(72, y, line[:100])
                y -= 16
                if y < 72:
                    pdf.showPage()
                    y = 750
            pdf.save()
            return FileResponse(path, filename="transcript.pdf", media_type="application/pdf")
        except Exception:
            raise HTTPException(status_code=503, detail="PDF generation is unavailable.")
    raise HTTPException(status_code=400, detail="Invalid transcript format.")


@app.get("/api/history", response_model=list[HistoryRecord])
async def get_history(uid: str = Depends(current_user)):
    records = []
    for record_id, result in history.get(uid, {}).items():
        records.append(HistoryRecord(
            record_id=record_id,
            filename=result.filename,
            created_at=result.created_at,
            noise_level=result.audio_problems.noise_level if result.audio_problems else None,
            authenticity_result=result.authenticity.result if result.authenticity else None,
            transcript_available=bool(result.transcript and result.transcript.available),
            audio_saved=bool(result.enhancement and result.enhancement.enhanced_available),
        ))
    return sorted(records, key=lambda r: r.created_at, reverse=True)


@app.get("/api/history/{record_id}", response_model=AnalysisResult)
async def get_history_record(record_id: str, uid: str = Depends(current_user)):
    record = history.get(uid, {}).get(record_id)
    if not record:
        raise HTTPException(status_code=404, detail="Saved analysis not found.")
    return record


@app.delete("/api/history/{record_id}")
async def delete_history_record(record_id: str, uid: str = Depends(current_user)):
    record = history.get(uid, {}).pop(record_id, None)
    if not record:
        raise HTTPException(status_code=404, detail="Saved analysis not found.")
    job = jobs.get(record_id)
    if job and job["owner"] == uid:
        shutil.rmtree(Path(job["original"]).parent, ignore_errors=True)
        jobs.pop(record_id, None)
    return {"deleted": True}


@app.patch("/api/settings/backup")
async def update_backup(settings_payload: BackupSettings, uid: str = Depends(current_user)):
    backup_settings[uid] = settings_payload
    return settings_payload


@app.delete("/api/account/data")
async def delete_account_data(uid: str = Depends(current_user)):
    history.pop(uid, None)
    backup_settings.pop(uid, None)
    for job_id, job in list(jobs.items()):
        if job["owner"] == uid:
            shutil.rmtree(Path(job["original"]).parent, ignore_errors=True)
            jobs.pop(job_id, None)
    return {"deleted": True}
