import secrets
from fastapi import APIRouter, Depends
from pydantic import BaseModel
from app.core.config import ADMIN_LOGIN, ADMIN_PASSWORD
from app.core.exceptions import AppException
from app.core.security import create_access_token, require_admin

router = APIRouter(prefix="/api/auth", tags=["Auth"])


class LoginRequest(BaseModel):
    login: str
    password: str


@router.post("/login")
def login(data: LoginRequest):
    ok_login = secrets.compare_digest(data.login.strip(), ADMIN_LOGIN)
    ok_pass = secrets.compare_digest(data.password, ADMIN_PASSWORD)
    if not (ok_login and ok_pass):
        raise AppException(401, "Неверный логин или пароль")
    return {"access_token": create_access_token(ADMIN_LOGIN), "login": ADMIN_LOGIN}


@router.get("/me")
def check_me(current_admin: str = Depends(require_admin)):
    return {"login": current_admin}