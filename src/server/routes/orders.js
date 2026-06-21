import { dbManager } from '../../database/DatabaseManager.js';

export async function orderRoutes(fastify) {
    fastify.post('/api/orders', {
        onRequest: [fastify.authenticate]
    }, async (request, reply) => {
        const { items, shipping_address, phone, notes } = request.body ?? {};

        if (!Array.isArray(items) || items.length === 0) {
            return reply.code(400).send({ error: 'Корзина пуста' });
        }

        if (!shipping_address?.trim()) {
            return reply.code(400).send({ error: 'Укажите адрес доставки' });
        }

        const pool = dbManager.getPool();
        if (!pool) {
            return reply.code(503).send({ error: 'База данных недоступна' });
        }

        const client = await pool.connect();

        try {
            await client.query('BEGIN');

            let total = 0;
            const orderItems = [];

            for (const item of items) {
                const productId = Number(item.product_id);
                const quantity = Number(item.quantity) || 1;

                if (!productId || quantity < 1) {
                    throw new Error('INVALID_ITEM');
                }

                const product = await client.query(
                    `SELECT id, title, price, stock, seller_id, is_active
                     FROM products WHERE id = $1 FOR UPDATE`,
                    [productId]
                );

                if (product.rows.length === 0 || !product.rows[0].is_active) {
                    throw new Error(`NOT_FOUND:${productId}`);
                }

                const p = product.rows[0];

                if (p.stock < quantity) {
                    throw new Error(`STOCK:${p.title}`);
                }

                await client.query(
                    'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
                    [quantity, productId]
                );

                const lineTotal = Number(p.price) * quantity;
                total += lineTotal;

                orderItems.push({
                    product_id: p.id,
                    seller_id: p.seller_id,
                    title: p.title,
                    price: p.price,
                    quantity
                });
            }

            const orderResult = await client.query(
                `INSERT INTO orders (user_id, total, shipping_address, phone, notes)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING *`,
                [
                    request.user.id,
                    total,
                    shipping_address.trim(),
                    phone?.trim() ?? '',
                    notes?.trim() ?? ''
                ]
            );

            const order = orderResult.rows[0];

            for (const item of orderItems) {
                await client.query(
                    `INSERT INTO order_items (order_id, product_id, seller_id, title, price, quantity)
                     VALUES ($1, $2, $3, $4, $5, $6)`,
                    [order.id, item.product_id, item.seller_id, item.title, item.price, item.quantity]
                );
            }

            await client.query('COMMIT');

            fastify.io?.emit('newOrder', { orderId: order.id, userId: request.user.id });

            const itemsResult = await dbManager.query(
                'SELECT * FROM order_items WHERE order_id = $1',
                [order.id]
            );

            return {
                order: { ...order, items: itemsResult.rows }
            };
        } catch (err) {
            await client.query('ROLLBACK');

            if (err.message === 'INVALID_ITEM') {
                return reply.code(400).send({ error: 'Некорректные данные товара' });
            }
            if (err.message.startsWith('NOT_FOUND:')) {
                return reply.code(400).send({ error: 'Один из товаров недоступен' });
            }
            if (err.message.startsWith('STOCK:')) {
                const title = err.message.split(':')[1];
                return reply.code(400).send({ error: `Недостаточно на складе: ${title}` });
            }

            console.error('[orders]', err);
            return reply.code(500).send({ error: 'Не удалось оформить заказ' });
        } finally {
            client.release();
        }
    });

    fastify.get('/api/orders', {
        onRequest: [fastify.authenticate]
    }, async (request) => {
        const orders = await dbManager.query(
            `SELECT o.*,
                    (SELECT COUNT(*) FROM order_items oi WHERE oi.order_id = o.id) AS item_count
             FROM orders o
             WHERE o.user_id = $1
             ORDER BY o.created_at DESC`,
            [request.user.id]
        );
        return { orders: orders.rows };
    });

    fastify.get('/api/orders/:id', {
        onRequest: [fastify.authenticate]
    }, async (request, reply) => {
        const orderId = Number(request.params.id);

        const order = await dbManager.query(
            'SELECT * FROM orders WHERE id = $1 AND user_id = $2',
            [orderId, request.user.id]
        );

        if (order.rows.length === 0) {
            return reply.code(404).send({ error: 'Заказ не найден' });
        }

        const items = await dbManager.query(
            'SELECT * FROM order_items WHERE order_id = $1',
            [orderId]
        );

        return {
            order: { ...order.rows[0], items: items.rows }
        };
    });
}
