# ClearVoice AI

## Local development

1. Install the backend requirements in a Python environment supported by PyTorch and DeepFilterNet.
2. Copy `backend/.env.example` to `backend/.env`.
3. Start the API from the `backend` directory with `python -m uvicorn app.main:app --host 127.0.0.1 --port 8000`.
4. Install frontend packages in `frontend` with `npm install`, then start it with `npm run dev -- --host 127.0.0.1`.
5. Open `http://127.0.0.1:5173`.

The first analysis downloads the configured local Whisper model (default `tiny`) and DeepFilterNet's pretrained weights. The model downloads require internet access; inference runs locally on the CPU by default. Change the Whisper model size or compute settings in `backend/.env` to fit available memory and performance. DeepFilterNet's Windows dependency (`DeepFilterLib`) may need Rust/Cargo and Microsoft C++ Build Tools to compile.

Audio is processed by the local backend. Analysis history is in-memory unless separately configured; Cognito, persistent cloud storage and AI voice-authenticity detection are not configured by default. The app reports those unavailable instead of inventing results.
