import { dbManager } from '../../database/DatabaseManager.js';
import { deleteProductById, deleteUserById } from '../utils/deleteHelpers.js';

export async function adminRoutes(fastify) {
    fastify.get('/api/admin/users', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async () => {
        const result = await dbManager.query(
            `SELECT id, email, name, role, seller_status, created_at
             FROM users ORDER BY created_at DESC`
        );
        return { users: result.rows };
    });

    fastify.delete('/api/admin/users/:id', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async (request, reply) => {
        const userId = Number(request.params.id);

        if (!userId || Number.isNaN(userId)) {
            return reply.code(400).send({ error: 'Некорректный ID пользователя' });
        }

        if (userId === Number(request.user.id)) {
            return reply.code(400).send({ error: 'Нельзя удалить себя' });
        }

        const result = await deleteUserById(userId);
        if (!result.ok) {
            return reply.code(result.status).send({ error: result.error });
        }

        fastify.io?.emit('userDeleted', { userId });
        return { message: 'Пользователь удалён' };
    });

    fastify.put('/api/admin/users/:id/role', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async (request, reply) => {
        const { id } = request.params;
        const { role } = request.body ?? {};

        if (!['buyer', 'seller', 'admin'].includes(role)) {
            return reply.code(400).send({ error: 'Недопустимая роль' });
        }

        const userId = Number(id);
        if (!userId || Number.isNaN(userId)) {
            return reply.code(400).send({ error: 'Некорректный ID пользователя' });
        }

        try {
            const result = await dbManager.query(
                `UPDATE users SET
                    role = $1,
                    seller_status = CASE
                        WHEN $2 = 'seller' THEN 'approved'
                        ELSE 'none'
                    END,
                    updated_at = NOW()
                 WHERE id = $3
                 RETURNING id, email, name, role, seller_status`,
                [role, role, userId]
            );

            if (result.rows.length === 0) {
                return reply.code(404).send({ error: 'Пользователь не найден' });
            }

            return { user: result.rows[0] };
        } catch (err) {
            console.error('[admin] update role:', err);
            return reply.code(500).send({ error: 'Не удалось обновить роль пользователя' });
        }
    });

    fastify.get('/api/admin/seller-requests', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async () => {
        const result = await dbManager.query(
            `SELECT sr.*, u.email, u.name
             FROM seller_requests sr
             JOIN users u ON u.id = sr.user_id
             WHERE sr.status = 'pending'
             ORDER BY sr.created_at ASC`
        );
        return { requests: result.rows };
    });

    fastify.put('/api/admin/seller-requests/:id', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async (request, reply) => {
        const { id } = request.params;
        const { status } = request.body ?? {};

        if (!['approved', 'rejected'].includes(status)) {
            return reply.code(400).send({ error: 'Статус: approved или rejected' });
        }

        const req = await dbManager.query(
            'SELECT user_id FROM seller_requests WHERE id = $1',
            [id]
        );

        if (req.rows.length === 0) {
            return reply.code(404).send({ error: 'Заявка не найдена' });
        }

        const userId = req.rows[0].user_id;

        await dbManager.query(
            `UPDATE seller_requests SET status = $1, reviewed_by = $2 WHERE id = $3`,
            [status, request.user.id, id]
        );

        if (status === 'approved') {
            await dbManager.query(
                `UPDATE users SET role = 'seller', seller_status = 'approved', updated_at = NOW()
                 WHERE id = $1`,
                [userId]
            );
        } else {
            await dbManager.query(
                `UPDATE users SET seller_status = 'rejected', updated_at = NOW() WHERE id = $1`,
                [userId]
            );
        }

        fastify.io?.emit('sellerRequestUpdated', { userId, status });
        return { message: status === 'approved' ? 'Продавец одобрен' : 'Заявка отклонена' };
    });

    fastify.get('/api/admin/products', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async () => {
        const result = await dbManager.query(
            `SELECT p.*, u.name AS seller_name FROM products p
             LEFT JOIN users u ON u.id = p.seller_id
             ORDER BY p.created_at DESC`
        );
        return { products: result.rows };
    });

    fastify.delete('/api/admin/products/:id', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async (request, reply) => {
        const result = await deleteProductById(request.params.id);
        if (!result.ok) {
            return reply.code(result.status).send({ error: result.error });
        }

        fastify.io?.emit('productDeleted', { productId: Number(request.params.id) });
        return { message: 'Товар удалён' };
    });

    fastify.get('/api/admin/stats', {
        onRequest: [fastify.authenticate, fastify.requireAdmin]
    }, async () => {
        const stats = await dbManager.query(`
            SELECT
                (SELECT COUNT(*) FROM users) AS total_users,
                (SELECT COUNT(*) FROM users WHERE role = 'buyer') AS buyers,
                (SELECT COUNT(*) FROM users WHERE role = 'seller') AS sellers,
                (SELECT COUNT(*) FROM products WHERE is_active = TRUE) AS active_products,
                (SELECT COUNT(*) FROM reviews) AS total_reviews,
                (SELECT COUNT(*) FROM seller_requests WHERE status = 'pending') AS pending_requests
        `);
        return { stats: stats.rows[0] };
    });
}
