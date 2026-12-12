
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from router import route_student

app = FastAPI(
    title="Compass API",
    description="AI-powered student support navigation",
    version="1.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173"
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"]
)


class TriageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=3000)
    selected_priority: str | None = None


@app.get("/")
def home():
    return {
        "message": "Compass API is running"
    }


@app.get("/health")
def health():
    return {
        "status": "ok"
    }


@app.post("/api/triage")
def triage(request: TriageRequest):
    try:
        result = route_student(
            request.message,
            request.selected_priority
        )

        return result

    except ValueError as e:
        raise HTTPException(
            status_code=400,
            detail=str(e)
        )

    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Support analysis is temporarily unavailable."
        )
