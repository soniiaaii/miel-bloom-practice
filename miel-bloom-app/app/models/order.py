from datetime import datetime
from sqlalchemy import Column, DateTime, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, autoincrement=True)
    customer_name = Column(String(100), nullable=False)
    contact = Column(String(100), nullable=False)
    delivery_type = Column(String(50), nullable=False)
    city_address = Column(String(255), nullable=True)
    note = Column(Text, nullable=True)
    admin_comment = Column(Text, nullable=True)
    status = Column(String(30), nullable=False, default="Новый")
    total_amount = Column(Integer, nullable=False)
    created_at = Column(DateTime, nullable=False, default=datetime.utcnow)

    # связь 1:N один заказ включает позиции заказа
    items = relationship("OrderItem", back_populates="order", cascade="all, delete-orphan")