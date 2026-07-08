# DataSentry API

FastAPI service for in-memory CSV and XLSX profiling. XLSX analysis uses the
first worksheet. Uploads are analyzed during the request and are not persisted.

```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload
```

Run tests with `pytest -q`.
