import 'dotenv/config';
import Fastify from 'fastify';
import fastifyStatic from '@fastify/static';
import fastifyCors from '@fastify/cors';
import fastifyJwt from '@fastify/jwt';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { dbManager } from './src/database/DatabaseManager.js';
import { authRoutes } from './src/server/routes/auth.js';
import { productRoutes } from './src/server/routes/products.js';
import { reviewRoutes } from './src/server/routes/reviews.js';
import { adminRoutes } from './src/server/routes/admin.js';
import { categoryRoutes } from './src/server/routes/categories.js';
import { orderRoutes } from './src/server/routes/orders.js';
import { uploadRoutes } from './src/server/routes/upload.js';
import { initSocketIO } from './src/server/sockets/index.js';
import multipart from '@fastify/multipart';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const PORT = Number(process.env.PORT) || 8000;
const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/shop3d';
const JWT_SECRET = process.env.JWT_SECRET || '2f880233f61303c89249a8162e00c105a9b13391baa01aafc240d44e37aeeaac';

const fastify = Fastify({ logger: false });

await fastify.register(fastifyCors, { origin: true });

await fastify.register(fastifyJwt, { secret: JWT_SECRET });

await fastify.register(multipart, {
    limits: { fileSize: 50 * 1024 * 1024 }
});

fastify.decorate('authenticate', async function (request, reply) {
    try {
        await request.jwtVerify();
    } catch {
        return reply.code(401).send({ error: 'Требуется авторизация' });
    }
});

fastify.decorate('requireSeller', async function (request, reply) {
    if (!['seller', 'admin'].includes(request.user?.role)) {
        return reply.code(403).send({ error: 'Доступ только для продавцов' });
    }
});

fastify.decorate('requireAdmin', async function (request, reply) {
    if (request.user?.role !== 'admin') {
        return reply.code(403).send({ error: 'Доступ только для администраторов' });
    }
});

fastify.addHook('onRequest', async (request) => {
    const authHeader = request.headers.authorization;
    if (authHeader?.startsWith('Bearer ')) {
        try {
            await request.jwtVerify();
        } catch {
            // optional auth — ignore invalid token
        }
    }
});

await fastify.register(fastifyStatic, {
    root: __dirname,
    wildcard: true
});

await authRoutes(fastify);
await productRoutes(fastify);
await reviewRoutes(fastify);
await adminRoutes(fastify);
await uploadRoutes(fastify);
await categoryRoutes(fastify);
await orderRoutes(fastify);

fastify.get('/api/health', async () => ({
    status: 'ok',
    db: dbManager.isConnected()
}));

fastify.setNotFoundHandler(async (request, reply) => {
    if (request.url.startsWith('/api/')) {
        return reply.code(404).send({ error: 'Не найдено' });
    }

    return reply.sendFile('index.html');
});

const dbConnected = await dbManager.usePostgres(DATABASE_URL);

if (!dbConnected) {
    console.warn('[WARN] PostgreSQL недоступна — запустите БД и проверьте DATABASE_URL');
}

initSocketIO(fastify.server, fastify);

await fastify.listen({ port: PORT, host: '0.0.0.0' });
console.log(`http://localhost:${PORT}`);
