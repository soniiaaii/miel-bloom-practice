import base64
import hashlib
import hmac
import time
from typing import Optional
from fastapi import Header, Query
from app.core.config import AUTH_SECRET
from app.core.exceptions import AppException


def create_access_token(username: str) -> str:
    """Создаёт подписанный токен на 24 часа."""
    expires_at = int(time.time()) + 86400
    payload = f"{username}:{expires_at}"
    signature = hmac.new(
        AUTH_SECRET.encode("utf-8"),
        payload.encode("utf-8"),
        hashlib.sha256,
    ).hexdigest()
    raw_token = f"{payload}:{signature}"
    return base64.urlsafe_b64encode(raw_token.encode("utf-8")).decode("utf-8")


def verify_token(token: str) -> str:
    """Проверяет подпись и срок действия токена."""
    try:
        decoded = base64.urlsafe_b64decode(token.encode("utf-8")).decode("utf-8")
        username, expires_str, signature = decoded.split(":")
        payload = f"{username}:{expires_str}"
        expected_sig = hmac.new(
            AUTH_SECRET.encode("utf-8"),
            payload.encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()

        if not hmac.compare_digest(signature, expected_sig):
            raise ValueError("Неверная подпись")
        if int(expires_str) < int(time.time()):
            raise ValueError("Срок действия токена истёк")
        return username
    except Exception:
        raise AppException(401, "Сессия истекла или неверный токен. Войдите заново.")


def require_admin(
    authorization: Optional[str] = Header(default=None),
    token: Optional[str] = Query(default=None),
) -> str:
    """Зависимость для защиты маршрутов мастера (проверяет заголовок или ?token= для CSV)."""
    raw_token = None
    if authorization and authorization.startswith("Bearer "):
        raw_token = authorization.removeprefix("Bearer ").strip()
    elif token:
        raw_token = token.strip()

    if not raw_token:
        raise AppException(401, "Требуется авторизация мастера")

    return verify_token(raw_token)