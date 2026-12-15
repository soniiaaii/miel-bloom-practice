from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.responses import FileResponse
from sqlalchemy import text

from app.core.config import APP_TITLE
from app.db.database import engine

@asynccontextmanager
async def lifespan(app: FastAPI):
    # при старте проверяем, что бд отвечает
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    print("Подключение к БД SQLite установлено")
    yield

# создаем пустой сервер FastApi
app = FastAPI(title=APP_TITLE, lifespan=lifespan)

@app.get("/")
def index():
    return FileResponse("frontend/index.html")