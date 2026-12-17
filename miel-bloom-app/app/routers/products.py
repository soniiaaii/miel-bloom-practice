from typing import Optional
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.schemas.product import ProductCreate, ProductOut, ProductUpdate, SizeType
from app.services import product_service
from app.core.security import require_admin

router = APIRouter(prefix="/api/products", tags=["Products"])


@router.get("", response_model=list[ProductOut])
def list_products(
    category_id: Optional[int] = None,
    size: Optional[SizeType] = None,
    in_stock: Optional[bool] = None,
    db: Session = Depends(get_db),
):
    return product_service.get_products(db, category_id=category_id, size=size, in_stock=in_stock)

@router.get("/quiz", response_model=list[ProductOut])
def quiz_products(
    occasion: Optional[str] = None,
    category_id: Optional[int] = None,
    min_price: Optional[int] = None,
    max_price: Optional[int] = None,
    db: Session = Depends(get_db),
):
    return product_service.quiz_products(
        db,
        occasion=occasion,
        category_id=category_id,
        min_price=min_price,
        max_price=max_price,
    )


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db)):
    return product_service.get_product_by_id(db, product_id)


@router.post("", response_model=ProductOut, status_code=201)
def create_product(data: ProductCreate, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    return product_service.create_product(db, data)


@router.put("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, data: ProductUpdate, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    return product_service.update_product(db, product_id, data)


@router.delete("/{product_id}", status_code=204)
def delete_product(product_id: int, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    product_service.delete_product(db, product_id)
    return Response(status_code=204)