import os
from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv
from analyzer import analyze_code_pipeline

load_dotenv()

app = FastAPI(
    title="AI Code Review and Bug Fixing Tool API",
    description="Automated SAST, LLM Semantic Analysis, and Iterative AST Patch Verification Engine",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

EXTENSION_MAP = {
    ".py": "Python",
    ".js": "JavaScript",
    ".jsx": "JavaScript",
    ".ts": "TypeScript",
    ".tsx": "TypeScript",
    ".java": "Java",
    ".cpp": "C++",
    ".cc": "C++",
    ".c": "C",
    ".cs": "C#",
    ".go": "Go",
    ".php": "PHP",
}


class ReviewRequest(BaseModel):
    code: str
    language: str = "Python"


@app.get("/")
def health_check():
    return {"status": "online", "engine": "Hybrid SAST + LLM + Iterative AST"}


@app.post("/api/review")
def review_code(req: ReviewRequest):
    if not req.code.strip():
        raise HTTPException(status_code=400, detail="Source code cannot be empty.")
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured on server.")
    try:
        return analyze_code_pipeline(req.code, req.language)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/api/review-file")
async def review_uploaded_file(file: UploadFile = File(...)):
    if not os.getenv("GROQ_API_KEY"):
        raise HTTPException(status_code=500, detail="GROQ_API_KEY not configured on server.")

    filename = file.filename or "uploaded_code.py"
    _, ext = os.path.splitext(filename.lower())
    language = EXTENSION_MAP.get(ext, "Python")

    raw_bytes = await file.read()
    try:
        code_str = raw_bytes.decode("utf-8")
    except UnicodeDecodeError:
        raise HTTPException(status_code=400, detail="Please upload a valid UTF-8 source code file.")

    if not code_str.strip():
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    try:
        result = analyze_code_pipeline(code_str, language)
        result["filename"] = filename
        result["detected_language"] = language
        result["original_code"] = code_str
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
