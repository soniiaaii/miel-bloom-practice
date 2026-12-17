from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.responses import FileResponse
from sqlalchemy import text

from app.core.config import APP_TITLE
from app.core.exceptions import register_exception_handlers
from app.db.database import engine
from app.routers import categories, orders, products, reports


@asynccontextmanager
async def lifespan(app: FastAPI):
    with engine.connect() as connection:
        connection.execute(text("SELECT 1"))
    print("Подключение к базе данных SQLite установлено")
    yield


app = FastAPI(title=APP_TITLE, lifespan=lifespan)

# Подключаем единый формат ошибок
register_exception_handlers(app)

# Подключаем CRUD-маршруты
app.include_router(categories.router)
app.include_router(products.router)
app.include_router(orders.router)
app.include_router(reports.router)


@app.get("/")
def index():
    return FileResponse("frontend/index.html")