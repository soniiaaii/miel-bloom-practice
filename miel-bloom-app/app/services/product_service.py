from sqlalchemy.orm import Session
from app.core.exceptions import AppException
from app.repositories import category_repo, product_repo
from app.schemas.product import ProductCreate, ProductUpdate


def get_products(
    db: Session,
    category_id: int | None = None,
    size: str | None = None,
    in_stock: bool | None = None,
):
    return product_repo.get_all(db, category_id=category_id, size=size, in_stock=in_stock)


def get_product_by_id(db: Session, product_id: int):
    product = product_repo.get_by_id(db, product_id)
    if not product:
        raise AppException(404, f"Товар с id={product_id} не найден")
    return product


def create_product(db: Session, data: ProductCreate):
    if not category_repo.get_by_id(db, data.category_id):
        raise AppException(404, f"Категория с id={data.category_id} не найдена")
    return product_repo.create(db, data.model_dump())


def update_product(db: Session, product_id: int, data: ProductUpdate):
    product = get_product_by_id(db, product_id)
    if not category_repo.get_by_id(db, data.category_id):
        raise AppException(404, f"Категория с id={data.category_id} не найдена")
    return product_repo.update(db, product, data.model_dump())


def delete_product(db: Session, product_id: int):
    product = get_product_by_id(db, product_id)
    if product_repo.count_in_orders(db, product_id) > 0:
        raise AppException(
            409,
            "Нельзя удалить товар, который присутствует в заказах. Обнулите его остаток.",
        )
    product_repo.delete(db, product)

def quiz_products(
    db: Session,
    occasion: str | None = None,
    category_id: int | None = None,
    min_price: int | None = None,
    max_price: int | None = None,
):
    if min_price is not None and max_price is not None and min_price > max_price:
        raise AppException(400, "Минимальная цена не может быть больше максимальной")
    return product_repo.quiz_filter(
        db,
        occasion=occasion,
        category_id=category_id,
        min_price=min_price,
        max_price=max_price,
    )