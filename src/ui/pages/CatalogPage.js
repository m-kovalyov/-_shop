import { api } from '../api.js';
import { formatPrice, renderStars, escapeHtml } from '../utils.js';

function renderProductPreview(product) {
    if (product.image_url) {
        return `<img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.title)}" class="product-card-img" loading="lazy">`;
    }
    const label = product.category && product.category !== 'general'
        ? escapeHtml(product.category)
        : '3D';
    return `<span class="product-card-placeholder">${label}</span>`;
}

export async function renderCatalog(container) {
    const { categories } = await api.getCategories().catch(() => ({ categories: [] }));

    container.innerHTML = `
        <section class="page-header">
            <h1 class="page-title">Каталог</h1>
            <p class="page-subtitle">Изучайте товары в 3D — как в фирменном магазине Apple.</p>
        </section>
        <div class="catalog-toolbar glass-panel">
            <input type="search" id="search-input" class="glass-input" placeholder="Поиск">
            <select id="category-filter" class="glass-select">
                <option value="">Все категории</option>
                ${categories.map(c =>
                    `<option value="${escapeHtml(c.name)}">${escapeHtml(c.name)}</option>`
                ).join('')}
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
                grid.innerHTML = '<div class="empty-state glass-panel">Товары не найдены</div>';
                return;
            }

            grid.innerHTML = products.map(p => `
                <article class="glass-panel product-card" data-product-id="${p.id}">
                    <div class="product-card-preview">
                        ${renderProductPreview(p)}
                    </div>
                    <div class="product-card-body">
                        <h3>${escapeHtml(p.title)}</h3>
                        <div class="product-price">${formatPrice(p.price)}</div>
                        <div class="product-meta">
                            <span class="review-stars">${renderStars(Number(p.avg_rating))}</span>
                            <span>${p.review_count} отзывов · ${p.views} просмотров</span>
                        </div>
                    </div>
                </article>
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
                `<div class="empty-state glass-panel">Ошибка: ${escapeHtml(err.message)}</div>`;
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
