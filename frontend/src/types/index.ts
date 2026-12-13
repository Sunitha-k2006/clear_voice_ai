export interface User {
  id: string;
  email: string;
  name: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
}

export type JobStatus =
  | 'QUEUED'
  | 'UPLOADING'
  | 'ANALYSING'
  | 'ENHANCING'
  | 'TRANSCRIBING'
  | 'SAVING'
  | 'COMPLETED'
  | 'FAILED'
  | 'PARTIALLY_COMPLETED';

export type NoiseLevel = 'LOW' | 'NORMAL' | 'HIGH' | 'UNAVAILABLE';
export type VoiceLevel = 'LOW' | 'NORMAL' | 'HIGH' | 'UNAVAILABLE';
export type AuthenticityResult = 'POSSIBLE_AI' | 'NO_SYNTHETIC_INDICATORS' | 'INCONCLUSIVE' | 'UNAVAILABLE';
export type ProvenanceResult = 'VERIFIED' | 'NOT_VERIFIED' | 'INVALID' | 'UNAVAILABLE';

export interface AudioProblems {
  noise_level: NoiseLevel;
  noise_type: string | null;
  voice_level: VoiceLevel;
  rms_db: number | null;
  peak_db: number | null;
  clipping_detected: boolean;
  distortion_detected: boolean;
  speech_duration_seconds: number | null;
  clarity_score: string | null;
}

export interface AuthenticityAnalysis {
  result: AuthenticityResult;
  confidence: number | null;
  message: string;
  model_used: string | null;
}

export interface ProvenanceAnalysis {
  result: ProvenanceResult;
  message: string;
  details: string | null;
}

export interface EnhancementResult {
  enhanced_available: boolean;
  noise_reduction_applied: boolean;
  volume_normalized: boolean;
  enhanced_audio_url: string | null;
  original_audio_url: string | null;
}

export interface WordTimestamp {
  word: string;
  start_time: number;
  end_time: number;
  confidence: number | null;
  speaker_label: string | null;
}

export interface TranscriptResult {
  verbatim: string;
  readable: string;
  words: WordTimestamp[];
  language: string | null;
  speakers_detected: number;
  available: boolean;
  error: string | null;
}

export interface AnalysisResult {
  job_id: string;
  status: JobStatus;
  filename: string;
  created_at: string;
  audio_problems: AudioProblems | null;
  authenticity: AuthenticityAnalysis | null;
  provenance: ProvenanceAnalysis | null;
  enhancement: EnhancementResult | null;
  transcript: TranscriptResult | null;
  summary: string | null;
  partial_errors: string[];
}

export interface HistoryRecord {
  record_id: string;
  filename: string;
  created_at: string;
  noise_level: NoiseLevel | null;
  authenticity_result: AuthenticityResult | null;
  transcript_available: boolean;
  audio_saved: boolean;
}

export interface BackupSettings {
  save_history: boolean;
  save_audio: boolean;
}
