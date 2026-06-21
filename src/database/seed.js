import 'dotenv/config';
import { dbManager } from './DatabaseManager.js';
import { hashPassword } from '../server/utils/auth.js';

const DATABASE_URL = process.env.DATABASE_URL || 'postgresql://postgres:postgres@localhost:5432/shop3d';

const SEED_PRODUCTS = [
    {
        title: 'Деревянный стул Oak',
        description: 'Эргономичный стул из дуба с PBR-текстурами Poliigon Wood Oak. Идеален для современного интерьера.',
        price: 12500,
        category: 'furniture',
        model_url: '/models/wooden-chair.glb',
        model_id: 'wooden-chair',
        texture_set: 'poliigon-wood-oak',
        model_scale: 1.2
    },
    {
        title: 'Лампа Brushed Metal',
        description: 'Настольная лампа с металлическим корпусом. Текстура Poliigon Metal Brushed Steel.',
        price: 8900,
        category: 'lighting',
        model_url: '/models/modern-lamp.glb',
        model_id: 'modern-lamp',
        texture_set: 'poliigon-metal-brushed',
        model_scale: 1.0
    },
    {
        title: 'Керамическая ваза White',
        description: 'Минималистичная ваза с керамической текстурой Poliigon Ceramic White.',
        price: 4500,
        category: 'decor',
        model_url: '/models/ceramic-vase.glb',
        model_id: 'ceramic-vase',
        texture_set: 'poliigon-ceramic-white',
        model_scale: 1.5
    },
    {
        title: 'Кожаный диван Brown Leather',
        description: 'Двухместный диван с натуральной кожаной обивкой. Текстура Poliigon Leather Brown.',
        price: 89900,
        category: 'furniture',
        model_url: '/models/leather-sofa.glb',
        model_id: 'leather-sofa',
        texture_set: 'poliigon-leather-brown',
        model_scale: 0.8
    }
];

async function seed() {
    const connected = await dbManager.usePostgres(DATABASE_URL);
    if (!connected) {
        console.error('Не удалось подключиться к PostgreSQL');
        process.exit(1);
    }

    const adminHash = await hashPassword('admin123');
    const sellerHash = await hashPassword('seller123');

    await dbManager.query(`
        INSERT INTO users (email, password_hash, name, role, seller_status)
        VALUES
            ('admin@3dshop.ru', $1, 'Администратор', 'admin', 'approved'),
            ('seller@3dshop.ru', $2, 'Демо Продавец', 'seller', 'approved')
        ON CONFLICT (email) DO NOTHING
    `, [adminHash, sellerHash]);

    const seller = await dbManager.query(
        "SELECT id FROM users WHERE email = 'seller@3dshop.ru'"
    );

    if (seller.rows.length > 0) {
        const sellerId = seller.rows[0].id;

        for (const product of SEED_PRODUCTS) {
            const exists = await dbManager.query(
                'SELECT id FROM products WHERE model_id = $1',
                [product.model_id]
            );

            if (exists.rows.length === 0) {
                await dbManager.query(
                    `INSERT INTO products (seller_id, title, description, price, category, model_url, model_id, texture_set, model_scale, views)
                     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
                    [
                        sellerId,
                        product.title,
                        product.description,
                        product.price,
                        product.category,
                        product.model_url,
                        product.model_id,
                        product.texture_set,
                        product.model_scale,
                        Math.floor(Math.random() * 200) + 50
                    ]
                );
                console.log(`+ Товар: ${product.title}`);
            }
        }
    }

    console.log('\n✅ Seed завершён');
    console.log('Админ: admin@3dshop.ru / admin123');
    console.log('Продавец: seller@3dshop.ru / seller123');
    process.exit(0);
}

seed().catch(err => {
    console.error(err);
    process.exit(1);
});
