# 3D Shop — Интернет-магазин с 3D моделями

Полноценный интернет-магазин, где товары отображаются как интерактивные 3D модели. Проект построен на архитектуре [Gabryelf/Volumetric-Graphics-Js](https://github.com/Gabryelf/Volumetric-Graphics-Js) (v0.0.8).

## Технологии

| Слой | Стек |
|------|------|
| Клиент | JavaScript, Three.js, Vite |
| Сервер | Node.js, Fastify, Socket.io |
| БД | PostgreSQL |
| Авторизация | JWT + bcrypt |

## Возможности

- **3D просмотр товаров** — вращение, зум, панорамирование (OrbitControls)
- **3 роли пользователей** — покупатель, продавец, администратор
- **Панель продавца** — добавление товаров, аналитика просмотров (как на Авито)
- **Система отзывов** — оценки, плюсы/минусы, «полезно» (как на Wildberries)
- **Real-time** — Socket.io уведомления о просмотрах и новых товарах

## Структура проекта

```
├── server.js                  # Точка входа сервера
├── index.html                 # HTML-шаблон
├── models/                    # GLB 3D модели товаров
├── public/                    # Статика (CSS, иконки)
└── src/
    ├── main.js                # Точка входа клиента
    ├── config/                # Конфигурация сцены, камеры, моделей
    ├── core/                  # Three.js менеджеры (Scene, Camera, Model, Viewer)
    ├── database/              # PostgreSQL провайдер, seed
    ├── server/
    │   ├── routes/            # API маршруты
    │   ├── middleware/        # JWT middleware
    │   └── sockets/           # Socket.io
    └── ui/
        ├── pages/             # Страницы приложения
        └── api.js             # HTTP клиент
```

## Запуск

### 1. PostgreSQL

```bash
# Создайте базу данных
createdb shop3d
```

### 2. Настройка

```bash
cp .env.example .env
# Отредактируйте DATABASE_URL и JWT_SECRET
```

### 3. Установка и запуск

```bash
npm install
npm run db:seed    # Демо-данные (админ, продавец, товары)
npm run dev        # Сервер с автоперезапуском на http://localhost:8000
npm start          # Продакшн без watch
```

Для фронтенда с hot-reload (Vite):

```bash
npm run dev:client # http://localhost:5173 (проксирует API)
```

### Демо-аккаунты

| Роль | Email | Пароль |
|------|-------|--------|
| Админ | admin@3dshop.ru | admin123 |
| Продавец | seller@3dshop.ru | seller123 |

## 3D модели (Poliigon)

Текстуры и материалы в стиле [Poliigon](https://www.poliigon.com). Для замены моделей на оригинальные PBR-ассеты:

1. Зарегистрируйтесь на poliigon.com
2. Скачайте бесплатные текстуры (Wood Oak, Metal Brushed, Ceramic, Leather)
3. Экспортируйте GLB модели с этими текстурами в папку `models/`

## План коммитов (5 частей)

Проект разделён на 5 логических этапов для подробных коммитов на GitHub:

### Часть 1 — Фундамент
```
feat: init project foundation — Fastify, Vite, Three.js base architecture
```
Файлы: `package.json`, `server.js`, `index.html`, `vite.config.js`, `src/core/*`, `src/config/*`, `public/`

### Часть 2 — База данных и авторизация
```
feat: PostgreSQL schema and JWT auth with buyer/seller/admin roles
```
Файлы: `src/database/*`, `src/server/routes/auth.js`, `src/server/middleware/*`, `src/ui/pages/AuthPage.js`, `src/ui/api.js`

### Часть 3 — Каталог и 3D просмотрщик
```
feat: product catalog and interactive 3D product viewer
```
Файлы: `src/server/routes/products.js`, `src/core/ProductViewer.js`, `src/ui/pages/CatalogPage.js`, `src/ui/pages/ProductPage.js`, `models/`

### Часть 4 — Панель продавца
```
feat: seller dashboard with product management and demand analytics
```
Файлы: `src/ui/pages/SellerPage.js`, seller API endpoints, analytics queries

### Часть 5 — Отзывы, админ, Socket.io
```
feat: WB-style reviews, admin panel, and Socket.io real-time events
```
Файлы: `src/server/routes/reviews.js`, `src/server/routes/admin.js`, `src/server/sockets/*`, `src/ui/pages/AdminPage.js`, `src/database/seed.js`

## API

| Метод | Путь | Описание |
|-------|------|----------|
| POST | `/api/auth/register` | Регистрация |
| POST | `/api/auth/login` | Вход |
| GET | `/api/auth/me` | Текущий пользователь |
| POST | `/api/auth/become-seller` | Заявка на продавца |
| GET | `/api/products` | Список товаров |
| GET | `/api/products/:id` | Товар + 3D модель |
| POST | `/api/products` | Создать товар (seller) |
| GET | `/api/seller/analytics` | Аналитика (seller) |
| GET | `/api/products/:id/reviews` | Отзывы |
| POST | `/api/products/:id/reviews` | Оставить отзыв |
| GET | `/api/admin/*` | Админ-панель |

## Ссылки

- Шаблон архитектуры: [Gabryelf/Volumetric-Graphics-Js v0.0.8](https://github.com/Gabryelf/Volumetric-Graphics-Js/tree/v0.0.8)
- Текстуры: [Poliigon](https://www.poliigon.com)
- 3D библиотека: [Three.js](https://threejs.org)

## Лицензия

MIT
