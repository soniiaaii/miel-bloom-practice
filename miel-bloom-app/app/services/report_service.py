import csv
import io
from datetime import date
from sqlalchemy.orm import Session
from app.core.exceptions import AppException
from app.repositories import report_repo


def get_sales_report(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    status: str | None = None,
    delivery_type: str | None = None,
) -> dict:
    if date_from is not None and date_to is not None and date_from > date_to:
        raise AppException(400, "Начальная дата периода не может быть больше конечной")

    orders = report_repo.get_orders_for_sales_report(
        db, date_from=date_from, date_to=date_to, status=status, delivery_type=delivery_type
    )

    orders_count = len(orders)
    total_revenue = sum(order.total_amount for order in orders)
    avg_check = round(total_revenue / orders_count, 2) if orders_count > 0 else 0.0

    # Группируем заказы по способам доставки
    delivery_map: dict[str, dict] = {}
    for order in orders:
        dtype = order.delivery_type
        if dtype not in delivery_map:
            delivery_map[dtype] = {"delivery_type": dtype, "orders_count": 0, "total_amount": 0}
        delivery_map[dtype]["orders_count"] += 1
        delivery_map[dtype]["total_amount"] += order.total_amount

    return {
        "orders_count": orders_count,
        "total_revenue": total_revenue,
        "avg_check": avg_check,
        "by_delivery": list(delivery_map.values()),
    }


def export_sales_csv(
    db: Session,
    date_from: date | None = None,
    date_to: date | None = None,
    status: str | None = None,
    delivery_type: str | None = None,
) -> bytes:
    report = get_sales_report(db, date_from=date_from, date_to=date_to, status=status, delivery_type=delivery_type)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")
    writer.writerow(["Способ доставки", "Количество заказов", "Сумма (руб.)"])
    for row in report["by_delivery"]:
        writer.writerow([row["delivery_type"], row["orders_count"], row["total_amount"]])
    writer.writerow([])
    writer.writerow(["ИТОГО заказов", report["orders_count"]])
    writer.writerow(["Общая выручка (руб.)", report["total_revenue"]])
    writer.writerow(["Средний чек (руб.)", report["avg_check"]])

    # utf-8-sig добавляет BOM, чтобы русский текст в Excel открывался без иероглифов
    return output.getvalue().encode("utf-8-sig")


def get_stock_report(
    db: Session,
    category_id: int | None = None,
    stock_level: str = "all",
) -> dict:
    rows = report_repo.get_products_with_categories(db, category_id=category_id, stock_level=stock_level)
    sold_map = report_repo.get_sold_counts_by_product(db)

    items = []
    total_units = 0
    total_stock_value = 0

    for product, category_name in rows:
        stock_value = product.price * product.stock
        total_units += product.stock
        total_stock_value += stock_value

        items.append(
            {
                "id": product.id,
                "title": product.title,
                "category_name": category_name,
                "stock": product.stock,
                "price": product.price,
                "stock_value": stock_value,
                "sold_count": sold_map.get(product.id, 0),
            }
        )

    return {
        "total_units": total_units,
        "total_stock_value": total_stock_value,
        "items": items,
    }


def export_stock_csv(
    db: Session,
    category_id: int | None = None,
    stock_level: str = "all",
) -> bytes:
    report = get_stock_report(db, category_id=category_id, stock_level=stock_level)

    output = io.StringIO()
    writer = csv.writer(output, delimiter=";")
    writer.writerow(["ID", "Название", "Категория", "Остаток (шт.)", "Цена (руб.)", "Стоимость остатка", "Продано (шт.)"])
    for item in report["items"]:
        writer.writerow([
            item["id"],
            item["title"],
            item["category_name"],
            item["stock"],
            item["price"],
            item["stock_value"],
            item["sold_count"],
        ])
    writer.writerow([])
    writer.writerow(["Всего единиц в наличии", report["total_units"]])
    writer.writerow(["Общая стоимость остатков (руб.)", report["total_stock_value"]])

    return output.getvalue().encode("utf-8-sig")