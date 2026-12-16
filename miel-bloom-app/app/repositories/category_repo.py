from sqlalchemy.orm import Session
from app.models.category import Category
from app.models.product import Product


def get_all(db: Session) -> list[Category]:
    return db.query(Category).all()


def get_by_id(db: Session, category_id: int) -> Category | None:
    return db.query(Category).filter(Category.id == category_id).first()


def get_by_slug(db: Session, slug: str) -> Category | None:
    return db.query(Category).filter(Category.slug == slug).first()


def count_products(db: Session, category_id: int) -> int:
    return db.query(Product).filter(Product.category_id == category_id).count()


def create(db: Session, slug: str, name: str) -> Category:
    category = Category(slug=slug, name=name)
    db.add(category)
    db.commit()
    db.refresh(category)
    return category


def update(db: Session, category: Category, slug: str, name: str) -> Category:
    category.slug = slug
    category.name = name
    db.commit()
    db.refresh(category)
    return category


def delete(db: Session, category: Category) -> None:
    db.delete(category)
    db.commit()