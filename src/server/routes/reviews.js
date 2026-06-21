import { dbManager } from '../../database/DatabaseManager.js';

export async function reviewRoutes(fastify) {
    fastify.get('/api/products/:id/reviews', async (request) => {
        const { id } = request.params;

        const reviews = await dbManager.query(
            `SELECT r.*, u.name AS author_name
             FROM reviews r
             JOIN users u ON u.id = r.user_id
             WHERE r.product_id = $1
             ORDER BY r.helpful_count DESC, r.created_at DESC`,
            [id]
        );

        const summary = await dbManager.query(
            `SELECT
                COUNT(*) AS total,
                COALESCE(AVG(rating), 0) AS average,
                COUNT(*) FILTER (WHERE rating = 5) AS star5,
                COUNT(*) FILTER (WHERE rating = 4) AS star4,
                COUNT(*) FILTER (WHERE rating = 3) AS star3,
                COUNT(*) FILTER (WHERE rating = 2) AS star2,
                COUNT(*) FILTER (WHERE rating = 1) AS star1
             FROM reviews WHERE product_id = $1`,
            [id]
        );

        return {
            reviews: reviews.rows,
            summary: summary.rows[0]
        };
    });

    fastify.post('/api/products/:id/reviews', {
        onRequest: [fastify.authenticate]
    }, async (request, reply) => {
        const { id } = request.params;
        const { rating, text, pros, cons } = request.body ?? {};

        if (!rating || rating < 1 || rating > 5) {
            return reply.code(400).send({ error: 'Оценка от 1 до 5' });
        }

        if (!text || text.trim().length < 10) {
            return reply.code(400).send({ error: 'Отзыв минимум 10 символов' });
        }

        try {
            const result = await dbManager.query(
                `INSERT INTO reviews (product_id, user_id, rating, text, pros, cons, is_verified)
                 VALUES ($1, $2, $3, $4, $5, $6, TRUE)
                 RETURNING *`,
                [id, request.user.id, rating, text, pros ?? '', cons ?? '']
            );

            const author = await dbManager.query(
                'SELECT name FROM users WHERE id = $1',
                [request.user.id]
            );

            const review = { ...result.rows[0], author_name: author.rows[0].name };
            fastify.io?.emit('newReview', { productId: Number(id), review });

            return { review };
        } catch (err) {
            if (err.code === '23505') {
                return reply.code(409).send({ error: 'Вы уже оставили отзыв на этот товар' });
            }
            throw err;
        }
    });

    fastify.post('/api/reviews/:id/helpful', {
        onRequest: [fastify.authenticate]
    }, async (request, reply) => {
        const { id } = request.params;

        const result = await dbManager.query(
            `UPDATE reviews SET helpful_count = helpful_count + 1
             WHERE id = $1 RETURNING *`,
            [id]
        );

        if (result.rows.length === 0) {
            return reply.code(404).send({ error: 'Отзыв не найден' });
        }

        return { review: result.rows[0] };
    });
}
