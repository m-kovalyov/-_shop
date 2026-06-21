import { dbManager } from '../../database/DatabaseManager.js';

export async function categoryRoutes(fastify) {
    fastify.get('/api/categories', async () => {
        const result = await dbManager.query(`
            SELECT DISTINCT COALESCE(c.name, p.category) AS name, c.id
            FROM products p
            LEFT JOIN categories c ON c.id = p.category_id
            WHERE p.is_active = TRUE
              AND COALESCE(c.name, p.category) IS NOT NULL
              AND COALESCE(c.name, p.category) <> ''
            ORDER BY name
        `);
        return { categories: result.rows };
    });

    fastify.get('/api/seller/categories', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request) => {
        const result = await dbManager.query(
            `SELECT c.*, COUNT(p.id) AS product_count
             FROM categories c
             LEFT JOIN products p ON p.category_id = c.id AND p.is_active = TRUE
             WHERE c.seller_id = $1
             GROUP BY c.id
             ORDER BY c.name`,
            [request.user.id]
        );
        return { categories: result.rows };
    });

    fastify.post('/api/seller/categories', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request, reply) => {
        const { name } = request.body ?? {};
        const trimmed = name?.trim();

        if (!trimmed || trimmed.length < 2) {
            return reply.code(400).send({ error: 'Название категории минимум 2 символа' });
        }

        if (trimmed.length > 100) {
            return reply.code(400).send({ error: 'Название категории слишком длинное' });
        }

        try {
            const result = await dbManager.query(
                `INSERT INTO categories (seller_id, name)
                 VALUES ($1, $2)
                 ON CONFLICT (seller_id, name) DO UPDATE SET name = EXCLUDED.name
                 RETURNING *`,
                [request.user.id, trimmed]
            );
            return { category: result.rows[0] };
        } catch (err) {
            console.error('[categories]', err);
            return reply.code(500).send({ error: 'Не удалось создать категорию' });
        }
    });
}

export async function resolveCategory(db, sellerId, { category_id, category_name, category }) {
    if (category_id) {
        const cat = await db.query(
            'SELECT id, name FROM categories WHERE id = $1 AND seller_id = $2',
            [category_id, sellerId]
        );
        if (cat.rows.length === 0) {
            throw new Error('CATEGORY_NOT_FOUND');
        }
        return cat.rows[0];
    }

    const name = (category_name || category || '').trim();
    if (!name) {
        return { id: null, name: 'Прочее' };
    }

    const result = await db.query(
        `INSERT INTO categories (seller_id, name)
         VALUES ($1, $2)
         ON CONFLICT (seller_id, name) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, name`,
        [sellerId, name]
    );
    return result.rows[0];
}
