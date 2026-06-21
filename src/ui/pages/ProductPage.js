import { api } from '../api.js';
import { ProductViewer } from '../../core/ProductViewer.js';
import { joinProductRoom, leaveProductRoom } from '../socket.js';
import { cart } from '../cart.js';
import { formatPrice, formatDate, renderStars, showLoading, showToast, escapeHtml } from '../utils.js';

export async function renderProduct(container, app, productId) {
    container.innerHTML = '<div class="empty-state">Загрузка товара...</div>';

    try {
        const [{ product }, { reviews, summary }] = await Promise.all([
            api.getProduct(productId),
            api.getReviews(productId)
        ]);

        joinProductRoom(productId);

        container.innerHTML = `
            <div class="viewer-layout">
                <div class="viewer-canvas-wrap glass-panel" id="viewer-container">
                    <div class="viewer-hint">Вращение · Зум · Перемещение</div>
                </div>
                <div class="viewer-info glass-panel">
                    ${product.image_url ? `
                        <div class="product-detail-image">
                            <img src="${escapeHtml(product.image_url)}" alt="${escapeHtml(product.title)}">
                        </div>
                    ` : ''}
                    <h1>${escapeHtml(product.title)}</h1>
                    <div class="product-price product-price-lg">${formatPrice(product.price)}</div>
                    <p class="product-description">${escapeHtml(product.description)}</p>
                    <div class="product-meta product-meta-block">
                        <div>Продавец: <strong>${escapeHtml(product.seller_name ?? '—')}</strong></div>
                        <div>Категория: ${escapeHtml(product.category)}</div>
                        <div>В наличии: ${product.stock} шт.</div>
                        <div>Просмотров: ${product.views}</div>
                        ${product.texture_set ? `<div>Текстуры: ${escapeHtml(product.texture_set)}</div>` : ''}
                    </div>
                    <div class="rating-summary">
                        <div class="rating-big">${Number(summary.average).toFixed(1)}</div>
                        <div>
                            <div class="review-stars">${renderStars(Number(summary.average))}</div>
                            <div class="rating-count">${summary.total} отзывов</div>
                        </div>
                    </div>
                    <div class="product-actions">
                        <div class="form-group" style="margin-bottom:0.75rem;">
                            <label>Количество</label>
                            <input type="number" id="add-qty" min="1" max="${product.stock}" value="1" class="glass-input" style="max-width:100px;">
                        </div>
                        <button type="button" class="btn btn-primary" id="add-to-cart-btn" style="width:100%;"
                            ${product.stock < 1 ? 'disabled' : ''}>
                            ${product.stock < 1 ? 'Нет в наличии' : 'В корзину'}
                        </button>
                        <a href="/cart" class="btn btn-glass" data-link style="width:100%;margin-top:0.5rem;">Перейти в корзину</a>
                    </div>
                </div>
            </div>

            <section class="reviews-section glass-panel">
                <h2 class="section-title">Отзывы</h2>
                ${renderRatingBars(summary)}
                <div id="review-form-wrap"></div>
                <div class="review-list" id="review-list">
                    ${reviews.length === 0
                        ? '<div class="empty-state">Пока нет отзывов — будьте первым!</div>'
                        : reviews.map(r => renderReviewItem(r)).join('')}
                </div>
            </section>
        `;

        const viewerContainer = document.getElementById('viewer-container');
        const viewer = new ProductViewer(viewerContainer);
        app.currentViewer = viewer;

        showLoading(true);
        await viewer.init();
        await viewer.loadModel(product.model_url, Number(product.model_scale) || 1);
        showLoading(false);

        renderReviewForm(document.getElementById('review-form-wrap'), app, productId);

        document.getElementById('add-to-cart-btn')?.addEventListener('click', () => {
            const qty = Number(document.getElementById('add-qty').value) || 1;
            cart.addItem(product, qty);
            showToast('Товар добавлен в корзину', 'success');
        });

        document.querySelectorAll('.helpful-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                try {
                    await api.markReviewHelpful(btn.dataset.reviewId);
                    showToast('Спасибо за оценку!', 'success');
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });

        return () => leaveProductRoom(productId);
    } catch (err) {
        container.innerHTML = `<div class="empty-state">Ошибка: ${escapeHtml(err.message)}</div>`;
    }
}

function renderRatingBars(summary) {
    const total = Number(summary.total) || 1;
    const stars = [5, 4, 3, 2, 1];

    return `<div class="rating-bars" style="margin-bottom: 1.25rem;">
        ${stars.map(s => {
            const count = Number(summary[`star${s}`]) || 0;
            const pct = (count / total) * 100;
            return `<div class="rating-bar-row">
                <span>${s}★</span>
                <div class="rating-bar-track"><div class="rating-bar-fill" style="width:${pct}%"></div></div>
                <span>${count}</span>
            </div>`;
        }).join('')}
    </div>`;
}

function renderReviewItem(r) {
    return `
        <div class="card review-item">
            <div class="review-header">
                <span class="review-author">${escapeHtml(r.author_name)}</span>
                <span class="review-stars">${renderStars(r.rating)}</span>
                ${r.is_verified ? '<span style="font-size:0.75rem;color:var(--success);">✓ Покупка подтверждена</span>' : ''}
                <span class="review-date">${formatDate(r.created_at)}</span>
            </div>
            <p class="review-text">${escapeHtml(r.text)}</p>
            ${r.pros ? `<p class="review-text"><strong style="color:var(--success)">+</strong> ${escapeHtml(r.pros)}</p>` : ''}
            ${r.cons ? `<p class="review-text"><strong style="color:var(--danger)">−</strong> ${escapeHtml(r.cons)}</p>` : ''}
            <button class="btn btn-sm btn-secondary helpful-btn" data-review-id="${r.id}" style="margin-top:0.5rem;">
                Полезно (${r.helpful_count})
            </button>
        </div>
    `;
}

function renderReviewForm(wrap, app, productId) {
    if (!app.user) {
        wrap.innerHTML = '<p style="color:var(--text-muted);margin-bottom:1rem;"><a href="/auth" data-link>Войдите</a>, чтобы оставить отзыв</p>';
        return;
    }

    let selectedRating = 0;

    wrap.innerHTML = `
        <div class="card" style="margin-bottom: 1.25rem;">
            <h3 style="margin-bottom: 0.75rem;">Оставить отзыв</h3>
            <div class="rating-input" id="rating-input">
                ${[1, 2, 3, 4, 5].map(n => `<span data-rating="${n}">★</span>`).join('')}
            </div>
            <form id="review-form" style="margin-top: 1rem;">
                <div class="form-group">
                    <label>Отзыв</label>
                    <textarea name="text" rows="3" required placeholder="Расскажите о товаре..."></textarea>
                </div>
                <div class="form-row">
                    <div class="form-group">
                        <label>Достоинства</label>
                        <input name="pros" placeholder="Что понравилось">
                    </div>
                    <div class="form-group">
                        <label>Недостатки</label>
                        <input name="cons" placeholder="Что не понравилось">
                    </div>
                </div>
                <button type="submit" class="btn btn-primary">Отправить отзыв</button>
            </form>
        </div>
    `;

    wrap.querySelectorAll('#rating-input span').forEach(star => {
        star.addEventListener('click', () => {
            selectedRating = Number(star.dataset.rating);
            wrap.querySelectorAll('#rating-input span').forEach((s, i) => {
                s.classList.toggle('active', i < selectedRating);
            });
        });
    });

    wrap.querySelector('#review-form').addEventListener('submit', async (e) => {
        e.preventDefault();
        if (!selectedRating) {
            showToast('Выберите оценку', 'error');
            return;
        }

        const form = e.target;
        try {
            await api.createReview(productId, {
                rating: selectedRating,
                text: form.text.value,
                pros: form.pros.value,
                cons: form.cons.value
            });
            showToast('Отзыв опубликован!', 'success');
            history.pushState({}, '', `/product/${productId}`);
            window.dispatchEvent(new PopStateEvent('popstate'));
        } catch (err) {
            showToast(err.message, 'error');
        }
    });
}
