const CART_PREFIX = 'shop3d_cart';

class CartManager {
    constructor() {
        this.userId = null;
    }

    setUserId(userId) {
        this.userId = userId ? String(userId) : null;
        window.dispatchEvent(new CustomEvent('cart-updated'));
    }

    getStorageKey() {
        return this.userId
            ? `${CART_PREFIX}_user_${this.userId}`
            : `${CART_PREFIX}_guest`;
    }

    getItems() {
        try {
            return JSON.parse(localStorage.getItem(this.getStorageKey()) ?? '[]');
        } catch {
            return [];
        }
    }

    saveItems(items) {
        localStorage.setItem(this.getStorageKey(), JSON.stringify(items));
        window.dispatchEvent(new CustomEvent('cart-updated'));
    }

    getCount() {
        return this.getItems().reduce((sum, i) => sum + i.quantity, 0);
    }

    getTotal() {
        return this.getItems().reduce((sum, i) => sum + Number(i.price) * i.quantity, 0);
    }

    addItem(product, quantity = 1) {
        const items = this.getItems();
        const id = Number(product.id);
        const qty = Math.max(1, quantity);
        const stock = Number(product.stock ?? 1);

        const existing = items.find(i => i.product_id === id);

        if (existing) {
            existing.quantity = Math.min(existing.quantity + qty, stock);
        } else {
            items.push({
                product_id: id,
                title: product.title,
                price: Number(product.price),
                image_url: product.image_url ?? null,
                stock,
                quantity: Math.min(qty, stock)
            });
        }

        this.saveItems(items);
        return items;
    }

    updateQuantity(productId, quantity) {
        const items = this.getItems();
        const item = items.find(i => i.product_id === Number(productId));

        if (!item) return items;

        if (quantity <= 0) {
            return this.removeItem(productId);
        }

        item.quantity = Math.min(quantity, item.stock);
        this.saveItems(items);
        return items;
    }

    removeItem(productId) {
        const items = this.getItems().filter(i => i.product_id !== Number(productId));
        this.saveItems(items);
        return items;
    }

    clear() {
        this.saveItems([]);
    }
}

export const cart = new CartManager();

export function updateCartBadge() {
    const badge = document.getElementById('cart-badge');
    if (!badge) return;

    const count = cart.getCount();
    badge.textContent = count;
    badge.classList.toggle('hidden', count === 0);
}
