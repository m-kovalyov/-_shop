import { api } from '../api.js';
import { showToast } from '../utils.js';

export function renderAuth(container, app) {
    let mode = 'login';

    const render = () => {
        container.innerHTML = `
            <div class="auth-form card">
                <h1 class="page-title" style="text-align:center;">${mode === 'login' ? 'Вход' : 'Регистрация'}</h1>
                <div class="tabs">
                    <button class="tab ${mode === 'login' ? 'active' : ''}" data-mode="login">Вход</button>
                    <button class="tab ${mode === 'register' ? 'active' : ''}" data-mode="register">Регистрация</button>
                </div>
                <form id="auth-form">
                    ${mode === 'register' ? `
                        <div class="form-group">
                            <label>Имя</label>
                            <input type="text" name="name" required placeholder="Ваше имя">
                        </div>
                    ` : ''}
                    <div class="form-group">
                        <label>Email</label>
                        <input type="email" name="email" required placeholder="email@example.com">
                    </div>
                    <div class="form-group">
                        <label>Пароль</label>
                        <input type="password" name="password" required placeholder="Минимум 6 символов">
                    </div>
                    <button type="submit" class="btn btn-primary" style="width:100%;">
                        ${mode === 'login' ? 'Войти' : 'Зарегистрироваться'}
                    </button>
                </form>
            </div>
        `;

        container.querySelectorAll('.tab').forEach(tab => {
            tab.addEventListener('click', () => {
                mode = tab.dataset.mode;
                render();
            });
        });

        container.querySelector('#auth-form').addEventListener('submit', async (e) => {
            e.preventDefault();
            const form = e.target;

            try {
                let result;
                if (mode === 'login') {
                    result = await api.login(form.email.value, form.password.value);
                } else {
                    result = await api.register(form.email.value, form.password.value, form.name.value);
                }

                await app.setUser(result.user, result.token);
                showToast(mode === 'login' ? 'Добро пожаловать!' : 'Аккаунт создан!', 'success');
                app.navigate('/catalog');
            } catch (err) {
                showToast(err.message, 'error');
            }
        });
    };

    render();
}
