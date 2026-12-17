const TOKEN_KEY = "mb_admin_token";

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

function setStatus(id, type, text) {
    const el = document.getElementById(id);
    el.className = "status-box " + (type ? "status-" + type : "");
    el.textContent = text;
}

function getToken() {
    return localStorage.getItem(TOKEN_KEY) || "";
}

function showLoginScreen(message = "") {
    localStorage.removeItem(TOKEN_KEY);
    document.getElementById("authCard").style.display = "block";
    document.getElementById("adminPanel").style.display = "none";
    document.getElementById("logoutBtn").style.display = "none";
    if (message) setStatus("authStatus", "err", message);
}

function showAdminPanel() {
    document.getElementById("authCard").style.display = "none";
    document.getElementById("adminPanel").style.display = "block";
    document.getElementById("logoutBtn").style.display = "inline-flex";
}

// Единая обёртка над fetch: сама подставляет токен мастера в заголовок
async function apiFetch(url, options = {}) {
    const headers = { ...(options.headers || {}) };
    const token = getToken();
    if (token) headers["Authorization"] = `Bearer ${token}`;

    const res = await fetch(url, { ...options, headers });
    if (res.status === 401 && !url.includes("/api/auth/login")) {
        showLoginScreen("Сессия истекла, войдите заново.");
        throw new Error("Unauthorized");
    }
    return res;
}

let categories = [];
let categoryMap = {};
let products = [];
let editingProductId = null;

// --- Вход и выход ---
document.getElementById("loginForm").addEventListener("submit", async e => {
    e.preventDefault();
    setStatus("authStatus", "", "");
    const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            login: document.getElementById("loginInput").value.trim(),
            password: document.getElementById("passwordInput").value,
        }),
    });
    const data = await res.json();
    if (!res.ok) return setStatus("authStatus", "err", data.detail || "Ошибка входа");

    localStorage.setItem(TOKEN_KEY, data.access_token);
    document.getElementById("loginForm").reset();
    showAdminPanel();
    await loadCategories();
    await loadProducts();
});

document.getElementById("logoutBtn").addEventListener("click", () => {
    showLoginScreen();
});

// --- Переключение вкладок ---
document.querySelectorAll(".tab-btn").forEach(btn => {
    btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-section").forEach(s => s.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(btn.dataset.tab).classList.add("active");

        if (btn.dataset.tab === "ordersTab") loadOrders();
        if (btn.dataset.tab === "reportsTab") {
            buildSalesReport();
            buildStockReport();
        }
    });
});

// ================= 1. КАТЕГОРИИ =================
async function loadCategories() {
    const res = await apiFetch("/api/categories");
    categories = await res.json();
    categoryMap = {};
    categories.forEach(c => { categoryMap[c.id] = c.name; });

    const opts = categories.map(c => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join("");
    document.getElementById("newCategory").innerHTML = opts;
    document.getElementById("editCategory").innerHTML = opts;
    document.getElementById("stockReportCategory").innerHTML = `<option value="">Все категории</option>` + opts;

    document.getElementById("categoriesTableBody").innerHTML = categories.map(c => `
        <tr>
            <td>${c.id}</td>
            <td><input type="text" value="${escapeHtml(c.slug)}" data-cat-slug="${c.id}" style="max-width:160px;"></td>
            <td><input type="text" value="${escapeHtml(c.name)}" data-cat-name="${c.id}"></td>
            <td style="white-space:nowrap;">
                <button class="btn btn-edit" data-save-cat="${c.id}" type="button">Сохранить</button>
                <button class="btn btn-danger" data-del-cat="${c.id}" type="button">Удалить</button>
            </td>
        </tr>
    `).join("");
}

document.getElementById("createCategoryForm").addEventListener("submit", async e => {
    e.preventDefault();
    const res = await apiFetch("/api/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: document.getElementById("catName").value.trim(),
            slug: document.getElementById("catSlug").value.trim(),
        }),
    });
    const data = await res.json();
    if (!res.ok) return setStatus("categoryStatus", "err", data.detail || "Ошибка создания");
    document.getElementById("createCategoryForm").reset();
    setStatus("categoryStatus", "ok", `Категория «${data.name}» добавлена!`);
    await loadCategories();
});

document.getElementById("categoriesTableBody").addEventListener("click", async e => {
    const saveId = e.target.dataset.saveCat;
    const delId = e.target.dataset.delCat;

    if (saveId) {
        const slug = document.querySelector(`[data-cat-slug="${saveId}"]`).value.trim();
        const name = document.querySelector(`[data-cat-name="${saveId}"]`).value.trim();
        const res = await apiFetch(`/api/categories/${saveId}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug, name }),
        });
        const data = await res.json();
        if (!res.ok) return setStatus("categoryStatus", "err", data.detail || "Ошибка обновления");
        setStatus("categoryStatus", "ok", "Категория обновлена!");
        await loadCategories();
        await loadProducts();
    }

    if (delId) {
        if (!confirm("Удалить эту категорию?")) return;
        const res = await apiFetch(`/api/categories/${delId}`, { method: "DELETE" });
        if (!res.ok) {
            const data = await res.json();
            return setStatus("categoryStatus", "err", data.detail || "Нельзя удалить категорию");
        }
        setStatus("categoryStatus", "ok", "Категория удалена.");
        await loadCategories();
    }
});

// ================= 2. ТОВАРЫ И ОСТАТКИ =================
async function loadProducts() {
    const res = await apiFetch("/api/products");
    products = await res.json();
    document.getElementById("itemsCount").textContent = products.length;

    document.getElementById("itemsList").innerHTML = products.map(item => {
        const badgeCls = item.stock > 0 ? "in-stock" : "out-stock";
        const badgeText = item.stock === 0 ? "Закончился (0)" : `${item.stock} шт.`;
        return `
            <div class="item-row">
                <img class="item-thumb" src="${escapeHtml(item.image_url || '')}" alt="" onerror="this.style.opacity='0.25'">
                <div>
                    <strong>${escapeHtml(item.title)}</strong>
                    <div class="hint">${escapeHtml(categoryMap[item.category_id] || '')} · Размер ${escapeHtml(item.size)} · <span class="stock-badge ${badgeCls}">${badgeText}</span></div>
                </div>
                <div class="item-controls">
                    <input class="mini-price" type="number" value="${item.price}" id="price-${item.id}" title="Цена ₽">
                    <button class="btn btn-edit" data-save-price="${item.id}" type="button">₽</button>
                    <div class="stock-stepper">
                        <button class="step-btn" data-stock-delta="-1" data-id="${item.id}" type="button">−</button>
                        <strong style="min-width:20px; text-align:center;">${item.stock}</strong>
                        <button class="step-btn" data-stock-delta="1" data-id="${item.id}" type="button">+</button>
                    </div>
                    <button class="toggle-pill ${item.is_new ? 'in-stock' : 'out-stock'}" data-toggle-new="${item.id}" type="button">
                        ${item.is_new ? 'Новинка' : 'Обычный'}
                    </button>
                    <button class="btn btn-edit" data-open-edit="${item.id}" type="button">✏️ Изменить</button>
                    <button class="btn btn-danger" data-del-prod="${item.id}" type="button">Удалить</button>
                </div>
            </div>
        `;
    }).join("");
}

async function updateProductFields(product, patch) {
    const payload = {
        category_id: product.category_id,
        title: product.title,
        size: product.size,
        price: product.price,
        stock: product.stock,
        material: product.material,
        description: product.description,
        image_url: product.image_url,
        is_new: product.is_new,
        occasion: product.occasion,
        ...patch,
    };
    const res = await apiFetch(`/api/products/${product.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
        setStatus("productsListStatus", "err", data.detail || "Ошибка обновления товара");
        return false;
    }
    setStatus("productsListStatus", "ok", `Товар «${data.title}» обновлён в базе!`);
    await loadProducts();
    return true;
}

document.getElementById("createProductForm").addEventListener("submit", async e => {
    e.preventDefault();
    const occ = Array.from(document.querySelectorAll("#newOccasions input:checked")).map(i => i.value).join(",");
    const payload = {
        title: document.getElementById("newTitle").value.trim(),
        image_url: document.getElementById("newImageUrl").value.trim() || null,
        category_id: Number(document.getElementById("newCategory").value),
        size: document.getElementById("newSize").value,
        price: Number(document.getElementById("newPrice").value),
        stock: Number(document.getElementById("newStock").value),
        material: document.getElementById("newMaterial").value.trim() || null,
        description: document.getElementById("newDesc").value.trim() || null,
        is_new: document.getElementById("newIsNew").checked,
        occasion: occ || null,
    };

    const res = await apiFetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return setStatus("createProductStatus", "err", data.detail || "Ошибка добавления");

    document.getElementById("createProductForm").reset();
    setStatus("createProductStatus", "ok", `Товар «${data.title}» добавлен (ID ${data.id})!`);
    await loadProducts();
});

document.getElementById("itemsList").addEventListener("click", async e => {
    const stepBtn = e.target.closest("[data-stock-delta]");
    if (stepBtn) {
        const prod = products.find(p => p.id === Number(stepBtn.dataset.id));
        const nextStock = Math.max(0, prod.stock + Number(stepBtn.dataset.stockDelta));
        await updateProductFields(prod, { stock: nextStock });
        return;
    }

    const priceBtn = e.target.closest("[data-save-price]");
    if (priceBtn) {
        const prod = products.find(p => p.id === Number(priceBtn.dataset.savePrice));
        const nextPrice = Number(document.getElementById(`price-${prod.id}`).value);
        await updateProductFields(prod, { price: nextPrice });
        return;
    }

    const newBtn = e.target.closest("[data-toggle-new]");
    if (newBtn) {
        const prod = products.find(p => p.id === Number(newBtn.dataset.toggleNew));
        await updateProductFields(prod, { is_new: !prod.is_new });
        return;
    }

    const editBtn = e.target.closest("[data-open-edit]");
    if (editBtn) {
        const prod = products.find(p => p.id === Number(editBtn.dataset.openEdit));
        editingProductId = prod.id;
        document.getElementById("editTitle").value = prod.title;
        document.getElementById("editImageUrl").value = prod.image_url || "";
        document.getElementById("editCategory").value = prod.category_id;
        document.getElementById("editSize").value = prod.size;
        document.getElementById("editPrice").value = prod.price;
        document.getElementById("editStock").value = prod.stock;
        document.getElementById("editMaterial").value = prod.material || "";
        document.getElementById("editDesc").value = prod.description || "";
        document.getElementById("editIsNew").checked = prod.is_new;

        const tags = (prod.occasion || "").split(",");
        document.querySelectorAll("#editOccasions input").forEach(cb => {
            cb.checked = tags.includes(cb.value);
        });
        document.getElementById("editModal").classList.add("open");
        return;
    }

    const delBtn = e.target.closest("[data-del-prod]");
    if (delBtn) {
        const id = Number(delBtn.dataset.delProd);
        if (!confirm("Удалить этот товар?")) return;
        const res = await apiFetch(`/api/products/${id}`, { method: "DELETE" });
        if (!res.ok) {
            const data = await res.json();
            return setStatus("productsListStatus", "err", data.detail || "Ошибка удаления");
        }
        setStatus("productsListStatus", "ok", "Товар удалён.");
        await loadProducts();
    }
});

document.getElementById("closeEditModalBtn").onclick = () => document.getElementById("editModal").classList.remove("open");
document.getElementById("cancelEditBtn").onclick = () => document.getElementById("editModal").classList.remove("open");

document.getElementById("saveEditBtn").addEventListener("click", async () => {
    const prod = products.find(p => p.id === editingProductId);
    if (!prod) return;
    const occ = Array.from(document.querySelectorAll("#editOccasions input:checked")).map(i => i.value).join(",");
    const ok = await updateProductFields(prod, {
        title: document.getElementById("editTitle").value.trim(),
        image_url: document.getElementById("editImageUrl").value.trim() || null,
        category_id: Number(document.getElementById("editCategory").value),
        size: document.getElementById("editSize").value,
        price: Number(document.getElementById("editPrice").value),
        stock: Number(document.getElementById("editStock").value),
        material: document.getElementById("editMaterial").value.trim() || null,
        description: document.getElementById("editDesc").value.trim() || null,
        is_new: document.getElementById("editIsNew").checked,
        occasion: occ || null,
    });
    if (ok) document.getElementById("editModal").classList.remove("open");
});

// ================= 3. ЗАКАЗЫ =================
async function loadOrders() {
    const params = new URLSearchParams();
    const st = document.getElementById("orderFilterStatus").value;
    const df = document.getElementById("orderDateFrom").value;
    const dt = document.getElementById("orderDateTo").value;
    if (st) params.set("status", st);
    if (df) params.set("date_from", `${df}T00:00:00`);
    if (dt) params.set("date_to", `${dt}T23:59:59`);

    const res = await apiFetch(`/api/orders?${params.toString()}`);
    const orders = await res.json();
    const statuses = ["Новый", "Подтверждён", "Отправлен", "Выполнен", "Отменён"];

    document.getElementById("ordersTableBody").innerHTML = orders.map(o => `
        <tr>
            <td><strong>#${o.id}</strong></td>
            <td>${new Date(o.created_at).toLocaleDateString("ru-RU")}</td>
            <td><strong>${escapeHtml(o.customer_name)}</strong><br><span class="hint">${escapeHtml(o.contact)}</span></td>
            <td>${escapeHtml(o.delivery_type)}<br><span class="hint">${escapeHtml(o.city_address || "")}</span></td>
            <td><strong>${formatPrice(o.total_amount)}</strong></td>
            <td>
                <select id="ord-status-${o.id}" style="margin-bottom:6px; padding:6px 10px;">
                    ${statuses.map(s => `<option value="${s}" ${o.status === s ? "selected" : ""}>${s}</option>`).join("")}
                </select>
                <input type="text" id="ord-comm-${o.id}" value="${escapeHtml(o.admin_comment || '')}" placeholder="Комментарий мастера" style="padding:6px 10px;">
            </td>
            <td style="white-space:nowrap;">
                <button class="btn btn-soft" data-ord-view="${o.id}" type="button" style="padding:7px 11px; font-size:12px;">Состав</button>
                <button class="btn btn-edit" data-ord-save="${o.id}" type="button">Сохранить</button>
                <button class="btn btn-danger" data-ord-del="${o.id}" type="button">Удалить</button>
            </td>
        </tr>
    `).join("");
}

document.getElementById("loadOrdersBtn").addEventListener("click", loadOrders);

document.getElementById("ordersTableBody").addEventListener("click", async e => {
    const viewId = e.target.dataset.ordView;
    const saveId = e.target.dataset.ordSave;
    const delId = e.target.dataset.ordDel;

    if (viewId) {
        const res = await apiFetch(`/api/orders/${viewId}`);
        const ord = await res.json();
        document.getElementById("orderModalTitle").textContent = `Заказ №${ord.id} · ${ord.status}`;
        document.getElementById("orderModalBody").innerHTML = `
            <p><strong>Покупатель:</strong> ${escapeHtml(ord.customer_name)} (${escapeHtml(ord.contact)})</p>
            <p><strong>Доставка:</strong> ${escapeHtml(ord.delivery_type)} ${escapeHtml(ord.city_address || "")}</p>
            <p><strong>Открытка / заметка:</strong> ${escapeHtml(ord.note || "—")}</p>
            <hr style="margin:14px 0; border:none; border-top:1px solid var(--border);">
            <table>
                <thead><tr><th>ID товара</th><th>Кол-во</th><th>Цена</th></tr></thead>
                <tbody>
                    ${ord.items.map(it => `<tr><td>Товар #${it.product_id}</td><td>${it.quantity} шт.</td><td>${formatPrice(it.price_at_order)}</td></tr>`).join("")}
                </tbody>
            </table>
            <p style="margin-top:14px; font-size:18px;"><strong>Итого: ${formatPrice(ord.total_amount)}</strong></p>
        `;
        document.getElementById("orderDetailModal").classList.add("open");
    }

    if (saveId) {
        const status = document.getElementById(`ord-status-${saveId}`).value;
        const admin_comment = document.getElementById(`ord-comm-${saveId}`).value.trim() || null;
        const res = await apiFetch(`/api/orders/${saveId}`, {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ status, admin_comment }),
        });
        const data = await res.json();
        if (!res.ok) return setStatus("ordersStatusBox", "err", data.detail || "Ошибка обновления заказа");
        setStatus("ordersStatusBox", "ok", `Заказ №${saveId} обновлён (статус: ${data.status}).`);
        await loadOrders();
        await loadProducts();
    }

    if (delId) {
        if (!confirm(`Удалить заказ №${delId}?`)) return;
        const res = await apiFetch(`/api/orders/${delId}`, { method: "DELETE" });
        if (!res.ok) {
            const data = await res.json();
            return setStatus("ordersStatusBox", "err", data.detail || "Нельзя удалить заказ");
        }
        setStatus("ordersStatusBox", "ok", `Заказ №${delId} удалён.`);
        await loadOrders();
    }
});

document.getElementById("closeOrderModalBtn").onclick = () => document.getElementById("orderDetailModal").classList.remove("open");

// ================= 4. ОТЧЁТЫ И CSV =================
function getSalesParams() {
    const params = new URLSearchParams();
    const df = document.getElementById("salesDateFrom").value;
    const dt = document.getElementById("salesDateTo").value;
    const st = document.getElementById("salesStatus").value;
    const dl = document.getElementById("salesDelivery").value;
    if (df) params.set("date_from", df);
    if (dt) params.set("date_to", dt);
    if (st) params.set("status", st);
    if (dl) params.set("delivery_type", dl);
    return params.toString();
}

async function buildSalesReport() {
    setStatus("salesReportError", "", "");
    const res = await apiFetch(`/api/reports/sales?${getSalesParams()}`);
    const data = await res.json();
    if (!res.ok) {
        document.getElementById("salesReportResult").style.display = "none";
        return setStatus("salesReportError", "err", data.detail || "Ошибка построения отчёта");
    }

    document.getElementById("kpiOrdersCount").textContent = data.orders_count;
    document.getElementById("kpiRevenue").textContent = formatPrice(data.total_revenue);
    document.getElementById("kpiAvgCheck").textContent = formatPrice(data.avg_check);
    document.getElementById("salesDeliveryBody").innerHTML = data.by_delivery.length
        ? data.by_delivery.map(r => `<tr><td>${escapeHtml(r.delivery_type)}</td><td>${r.orders_count}</td><td>${formatPrice(r.total_amount)}</td></tr>`).join("")
        : `<tr><td colspan="3" style="color:var(--muted);">Заказов за выбранный период нет</td></tr>`;
    document.getElementById("salesReportResult").style.display = "block";
}

function getStockParams() {
    const params = new URLSearchParams();
    const cat = document.getElementById("stockReportCategory").value;
    const lvl = document.getElementById("stockReportLevel").value;
    if (cat) params.set("category_id", cat);
    if (lvl) params.set("stock_level", lvl);
    return params.toString();
}

async function buildStockReport() {
    const res = await apiFetch(`/api/reports/stock?${getStockParams()}`);
    const data = await res.json();
    document.getElementById("kpiTotalUnits").textContent = `${data.total_units} шт.`;
    document.getElementById("kpiStockValue").textContent = formatPrice(data.total_stock_value);
    document.getElementById("stockReportBody").innerHTML = data.items.map(it => `
        <tr>
            <td><strong>${escapeHtml(it.title)}</strong></td>
            <td>${escapeHtml(it.category_name)}</td>
            <td>${formatPrice(it.price)}</td>
            <td>${it.stock} шт.</td>
            <td>${formatPrice(it.stock_value)}</td>
            <td>${it.sold_count} шт.</td>
        </tr>
    `).join("");
    document.getElementById("stockReportResult").style.display = "block";
}

document.getElementById("buildSalesReportBtn").addEventListener("click", buildSalesReport);
document.getElementById("exportSalesCsvBtn").addEventListener("click", () => {
    const qs = getSalesParams();
    window.location.href = `/api/reports/sales/export?${qs ? qs + "&" : ""}token=${encodeURIComponent(getToken())}`;
});
document.getElementById("buildStockReportBtn").addEventListener("click", buildStockReport);
document.getElementById("exportStockCsvBtn").addEventListener("click", () => {
    const qs = getStockParams();
    window.location.href = `/api/reports/stock/export?${qs ? qs + "&" : ""}token=${encodeURIComponent(getToken())}`;
});

// Авто-вход, если токен уже сохранён в браузере и не истёк
(async function init() {
    if (!getToken()) {
        showLoginScreen();
        return;
    }
    try {
        await apiFetch("/api/auth/me");
        showAdminPanel();
        await loadCategories();
        await loadProducts();
    } catch (_) {
        // showLoginScreen уже вызвался внутри apiFetch при 401
    }
})();