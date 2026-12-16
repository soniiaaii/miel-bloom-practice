from sqlalchemy.orm import Session
from app.models.order_item import OrderItem
from app.models.product import Product


def get_all(
    db: Session,
    category_id: int | None = None,
    size: str | None = None,
    in_stock: bool | None = None,
) -> list[Product]:
    query = db.query(Product)
    if category_id is not None:
        query = query.filter(Product.category_id == category_id)
    if size is not None:
        query = query.filter(Product.size == size)
    if in_stock is True:
        query = query.filter(Product.stock > 0)
    elif in_stock is False:
        query = query.filter(Product.stock == 0)
    return query.all()


def get_by_id(db: Session, product_id: int) -> Product | None:
    return db.query(Product).filter(Product.id == product_id).first()


def count_in_orders(db: Session, product_id: int) -> int:
    return db.query(OrderItem).filter(OrderItem.product_id == product_id).count()


def create(db: Session, data: dict) -> Product:
    product = Product(**data)
    db.add(product)
    db.commit()
    db.refresh(product)
    return product


def update(db: Session, product: Product, data: dict) -> Product:
    for key, value in data.items():
        setattr(product, key, value)
    db.commit()
    db.refresh(product)
    return product


def delete(db: Session, product: Product) -> None:
    db.delete(product)
    db.commit()