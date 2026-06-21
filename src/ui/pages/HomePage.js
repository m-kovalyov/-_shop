export function renderHome(container) {
    container.innerHTML = `
        <section class="hero">
            <h1>3D Shop</h1>
            <p>Интернет-магазин с интерактивными 3D моделями. Вращайте, приближайте и рассматривайте товары со всех сторон перед покупкой.</p>
            <a href="/catalog" class="btn btn-primary" data-link>Смотреть каталог</a>
        </section>
        <section class="card" style="margin-top: 2rem;">
            <h2 style="margin-bottom: 1rem;">Возможности</h2>
            <div class="card-grid">
                <div class="card">
                    <h3>🔄 3D просмотр</h3>
                    <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 0.5rem;">
                        Three.js + OrbitControls — вращение, зум и панорамирование моделей
                    </p>
                </div>
                <div class="card">
                    <h3>🏪 Панель продавца</h3>
                    <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 0.5rem;">
                        Добавление товаров и аналитика спроса как на Авито
                    </p>
                </div>
                <div class="card">
                    <h3>⭐ Отзывы</h3>
                    <p style="color: var(--text-muted); font-size: 0.9rem; margin-top: 0.5rem;">
                        Система отзывов с оценками, плюсами и минусами как на Wildberries
                    </p>
                </div>
            </div>
        </section>
    `;
}
