import { PostgresProvider } from './PostgresProvider.js';

class DatabaseManager {
    constructor() {
        this.db = null;
        this.connected = false;
    }

    async usePostgres(connectionString) {
        this.db = new PostgresProvider(connectionString);
        this.connected = await this.db.connect();
        return this.connected;
    }

    getPool() {
        return this.db?.getPool() ?? null;
    }

    async query(text, params) {
        if (!this.db) throw new Error('База данных не подключена');
        return this.db.query(text, params);
    }

    isConnected() {
        return this.connected;
    }
}

export const dbManager = new DatabaseManager();
