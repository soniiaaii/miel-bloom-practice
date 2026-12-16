from datetime import datetime
from sqlalchemy.orm import Session
from app.models.order import Order
from app.models.order_item import OrderItem


def get_all(
    db: Session,
    status: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
) -> list[Order]:
    query = db.query(Order)
    if status is not None:
        query = query.filter(Order.status == status)
    if date_from is not None:
        query = query.filter(Order.created_at >= date_from)
    if date_to is not None:
        query = query.filter(Order.created_at <= date_to)
    return query.order_by(Order.id.desc()).all()


def get_by_id(db: Session, order_id: int) -> Order | None:
    return db.query(Order).filter(Order.id == order_id).first()


def create(db: Session, order: Order, items: list[OrderItem]) -> Order:
    db.add(order)
    db.flush()  # Получаем order.id до сохранения позиций
    for item in items:
        item.order_id = order.id
        db.add(item)
    db.commit()
    db.refresh(order)
    return order


def update(db: Session, order: Order) -> Order:
    db.commit()
    db.refresh(order)
    return order


def delete(db: Session, order: Order) -> None:
    db.delete(order)
    db.commit()