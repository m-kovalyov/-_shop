# План из 5 коммитов

Каждый коммит — отдельный логический этап. Выполняйте `git add` только для файлов указанной части.

---

## Коммит 1 — Фундамент

```bash
git add package.json package-lock.json vite.config.js index.html .env.example
git add public/ src/config/ src/core/SceneManager.js src/core/CameraManager.js
git add src/core/LightManager.js src/core/ModelLoader.js src/main.js
git add server.js README.md .gitignore
git commit -m "feat: init project foundation — Fastify, Vite, Three.js base architecture"
```

**Что входит:** структура проекта, сервер Fastify, Vite, Three.js менеджеры сцены/камеры/света/моделей, базовый UI.

---

## Коммит 2 — PostgreSQL и авторизация

```bash
git add src/database/PostgresProvider.js src/database/DatabaseManager.js
git add src/server/utils/auth.js src/server/middleware/auth.js
git add src/server/routes/auth.js
git add src/ui/api.js src/ui/utils.js src/ui/App.js src/ui/pages/AuthPage.js
git add src/ui/pages/HomePage.js
git commit -m "feat: PostgreSQL schema and JWT auth with buyer/seller/admin roles"
```

**Что входит:** схема БД (users, seller_requests), регистрация/вход, JWT, 3 роли, заявка «стать продавцом».

---

## Коммит 3 — Каталог и 3D просмотрщик

```bash
git add src/core/ProductViewer.js src/config/model.js
git add src/server/routes/products.js
git add src/ui/pages/CatalogPage.js src/ui/pages/ProductPage.js
git add models/ scripts/download-models.ps1
git commit -m "feat: product catalog and interactive 3D product viewer"
```

**Что входит:** API товаров, каталог, страница товара с OrbitControls, GLB модели, конфиг Poliigon.

---

## Коммит 4 — Панель продавца

```bash
git add src/ui/pages/SellerPage.js
git commit -m "feat: seller dashboard with product management and demand analytics"
```

**Что входит:** добавление товаров, список своих товаров, аналитика просмотров (график, топ товаров).

---

## Коммит 5 — Отзывы, админ, Socket.io

```bash
git add src/server/routes/reviews.js src/server/routes/admin.js
git add src/server/sockets/index.js src/ui/socket.js
git add src/ui/pages/AdminPage.js src/database/seed.js
git add public/css/main.css
git commit -m "feat: WB-style reviews, admin panel, and Socket.io real-time events"
```

**Что входит:** отзывы (оценка, плюсы/минусы, «полезно»), админ-панель, Socket.io, seed-данные, финальные стили.

---

## После всех коммитов

```bash
# Создайте .env из примера и настройте PostgreSQL
cp .env.example .env

# Заполните БД демо-данными
npm run db:seed

# Запуск
npm start
```
