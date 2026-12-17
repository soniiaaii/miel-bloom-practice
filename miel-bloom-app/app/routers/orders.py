from datetime import datetime
from typing import Optional
from fastapi import APIRouter, Depends, Response
from sqlalchemy.orm import Session
from app.db.database import get_db
from app.schemas.order import OrderCreate, OrderDetailOut, OrderOut, OrderStatusType, OrderUpdate
from app.services import order_service
from app.core.security import require_admin

router = APIRouter(prefix="/api/orders", tags=["Orders"])


@router.post("", response_model=OrderDetailOut, status_code=201)
def create_order(data: OrderCreate, db: Session = Depends(get_db)):
    return order_service.create_order(db, data)


@router.get("", response_model=list[OrderOut])
def list_orders(
    status: Optional[OrderStatusType] = None,
    date_from: Optional[datetime] = None,
    date_to: Optional[datetime] = None,
    db: Session = Depends(get_db),
    _: str = Depends(require_admin)
):
    return order_service.get_orders(db, status=status, date_from=date_from, date_to=date_to)


@router.get("/{order_id}", response_model=OrderDetailOut)
def get_order(order_id: int, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    return order_service.get_order_by_id(db, order_id)


@router.patch("/{order_id}", response_model=OrderOut)
def update_order(order_id: int, data: OrderUpdate, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    return order_service.update_order(db, order_id, data)


@router.delete("/{order_id}", status_code=204)
def delete_order(order_id: int, db: Session = Depends(get_db), _: str = Depends(require_admin)):
    order_service.delete_order(db, order_id)
    return Response(status_code=204)