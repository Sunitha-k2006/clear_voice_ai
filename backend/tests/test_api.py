import asyncio
import pytest
from fastapi import HTTPException, Request
from fastapi.testclient import TestClient
from types import SimpleNamespace
from app.main import app
from app.auth.cognito import verify_token
from app.services import analysis_engine

client = TestClient(app)


def test_health():
    response = client.get("/api/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_empty_upload_rejected():
    response = client.post(
        "/api/audio/upload",
        files={"file": ("empty.wav", b"", "audio/wav")},
    )
    assert response.status_code == 400


def test_unsupported_upload_rejected():
    response = client.post(
        "/api/audio/upload",
        files={"file": ("video.mp4", b"test", "video/mp4")},
    )
    assert response.status_code == 415


def test_missing_cognito_rejected_for_non_local_client():
    request = Request({"type": "http", "client": ("203.0.113.5", 12345)})
    with pytest.raises(HTTPException) as error:
        asyncio.run(verify_token(request, None))
    assert error.value.status_code == 503


def test_whisper_words_are_returned_with_timestamps(monkeypatch):
    word = SimpleNamespace(word=" hello", start=0.1, end=0.4, probability=0.93)
    segment = SimpleNamespace(text=" Hello", words=[word])
    model = SimpleNamespace(
        transcribe=lambda *args, **kwargs: ([segment], SimpleNamespace(language="en"))
    )
    monkeypatch.setattr(analysis_engine, "_get_whisper_model", lambda: model)

    result = analysis_engine._transcribe_audio("audio.wav")

    assert result.available is True
    assert result.verbatim == "Hello"
    assert result.words[0].word == " hello"
    assert result.words[0].start_time == 0.1
    assert result.language == "en"
