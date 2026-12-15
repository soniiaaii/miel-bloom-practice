from sqlalchemy import Boolean, CheckConstraint, Column, ForeignKey, Integer, String, Text
from sqlalchemy.orm import relationship

from app.db.database import Base


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, autoincrement=True)
    category_id = Column(Integer, ForeignKey("categories.id"), nullable=False)
    title = Column(String(150), nullable=False)
    size = Column(String(10), nullable=False)
    price = Column(Integer, nullable=False)
    stock = Column(Integer, nullable=False, default=0)
    material = Column(String(255), nullable=True)
    description = Column(Text, nullable=True)
    image_url = Column(String(500), nullable=True)
    is_new = Column(Boolean, nullable=False, default=False)
    occasion = Column(String(255), nullable=True)

    # ограничения из словаря данных: цена > 0, остаток >= 0
    __table_args__ = (
        CheckConstraint("price > 0", name="check_product_price_positive"),
        CheckConstraint("stock >= 0", name="check_product_stock_non_negative"),
    )

    # связи с категорией и позициями заказов
    category = relationship("Category", back_populates="products")
    order_items = relationship("OrderItem", back_populates="product")