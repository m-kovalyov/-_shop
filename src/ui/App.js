import { api } from './api.js';
import { connectSocket, disconnectSocket } from './socket.js';
import { showToast, roleLabel } from './utils.js';
import { renderHome } from './pages/HomePage.js';
import { renderCatalog } from './pages/CatalogPage.js';
import { renderProduct } from './pages/ProductPage.js';
import { renderAuth } from './pages/AuthPage.js';
import { renderSellerDashboard } from './pages/SellerPage.js';
import { renderAdminPanel } from './pages/AdminPage.js';

class App {
    constructor() {
        this.user = null;
        this.currentPage = null;
        this.currentViewer = null;
    }

    async init() {
        const token = localStorage.getItem('token');
        if (token) {
            try {
                const { user } = await api.getMe();
                this.user = user;
                connectSocket(user);
            } catch {
                api.setToken(null);
            }
        }

        this.renderNav();
        this.renderAuthPanel();
        this.setupRouting();

        const path = window.location.pathname;
        this.navigate(path === '/' ? '/home' : path);
    }

    renderNav() {
        const nav = document.getElementById('main-nav');
        const links = [
            { href: '/home', label: 'Главная' },
            { href: '/catalog', label: 'Каталог' }
        ];

        if (this.user?.role === 'seller' || this.user?.role === 'admin') {
            links.push({ href: '/seller', label: 'Панель продавца' });
        }

        if (this.user?.role === 'admin') {
            links.push({ href: '/admin', label: 'Админ' });
        }

        nav.innerHTML = links.map(l =>
            `<a href="${l.href}" data-link>${l.label}</a>`
        ).join('');
    }

    renderAuthPanel() {
        const panel = document.getElementById('auth-panel');

        if (this.user) {
            panel.innerHTML = `
                <span class="user-badge">
                    ${this.user.name}
                    <span class="role-badge role-${this.user.role}">${roleLabel(this.user.role)}</span>
                </span>
                ${this.user.role === 'buyer' && this.user.seller_status !== 'pending'
                    ? '<button class="btn btn-sm btn-secondary" id="become-seller-btn">Стать продавцом</button>'
                    : ''}
                ${this.user.seller_status === 'pending'
                    ? '<span class="user-badge">Заявка на рассмотрении</span>'
                    : ''}
                <button class="btn btn-sm btn-secondary" id="logout-btn">Выйти</button>
            `;

            document.getElementById('logout-btn')?.addEventListener('click', () => this.logout());
            document.getElementById('become-seller-btn')?.addEventListener('click', () => this.showBecomeSellerModal());
        } else {
            panel.innerHTML = `<a href="/auth" class="btn btn-sm btn-primary" data-link>Войти</a>`;
        }
    }

    setupRouting() {
        document.addEventListener('click', (e) => {
            const link = e.target.closest('[data-link]');
            if (link) {
                e.preventDefault();
                this.navigate(link.getAttribute('href'));
            }
        });

        window.addEventListener('popstate', () => {
            this.navigate(window.location.pathname, false);
        });
    }

    navigate(path, pushState = true) {
        if (this.currentViewer) {
            this.currentViewer.destroy();
            this.currentViewer = null;
        }

        const main = document.getElementById('main-content');

        document.querySelectorAll('.nav a').forEach(a => {
            a.classList.toggle('active', a.getAttribute('href') === path);
        });

        if (pushState) {
            history.pushState({}, '', path);
        }

        switch (path) {
            case '/home':
            case '/':
                renderHome(main, this);
                break;
            case '/catalog':
                renderCatalog(main, this);
                break;
            case '/auth':
                renderAuth(main, this);
                break;
            case '/seller':
                if (['seller', 'admin'].includes(this.user?.role)) {
                    renderSellerDashboard(main, this);
                } else {
                    main.innerHTML = '<div class="empty-state">Доступ только для продавцов</div>';
                }
                break;
            case '/admin':
                if (this.user?.role === 'admin') {
                    renderAdminPanel(main, this);
                } else {
                    main.innerHTML = '<div class="empty-state">Доступ только для администраторов</div>';
                }
                break;
            default:
                if (path.startsWith('/product/')) {
                    const id = path.split('/')[2];
                    renderProduct(main, this, id);
                } else {
                    main.innerHTML = '<div class="empty-state">Страница не найдена</div>';
                }
        }
    }

    async setUser(user, token) {
        if (token) api.setToken(token);
        this.user = user;
        if (user) connectSocket(user);
        else disconnectSocket();
        this.renderNav();
        this.renderAuthPanel();
    }

    async logout() {
        api.setToken(null);
        this.user = null;
        disconnectSocket();
        this.renderNav();
        this.renderAuthPanel();
        showToast('Вы вышли из аккаунта', 'info');
        this.navigate('/home');
    }

    showBecomeSellerModal() {
        const backdrop = document.createElement('div');
        backdrop.className = 'modal-backdrop';
        backdrop.innerHTML = `
            <div class="modal">
                <h2>Стать продавцом</h2>
                <form id="seller-form">
                    <div class="form-group">
                        <label>Название магазина</label>
                        <input type="text" name="shop_name" required placeholder="Мой 3D магазин">
                    </div>
                    <div class="form-group">
                        <label>Описание</label>
                        <textarea name="description" rows="3" placeholder="Чем занимаетесь..."></textarea>
                    </div>
                    <div class="modal-actions">
                        <button type="button" class="btn btn-secondary" id="cancel-modal">Отмена</button>
                        <button type="submit" class="btn btn-primary">Отправить заявку</button>
                    </div>
                </form>
            </div>
        `;

        document.body.appendChild(backdrop);

        backdrop.querySelector('#cancel-modal').addEventListener('click', () => backdrop.remove());
        backdrop.addEventListener('click', (e) => {
            if (e.target === backdrop) backdrop.remove();
        });

        backdrop.querySelector('#seller-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.target;
            try {
                await api.becomeSeller(
                    form.shop_name.value,
                    form.description.value
                );
                showToast('Заявка отправлена!', 'success');
                const { user } = await api.getMe();
                this.user = user;
                this.renderAuthPanel();
                backdrop.remove();
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    }
}

export const app = new App();
