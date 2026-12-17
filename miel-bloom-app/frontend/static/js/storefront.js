// Защита от XSS (НФТ-5): экранируем любые строки с сервера перед вставкой в HTML
function escapeHtml(str) {
    return String(str ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function formatPrice(num) {
    return Number(num || 0).toLocaleString("ru-RU") + " ₽";
}

function fallbackHtml(title) {
    return `
        <div class="img-fallback">
            <svg width="38" height="38" viewBox="0 0 24 24" fill="none" stroke="#B96B74" stroke-width="1.5">
                <circle cx="12" cy="12" r="9"></circle>
                <path d="M12 8v8M8 12h8"></path>
            </svg>
            <span>${escapeHtml(title || "Miel & Bloom")}</span>
        </div>
    `;
}

// Если локальной картинки нет, показываем красивую пастельную заглушку
window.onImgError = function (img) {
    const title = img.dataset.title || "Композиция Miel & Bloom";
    img.parentElement.innerHTML = fallbackHtml(title);
};

// Состояние витрины
let categories = [];
let categoryMap = {};
let products = [];
let activeCategory = "all";
let activeSize = "all";
let inStockOnly = true;
let modalProductId = null;

const quizState = { occasion: "all", category_id: "all", budget: "all" };
let cart = JSON.parse(localStorage.getItem("mb_cart") || "[]");

function showToast(msg) {
    const el = document.getElementById("toastMsg");
    el.textContent = msg;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2600);
}

function saveCart() {
    localStorage.setItem("mb_cart", JSON.stringify(cart));
    const count = cart.reduce((sum, item) => sum + item.quantity, 0);
    document.getElementById("cartCount").textContent = count;
}

// 1. Загрузка категорий из API
async function loadCategories() {
    const res = await fetch("/api/categories");
    categories = await res.json();
    categoryMap = {};
    categories.forEach(c => { categoryMap[c.id] = c.name; });

    // Кнопки категорий в основном каталоге
    const bar = document.getElementById("categoryFilterBar");
    bar.innerHTML = `<button class="filter-tab active" data-cat="all" type="button">Все работы</button>` +
        categories.map(c => `<button class="filter-tab" data-cat="${c.id}" type="button">${escapeHtml(c.name)}</button>`).join("");

    // Кнопки категорий в квизе
    const quizBar = document.getElementById("quizCategoryOptions");
    quizBar.innerHTML = `<button class="quiz-opt active" data-val="all" type="button">Любая</button>` +
        categories.map(c => `<button class="quiz-opt" data-val="${c.id}" type="button">${escapeHtml(c.name)}</button>`).join("");
}

// 2. Загрузка товаров из API с учётом фильтров
async function loadProducts() {
    const params = new URLSearchParams();
    if (activeCategory !== "all") params.set("category_id", activeCategory);
    if (activeSize !== "all") params.set("size", activeSize);
    if (inStockOnly) params.set("in_stock", "true");

    const res = await fetch(`/api/products?${params.toString()}`);
    products = await res.json();
    renderCatalog();
    updateHeroFeatured();
}

function updateHeroFeatured() {
    const heroItem = products.find(p => p.stock > 0) || products[0];
    if (!heroItem) return;

    const wrap = document.getElementById("heroImgWrap");
    if (heroItem.image_url) {
        wrap.innerHTML = `<img src="${escapeHtml(heroItem.image_url)}" data-title="${escapeHtml(heroItem.title)}" onerror="onImgError(this)" alt="${escapeHtml(heroItem.title)}">`;
    } else {
        wrap.innerHTML = fallbackHtml(heroItem.title);
    }
    document.getElementById("heroMeta").textContent =
        (heroItem.stock > 0 ? `В наличии (${heroItem.stock} шт.)` : "Витрина") + ` · Размер ${heroItem.size}`;
    document.getElementById("heroTitle").textContent = `${heroItem.title} · ${formatPrice(heroItem.price)}`;
    document.getElementById("heroFeaturedCard").onclick = () => openModal(heroItem.id);
}

function createCardHtml(item) {
    const catName = categoryMap[item.category_id] || "Композиция";
    const inCart = cart.find(c => c.product_id === item.id)?.quantity || 0;

    let stockLabel = "Нет в наличии";
    if (item.stock === 1) stockLabel = "В наличии · 1 шт.";
    else if (item.stock > 1) stockLabel = `В наличии · ${item.stock} шт.`;

    let btnText = "+ В корзину";
    let btnClass = "btn-add";
    let disabled = false;

    if (item.stock <= 0) {
        btnText = "Нет в наличии";
        btnClass = "btn-add disabled-btn";
        disabled = true;
    } else if (inCart >= item.stock) {
        btnText = `✓ В корзине (${inCart}/${item.stock})`;
        btnClass = "btn-add added";
        disabled = true;
    } else if (inCart > 0) {
        btnText = `✓ В корзине (${inCart}) +1`;
        btnClass = "btn-add added";
    }

    const mediaHtml = item.image_url
        ? `<img src="${escapeHtml(item.image_url)}" data-title="${escapeHtml(item.title)}" onerror="onImgError(this)" alt="${escapeHtml(item.title)}">`
        : fallbackHtml(item.title);

    return `
        <article class="product-card">
            <div class="product-media" data-preview="${item.id}">
                ${mediaHtml}
                <div class="media-badges">
                    <span class="pill-status ${item.stock > 0 ? "" : "sold"}">${stockLabel}</span>
                    ${item.is_new && item.stock > 0 ? '<span class="pill-new">Новинка</span>' : ''}
                </div>
            </div>
            <div class="product-body">
                <div class="product-meta">
                    <span>${escapeHtml(catName)}</span>
                    <span class="size-tag">Размер ${escapeHtml(item.size)}</span>
                </div>
                <h3 class="product-title" data-preview="${item.id}">${escapeHtml(item.title)}</h3>
                <p class="product-desc">${escapeHtml(item.description || "")}</p>
                <div class="product-material">${escapeHtml(item.material || "")}</div>
                <div class="product-footer">
                    <div>
                        <span class="product-price">${formatPrice(item.price)}</span>
                        <span class="price-note">с упаковкой и открыткой</span>
                    </div>
                    <button class="${btnClass}" data-add="${item.id}" type="button" ${disabled ? "disabled" : ""}>${btnText}</button>
                </div>
            </div>
        </article>
    `;
}

function renderCatalog() {
    const grid = document.getElementById("catalogGrid");
    if (!products.length) {
        grid.innerHTML = `<p style="color:var(--muted); grid-column:1/-1;">По выбранным фильтрам композиций пока нет.</p>`;
        return;
    }
    grid.innerHTML = products.map(createCardHtml).join("");
}

// 3. Квиз через API /api/products/quiz
async function loadQuiz() {
    const params = new URLSearchParams();
    if (quizState.occasion !== "all") params.set("occasion", quizState.occasion);
    if (quizState.category_id !== "all") params.set("category_id", quizState.category_id);
    if (quizState.budget === "low") params.set("max_price", "900");
    if (quizState.budget === "mid") { params.set("min_price", "900"); params.set("max_price", "1400"); }
    if (quizState.budget === "high") params.set("min_price", "1500");

    const res = await fetch(`/api/products/quiz?${params.toString()}`);
    const matched = await res.json();
    const grid = document.getElementById("quizGrid");
    const summary = document.getElementById("quizSummary");

    if (!matched.length) {
        summary.textContent = "Точного совпадения нет — попробуйте изменить бюджет или категорию:";
        grid.innerHTML = `<p style="color:var(--muted);">Подходящие работы в наличии не найдены.</p>`;
        return;
    }
    summary.textContent = `Подобрали для вас (${matched.length} варианта):`;
    grid.innerHTML = matched.slice(0, 3).map(createCardHtml).join("");
}

// 4. Модальное окно товара
async function openModal(id) {
    const res = await fetch(`/api/products/${id}`);
    if (!res.ok) return;
    const item = await res.json();
    modalProductId = item.id;

    document.getElementById("modalImgWrap").innerHTML = item.image_url
        ? `<img src="${escapeHtml(item.image_url)}" data-title="${escapeHtml(item.title)}" onerror="onImgError(this)" alt="${escapeHtml(item.title)}">`
        : fallbackHtml(item.title);
    document.getElementById("modalMeta").textContent = `${categoryMap[item.category_id] || ""} · Размер ${item.size} · В наличии: ${item.stock} шт.`;
    document.getElementById("modalTitle").textContent = item.title;
    document.getElementById("modalDesc").textContent = item.description || "Композиция ручной работы";
    document.getElementById("modalMaterial").textContent = item.material || "";
    document.getElementById("modalPrice").textContent = formatPrice(item.price);

    const addBtn = document.getElementById("modalAddBtn");
    addBtn.disabled = item.stock <= 0;
    addBtn.textContent = item.stock <= 0 ? "Нет в наличии" : "+ В корзину";
    document.getElementById("previewModal").classList.add("open");
}

// 5. Корзина и отправка заказа (POST /api/orders)
function addToCart(productId) {
    const product = products.find(p => p.id === productId);
    if (!product || product.stock <= 0) return;

    const existing = cart.find(c => c.product_id === productId);
    if (existing) {
        if (existing.quantity >= product.stock) {
            return showToast(`Больше нет в наличии (макс. ${product.stock} шт.)`);
        }
        existing.quantity += 1;
    } else {
        cart.push({
            product_id: product.id,
            title: product.title,
            price: product.price,
            stock: product.stock,
            quantity: 1,
        });
    }
    saveCart();
    renderCatalog();
    loadQuiz();
    showToast("Добавлено в корзину");
}

function renderCart() {
    const list = document.getElementById("cartItemsList");
    const form = document.getElementById("orderForm");
    const statusBox = document.getElementById("cartStatusMessage");

    if (!cart.length) {
        list.innerHTML = `<p style="color:var(--muted); padding:20px 0;">Корзина пуста. Выберите композицию на витрине!</p>`;
        form.style.display = "none";
        return;
    }

    statusBox.innerHTML = "";
    let total = 0;
    list.innerHTML = cart.map((item, idx) => {
        total += item.price * item.quantity;
        return `
            <div class="cart-item">
                <div>
                    <strong style="display:block;">${escapeHtml(item.title)}</strong>
                    <span style="font-size:13px; color:var(--muted);">${formatPrice(item.price)}</span>
                </div>
                <div class="qty-controls">
                    <button class="qty-btn" data-qty="${idx}" data-delta="-1" type="button">−</button>
                    <strong>${item.quantity}</strong>
                    <button class="qty-btn" data-qty="${idx}" data-delta="1" type="button">+</button>
                </div>
            </div>
        `;
    }).join("");

    document.getElementById("cartTotalPrice").textContent = formatPrice(total);
    form.style.display = "flex";
}

// Обработчики событий
document.getElementById("categoryFilterBar").addEventListener("click", e => {
    const btn = e.target.closest(".filter-tab");
    if (!btn) return;
    document.querySelectorAll(".filter-tab").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeCategory = btn.dataset.cat;
    loadProducts();
});

document.getElementById("sizeFilterBar").addEventListener("click", e => {
    const btn = e.target.closest(".size-pill-btn");
    if (!btn) return;
    document.querySelectorAll(".size-pill-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    activeSize = btn.dataset.size;
    loadProducts();
});

document.getElementById("inStockOnly").addEventListener("change", e => {
    inStockOnly = e.target.checked;
    loadProducts();
});

document.getElementById("quiz").addEventListener("click", e => {
    const btn = e.target.closest(".quiz-opt");
    if (!btn) return;
    const group = btn.closest(".quiz-options");
    group.querySelectorAll(".quiz-opt").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    quizState[group.dataset.quiz] = btn.dataset.val;
    loadQuiz();
});

document.body.addEventListener("click", e => {
    const addBtn = e.target.closest("[data-add]");
    if (addBtn && !addBtn.disabled) {
        addToCart(Number(addBtn.dataset.add));
        return;
    }
    const previewEl = e.target.closest("[data-preview]");
    if (previewEl) {
        openModal(Number(previewEl.dataset.preview));
    }
});

document.getElementById("modalAddBtn").addEventListener("click", () => {
    if (modalProductId) addToCart(modalProductId);
    document.getElementById("previewModal").classList.remove("open");
});

document.getElementById("closeModalBtn").addEventListener("click", () => {
    document.getElementById("previewModal").classList.remove("open");
});

document.getElementById("openCartBtn").addEventListener("click", () => {
    renderCart();
    document.getElementById("cartDrawer").classList.add("open");
});

document.getElementById("closeCartBtn").addEventListener("click", () => {
    document.getElementById("cartDrawer").classList.remove("open");
});

document.getElementById("cartItemsList").addEventListener("click", e => {
    const btn = e.target.closest("[data-qty]");
    if (!btn) return;
    const idx = Number(btn.dataset.qty);
    const delta = Number(btn.dataset.delta);
    const entry = cart[idx];
    if (!entry) return;

    if (delta > 0 && entry.quantity >= entry.stock) {
        return showToast(`Максимум в наличии: ${entry.stock} шт.`);
    }
    entry.quantity += delta;
    if (entry.quantity <= 0) cart.splice(idx, 1);
    saveCart();
    renderCart();
    renderCatalog();
});

document.getElementById("deliveryType").addEventListener("change", e => {
    const needsCity = ["Яндекс Доставка", "СДЭК", "Безопасная сделка"].includes(e.target.value);
    document.getElementById("cityWrap").style.display = needsCity ? "block" : "none";
});

document.getElementById("orderForm").addEventListener("submit", async e => {
    e.preventDefault();
    const statusBox = document.getElementById("cartStatusMessage");
    const btn = document.getElementById("submitOrderBtn");
    btn.disabled = true;

    const payload = {
        customer_name: document.getElementById("custName").value.trim(),
        contact: document.getElementById("custContact").value.trim(),
        delivery_type: document.getElementById("deliveryType").value,
        city_address: document.getElementById("custCity").value.trim() || null,
        note: document.getElementById("custNote").value.trim() || null,
        items: cart.map(c => ({ product_id: c.product_id, quantity: c.quantity })),
    };

    try {
        const res = await fetch("/api/orders", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
        });
        const data = await res.json();

        if (!res.ok) {
            statusBox.innerHTML = `<div class="alert-box alert-error">${escapeHtml(data.detail || "Ошибка оформления заказа")}</div>`;
            return;
        }

        // Успех: очищаем корзину и обновляем остатки на витрине
        cart = [];
        saveCart();
        document.getElementById("orderForm").reset();
        document.getElementById("orderForm").style.display = "none";
        document.getElementById("cartItemsList").innerHTML = "";
        statusBox.innerHTML = `
            <div class="alert-box alert-success">
                <strong>Заказ №${data.id} успешно оформлен!</strong><br>
                Сумма: ${formatPrice(data.total_amount)} · Статус: ${escapeHtml(data.status)}.<br>
                Остаток букетов на витрине уже обновлён.
            </div>
        `;
        await loadProducts();
        await loadQuiz();
    } finally {
        btn.disabled = false;
    }
});

// Старт приложения
(async function init() {
    saveCart();
    await loadCategories();
    await loadProducts();
    await loadQuiz();
})();