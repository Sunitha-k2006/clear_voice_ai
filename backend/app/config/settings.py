from pydantic_settings import BaseSettings
from functools import lru_cache
from pathlib import Path
import tempfile

class Settings(BaseSettings):
    # AWS
    aws_region: str = "us-east-1"
    aws_access_key_id: str = ""
    aws_secret_access_key: str = ""

    # Cognito
    cognito_user_pool_id: str = ""
    cognito_client_id: str = ""
    cognito_region: str = "us-east-1"

    # S3
    s3_bucket_audio: str = ""
    s3_bucket_results: str = ""

    # DynamoDB
    dynamodb_table: str = "clearvoice-history"

    # Processing
    # /tmp is unavailable on Windows; use the operating system temp location
    # unless the deployment explicitly configures another writable directory.
    temp_dir: str = str(Path(tempfile.gettempdir()) / "clearvoice")
    max_file_size_mb: int = 100
    temp_retention_hours: int = 24

    # Amazon Transcribe
    transcribe_enabled: bool = False
    transcribe_language: str = "en-US"

    # AI Models
    deepfilter_enabled: bool = True
    aasist_enabled: bool = True
    aasist_model_path: str = str(Path(__file__).resolve().parents[2] / "models" / "aasist.onnx")
    local_auth_db: str = str(Path(__file__).resolve().parents[2] / "local_users.sqlite3")
    whisper_model_size: str = "tiny"
    whisper_device: str = "cpu"
    whisper_compute_type: str = "int8"

    # App
    cors_origins: list[str] = ["http://localhost:5173", "http://localhost:3000"]
    debug: bool = False

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"

@lru_cache
def get_settings() -> Settings:
    return Settings()
