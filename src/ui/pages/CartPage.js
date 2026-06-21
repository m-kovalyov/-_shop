import { api } from '../api.js';
import { cart } from '../cart.js';
import { formatPrice, showToast, escapeHtml } from '../utils.js';

const STATUS_LABELS = {
    pending: 'Ожидает подтверждения',
    confirmed: 'Подтверждён',
    shipped: 'Отправлен',
    delivered: 'Доставлен',
    cancelled: 'Отменён'
};

export async function renderCart(container, app) {
    const items = cart.getItems();

    if (items.length === 0) {
        container.innerHTML = `
            <section class="page-header">
                <h1 class="page-title">Корзина</h1>
                <p class="page-subtitle">Ваша корзина пуста</p>
            </section>
            <div class="empty-state glass-panel">
                <p>Добавьте товары из каталога</p>
                <a href="/catalog" class="btn btn-primary" data-link style="margin-top:1rem;">Перейти в каталог</a>
            </div>
        `;
        return;
    }

    const total = cart.getTotal();

    container.innerHTML = `
        <section class="page-header">
            <h1 class="page-title">Корзина</h1>
            <p class="page-subtitle">${items.length} ${items.length === 1 ? 'товар' : 'товара'} · ${formatPrice(total)}</p>
        </section>

        <div class="cart-layout">
            <div class="cart-items">
                ${items.map(item => `
                    <article class="glass-panel cart-item" data-id="${item.product_id}">
                        <div class="cart-item-preview">
                            ${item.image_url
                                ? `<img src="${escapeHtml(item.image_url)}" alt="">`
                                : '<span class="product-card-placeholder">3D</span>'}
                        </div>
                        <div class="cart-item-info">
                            <h3>${escapeHtml(item.title)}</h3>
                            <div class="product-price">${formatPrice(item.price)}</div>
                            <div class="cart-item-qty">
                                <button type="button" class="btn btn-sm btn-secondary qty-minus" data-id="${item.product_id}">−</button>
                                <span class="qty-value">${item.quantity}</span>
                                <button type="button" class="btn btn-sm btn-secondary qty-plus" data-id="${item.product_id}">+</button>
                                <span class="stock-hint">из ${item.stock}</span>
                            </div>
                        </div>
                        <div class="cart-item-actions">
                            <div class="cart-item-total">${formatPrice(item.price * item.quantity)}</div>
                            <button type="button" class="btn btn-sm btn-secondary remove-item" data-id="${item.product_id}">Удалить</button>
                        </div>
                    </article>
                `).join('')}
            </div>

            <aside class="glass-panel cart-checkout">
                <h2 class="section-title">Оформление заказа</h2>
                <div class="cart-summary-row">
                    <span>Итого</span>
                    <strong id="cart-total">${formatPrice(total)}</strong>
                </div>
                ${app.user ? `
                    <form id="checkout-form">
                        <div class="form-group">
                            <label>Адрес доставки *</label>
                            <textarea name="shipping_address" rows="3" required placeholder="Город, улица, дом, квартира"></textarea>
                        </div>
                        <div class="form-group">
                            <label>Телефон</label>
                            <input name="phone" type="tel" placeholder="+7 (999) 000-00-00">
                        </div>
                        <div class="form-group">
                            <label>Комментарий</label>
                            <textarea name="notes" rows="2" placeholder="Пожелания к заказу"></textarea>
                        </div>
                        <button type="submit" class="btn btn-primary" style="width:100%;">Оформить заказ</button>
                    </form>
                ` : `
                    <p class="cart-login-hint">Войдите, чтобы оформить заказ</p>
                    <a href="/auth" class="btn btn-primary" data-link style="width:100%;">Войти</a>
                `}
            </aside>
        </div>
    `;

    container.querySelectorAll('.qty-minus').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = cart.getItems().find(i => i.product_id === Number(btn.dataset.id));
            if (item) {
                cart.updateQuantity(item.product_id, item.quantity - 1);
                renderCart(container, app);
            }
        });
    });

    container.querySelectorAll('.qty-plus').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = cart.getItems().find(i => i.product_id === Number(btn.dataset.id));
            if (item) {
                cart.updateQuantity(item.product_id, item.quantity + 1);
                renderCart(container, app);
            }
        });
    });

    container.querySelectorAll('.remove-item').forEach(btn => {
        btn.addEventListener('click', () => {
            cart.removeItem(btn.dataset.id);
            showToast('Товар удалён из корзины', 'info');
            renderCart(container, app);
        });
    });

    container.querySelector('#checkout-form')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const form = e.target;

        try {
            const { order } = await api.createOrder({
                items: cart.getItems().map(i => ({
                    product_id: i.product_id,
                    quantity: i.quantity
                })),
                shipping_address: form.shipping_address.value,
                phone: form.phone.value,
                notes: form.notes.value
            });

            cart.clear();
            showToast(`Заказ #${order.id} оформлен!`, 'success');
            history.pushState({}, '', '/orders');
            window.dispatchEvent(new PopStateEvent('popstate'));
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}

export async function renderOrders(container, app) {
    if (!app.user) {
        container.innerHTML = `
            <div class="empty-state glass-panel">
                <p>Войдите, чтобы видеть заказы</p>
                <a href="/auth" class="btn btn-primary" data-link style="margin-top:1rem;">Войти</a>
            </div>
        `;
        return;
    }

    container.innerHTML = '<div class="empty-state">Загрузка заказов...</div>';

    try {
        const { orders } = await api.getOrders();

        if (orders.length === 0) {
            container.innerHTML = `
                <section class="page-header">
                    <h1 class="page-title">Мои заказы</h1>
                </section>
                <div class="empty-state glass-panel">У вас пока нет заказов</div>
            `;
            return;
        }

        container.innerHTML = `
            <section class="page-header">
                <h1 class="page-title">Мои заказы</h1>
                <p class="page-subtitle">${orders.length} ${orders.length === 1 ? 'заказ' : 'заказа'}</p>
            </section>
            <div class="orders-list">
                ${orders.map(o => `
                    <article class="glass-panel order-card">
                        <div class="order-header">
                            <div>
                                <strong>Заказ #${o.id}</strong>
                                <span class="order-status status-${o.status}">${STATUS_LABELS[o.status] ?? o.status}</span>
                            </div>
                            <div class="order-total">${formatPrice(o.total)}</div>
                        </div>
                        <div class="order-meta">
                            <span>${new Date(o.created_at).toLocaleString('ru-RU')}</span>
                            <span>${o.item_count} ${o.item_count === 1 ? 'товар' : 'товара'}</span>
                        </div>
                        <p class="order-address">${escapeHtml(o.shipping_address)}</p>
                    </article>
                `).join('')}
            </div>
        `;
    } catch (err) {
        container.innerHTML = `<div class="empty-state glass-panel">Ошибка: ${escapeHtml(err.message)}</div>`;
    }
}
