import { mkdir, writeFile } from 'fs/promises';
import { randomUUID } from 'crypto';
import { join, extname } from 'path';
import { fileURLToPath } from 'url';
import { dirname } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const UPLOAD_IMAGES = join(__dirname, '../../../public/uploads/products');
const UPLOAD_MODELS = join(__dirname, '../../../public/uploads/models');

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MODEL_TYPES = ['model/gltf-binary', 'model/gltf+json', 'application/octet-stream'];
const MODEL_EXT = ['.glb', '.gltf'];

const IMAGE_EXT = {
    'image/jpeg': '.jpg',
    'image/png': '.png',
    'image/webp': '.webp',
    'image/gif': '.gif'
};

async function readUpload(data, maxSize) {
    const chunks = [];
    let size = 0;

    for await (const chunk of data.file) {
        size += chunk.length;
        if (size > maxSize) {
            throw new Error(`MAX_SIZE:${maxSize}`);
        }
        chunks.push(chunk);
    }

    return Buffer.concat(chunks);
}

function isImage(data) {
    return IMAGE_TYPES.includes(data.mimetype);
}

function isModel(data) {
    const ext = extname(data.filename?.toLowerCase() ?? '');
    return MODEL_EXT.includes(ext) || MODEL_TYPES.includes(data.mimetype);
}

async function saveUpload(data, { validate, extMap, maxSize, uploadDir, urlPrefix, fallbackExt }) {
    if (!validate(data)) {
        throw new Error('INVALID_TYPE');
    }

    const buffer = await readUpload(data, maxSize);
    const ext = extMap?.[data.mimetype] || extname(data.filename?.toLowerCase() ?? '') || fallbackExt;
    const outName = `${randomUUID()}${ext}`;
    const filepath = join(uploadDir, outName);

    await writeFile(filepath, buffer);
    return `${urlPrefix}/${outName}`;
}

export async function uploadRoutes(fastify) {
    await mkdir(UPLOAD_IMAGES, { recursive: true });
    await mkdir(UPLOAD_MODELS, { recursive: true });

    fastify.post('/api/upload/product-image', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request, reply) => {
        try {
            const data = await request.file();
            if (!data) {
                return reply.code(400).send({ error: 'Файл не выбран' });
            }

            const url = await saveUpload(data, {
                validate: isImage,
                extMap: IMAGE_EXT,
                maxSize: 5 * 1024 * 1024,
                uploadDir: UPLOAD_IMAGES,
                urlPrefix: '/public/uploads/products',
                fallbackExt: '.jpg'
            });

            return { url };
        } catch (err) {
            if (err.message.startsWith('MAX_SIZE')) {
                return reply.code(400).send({ error: 'Максимальный размер — 5 МБ' });
            }
            if (err.message === 'INVALID_TYPE') {
                return reply.code(400).send({ error: 'Допустимы JPG, PNG, WebP, GIF' });
            }
            console.error('[upload:image]', err);
            return reply.code(500).send({ error: 'Ошибка загрузки изображения' });
        }
    });

    fastify.post('/api/upload/product-model', {
        onRequest: [fastify.authenticate, fastify.requireSeller]
    }, async (request, reply) => {
        try {
            const data = await request.file();
            if (!data) {
                return reply.code(400).send({ error: 'Файл не выбран' });
            }

            const url = await saveUpload(data, {
                validate: isModel,
                extMap: null,
                maxSize: 50 * 1024 * 1024,
                uploadDir: UPLOAD_MODELS,
                urlPrefix: '/public/uploads/models',
                fallbackExt: '.glb'
            });

            return { url };
        } catch (err) {
            if (err.message.startsWith('MAX_SIZE')) {
                return reply.code(400).send({ error: 'Максимальный размер модели — 50 МБ' });
            }
            if (err.message === 'INVALID_TYPE') {
                return reply.code(400).send({ error: 'Допустимы только GLB и GLTF' });
            }
            console.error('[upload:model]', err);
            return reply.code(500).send({ error: 'Ошибка загрузки модели' });
        }
    });
}
