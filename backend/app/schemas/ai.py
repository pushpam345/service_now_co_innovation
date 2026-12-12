from pydantic import BaseModel, Field


class AIAnalyzeRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)


class AIConcernOutput(BaseModel):
    category: str
    subcategory: str
    priority_recommendation: str
    confidence: float
    recommended_department_key: str
    evidence: list[str]
    requires_human_review: bool


class AIAnalyzeResponse(BaseModel):
    requires_clarification: bool
    clarification_question: str | None = None
    summary: str
    concerns: list[AIConcernOutput]
    urgent_help_required: bool = False
    emergency_resources: dict | None = None
    analysis_mode: str = "llm"
