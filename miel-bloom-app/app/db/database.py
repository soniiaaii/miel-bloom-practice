from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker
from app.core.config import DATABASE_URL

# движок для связи с sqlite
# check_same_thread=False нужен, чтобы FastAPI мог работать с одним файлом БД

engine = create_engine(
    DATABASE_URL, connect_args={"check_same_thread": False}
)

# фабрика сессий - через нее потом будут запросы к таблицам
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

# базовый класс - от которого будут наследоваться все модели таблиц
Base = declarative_base()

def get_db():
    """Открывает сессию БД для запроса и обязательно закрывает её после ответа."""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()