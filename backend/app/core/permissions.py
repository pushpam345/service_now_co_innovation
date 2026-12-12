from fastapi import HTTPException, status


def assert_ticket_read_access(ticket_student_id: str, ticket_department_key: str, user: dict) -> None:
    """Enforce role-based read rules across STUDENT, STAFF, and ADMIN."""
    role = user["role"].upper()
    if role == "ADMIN":
        return
    if role == "STUDENT":
        if ticket_student_id != user["id"]:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only view your own tickets.",
            )
        return
    if role == "STAFF":
        if ticket_department_key != user.get("department_key"):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only view tickets assigned to your department.",
            )
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Access denied.",
    )


def assert_ticket_department_staff(ticket_department_key: str, user: dict) -> None:
    """Prevent staff from assigning or modifying tickets outside their department."""
    role = user["role"].upper()
    if role == "ADMIN":
        return
    if role == "STAFF" and ticket_department_key == user.get("department_key"):
        return
    raise HTTPException(
        status_code=status.HTTP_403_FORBIDDEN,
        detail="Cannot modify tickets outside your department.",
    )
