export function renderHome(container) {
    container.innerHTML = `
        <section class="hero">
            <p class="hero-eyebrow">Интернет-магазин нового поколения</p>
            <h1>Смотрите. Вращайте.<br>Покупайте в 3D.</h1>
            <p class="hero-lead">Каждый товар — интерактивная модель. Изучайте детали со всех сторон, как в фирменном магазине.</p>
            <div class="hero-actions">
                <a href="/catalog" class="btn btn-primary" data-link>Смотреть каталог</a>
                <a href="/auth" class="btn btn-glass" data-link>Войти</a>
            </div>
        </section>
        <section class="features-grid">
            <article class="glass-panel feature-card">
                <span class="feature-icon">◆</span>
                <h3>3D просмотр</h3>
                <p>Three.js и OrbitControls — плавное вращение, зум и панорамирование.</p>
            </article>
            <article class="glass-panel feature-card">
                <span class="feature-icon">◈</span>
                <h3>Панель продавца</h3>
                <p>Добавление товаров, карточки с фото и аналитика спроса.</p>
            </article>
            <article class="glass-panel feature-card">
                <span class="feature-icon">★</span>
                <h3>Отзывы</h3>
                <p>Оценки, плюсы и минусы — прозрачная система обратной связи.</p>
            </article>
        </section>
    `;
}
