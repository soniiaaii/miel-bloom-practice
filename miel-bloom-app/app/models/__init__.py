# все модели в одном месте, чтобы Alembic видел их при создании миграций
from app.models.category import Category
from app.models.product import Product
from app.models.order import Order
from app.models.order_item import OrderItem