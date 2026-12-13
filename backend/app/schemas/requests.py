from pydantic import BaseModel
from typing import Optional
from app.models.analysis import JobStatus, NoiseLevel, AuthenticityResult

class UploadResponse(BaseModel):
    job_id: str

class AnalyzeRequest(BaseModel):
    job_id: str

class JobStatusResponse(BaseModel):
    status: JobStatus
    progress: int

class DownloadResponse(BaseModel):
    url: str

class HistoryRecord(BaseModel):
    record_id: str
    filename: str
    created_at: str
    noise_level: Optional[NoiseLevel] = None
    authenticity_result: Optional[AuthenticityResult] = None
    transcript_available: bool = False
    audio_saved: bool = False

class BackupSettings(BaseModel):
    save_history: bool
    save_audio: bool

class ProfileResponse(BaseModel):
    user_id: str
    email: str
    name: Optional[str] = None

class LocalLoginRequest(BaseModel):
    email: str
    password: str

class LocalRegisterRequest(BaseModel):
    name: str
    email: str
    password: str
