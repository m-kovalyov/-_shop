import pg from 'pg';

const { Pool } = pg;

export class PostgresProvider {
    constructor(connectionString) {
        this.connectionString = connectionString;
        this.pool = null;
    }

    async connect() {
        try {
            const useSsl = this.connectionString.includes('render.com') ||
                process.env.DATABASE_SSL === 'true';

            this.pool = new Pool({
                connectionString: this.connectionString,
                ssl: useSsl ? { rejectUnauthorized: false } : false
            });

            await this.pool.query('SELECT 1');
            await this._initSchema();
            console.log('[DB] PostgreSQL подключена');
            return true;
        } catch (err) {
            console.error('[DB] Ошибка подключения:', err.message);
            this.pool = null;
            return false;
        }
    }

    async _initSchema() {
        await this.pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password_hash VARCHAR(255) NOT NULL,
                name VARCHAR(100) NOT NULL,
                role VARCHAR(20) NOT NULL DEFAULT 'buyer'
                    CHECK (role IN ('buyer', 'seller', 'admin')),
                seller_status VARCHAR(20) DEFAULT 'none'
                    CHECK (seller_status IN ('none', 'pending', 'approved', 'rejected')),
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS products (
                id SERIAL PRIMARY KEY,
                seller_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                title VARCHAR(255) NOT NULL,
                description TEXT,
                price DECIMAL(10, 2) NOT NULL,
                category VARCHAR(100),
                model_url VARCHAR(500) NOT NULL,
                model_id VARCHAR(100),
                texture_set VARCHAR(100),
                model_scale REAL DEFAULT 1.0,
                stock INTEGER DEFAULT 1,
                views INTEGER DEFAULT 0,
                favorites INTEGER DEFAULT 0,
                is_active BOOLEAN DEFAULT TRUE,
                image_url VARCHAR(500),
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS product_views (
                id SERIAL PRIMARY KEY,
                product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
                user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                viewed_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS reviews (
                id SERIAL PRIMARY KEY,
                product_id INTEGER REFERENCES products(id) ON DELETE CASCADE,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
                text TEXT,
                pros TEXT,
                cons TEXT,
                is_verified BOOLEAN DEFAULT FALSE,
                helpful_count INTEGER DEFAULT 0,
                created_at TIMESTAMP DEFAULT NOW(),
                UNIQUE(product_id, user_id)
            );

            CREATE TABLE IF NOT EXISTS seller_requests (
                id SERIAL PRIMARY KEY,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                shop_name VARCHAR(255) NOT NULL,
                description TEXT,
                status VARCHAR(20) DEFAULT 'pending'
                    CHECK (status IN ('pending', 'approved', 'rejected')),
                reviewed_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
                created_at TIMESTAMP DEFAULT NOW()
            );

            CREATE INDEX IF NOT EXISTS idx_products_seller ON products(seller_id);
            CREATE INDEX IF NOT EXISTS idx_reviews_product ON reviews(product_id);
            CREATE INDEX IF NOT EXISTS idx_product_views_product ON product_views(product_id);

            CREATE TABLE IF NOT EXISTS categories (
                id SERIAL PRIMARY KEY,
                seller_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                name VARCHAR(100) NOT NULL,
                created_at TIMESTAMP DEFAULT NOW(),
                UNIQUE(seller_id, name)
            );

            CREATE TABLE IF NOT EXISTS orders (
                id SERIAL PRIMARY KEY,
                user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
                status VARCHAR(20) NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('pending', 'confirmed', 'shipped', 'delivered', 'cancelled')),
                total DECIMAL(10, 2) NOT NULL,
                shipping_address TEXT NOT NULL,
                phone VARCHAR(50),
                notes TEXT,
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );

            CREATE TABLE IF NOT EXISTS order_items (
                id SERIAL PRIMARY KEY,
                order_id INTEGER NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
                product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
                seller_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
                title VARCHAR(255) NOT NULL,
                price DECIMAL(10, 2) NOT NULL,
                quantity INTEGER NOT NULL DEFAULT 1 CHECK (quantity > 0)
            );

            CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
            CREATE INDEX IF NOT EXISTS idx_order_items_order ON order_items(order_id);
            CREATE INDEX IF NOT EXISTS idx_categories_seller ON categories(seller_id);
        `);

        await this.pool.query(`
            ALTER TABLE products ADD COLUMN IF NOT EXISTS image_url VARCHAR(500)
        `);
        await this.pool.query(`
            ALTER TABLE products ADD COLUMN IF NOT EXISTS category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL
        `);

        await this._migrateForeignKeys().catch((err) => {
            console.warn('[DB] FK migration warning:', err.message);
        });
    }

    async _migrateForeignKeys() {
        const rules = [
            { table: 'products', column: 'seller_id', refTable: 'users', refColumn: 'id', onDelete: 'SET NULL' },
            { table: 'products', column: 'category_id', refTable: 'categories', refColumn: 'id', onDelete: 'SET NULL' },
            { table: 'product_views', column: 'product_id', refTable: 'products', refColumn: 'id', onDelete: 'CASCADE' },
            { table: 'product_views', column: 'user_id', refTable: 'users', refColumn: 'id', onDelete: 'SET NULL' },
            { table: 'reviews', column: 'product_id', refTable: 'products', refColumn: 'id', onDelete: 'CASCADE' },
            { table: 'reviews', column: 'user_id', refTable: 'users', refColumn: 'id', onDelete: 'CASCADE' },
            { table: 'seller_requests', column: 'user_id', refTable: 'users', refColumn: 'id', onDelete: 'CASCADE' },
            { table: 'seller_requests', column: 'reviewed_by', refTable: 'users', refColumn: 'id', onDelete: 'SET NULL' },
            { table: 'categories', column: 'seller_id', refTable: 'users', refColumn: 'id', onDelete: 'CASCADE' },
            { table: 'orders', column: 'user_id', refTable: 'users', refColumn: 'id', onDelete: 'CASCADE' },
            { table: 'order_items', column: 'order_id', refTable: 'orders', refColumn: 'id', onDelete: 'CASCADE' },
            { table: 'order_items', column: 'product_id', refTable: 'products', refColumn: 'id', onDelete: 'SET NULL' },
            { table: 'order_items', column: 'seller_id', refTable: 'users', refColumn: 'id', onDelete: 'SET NULL' }
        ];

        for (const rule of rules) {
            const existing = await this.pool.query(
                `SELECT tc.constraint_name, rc.delete_rule
                 FROM information_schema.table_constraints tc
                 JOIN information_schema.key_column_usage kcu
                   ON tc.constraint_name = kcu.constraint_name
                  AND tc.table_schema = kcu.table_schema
                 JOIN information_schema.referential_constraints rc
                   ON rc.constraint_name = tc.constraint_name
                  AND rc.constraint_schema = tc.table_schema
                 WHERE tc.constraint_type = 'FOREIGN KEY'
                   AND tc.table_schema = 'public'
                   AND tc.table_name = $1
                   AND kcu.column_name = $2`,
                [rule.table, rule.column]
            );

            const expectedRule = rule.onDelete.toUpperCase();
            const current = existing.rows[0];

            if (current && current.delete_rule === expectedRule) {
                continue;
            }

            if (current) {
                await this.pool.query(
                    `ALTER TABLE ${rule.table} DROP CONSTRAINT "${current.constraint_name}"`
                );
            }

            const constraintName = `${rule.table}_${rule.column}_fkey`;
            await this.pool.query(
                `ALTER TABLE ${rule.table}
                 ADD CONSTRAINT ${constraintName}
                 FOREIGN KEY (${rule.column})
                 REFERENCES ${rule.refTable}(${rule.refColumn})
                 ON DELETE ${rule.onDelete}`
            );
        }
    }

    getPool() {
        return this.pool;
    }

    async query(text, params) {
        return this.pool.query(text, params);
    }
}
