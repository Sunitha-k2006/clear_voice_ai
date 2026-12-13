from enum import Enum
from typing import Optional
from pydantic import BaseModel

class JobStatus(str, Enum):
    QUEUED = "QUEUED"
    UPLOADING = "UPLOADING"
    ANALYSING = "ANALYSING"
    ENHANCING = "ENHANCING"
    TRANSCRIBING = "TRANSCRIBING"
    SAVING = "SAVING"
    COMPLETED = "COMPLETED"
    FAILED = "FAILED"
    PARTIALLY_COMPLETED = "PARTIALLY_COMPLETED"

class NoiseLevel(str, Enum):
    LOW = "LOW"
    NORMAL = "NORMAL"
    HIGH = "HIGH"
    UNAVAILABLE = "UNAVAILABLE"

class VoiceLevel(str, Enum):
    LOW = "LOW"
    NORMAL = "NORMAL"
    HIGH = "HIGH"
    UNAVAILABLE = "UNAVAILABLE"

class AuthenticityResult(str, Enum):
    POSSIBLE_AI = "POSSIBLE_AI"
    NO_SYNTHETIC_INDICATORS = "NO_SYNTHETIC_INDICATORS"
    INCONCLUSIVE = "INCONCLUSIVE"
    UNAVAILABLE = "UNAVAILABLE"

class ProvenanceResult(str, Enum):
    VERIFIED = "VERIFIED"
    NOT_VERIFIED = "NOT_VERIFIED"
    INVALID = "INVALID"
    UNAVAILABLE = "UNAVAILABLE"

class AudioProblems(BaseModel):
    noise_level: NoiseLevel
    noise_type: Optional[str] = None
    voice_level: VoiceLevel
    rms_db: Optional[float] = None
    peak_db: Optional[float] = None
    clipping_detected: bool = False
    distortion_detected: bool = False
    speech_duration_seconds: Optional[float] = None
    clarity_score: Optional[str] = None

class AuthenticityAnalysis(BaseModel):
    result: AuthenticityResult
    confidence: Optional[float] = None
    message: str
    model_used: Optional[str] = None

class ProvenanceAnalysis(BaseModel):
    result: ProvenanceResult
    message: str
    details: Optional[str] = None

class EnhancementResult(BaseModel):
    enhanced_available: bool
    noise_reduction_applied: bool
    volume_normalized: bool
    enhanced_audio_url: Optional[str] = None
    original_audio_url: Optional[str] = None

class WordTimestamp(BaseModel):
    word: str
    start_time: float
    end_time: float
    confidence: Optional[float] = None
    speaker_label: Optional[str] = None

class TranscriptResult(BaseModel):
    verbatim: str
    readable: str
    words: list[WordTimestamp] = []
    language: Optional[str] = None
    speakers_detected: int = 0
    available: bool
    error: Optional[str] = None

class AnalysisResult(BaseModel):
    job_id: str
    status: JobStatus
    filename: str
    created_at: str
    audio_problems: Optional[AudioProblems] = None
    authenticity: Optional[AuthenticityAnalysis] = None
    provenance: Optional[ProvenanceAnalysis] = None
    enhancement: Optional[EnhancementResult] = None
    transcript: Optional[TranscriptResult] = None
    summary: Optional[str] = None
    partial_errors: list[str] = []
