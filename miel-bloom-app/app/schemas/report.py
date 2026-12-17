from pydantic import BaseModel


class DeliveryStatOut(BaseModel):
    delivery_type: str
    orders_count: int
    total_amount: int


class SalesReportOut(BaseModel):
    orders_count: int
    total_revenue: int
    avg_check: float
    by_delivery: list[DeliveryStatOut]


class StockItemOut(BaseModel):
    id: int
    title: str
    category_name: str
    stock: int
    price: int
    stock_value: int
    sold_count: int


class StockReportOut(BaseModel):
    total_units: int
    total_stock_value: int
    items: list[StockItemOut]