from fastapi import APIRouter, Depends, HTTPException

from app.core.dependencies import require_roles
from app.schemas.tickets import SLAPolicyUpdateRequest
from app.services.analytics_service import (
    compute_analytics_summary,
    list_sla_policies,
    update_sla_policy,
)

router = APIRouter(prefix="/api/analytics", tags=["Analytics"])


@router.get("/summary")
@router.get("/overview")
def analytics_summary(_user: dict = Depends(require_roles("STAFF", "ADMIN"))):
    return compute_analytics_summary(_user)


@router.get("/sla-policies")
def get_sla_policies(_user: dict = Depends(require_roles("STAFF", "ADMIN"))):
    return list_sla_policies()


@router.patch("/sla-policies/{priority}")
def patch_sla_policy(
    priority: str,
    payload: SLAPolicyUpdateRequest,
    _admin: dict = Depends(require_roles("ADMIN")),
):
    try:
        return update_sla_policy(
            priority,
            payload.response_hours,
            payload.resolution_hours,
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc))
