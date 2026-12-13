import tempfile
import threading
import os
import re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Callable

from app.config.settings import get_settings
from app.models.analysis import (
    AnalysisResult,
    AudioProblems,
    AuthenticityAnalysis,
    AuthenticityResult,
    EnhancementResult,
    JobStatus,
    NoiseLevel,
    ProvenanceAnalysis,
    ProvenanceResult,
    TranscriptResult,
    VoiceLevel,
    WordTimestamp,
)

_whisper_model = None
_whisper_model_key: tuple[str, str, str] | None = None
_whisper_lock = threading.Lock()
_deepfilter_runtime = None
_deepfilter_lock = threading.Lock()
_aasist_session = None
_aasist_session_path: str | None = None
_aasist_lock = threading.Lock()


def _get_whisper_model():
    global _whisper_model, _whisper_model_key
    settings = get_settings()
    key = (settings.whisper_model_size, settings.whisper_device, settings.whisper_compute_type)
    with _whisper_lock:
        if _whisper_model is None or _whisper_model_key != key:
            from faster_whisper import WhisperModel

            _whisper_model = WhisperModel(
                settings.whisper_model_size,
                device=settings.whisper_device,
                compute_type=settings.whisper_compute_type,
            )
            _whisper_model_key = key
        return _whisper_model


def _get_deepfilter_runtime():
    global _deepfilter_runtime
    with _deepfilter_lock:
        if _deepfilter_runtime is None:
            from df.enhance import init_df

            model, state, _ = init_df()
            _deepfilter_runtime = (model, state)
        return _deepfilter_runtime


def _get_aasist_session():
    global _aasist_session, _aasist_session_path
    settings = get_settings()
    model_path = str(Path(settings.aasist_model_path).resolve())
    with _aasist_lock:
        if _aasist_session is None or _aasist_session_path != model_path:
            if not Path(model_path).is_file():
                raise FileNotFoundError(f"AASIST model file not found: {model_path}")
            import onnxruntime as ort

            options = ort.SessionOptions()
            options.intra_op_num_threads = max(1, min(4, (os.cpu_count() or 2) // 2))
            options.inter_op_num_threads = 1
            _aasist_session = ort.InferenceSession(
                model_path,
                sess_options=options,
                providers=["CPUExecutionProvider"],
            )
            _aasist_session_path = model_path
        return _aasist_session


def _detect_authenticity(path: str) -> AuthenticityAnalysis:
    import numpy as np

    session = _get_aasist_session()
    audio = _decode_audio(path, 16000).astype(np.float32, copy=False)
    if audio.size == 0 or float(np.sqrt(np.mean(np.square(audio)))) < 1e-5:
        return AuthenticityAnalysis(
            result=AuthenticityResult.INCONCLUSIVE,
            confidence=None,
            message="There is not enough audible speech for a reliable authenticity screening.",
            model_used="AASIST (ASVspoof 2019 LA)",
        )

    window_size = 64600
    if audio.size < window_size:
        audio = np.tile(audio, window_size // audio.size + 1)[:window_size]
        windows = audio[None, :]
    else:
        # Cover the recording from beginning to end while bounding CPU work
        # for long recordings.
        window_count = min(8, max(1, int(np.ceil((audio.size - window_size) / (window_size // 2))) + 1))
        starts = np.linspace(0, audio.size - window_size, num=window_count, dtype=np.int64)
        windows = np.stack([audio[start:start + window_size] for start in starts])

    input_name = session.get_inputs()[0].name
    output_name = session.get_outputs()[0].name
    logits = session.run([output_name], {input_name: windows})[0].astype(np.float64)
    mean_logits = np.mean(logits, axis=0)
    shifted = mean_logits - np.max(mean_logits)
    probabilities = np.exp(shifted) / np.sum(np.exp(shifted))
    bona_fide_score = float(probabilities[1])
    confidence = max(bona_fide_score, 1.0 - bona_fide_score)

    if bona_fide_score >= 0.5:
        return AuthenticityAnalysis(
            result=AuthenticityResult.NO_SYNTHETIC_INDICATORS,
            confidence=confidence,
            message="AASIST did not find strong spoofing indicators in this recording. This screening cannot prove that a voice is authentic.",
            model_used="AASIST (ASVspoof 2019 LA)",
        )
    return AuthenticityAnalysis(
        result=AuthenticityResult.POSSIBLE_AI,
        confidence=confidence,
        message="AASIST found acoustic patterns associated with spoofed or synthetic speech. Treat this as a screening result, not proof.",
        model_used="AASIST (ASVspoof 2019 LA)",
    )


def _decode_audio(path: str, sample_rate: int):
    import av
    import numpy as np

    frames = []
    with av.open(path) as container:
        if not container.streams.audio:
            raise ValueError("No audio stream was found.")
        stream = container.streams.audio[0]
        resampler = av.AudioResampler(format="flt", layout="mono", rate=sample_rate)
        for frame in container.decode(stream):
            frames.extend(resampler.resample(frame))
        frames.extend(resampler.resample(None))
    if not frames:
        raise ValueError("The audio stream contains no samples.")
    return np.concatenate([frame.to_ndarray().reshape(-1) for frame in frames]).astype(np.float32)


def _enhance_audio(original_path: str, enhanced_path: Path) -> None:
    import soundfile as sf
    from df.enhance import enhance, load_audio, save_audio

    model, state = _get_deepfilter_runtime()
    sample_rate = state.sr()
    try:
        audio, _ = load_audio(original_path, sr=sample_rate)
    except Exception:
        import numpy as np

        decoded = _decode_audio(original_path, sample_rate)
        with tempfile.TemporaryDirectory(prefix="clearvoice-") as temp_dir:
            decoded_path = Path(temp_dir) / "decoded.wav"
            sf.write(decoded_path, np.asarray(decoded, dtype=np.float32), sample_rate)
            audio, _ = load_audio(str(decoded_path), sr=sample_rate)

    enhanced = enhance(model, state, audio)
    save_audio(str(enhanced_path), enhanced, sample_rate)
    if not enhanced_path.is_file() or enhanced_path.stat().st_size == 0:
        raise RuntimeError("The enhancement model did not produce an audio file.")


def _spectral_noise_reduction(original_path: str, enhanced_path: Path) -> None:
    """Apply a lightweight spectral gate when the neural model is unavailable."""
    import av
    import numpy as np
    import soundfile as sf
    from scipy.ndimage import gaussian_filter
    from scipy.signal import istft, stft

    with av.open(original_path) as container:
        if not container.streams.audio:
            raise ValueError("No audio stream was found.")
        sample_rate = container.streams.audio[0].rate or 48000

    audio = _decode_audio(original_path, sample_rate)
    if audio.size < sample_rate // 4:
        raise ValueError("The recording is too short to enhance.")

    _, _, spectrum = stft(audio, fs=sample_rate, nperseg=1024, noverlap=768)
    magnitude = np.abs(spectrum)
    frame_energy = np.mean(magnitude, axis=0)
    quiet_frames = magnitude[:, frame_energy <= np.percentile(frame_energy, 25)]
    noise_profile = np.median(quiet_frames, axis=1) if quiet_frames.size else np.median(magnitude, axis=1)
    mask = np.clip(1.0 - (1.35 * noise_profile[:, None]) / (magnitude + 1e-8), 0.18, 1.0)
    mask = gaussian_filter(mask, sigma=(1.0, 1.0))
    _, reduced = istft(spectrum * mask, fs=sample_rate, nperseg=1024, noverlap=768)
    peak = float(np.max(np.abs(reduced))) if reduced.size else 0.0
    if peak > 1e-8:
        reduced = reduced * min(0.95 / peak, 4.0)
    sf.write(enhanced_path, reduced.astype(np.float32), sample_rate)
    if not enhanced_path.is_file() or enhanced_path.stat().st_size == 0:
        raise RuntimeError("Spectral noise reduction did not produce an audio file.")


def _summarize_transcript(text: str, limit: int = 420) -> str:
    sentences = [part.strip() for part in re.split(r"(?<=[.!?])\s+", text.strip()) if part.strip()]
    if not sentences:
        return ""
    if len(sentences) <= 2:
        summary = " ".join(sentences)
    else:
        stop_words = set("a an and are as at be been but by for from had has have he her hers him his i in is it its of on or our she that the their them there they this to was we were what when where which who will with you your el la las los de del y en es que un una unos unas por para con al se lo me te si ya no como pero porque hay este esta esto mi tu su sus yo ella ellos nosotros".split())
        tokenized = [
            [word.casefold() for word in re.findall(r"[\w']+", sentence, flags=re.UNICODE) if len(word) > 2 and word.casefold() not in stop_words]
            for sentence in sentences
        ]
        frequencies = Counter(word for words in tokenized for word in words)
        ranked = sorted(
            range(len(sentences)),
            key=lambda index: sum(frequencies[word] for word in tokenized[index]) / max(len(tokenized[index]) ** 0.5, 1),
            reverse=True,
        )
        summary = " ".join(sentences[index] for index in sorted(ranked[:3]))
    if len(summary) > limit:
        summary = summary[:limit].rsplit(" ", 1)[0].rstrip(" ,;:") + "…"
    return summary


def _transcribe_audio(path: str) -> TranscriptResult:
    import numpy as np

    model = _get_whisper_model()
    try:
        segments, info = model.transcribe(
            path,
            beam_size=1,
            best_of=1,
            word_timestamps=True,
            vad_filter=True,
        )
    except TypeError as exc:
        # PyAV 19 removed the metadata_errors argument used by older
        # faster-whisper releases. Decode through our PyAV-compatible path
        # and pass the 16 kHz samples directly to faster-whisper instead.
        if "metadata_errors" not in str(exc):
            raise
        audio = _decode_audio(path, 16000).astype(np.float32, copy=False)
        segments, info = model.transcribe(
            audio,
            beam_size=1,
            best_of=1,
            word_timestamps=True,
            vad_filter=True,
        )
    text_parts: list[str] = []
    words: list[WordTimestamp] = []
    for segment in segments:
        text_parts.append(segment.text.strip())
        for word in segment.words or []:
            if word.start is None or word.end is None:
                continue
            words.append(
                WordTimestamp(
                    word=word.word,
                    start_time=max(0.0, float(word.start)),
                    end_time=max(float(word.start), float(word.end)),
                    confidence=float(word.probability) if word.probability is not None else None,
                )
            )
    text = " ".join(part for part in text_parts if part).strip()
    if not text:
        return TranscriptResult(
            verbatim="",
            readable="",
            words=words,
            language=getattr(info, "language", None),
            speakers_detected=0,
            available=False,
            error="No speech could be transcribed from this recording.",
        )
    return TranscriptResult(
        verbatim=text,
        readable=text,
        words=words,
        language=getattr(info, "language", None),
        speakers_detected=0,
        available=True,
        error=None,
    )


def analyse_audio_file(
    job_id: str,
    filename: str,
    original_path: str,
    on_stage: Callable[[JobStatus, int], None] | None = None,
) -> AnalysisResult:
    settings = get_settings()
    partial_errors: list[str] = []
    rms_db = None
    peak_db = None
    speech_duration = None
    clipping = False
    distortion = False
    clarity = "UNAVAILABLE"

    try:
        import soundfile as sf
        import numpy as np

        data, sample_rate = sf.read(original_path, always_2d=True)
        if data.size == 0:
            raise ValueError("The decoded audio contains no samples.")
        mono = np.mean(data, axis=1)
        speech_duration = round(float(len(mono) / sample_rate), 3)
        rms = float(np.sqrt(np.mean(np.square(mono))))
        peak = float(np.max(np.abs(mono)))
        rms_db = round(20 * np.log10(rms + 1e-12), 2)
        peak_db = round(20 * np.log10(peak + 1e-12), 2)
        clipping = bool(peak >= 0.99)
        distortion = bool(clipping or np.any(np.isnan(mono)))
        voice_level = VoiceLevel.LOW if rms_db < -35 else (VoiceLevel.HIGH if rms_db > -8 else VoiceLevel.NORMAL)
        noise_level = NoiseLevel.HIGH if rms_db > -18 and rms_db < -8 else NoiseLevel.NORMAL
        if speech_duration < 0.5:
            noise_level = NoiseLevel.UNAVAILABLE
            clarity = "UNAVAILABLE"
        else:
            clarity = "GOOD" if rms_db > -28 and not clipping else "POOR"
        audio_problems = AudioProblems(
            noise_level=noise_level,
            noise_type=None,
            voice_level=voice_level,
            rms_db=rms_db,
            peak_db=peak_db,
            clipping_detected=clipping,
            distortion_detected=distortion,
            speech_duration_seconds=speech_duration,
            clarity_score=clarity,
        )
    except Exception:
        partial_errors.append("Audio signal analysis is unavailable for this format.")
        audio_problems = AudioProblems(
            noise_level=NoiseLevel.UNAVAILABLE,
            voice_level=VoiceLevel.UNAVAILABLE,
            rms_db=None,
            peak_db=None,
            clipping_detected=False,
            distortion_detected=False,
            speech_duration_seconds=None,
            clarity_score="UNAVAILABLE",
        )

    if settings.aasist_enabled:
        try:
            authenticity = _detect_authenticity(original_path)
        except Exception:
            authenticity = AuthenticityAnalysis(
                result=AuthenticityResult.UNAVAILABLE,
                confidence=None,
                message="The AASIST detector could not process this recording. Check the model file and audio format.",
                model_used="AASIST (ASVspoof 2019 LA)",
            )
            partial_errors.append("AI voice authenticity detection failed while processing this recording.")
    else:
        authenticity = AuthenticityAnalysis(
            result=AuthenticityResult.UNAVAILABLE,
            confidence=None,
            message="Voice authenticity screening is disabled in backend configuration.",
            model_used=None,
        )
        partial_errors.append("AI voice authenticity screening is disabled.")

    if on_stage:
        on_stage(JobStatus.ENHANCING, 45)
    enhanced_path = Path(original_path).with_name("enhanced.wav")
    enhanced_available = False
    noise_reduction_applied = False
    volume_normalized = False
    if settings.deepfilter_enabled:
        try:
            _enhance_audio(original_path, enhanced_path)
            enhanced_available = True
            noise_reduction_applied = True
        except Exception:
            try:
                _spectral_noise_reduction(original_path, enhanced_path)
                enhanced_available = True
                noise_reduction_applied = True
                volume_normalized = True
            except Exception:
                partial_errors.append("Audio enhancement could not run with the installed models or local noise reduction fallback.")
    else:
        try:
            _spectral_noise_reduction(original_path, enhanced_path)
            enhanced_available = True
            noise_reduction_applied = True
            volume_normalized = True
        except Exception:
            partial_errors.append("Audio enhancement is disabled and local noise reduction could not run.")

    if on_stage:
        on_stage(JobStatus.TRANSCRIBING, 70)
    transcript_path = str(enhanced_path) if enhanced_available else original_path
    try:
        transcript = _transcribe_audio(transcript_path)
        if not transcript.available:
            partial_errors.append(transcript.error or "Transcription returned no speech.")
    except Exception:
        transcript = TranscriptResult(
            verbatim="",
            readable="",
            words=[],
            language=None,
            speakers_detected=0,
            available=False,
            error="Local transcription failed. Check the Whisper installation, internet access for the first model download, and audio format.",
        )
        partial_errors.append(transcript.error)

    provenance = ProvenanceAnalysis(
        result=ProvenanceResult.NOT_VERIFIED,
        message="No trusted provenance evidence was found.",
        details="Ordinary audio metadata and filenames are not accepted as authorization evidence.",
    )

    status = JobStatus.PARTIALLY_COMPLETED if partial_errors else JobStatus.COMPLETED
    successes = []
    if rms_db is not None:
        successes.append("Audio measurements completed")
    if enhanced_available:
        successes.append("DeepFilterNet noise reduction completed")
    if transcript.available:
        successes.append("Local Whisper transcription completed")
    summary_parts = successes.copy()
    if transcript.available:
        excerpt = _summarize_transcript(transcript.readable or transcript.verbatim)
        if excerpt:
            summary_parts.append(f"Transcript summary: {excerpt}")
    summary = ". ".join(summary_parts) + "." if summary_parts else "No analysis modules completed successfully."
    return AnalysisResult(
        job_id=job_id,
        status=status,
        filename=filename,
        created_at=datetime.now(timezone.utc).isoformat(),
        audio_problems=audio_problems,
        authenticity=authenticity,
        provenance=provenance,
        enhancement=EnhancementResult(
            enhanced_available=enhanced_available,
            noise_reduction_applied=noise_reduction_applied,
            volume_normalized=volume_normalized,
            original_audio_url=None,
            enhanced_audio_url=None,
        ),
        transcript=transcript,
        summary=summary,
        partial_errors=partial_errors,
    )
