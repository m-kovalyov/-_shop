import { api } from '../api.js';
import { formatPrice, formatDate, roleLabel, showToast, escapeHtml } from '../utils.js';

export async function renderAdminPanel(container) {
    container.innerHTML = '<div class="empty-state">Загрузка...</div>';

    try {
        const [{ stats }, { users }, { requests }, { products }] = await Promise.all([
            api.getAdminStats(),
            api.getAdminUsers(),
            api.getSellerRequests(),
            api.getAdminProducts()
        ]);

        container.innerHTML = `
            <h1 class="page-title">Панель администратора</h1>

            <div class="stats-grid">
                <div class="card stat-card">
                    <div class="stat-value">${stats.total_users}</div>
                    <div class="stat-label">Пользователей</div>
                </div>
                <div class="card stat-card">
                    <div class="stat-value">${stats.sellers}</div>
                    <div class="stat-label">Продавцов</div>
                </div>
                <div class="card stat-card">
                    <div class="stat-value">${stats.active_products}</div>
                    <div class="stat-label">Товаров</div>
                </div>
                <div class="card stat-card">
                    <div class="stat-value">${stats.pending_requests}</div>
                    <div class="stat-label">Заявок продавцов</div>
                </div>
            </div>

            ${requests.length > 0 ? `
                <div class="card" style="margin-bottom: 1.5rem;">
                    <h3 style="margin-bottom: 1rem;">Заявки на продавца</h3>
                    <div class="table-wrap">
                        <table>
                            <thead><tr><th>Пользователь</th><th>Магазин</th><th>Дата</th><th></th></tr></thead>
                            <tbody>
                                ${requests.map(r => `
                                    <tr>
                                        <td>${escapeHtml(r.name)} (${escapeHtml(r.email)})</td>
                                        <td>${escapeHtml(r.shop_name)}</td>
                                        <td>${formatDate(r.created_at)}</td>
                                        <td style="display:flex;gap:0.5rem;">
                                            <button class="btn btn-sm btn-primary approve-btn" data-id="${r.id}">Одобрить</button>
                                            <button class="btn btn-sm btn-danger reject-btn" data-id="${r.id}">Отклонить</button>
                                        </td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            ` : ''}

            <div class="card" style="margin-bottom: 1.5rem;">
                <h3 style="margin-bottom: 1rem;">Пользователи</h3>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Имя</th><th>Email</th><th>Роль</th><th>Дата</th><th></th></tr></thead>
                        <tbody>
                            ${users.map(u => `
                                <tr>
                                    <td>${escapeHtml(u.name)}</td>
                                    <td>${escapeHtml(u.email)}</td>
                                    <td>
                                        <select class="glass-select role-select" data-user-id="${u.id}">
                                            <option value="buyer" ${u.role === 'buyer' ? 'selected' : ''}>Покупатель</option>
                                            <option value="seller" ${u.role === 'seller' ? 'selected' : ''}>Продавец</option>
                                            <option value="admin" ${u.role === 'admin' ? 'selected' : ''}>Админ</option>
                                        </select>
                                    </td>
                                    <td>${formatDate(u.created_at)}</td>
                                    <td>
                                        <button class="btn btn-sm btn-danger delete-user" data-id="${u.id}">Удалить</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>

            <div class="card">
                <h3 style="margin-bottom: 1rem;">Все товары</h3>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Товар</th><th>Продавец</th><th>Цена</th><th>Просмотры</th><th></th></tr></thead>
                        <tbody>
                            ${products.map(p => `
                                <tr>
                                    <td>${escapeHtml(p.title)}</td>
                                    <td>${escapeHtml(p.seller_name ?? '—')}</td>
                                    <td>${formatPrice(p.price)}</td>
                                    <td>${p.views}</td>
                                    <td>
                                        <button class="btn btn-sm btn-danger delete-product" data-id="${p.id}">Удалить</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
        `;

        container.querySelectorAll('.approve-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                try {
                    await api.reviewSellerRequest(btn.dataset.id, 'approved');
                    showToast('Продавец одобрен', 'success');
                    renderAdminPanel(container);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        container.querySelectorAll('.reject-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                try {
                    await api.reviewSellerRequest(btn.dataset.id, 'rejected');
                    showToast('Заявка отклонена', 'info');
                    renderAdminPanel(container);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        container.querySelectorAll('.role-select').forEach(select => {
            select.dataset.currentRole = select.value;
            select.addEventListener('change', async () => {
                const previous = select.dataset.currentRole;
                try {
                    await api.updateUserRole(select.dataset.userId, select.value);
                    select.dataset.currentRole = select.value;
                    showToast('Роль обновлена', 'success');
                } catch (err) {
                    select.value = previous;
                    showToast(err.message, 'error');
                }
            });
        });

        container.querySelectorAll('.delete-user').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm('Удалить пользователя?')) return;
                try {
                    await api.deleteUser(btn.dataset.id);
                    showToast('Пользователь удалён', 'success');
                    renderAdminPanel(container);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        container.querySelectorAll('.delete-product').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm('Удалить товар навсегда?')) return;
                try {
                    await api.deleteAdminProduct(btn.dataset.id);
                    showToast('Товар удалён', 'success');
                    renderAdminPanel(container);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    } catch (err) {
        container.innerHTML = `<div class="empty-state">Ошибка: ${escapeHtml(err.message)}</div>`;
    }
}
