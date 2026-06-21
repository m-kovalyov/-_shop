import { dbManager } from '../../database/DatabaseManager.js';
import { hashPassword, comparePassword, sanitizeUser } from '../utils/auth.js';

export async function authRoutes(fastify) {
    fastify.post('/api/auth/register', async (request, reply) => {
        const { email, password, name } = request.body ?? {};

        if (!email || !password || !name) {
            return reply.code(400).send({ error: 'Заполните все поля' });
        }

        if (password.length < 6) {
            return reply.code(400).send({ error: 'Пароль минимум 6 символов' });
        }

        try {
            const existing = await dbManager.query(
                'SELECT id FROM users WHERE email = $1',
                [email.toLowerCase()]
            );

            if (existing.rows.length > 0) {
                return reply.code(409).send({ error: 'Email уже зарегистрирован' });
            }

            const passwordHash = await hashPassword(password);
            const result = await dbManager.query(
                `INSERT INTO users (email, password_hash, name, role)
                 VALUES ($1, $2, $3, 'buyer')
                 RETURNING id, email, name, role, seller_status, created_at`,
                [email.toLowerCase(), passwordHash, name]
            );

            const user = result.rows[0];
            const token = fastify.jwt.sign({
                id: user.id,
                email: user.email,
                role: user.role
            });

            return { user, token };
        } catch (err) {
            fastify.log.error(err);
            return reply.code(500).send({ error: 'Ошибка регистрации' });
        }
    });

    fastify.post('/api/auth/login', async (request, reply) => {
        const { email, password } = request.body ?? {};

        if (!email || !password) {
            return reply.code(400).send({ error: 'Введите email и пароль' });
        }

        try {
            const result = await dbManager.query(
                'SELECT * FROM users WHERE email = $1',
                [email.toLowerCase()]
            );

            if (result.rows.length === 0) {
                return reply.code(401).send({ error: 'Неверный email или пароль' });
            }

            const user = result.rows[0];
            const valid = await comparePassword(password, user.password_hash);

            if (!valid) {
                return reply.code(401).send({ error: 'Неверный email или пароль' });
            }

            const token = fastify.jwt.sign({
                id: user.id,
                email: user.email,
                role: user.role
            });

            return { user: sanitizeUser(user), token };
        } catch (err) {
            fastify.log.error(err);
            return reply.code(500).send({ error: 'Ошибка входа' });
        }
    });

    fastify.get('/api/auth/me', {
        onRequest: [fastify.authenticate]
    }, async (request) => {
        const result = await dbManager.query(
            'SELECT id, email, name, role, seller_status, created_at FROM users WHERE id = $1',
            [request.user.id]
        );
        return { user: result.rows[0] };
    });

    fastify.post('/api/auth/become-seller', {
        onRequest: [fastify.authenticate]
    }, async (request, reply) => {
        const { shop_name, description } = request.body ?? {};
        const userId = request.user.id;

        if (!shop_name) {
            return reply.code(400).send({ error: 'Укажите название магазина' });
        }

        const user = await dbManager.query('SELECT role, seller_status FROM users WHERE id = $1', [userId]);

        if (user.rows[0].role === 'seller') {
            return reply.code(400).send({ error: 'Вы уже продавец' });
        }

        if (user.rows[0].seller_status === 'pending') {
            return reply.code(400).send({ error: 'Заявка уже на рассмотрении' });
        }

        await dbManager.query(
            `INSERT INTO seller_requests (user_id, shop_name, description)
             VALUES ($1, $2, $3)`,
            [userId, shop_name, description ?? '']
        );

        await dbManager.query(
            `UPDATE users SET seller_status = 'pending', updated_at = NOW() WHERE id = $1`,
            [userId]
        );

        fastify.io?.emit('sellerRequest', { userId, shop_name });

        return { message: 'Заявка отправлена на рассмотрение' };
    });
}
