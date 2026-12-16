from app.db.database import SessionLocal
from app.models.category import Category
from app.models.order import Order
from app.models.order_item import OrderItem
from app.models.product import Product


def seed_database():
    db = SessionLocal()
    try:
        # Очищаем таблицы в обратном порядке (чтобы скрипт можно было запускать повторно)
        db.query(OrderItem).delete()
        db.query(Order).delete()
        db.query(Product).delete()
        db.query(Category).delete()
        db.commit()

        # 1. Категории (одна пустая 'sets' специально для проверки удаления!)
        cat_kashpo = Category(slug="kashpo", name="В кашпо и декоре")
        cat_boxes = Category(slug="boxes", name="Шляпные коробки и корзины")
        cat_stab = Category(slug="stabilized", name="Стабилизированные цветы")
        cat_sets = Category(slug="sets", name="Наборы и праздники")
        db.add_all([cat_kashpo, cat_boxes, cat_stab, cat_sets])
        db.flush()

        # 2. Товары
        p1 = Product(
            category_id=cat_boxes.id,
            title="Букет пионовидных роз «Maison des Fleurs»",
            size="M",
            price=1850,
            stock=3,
            material="Мыльные пионовидные розы, гипсофила, коробка",
            description="Романтичная классика в нежных розово-кремовых оттенках с тонким цветочным ароматом. Готовый букет, которому не нужна ваза.",
            image_url="/static/img/bouquet1.jpg",
            is_new=True,
            occasion="mom,woman",
        )
        p2 = Product(
            category_id=cat_kashpo.id,
            title="Кашпо-домик с ромашками и герберами",
            size="S",
            price=850,
            stock=2,
            material="Мыльные цветы, гипсовое кашпо-домик",
            description="Тёплый солнечный домик, который приносит весну в любую комнату. Идеальный подарок на новоселье, день рождения или просто для настроения.",
            image_url="/static/img/bouquet2.jpg",
            is_new=False,
            occasion="colleague,friend",
        )
        p3 = Product(
            category_id=cat_stab.id,
            title="Уютный мыльный букет в декоративной лейке",
            size="XS",
            price=700,
            stock=1,
            material="Металлическая мини-лейка (терракота/крем), мыльные цветы",
            description="Милый недорогой комплимент с характером. В наличии 2 оттенка кашпо: теплый терракотовый и нежный кремовый.",
            image_url="/static/img/bouquet3.jpg",
            is_new=True,
            occasion="woman,mom",
        )
        p4 = Product(
            category_id=cat_boxes.id,
            title="Подарочный набор «Дед Мороз и Снегурочка» / «Снеговик»",
            size="XXS",
            price=400,
            stock=0,
            material="Фигурное ароматное мыло ручной работы, коробка с лентой",
            description="Идеальный бюджетный комплимент коллегам, воспитателям, соседям или детям. При покупке нескольких наборов — уточните наличие нужных фигурок!",
            image_url="/static/img/bouquet4.jpg",
            is_new=False,
            occasion="friend",
        )
        db.add_all([p1, p2, p3, p4])
        db.flush()

        # 3. Заказы и позиции (p4 в заказах нет — его можно тестировать на DELETE 204!)
        order1 = Order(
            customer_name="Анна Петрова",
            contact="@anna_p",
            delivery_type="Самовывоз",
            city_address="Стерлитамак, р-н Сода",
            note="Открытка: С днём рождения!",
            status="Новый",
            total_amount=3050,
        )
        order2 = Order(
            customer_name="Иван Смирнов",
            contact="+79991234567",
            delivery_type="СДЭК",
            city_address="Уфа, ул. Ленина 10",
            status="Отменён",
            total_amount=2900,
        )
        db.add_all([order1, order2])
        db.flush()

        items = [
            OrderItem(order_id=order1.id, product_id=p1.id, quantity=1, price_at_order=p1.price),
            OrderItem(order_id=order1.id, product_id=p2.id, quantity=1, price_at_order=p2.price),
            OrderItem(order_id=order2.id, product_id=p3.id, quantity=1, price_at_order=p3.price),
        ]
        db.add_all(items)
        db.commit()

        print("База успешно заполнена: 4 категории, 4 товара, 2 заказа, 3 позиции.")
    finally:
        db.close()


if __name__ == "__main__":
    seed_database()