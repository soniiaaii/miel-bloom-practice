from typing import Literal, Optional
from pydantic import BaseModel, ConfigDict, Field


SizeType = Literal["XXS", "XS", "S", "M", "L", "XL"]


class ProductBase(BaseModel):
    category_id: int = Field(..., gt=0)
    title: str = Field(..., min_length=1, max_length=150)
    size: SizeType
    price: int = Field(..., gt=0)       # Цена строго больше 0
    stock: int = Field(..., ge=0)       # Остаток 0 или больше
    material: Optional[str] = Field(None, max_length=255)
    description: Optional[str] = None
    image_url: Optional[str] = Field(None, max_length=500)
    is_new: bool = False
    occasion: Optional[str] = Field(None, max_length=255)


class ProductCreate(ProductBase):
    pass


class ProductUpdate(ProductBase):
    pass


class ProductOut(ProductBase):
    id: int
    model_config = ConfigDict(from_attributes=True)