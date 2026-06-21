import { mkdir } from 'fs/promises';
import { randomUUID } from 'crypto';
import { join, extname } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const UPLOAD_DIR = join(__dirname, '../../../public/uploads/products');
const MAX_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const EXT_MAP = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif'
};

export async function uploadRoutes(fastify) {
    await mkdir(UPLOAD_DIR, { recursive: true });

    fastify.post('/api/upload/product-image', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request, reply) => {
        const data = await request.file();

        if (!data) {
            return reply.code(400).send({ error: 'Файл не выбран' });
        }

        if (!ALLOWED_TYPES.includes(data.mimetype)) {
            return reply.code(400).send({ error: 'Допустимы JPG, PNG, WebP, GIF' });
        }

        const chunks = [];
        let size = 0;

        for await (const chunk of data.file) {
            size += chunk.length;
            if (size > MAX_SIZE) {
                return reply.code(400).send({ error: 'Максимальный размер — 5 МБ' });
            }
            chunks.push(chunk);
        }

        const ext = EXT_MAP[data.mimetype] || extname(data.filename) || '.jpg';
        const filename = `${randomUUID()}${ext}`;
        const filepath = join(UPLOAD_DIR, filename);

        const { writeFile } = await import('fs/promises');
        await writeFile(filepath, Buffer.concat(chunks));

        return { url: `/public/uploads/products/${filename}` };
    });
}
