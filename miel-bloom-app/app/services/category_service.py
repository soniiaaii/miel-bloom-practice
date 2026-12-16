from sqlalchemy.orm import Session
from app.core.exceptions import AppException
from app.repositories import category_repo
from app.schemas.category import CategoryCreate, CategoryUpdate


def get_categories(db: Session):
    return category_repo.get_all(db)


def create_category(db: Session, data: CategoryCreate):
    slug = data.slug.strip()
    name = data.name.strip()
    if not slug or not name:
        raise AppException(422, "Название и код категории не могут быть пустыми")

    if category_repo.get_by_slug(db, slug):
        raise AppException(409, f"Категория с кодом '{slug}' уже существует")

    return category_repo.create(db, slug=slug, name=name)


def update_category(db: Session, category_id: int, data: CategoryUpdate):
    category = category_repo.get_by_id(db, category_id)
    if not category:
        raise AppException(404, f"Категория с id={category_id} не найдена")

    slug = data.slug.strip()
    name = data.name.strip()
    if not slug or not name:
        raise AppException(422, "Название и код категории не могут быть пустыми")

    existing = category_repo.get_by_slug(db, slug)
    if existing and existing.id != category_id:
        raise AppException(409, f"Категория с кодом '{slug}' уже существует")

    return category_repo.update(db, category, slug=slug, name=name)


def delete_category(db: Session, category_id: int):
    category = category_repo.get_by_id(db, category_id)
    if not category:
        raise AppException(404, f"Категория с id={category_id} не найдена")

    if category_repo.count_products(db, category_id) > 0:
        raise AppException(409, "Нельзя удалить категорию: в ней есть товары")

    category_repo.delete(db, category)