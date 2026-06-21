import { api } from '../api.js';
import { formatPrice, renderStars, escapeHtml } from '../utils.js';

const CATEGORY_ICONS = {
    furniture: '',
    lighting: '',
    decor: '',
    general: ''
};

export async function renderCatalog(container) {
    container.innerHTML = `
        <h1 class="page-title">Каталог товаров</h1>
        <div style="margin-bottom: 1.25rem; display: flex; gap: 0.75rem;">
            <input type="search" id="search-input" placeholder="Поиск товаров..." style="flex:1; padding: 0.6rem 0.85rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius); color: var(--text);">
            <select id="category-filter" style="padding: 0.6rem; background: var(--surface-2); border: 1px solid var(--border); border-radius: var(--radius); color: var(--text);">
                <option value="">Все категории</option>
                <option value="furniture">Мебель</option>
                <option value="lighting">Освещение</option>
                <option value="decor">Декор</option>
            </select>
        </div>
        <div id="products-grid" class="card-grid">
            <div class="empty-state">Загрузка...</div>
        </div>
    `;

    const loadProducts = async () => {
        const search = document.getElementById('search-input').value;
        const category = document.getElementById('category-filter').value;
        const params = {};
        if (search) params.search = search;
        if (category) params.category = category;

        try {
            const { products } = await api.getProducts(params);
            const grid = document.getElementById('products-grid');

            if (products.length === 0) {
                grid.innerHTML = '<div class="empty-state">Товары не найдены</div>';
                return;
            }

            grid.innerHTML = products.map(p => `
                <div class="card product-card" data-product-id="${p.id}">
                    <div class="product-card-preview">
                        ${CATEGORY_ICONS[p.category] ?? '📦'}
                    </div>
                    <h3>${escapeHtml(p.title)}</h3>
                    <div class="product-price">${formatPrice(p.price)}</div>
                    <div class="product-meta">
                        ${renderStars(Number(p.avg_rating))}
                        (${p.review_count} отзывов) · ${p.views} просмотров
                    </div>
                </div>
            `).join('');

            grid.querySelectorAll('.product-card').forEach(card => {
                card.addEventListener('click', () => {
                    const id = card.dataset.productId;
                    history.pushState({}, '', `/product/${id}`);
                    window.dispatchEvent(new PopStateEvent('popstate'));
                });
            });
        } catch (err) {
            document.getElementById('products-grid').innerHTML =
                `<div class="empty-state">Ошибка загрузки: ${escapeHtml(err.message)}</div>`;
        }
    };

    let debounce;
    document.getElementById('search-input').addEventListener('input', () => {
        clearTimeout(debounce);
        debounce = setTimeout(loadProducts, 300);
    });
    document.getElementById('category-filter').addEventListener('change', loadProducts);

    await loadProducts();
}
