from pydantic import BaseModel, Field


class LoginRequest(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=200)


class RegisterRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=200)
    studentId: str | None = None
    student_id: str | None = None
    programme: str | None = "Programme not provided"
    year: str | None = "Year not provided"


class StaffCreateRequest(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=200)
    phone: str = Field(default="", max_length=40)
    department_key: str | None = Field(default=None, max_length=80)
    staff_title: str = Field(default="Student Support Officer", max_length=120)
    role: str = Field(default="STAFF")


class UserProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    phone: str | None = Field(default=None, max_length=40)
    programme: str | None = Field(default=None, max_length=120)
    year: str | None = Field(default=None, max_length=40)
    department: str | None = Field(default=None, max_length=120)
