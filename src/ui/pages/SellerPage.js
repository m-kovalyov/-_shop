import { api } from '../api.js';
import { MODELS_CONFIG } from '../../config/model.js';
import { formatPrice, showToast, escapeHtml } from '../utils.js';

export async function renderSellerDashboard(container, app) {
    container.innerHTML = '<div class="empty-state">Загрузка панели продавца...</div>';

    try {
        const [{ stats, topProducts, dailyViews }, { categories: sellerCategories }] = await Promise.all([
            api.getSellerAnalytics(),
            api.getSellerCategories()
        ]);

        const maxViews = Math.max(...dailyViews.map(d => Number(d.count)), 1);

        container.innerHTML = `
            <h1 class="page-title">Панель продавца</h1>
            <p class="page-subtitle">Мониторинг спроса и управление товарами</p>

            <div class="stats-grid">
                <div class="card stat-card">
                    <div class="stat-value">${stats.total_products}</div>
                    <div class="stat-label">Товаров</div>
                </div>
                <div class="card stat-card">
                    <div class="stat-value">${stats.total_views}</div>
                    <div class="stat-label">Просмотров</div>
                </div>
                <div class="card stat-card">
                    <div class="stat-value">${stats.total_favorites}</div>
                    <div class="stat-label">В избранном</div>
                </div>
                <div class="card stat-card">
                    <div class="stat-value">${Number(stats.avg_rating).toFixed(1)}</div>
                    <div class="stat-label">Средняя оценка</div>
                </div>
            </div>

            <div style="display:grid; grid-template-columns: 1fr 1fr; gap: 1.25rem; margin-bottom: 1.5rem;">
                <div class="card">
                    <h3 style="margin-bottom: 1rem;">Просмотры за 30 дней</h3>
                    <div style="display:flex; align-items:flex-end; gap:4px; height:120px;">
                        ${dailyViews.length === 0
                            ? '<div class="empty-state" style="padding:1rem;">Нет данных</div>'
                            : dailyViews.map(d => `
                                <div title="${d.date}: ${d.count}" style="
                                    flex:1; background:var(--accent); border-radius:3px 3px 0 0;
                                    height:${(Number(d.count) / maxViews) * 100}%;
                                    min-height:4px; opacity:0.85;
                                "></div>
                            `).join('')}
                    </div>
                </div>
                <div class="card">
                    <h3 style="margin-bottom: 1rem;">Топ товаров по просмотрам</h3>
                    <div class="table-wrap">
                        <table>
                            <thead><tr><th>Товар</th><th>Просмотры</th><th>За неделю</th></tr></thead>
                            <tbody>
                                ${topProducts.length === 0
                                    ? '<tr><td colspan="3" style="text-align:center;color:var(--text-muted)">Нет товаров</td></tr>'
                                    : topProducts.map(p => `
                                        <tr>
                                            <td>${escapeHtml(p.title)}</td>
                                            <td>${p.views}</td>
                                            <td>${p.views_week}</td>
                                        </tr>
                                    `).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="card" style="margin-bottom: 1.5rem;">
                <h3 style="margin-bottom: 1rem;">Добавить товар</h3>
                <form id="add-product-form">
                    <div class="form-row">
                        <div class="form-group">
                            <label>Название *</label>
                            <input name="title" required>
                        </div>
                        <div class="form-group">
                            <label>Цена (₽) *</label>
                            <input name="price" type="number" min="1" required>
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Описание</label>
                        <textarea name="description" rows="2"></textarea>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Категория *</label>
                            <select id="category-select" class="glass-select" required>
                                <option value="">Выберите категорию</option>
                                ${sellerCategories.map(c =>
                                    `<option value="${c.id}">${escapeHtml(c.name)}</option>`
                                ).join('')}
                                <option value="__new__">+ Создать новую</option>
                            </select>
                        </div>
                        <div class="form-group">
                            <label>Источник 3D модели</label>
                            <select id="model-source" class="glass-select">
                                <option value="preset">Готовая модель</option>
                                <option value="upload">Загрузить свою (GLB/GLTF)</option>
                            </select>
                        </div>
                    </div>
                    <div class="form-group hidden" id="new-category-group">
                        <label>Название новой категории *</label>
                        <input id="new-category-name" placeholder="Например: Освещение, Мебель...">
                    </div>
                    <div class="form-group" id="preset-model-group">
                        <label>Готовая модель</label>
                        <select name="model_id" id="model-select" class="glass-select">
                            ${MODELS_CONFIG.products.map(m =>
                                `<option value="${m.id}" data-url="${m.url}" data-scale="${m.scale}" data-texture="${m.textureSet}">
                                    ${m.name}
                                </option>`
                            ).join('')}
                        </select>
                    </div>
                    <div class="form-group hidden" id="upload-model-group">
                        <label>3D модель <span class="label-hint">(GLB/GLTF до 50 МБ)</span></label>
                        <label class="file-input glass-file-input">
                            <input type="file" id="product-model" accept=".glb,.gltf,model/gltf-binary,model/gltf+json">
                            <span class="file-input-label">Выберите файл модели</span>
                        </label>
                        <div id="model-file-name" class="file-name"></div>
                    </div>
                    <div class="form-row">
                        <div class="form-group">
                            <label>Количество</label>
                            <input name="stock" type="number" min="0" value="1">
                        </div>
                        <div class="form-group">
                            <label>Масштаб модели</label>
                            <input name="model_scale" type="number" step="0.1" value="1" id="scale-input">
                        </div>
                    </div>
                    <div class="form-group">
                        <label>Карточка товара <span class="label-hint">(опционально, JPG/PNG/WebP до 5 МБ)</span></label>
                        <label class="file-input glass-file-input">
                            <input type="file" name="image" id="product-image" accept="image/jpeg,image/png,image/webp,image/gif">
                            <span class="file-input-label">Выберите изображение</span>
                        </label>
                        <div id="image-preview" class="image-preview hidden"></div>
                    </div>
                    <button type="submit" class="btn btn-primary">Добавить товар</button>
                </form>
            </div>

            <div class="card">
                <h3 style="margin-bottom: 1rem;">Мои товары</h3>
                <div id="my-products">Загрузка...</div>
            </div>
        `;

        const modelSelect = document.getElementById('model-select');
        const modelSource = document.getElementById('model-source');
        const categorySelect = document.getElementById('category-select');
        const newCategoryGroup = document.getElementById('new-category-group');
        const newCategoryName = document.getElementById('new-category-name');
        const presetGroup = document.getElementById('preset-model-group');
        const uploadGroup = document.getElementById('upload-model-group');
        const modelFileInput = document.getElementById('product-model');
        const modelFileName = document.getElementById('model-file-name');

        modelSource.addEventListener('change', () => {
            const isUpload = modelSource.value === 'upload';
            presetGroup.classList.toggle('hidden', isUpload);
            uploadGroup.classList.toggle('hidden', !isUpload);
        });

        categorySelect.addEventListener('change', () => {
            const isNew = categorySelect.value === '__new__';
            newCategoryGroup.classList.toggle('hidden', !isNew);
            if (isNew) newCategoryName.focus();
        });

        modelSelect.addEventListener('change', () => {
            const opt = modelSelect.selectedOptions[0];
            document.getElementById('scale-input').value = opt.dataset.scale;
        });

        modelFileInput.addEventListener('change', () => {
            const file = modelFileInput.files[0];
            modelFileName.textContent = file ? file.name : '';
        });

        document.querySelectorAll('.glass-file-input input[type="file"]').forEach(input => {
            input.addEventListener('change', () => {
                const label = input.closest('.glass-file-input')?.querySelector('.file-input-label');
                if (label && input.files[0]) {
                    label.textContent = input.files[0].name;
                }
            });
        });

        const imageInput = document.getElementById('product-image');
        const imagePreview = document.getElementById('image-preview');
        imageInput.addEventListener('change', () => {
            const file = imageInput.files[0];
            if (!file) {
                imagePreview.classList.add('hidden');
                imagePreview.innerHTML = '';
                return;
            }
            const url = URL.createObjectURL(file);
            imagePreview.classList.remove('hidden');
            imagePreview.innerHTML = `<img src="${url}" alt="Превью">`;
        });

        document.getElementById('add-product-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.target;
            const isUpload = modelSource.value === 'upload';

            try {
                let image_url = null;
                const imageFile = imageInput.files[0];
                if (imageFile) {
                    const upload = await api.uploadProductImage(imageFile);
                    image_url = upload.url;
                }

                let model_url, model_id, texture_set;

                if (isUpload) {
                    const modelFile = modelFileInput.files[0];
                    if (!modelFile) {
                        showToast('Выберите GLB/GLTF файл модели', 'error');
                        return;
                    }
                    const modelUpload = await api.uploadProductModel(modelFile);
                    model_url = modelUpload.url;
                    model_id = `custom-${Date.now()}`;
                    texture_set = null;
                } else {
                    const opt = modelSelect.selectedOptions[0];
                    model_url = opt.dataset.url;
                    model_id = opt.value;
                    texture_set = opt.dataset.texture;
                }

                let category_id = null;
                let category_name = null;

                if (categorySelect.value === '__new__') {
                    category_name = newCategoryName.value.trim();
                    if (!category_name) {
                        showToast('Укажите название новой категории', 'error');
                        return;
                    }
                } else if (categorySelect.value) {
                    category_id = Number(categorySelect.value);
                } else {
                    showToast('Выберите или создайте категорию', 'error');
                    return;
                }

                await api.createProduct({
                    title: form.title.value,
                    description: form.description.value,
                    price: Number(form.price.value),
                    category_id,
                    category_name,
                    model_url,
                    model_id,
                    texture_set,
                    model_scale: Number(form.model_scale.value),
                    stock: Number(form.stock.value),
                    image_url
                });
                showToast('Товар добавлен!', 'success');
                form.reset();
                loadMyProducts(app);
                renderSellerDashboard(container, app);
            } catch (err) {
                showToast(err.message, 'error');
            }
        });

        await loadMyProducts(app);
    } catch (err) {
        container.innerHTML = `<div class="empty-state">Ошибка: ${escapeHtml(err.message)}</div>`;
    }
}

async function loadMyProducts(app) {
    const wrap = document.getElementById('my-products');
    if (!wrap) return;

    try {
        const { products } = await api.getProducts({ seller_id: app.user.id });

        if (products.length === 0) {
            wrap.innerHTML = '<div class="empty-state">У вас пока нет товаров</div>';
            return;
        }

        wrap.innerHTML = `
            <div class="table-wrap">
                <table>
                    <thead>
                        <tr><th>Товар</th><th>Цена</th><th>Просмотры</th><th>Статус</th><th></th></tr>
                    </thead>
                    <tbody>
                        ${products.map(p => `
                            <tr>
                                <td>${escapeHtml(p.title)}</td>
                                <td>${formatPrice(p.price)}</td>
                                <td>${p.views}</td>
                                <td>${p.is_active ? '✅ Активен' : '❌ Скрыт'}</td>
                                <td>
                                    <button class="btn btn-sm btn-danger delete-product" data-id="${p.id}">Удалить</button>
                                </td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
        `;

        wrap.querySelectorAll('.delete-product').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm('Удалить товар?')) return;
                try {
                    await api.deleteProduct(btn.dataset.id);
                    showToast('Товар удалён', 'success');
                    loadMyProducts(app);
                } catch (err) {
                    showToast(err.message, 'error');
                }
            });
        });
    } catch (err) {
        wrap.innerHTML = `<div class="empty-state">${escapeHtml(err.message)}</div>`;
    }
}
