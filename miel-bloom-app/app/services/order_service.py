from datetime import datetime
from sqlalchemy.orm import Session
from app.core.exceptions import AppException
from app.models.order import Order
from app.models.order_item import OrderItem
from app.repositories import order_repo, product_repo
from app.schemas.order import OrderCreate, OrderUpdate


def get_orders(
    db: Session,
    status: str | None = None,
    date_from: datetime | None = None,
    date_to: datetime | None = None,
):
    return order_repo.get_all(db, status=status, date_from=date_from, date_to=date_to)


def get_order_by_id(db: Session, order_id: int):
    order = order_repo.get_by_id(db, order_id)
    if not order:
        raise AppException(404, f"Заказ с id={order_id} не найден")
    return order


def create_order(db: Session, data: OrderCreate):
    if not data.items:
        raise AppException(400, "Корзина не может быть пустой")

    total_amount = 0
    order_items = []

    # На этом этапе (базовый CRUD) проверяем наличие товара в БД, но остаток stock ещё не списываем
    for item_data in data.items:
        product = product_repo.get_by_id(db, item_data.product_id)
        if not product:
            raise AppException(404, f"Товар с id={item_data.product_id} не найден")

        total_amount += product.price * item_data.quantity
        order_items.append(
            OrderItem(
                product_id=product.id,
                quantity=item_data.quantity,
                price_at_order=product.price,
            )
        )

    order = Order(
        customer_name=data.customer_name.strip(),
        contact=data.contact.strip(),
        delivery_type=data.delivery_type.strip(),
        city_address=data.city_address,
        note=data.note,
        status="Новый",
        total_amount=total_amount,
    )
    return order_repo.create(db, order, order_items)


def update_order(db: Session, order_id: int, data: OrderUpdate):
    order = get_order_by_id(db, order_id)
    if data.status is not None:
        order.status = data.status
    if data.admin_comment is not None:
        order.admin_comment = data.admin_comment
    return order_repo.update(db, order)


def delete_order(db: Session, order_id: int):
    order = get_order_by_id(db, order_id)
    order_repo.delete(db, order)