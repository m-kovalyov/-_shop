import { dbManager } from '../../database/DatabaseManager.js';

function parseDbError(err) {
    if (err.code === '23503') {
        return 'Невозможно удалить: есть связанные записи';
    }
    if (err.code === '23505') {
        return 'Конфликт данных';
    }
    return null;
}

export async function deleteProductById(productId) {
    const id = Number(productId);
    if (!id || Number.isNaN(id)) {
        return { ok: false, status: 400, error: 'Некорректный ID товара' };
    }

    const existing = await dbManager.query('SELECT id FROM products WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
        return { ok: false, status: 404, error: 'Товар не найден' };
    }

    try {
        await dbManager.query('DELETE FROM products WHERE id = $1', [id]);
        return { ok: true };
    } catch (err) {
        console.error('[db] delete product:', err);
        return { ok: false, status: 500, error: parseDbError(err) || 'Не удалось удалить товар' };
    }
}

export async function deleteUserById(userId) {
    const id = Number(userId);
    if (!id || Number.isNaN(id)) {
        return { ok: false, status: 400, error: 'Некорректный ID пользователя' };
    }

    const existing = await dbManager.query('SELECT id FROM users WHERE id = $1', [id]);
    if (existing.rows.length === 0) {
        return { ok: false, status: 404, error: 'Пользователь не найден' };
    }

    try {
        await dbManager.query('DELETE FROM users WHERE id = $1', [id]);
        return { ok: true };
    } catch (err) {
        console.error('[db] delete user:', err);
        return { ok: false, status: 500, error: parseDbError(err) || 'Не удалось удалить пользователя' };
    }
}
