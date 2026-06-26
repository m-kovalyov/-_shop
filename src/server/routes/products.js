import { dbManager } from '../../database/DatabaseManager.js';
import { resolveCategory } from './categories.js';
import { deleteProductById } from '../utils/deleteHelpers.js';

export async function productRoutes(fastify) {
    fastify.get('/api/products', async (request) => {
        const { category, search, seller_id } = request.query ?? {};
        let query = `
            SELECT p.*, u.name AS seller_name,
                   COALESCE(c.name, p.category) AS category,
                   COALESCE(AVG(r.rating), 0) AS avg_rating,
                   COUNT(r.id) AS review_count
            FROM products p
            LEFT JOIN users u ON p.seller_id = u.id
            LEFT JOIN categories c ON c.id = p.category_id
            LEFT JOIN reviews r ON r.product_id = p.id
            WHERE p.is_active = TRUE
        `;
        const params = [];

        if (category) {
            params.push(category);
            query += ` AND COALESCE(c.name, p.category) = $${params.length}`;
        }

        if (search) {
            params.push(`%${search}%`);
            query += ` AND (p.title ILIKE $${params.length} OR p.description ILIKE $${params.length})`;
        }

        if (seller_id) {
            params.push(seller_id);
            query += ` AND p.seller_id = $${params.length}`;
        }

        query += ' GROUP BY p.id, u.name, c.name ORDER BY p.created_at DESC';

        const result = await dbManager.query(query, params);
        return { products: result.rows };
    });

    fastify.get('/api/products/:id', async (request, reply) => {
        const { id } = request.params;

        const result = await dbManager.query(
            `SELECT p.*, u.name AS seller_name,
                    COALESCE(c.name, p.category) AS category,
                    COALESCE(AVG(r.rating), 0) AS avg_rating,
                    COUNT(r.id) AS review_count
             FROM products p
             LEFT JOIN users u ON p.seller_id = u.id
             LEFT JOIN categories c ON c.id = p.category_id
             LEFT JOIN reviews r ON r.product_id = p.id
             WHERE p.id = $1 AND p.is_active = TRUE
             GROUP BY p.id, u.name, c.name`,
            [id]
        );

        if (result.rows.length === 0) {
            return reply.code(404).send({ error: 'Товар не найден' });
        }

        await dbManager.query(
            'UPDATE products SET views = views + 1 WHERE id = $1',
            [id]
        );

        const userId = request.user?.id ?? null;
        await dbManager.query(
            'INSERT INTO product_views (product_id, user_id) VALUES ($1, $2)',
            [id, userId]
        );

        fastify.io?.emit('productView', { productId: Number(id) });

        return { product: { ...result.rows[0], views: result.rows[0].views + 1 } };
    });

    fastify.post('/api/products', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request, reply) => {
        const { title, description, price, category, category_id, category_name,
            model_url, model_id, texture_set, model_scale, stock, image_url } = request.body ?? {};

        if (!title || !price || !model_url) {
            return reply.code(400).send({ error: 'Заполните обязательные поля' });
        }

        let categoryRow;
        try {
            categoryRow = await resolveCategory(dbManager, request.user.id, {
                category_id, category_name, category
            });
        } catch (err) {
            if (err.message === 'CATEGORY_NOT_FOUND') {
                return reply.code(400).send({ error: 'Категория не найдена' });
            }
            throw err;
        }

        const result = await dbManager.query(
            `INSERT INTO products (seller_id, title, description, price, category, category_id, model_url, model_id, texture_set, model_scale, stock, image_url)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
             RETURNING *`,
            [
                request.user.id,
                title,
                description ?? '',
                price,
                categoryRow.name,
                categoryRow.id,
                model_url,
                model_id ?? null,
                texture_set ?? null,
                model_scale ?? 1.0,
                stock ?? 1,
                image_url ?? null
            ]
        );

        fastify.io?.emit('newProduct', result.rows[0]);
        return { product: result.rows[0] };
    });

    fastify.put('/api/products/:id', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request, reply) => {
        const { id } = request.params;
        const { title, description, price, category, stock, is_active } = request.body ?? {};

        const existing = await dbManager.query(
            'SELECT seller_id FROM products WHERE id = $1',
            [id]
        );

        if (existing.rows.length === 0) {
            return reply.code(404).send({ error: 'Товар не найден' });
        }

        if (Number(existing.rows[0].seller_id) !== Number(request.user.id) && request.user.role !== 'admin') {
            return reply.code(403).send({ error: 'Нет прав на редактирование' });
        }

        const result = await dbManager.query(
            `UPDATE products SET
                title = COALESCE($1, title),
                description = COALESCE($2, description),
                price = COALESCE($3, price),
                category = COALESCE($4, category),
                stock = COALESCE($5, stock),
                is_active = COALESCE($6, is_active),
                updated_at = NOW()
             WHERE id = $7
             RETURNING *`,
            [title, description, price, category, stock, is_active, id]
        );

        return { product: result.rows[0] };
    });

    fastify.delete('/api/products/:id', {
        onRequest: [fastify.authenticate]
    }, async (request, reply) => {
        const productId = Number(request.params.id);

        const existing = await dbManager.query(
            'SELECT seller_id FROM products WHERE id = $1',
            [productId]
        );

        if (existing.rows.length === 0) {
            return reply.code(404).send({ error: 'Товар не найден' });
        }

        const isOwner = Number(existing.rows[0].seller_id) === Number(request.user.id);
        const isAdmin = request.user.role === 'admin';

        if (!isOwner && !isAdmin) {
            return reply.code(403).send({ error: 'Нет прав на удаление' });
        }

        const result = await deleteProductById(productId);
        if (!result.ok) {
            return reply.code(result.status).send({ error: result.error });
        }

        fastify.io?.emit('productDeleted', { productId });
        return { message: 'Товар удалён' };
    });

    fastify.get('/api/seller/analytics', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request) => {
        const sellerId = request.user.id;

        const stats = await dbManager.query(
            `SELECT
                COUNT(DISTINCT p.id) AS total_products,
                COALESCE(SUM(p.views), 0) AS total_views,
                COALESCE(SUM(p.favorites), 0) AS total_favorites,
                COALESCE(AVG(r.rating), 0) AS avg_rating
             FROM products p
             LEFT JOIN reviews r ON r.product_id = p.id
             WHERE p.seller_id = $1`,
            [sellerId]
        );

        const topProducts = await dbManager.query(
            `SELECT id, title, views, favorites, price,
                    (SELECT COUNT(*) FROM product_views pv WHERE pv.product_id = p.id
                     AND pv.viewed_at > NOW() - INTERVAL '7 days') AS views_week
             FROM products p
             WHERE p.seller_id = $1 AND p.is_active = TRUE
             ORDER BY views DESC
             LIMIT 10`,
            [sellerId]
        );

        const dailyViews = await dbManager.query(
            `SELECT DATE(pv.viewed_at) AS date, COUNT(*) AS count
             FROM product_views pv
             JOIN products p ON p.id = pv.product_id
             WHERE p.seller_id = $1
               AND pv.viewed_at > NOW() - INTERVAL '30 days'
             GROUP BY DATE(pv.viewed_at)
             ORDER BY date`,
            [sellerId]
        );

        return {
            stats: stats.rows[0],
            topProducts: topProducts.rows,
            dailyViews: dailyViews.rows
        };
    });
}
