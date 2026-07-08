from __future__ import annotations

import os

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

from .analyzer import AnalysisError, MAX_FILE_SIZE, analyze_csv, analyze_file


app = FastAPI(
    title="DataSentry API",
    description="Privacy-conscious CSV and XLSX quality analysis for DataSentry.",
    version="0.2.0",
)

allowed_origins = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS", "http://localhost:3000,http://127.0.0.1:3000"
    ).split(",")
    if origin.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@app.post("/api/analyze")
async def analyze(file: UploadFile = File(...)) -> dict:
    filename = file.filename or "upload.csv"
    if not filename.lower().endswith((".csv", ".xlsx")):
        raise HTTPException(status_code=415, detail="Only CSV and XLSX files are supported.")

    content = await file.read(MAX_FILE_SIZE + 1)
    try:
        return analyze_file(content, filename)
    except AnalysisError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/api/demo")
def demo() -> dict:
    demo_csv = """customer_id,email,plan,signup_date,monthly_spend,country,status
1001,mina@example.com,Pro,2026-01-04,89.00,KR,active
1002,jun@example.com,Free,2026-01-07,0.00,KR,active
1003,,Pro,2026-01-08,1200.00,US,active
1004,sora@example.com,Team,not-a-date,149.00,JP,active
1005,alex@example.com,Free,2026-01-12,,US,inactive
1005,alex@example.com,Free,2026-01-12,,US,inactive
1007,li@example.com,Team,2026-01-15,155.00,CN,active
1008,,Free,2026-01-18,-5.00,KR,active
1009,sam@example.com,Pro,2026-01-20,92.00,US,active
1010,hana@example.com,Pro,2026-01-21,95.00,KR,active
"""
    return analyze_csv(demo_csv.encode("utf-8"), "customer_health_demo.csv")
