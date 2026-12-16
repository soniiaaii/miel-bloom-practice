from datetime import datetime
from typing import List, Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


OrderStatusType = Literal["Новый", "Подтверждён", "Отправлен", "Выполнен", "Отменён"]


class OrderItemCreate(BaseModel):
    product_id: int = Field(..., gt=0)
    quantity: int = Field(..., gt=0)


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    quantity: int
    price_at_order: int
    model_config = ConfigDict(from_attributes=True)


class OrderCreate(BaseModel):
    customer_name: str = Field(..., min_length=1, max_length=100)
    contact: str = Field(..., min_length=1, max_length=100)
    delivery_type: str = Field(..., min_length=1, max_length=50)
    city_address: Optional[str] = Field(None, max_length=255)
    note: Optional[str] = None
    items: List[OrderItemCreate] = Field(default_factory=list)


class OrderUpdate(BaseModel):
    status: Optional[OrderStatusType] = None
    admin_comment: Optional[str] = None


class OrderOut(BaseModel):
    id: int
    customer_name: str
    contact: str
    delivery_type: str
    city_address: Optional[str] = None
    note: Optional[str] = None
    admin_comment: Optional[str] = None
    status: str
    total_amount: int
    created_at: datetime
    model_config = ConfigDict(from_attributes=True)


class OrderDetailOut(OrderOut):
    items: List[OrderItemOut] = []