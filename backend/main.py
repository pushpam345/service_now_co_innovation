from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from referrals import (
    VALID_DEMO_STATUSES,
    create_referral,
    get_referral,
    list_referrals,
    load_services,
    update_referral_status,
)
from router import route_student
from safety import EMERGENCY_RESOURCES

app = FastAPI(
    title="Compass API",
    description="AI-powered student support navigation (hackathon prototype)",
    version="1.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH"],
    allow_headers=["Content-Type"],
)


class TriageRequest(BaseModel):
    message: str = Field(min_length=1, max_length=3000)
    selected_priority: str | None = None


class ReferralCreateRequest(BaseModel):
    department_id: int
    selected_categories: list[str] = Field(default_factory=list)
    shared_summary: str = Field(min_length=1, max_length=1500)
    preferred_contact: str = Field(default="private_university_email", max_length=100)
    consent: bool


class ReferralStatusPatchRequest(BaseModel):
    status: str


@app.get("/")
def home():
    return {"message": "Compass API is running"}


@app.get("/health")
def health():
    return {"status": "ok"}


@app.get("/api/safety-resources")
def safety_resources():
    return EMERGENCY_RESOURCES


@app.get("/api/services")
def get_services():
    return {
        "services": load_services(),
        "is_demo_data": True,
    }


@app.post("/api/triage")
def triage(request: TriageRequest):
    try:
        return route_student(request.message, request.selected_priority)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception:
        raise HTTPException(
            status_code=503,
            detail="Support analysis is temporarily unavailable.",
        )


@app.post("/api/referrals", status_code=201)
def post_referral(request: ReferralCreateRequest):
    try:
        return create_referral(
            department_id=request.department_id,
            selected_categories=request.selected_categories,
            shared_summary=request.shared_summary,
            preferred_contact=request.preferred_contact,
            consent=request.consent,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/referrals")
def get_all_referrals():
    return {
        "referrals": list_referrals(),
        "valid_demo_statuses": VALID_DEMO_STATUSES,
        "is_simulated": True,
    }


@app.get("/api/referrals/{referral_id}")
def get_single_referral(referral_id: str):
    record = get_referral(referral_id)
    if record is None:
        raise HTTPException(status_code=404, detail="Referral not found")
    return record


@app.patch("/api/demo/referrals/{referral_id}/status")
def patch_demo_referral_status(referral_id: str, request: ReferralStatusPatchRequest):
    try:
        updated = update_referral_status(referral_id, request.status)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))

    if updated is None:
        raise HTTPException(status_code=404, detail="Referral not found")
    return updated
