from datetime import date, datetime, time
from sqlalchemy import func
from sqlalchemy.orm import Session
from app.models.category import Category
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.product import Product


def get_orders_for_sales_report(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    status: str | None = None,
    delivery_type: str | None = None,
) -> list[Order]:
    query = db.query(Order)
    if date_from is not None:
        query = query.filter(Order.created_at >= datetime.combine(date_from, time.min))
    if date_to is not None:
        query = query.filter(Order.created_at <= datetime.combine(date_to, time.max))
    if status is not None:
        query = query.filter(Order.status == status)
    if delivery_type is not None and delivery_type.strip():
        query = query.filter(Order.delivery_type == delivery_type.strip())
    return query.all()


def get_products_with_categories(
    db: Session,
    category_id: int | None = None,
    stock_level: str = "all",
):
    query = db.query(Product, Category.name).join(Category, Product.category_id == Category.id)
    if category_id is not None:
        query = query.filter(Product.category_id == category_id)
    if stock_level == "low":
        query = query.filter(Product.stock == 1)
    elif stock_level == "out":
        query = query.filter(Product.stock == 0)
    return query.all()


def get_sold_counts_by_product(db: Session) -> dict[int, int]:
    # Считаем проданные штуки только по не отменённым заказам
    rows = (
        db.query(OrderItem.product_id, func.sum(OrderItem.quantity))
        .join(Order, OrderItem.order_id == Order.id)
        .filter(Order.status != "Отменён")
        .group_by(OrderItem.product_id)
        .all()
    )
    return {product_id: int(total_qty) for product_id, total_qty in rows}