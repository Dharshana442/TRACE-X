
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from pydantic import BaseModel
from pathlib import Path
import shutil
import uuid
import json

from watermark import embed_watermark, extract_watermark, analyze_video

app = FastAPI(
    title="TRACE-X API",
    description="Digital Piracy Detection and Leak Attribution",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

BASE_DIR = Path(__file__).resolve().parent
UPLOAD_DIR = BASE_DIR / "uploads"
OUTPUT_DIR = BASE_DIR / "processed"
RECIPIENTS_FILE = BASE_DIR / "recipients.json"

UPLOAD_DIR.mkdir(exist_ok=True)
OUTPUT_DIR.mkdir(exist_ok=True)


class WatermarkLookup(BaseModel):
    watermark_id: str


class RecipientRecord(BaseModel):
    id: str
    contentId: str
    contentTitle: str
    name: str
    role: str
    date: str


@app.get("/")
def home():
    return {
        "project": "TRACE-X",
        "status": "running",
        "message": "TRACE-X API is online"
    }


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/watermark")
async def create_watermark(
    file: UploadFile = File(...),
    watermark_id: str = Form(...)
):
    allowed = [".mp4", ".avi", ".mov", ".mkv"]
    extension = Path(file.filename).suffix.lower()

    if extension not in allowed:
        raise HTTPException(400, "Unsupported video format")

    job_id = str(uuid.uuid4())
    input_path = UPLOAD_DIR / f"{job_id}{extension}"
    output_path = OUTPUT_DIR / f"{job_id}_watermarked.mp4"

    try:
        with input_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        result = embed_watermark(
            str(input_path),
            str(output_path),
            watermark_id
        )

        return {
            "success": True,
            "message": "Watermark created successfully",
            "watermark_id": watermark_id,
            "download_url": f"/download/{job_id}",
            "result": result
        }

    except Exception as error:
        raise HTTPException(500, str(error))


@app.get("/download/{job_id}")
def download_watermarked_video(job_id: str):
    output_path = OUTPUT_DIR / f"{job_id}_watermarked.mp4"

    if not output_path.exists():
        raise HTTPException(404, "Watermarked video not found")

    return FileResponse(
        output_path,
        media_type="video/mp4",
        filename="TRACE-X_watermarked.mp4"
    )


@app.post("/extract-watermark")
async def extract_video_watermark(file: UploadFile = File(...)):
    extension = Path(file.filename).suffix.lower()
    allowed = [".mp4", ".avi", ".mov", ".mkv"]

    if extension not in allowed:
        raise HTTPException(400, "Unsupported video format")

    temp_path = UPLOAD_DIR / f"{uuid.uuid4()}{extension}"

    try:
        with temp_path.open("wb") as buffer:
            shutil.copyfileobj(file.file, buffer)

        result = extract_watermark(str(temp_path))
        return {"success": True, "result": result}

    except Exception as error:
        raise HTTPException(500, str(error))

    finally:
        if temp_path.exists():
            temp_path.unlink()


@app.post("/identify-recipient")
def identify_recipient(data: WatermarkLookup):
    if RECIPIENTS_FILE.exists():
        with RECIPIENTS_FILE.open("r", encoding="utf-8") as file:
            recipients = json.load(file)
    else:
        recipients = []

    for item in recipients:
        if item.get("id") == data.watermark_id:
            return {
                "status": "matched",
                "recipient": item.get("name"),
                "role": item.get("role"),
                "content": item.get("contentTitle"),
                "record": item
            }

    return {
        "status": "not_found",
        "message": "No matching recipient was found"
    }


@app.post("/recipients")
def add_recipient(data: RecipientRecord):
    if RECIPIENTS_FILE.exists():
        with RECIPIENTS_FILE.open("r", encoding="utf-8") as file:
            recipients = json.load(file)
    else:
        recipients = []

    recipients = [
        item for item in recipients
        if item.get("id") != data.id
    ]

    recipients.append(data.model_dump())

    with RECIPIENTS_FILE.open("w", encoding="utf-8") as file:
        json.dump(recipients, file, indent=4)

    return {
        "success": True,
        "message": "Recipient registered successfully",
        "recipient": data.model_dump()
    }


@app.post("/analyze-tampering")
async def analyze_tampering(
    original_file: UploadFile = File(...),
    suspicious_file: UploadFile = File(...)
):
    allowed = [".mp4", ".avi", ".mov", ".mkv"]

    original_ext = Path(original_file.filename).suffix.lower()
    suspicious_ext = Path(suspicious_file.filename).suffix.lower()

    if original_ext not in allowed or suspicious_ext not in allowed:
        raise HTTPException(400, "Unsupported video format")

    original_path = UPLOAD_DIR / f"{uuid.uuid4()}{original_ext}"
    suspicious_path = UPLOAD_DIR / f"{uuid.uuid4()}{suspicious_ext}"

    try:
        with original_path.open("wb") as buffer:
            shutil.copyfileobj(original_file.file, buffer)

        with suspicious_path.open("wb") as buffer:
            shutil.copyfileobj(suspicious_file.file, buffer)

        result = analyze_video(
            str(original_path),
            str(suspicious_path)
        )

        return result

    except Exception as error:
        raise HTTPException(500, str(error))

    finally:
        if original_path.exists():
            original_path.unlink()
        if suspicious_path.exists():
            suspicious_path.unlink()
