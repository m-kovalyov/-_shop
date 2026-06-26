const API_BASE = '/api';

class ApiClient {
    constructor() {
        this.token = localStorage.getItem('token') ?? null;
    }

    setToken(token) {
        this.token = token;
        if (token) {
            localStorage.setItem('token', token);
        } else {
            localStorage.removeItem('token');
        }
    }

    async request(path, options = {}) {
        const headers = { ...options.headers };
        const hasJsonBody = options.body !== undefined && options.body !== null;

        if (!options.rawBody && hasJsonBody) {
            headers['Content-Type'] = 'application/json';
        }

        if (this.token) {
            headers.Authorization = `Bearer ${this.token}`;
        }

        const response = await fetch(`${API_BASE}${path}`, {
            ...options,
            headers,
            body: options.rawBody ?? (hasJsonBody ? JSON.stringify(options.body) : undefined)
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok) {
            throw new Error(data.error || data.message || `Ошибка ${response.status}`);
        }

        return data;
    }

    register(email, password, name) {
        return this.request('/auth/register', { method: 'POST', body: { email, password, name } });
    }

    login(email, password) {
        return this.request('/auth/login', { method: 'POST', body: { email, password } });
    }

    getMe() {
        return this.request('/auth/me');
    }

    becomeSeller(shop_name, description) {
        return this.request('/auth/become-seller', { method: 'POST', body: { shop_name, description } });
    }

    getProducts(params = {}) {
        const query = new URLSearchParams(params).toString();
        return this.request(`/products${query ? `?${query}` : ''}`);
    }

    getProduct(id) {
        return this.request(`/products/${id}`);
    }

    createProduct(data) {
        return this.request('/products', { method: 'POST', body: data });
    }

    uploadProductImage(file) {
        const formData = new FormData();
        formData.append('file', file);
        return this.request('/upload/product-image', {
            method: 'POST',
            rawBody: formData
        });
    }

    uploadProductModel(file) {
        const formData = new FormData();
        formData.append('file', file);
        return this.request('/upload/product-model', {
            method: 'POST',
            rawBody: formData
        });
    }

    updateProduct(id, data) {
        return this.request(`/products/${id}`, { method: 'PUT', body: data });
    }

    deleteProduct(id) {
        return this.request(`/products/${id}`, { method: 'DELETE' });
    }

    getSellerAnalytics() {
        return this.request('/seller/analytics');
    }

    getReviews(productId) {
        return this.request(`/products/${productId}/reviews`);
    }

    createReview(productId, data) {
        return this.request(`/products/${productId}/reviews`, { method: 'POST', body: data });
    }

    markReviewHelpful(reviewId) {
        return this.request(`/reviews/${reviewId}/helpful`, { method: 'POST' });
    }

    getAdminUsers() {
        return this.request('/admin/users');
    }

    deleteUser(id) {
        return this.request(`/admin/users/${id}`, { method: 'DELETE' });
    }

    updateUserRole(id, role) {
        return this.request(`/admin/users/${id}/role`, { method: 'PUT', body: { role } });
    }

    getSellerRequests() {
        return this.request('/admin/seller-requests');
    }

    reviewSellerRequest(id, status) {
        return this.request(`/admin/seller-requests/${id}`, { method: 'PUT', body: { status } });
    }

    getAdminProducts() {
        return this.request('/admin/products');
    }

    deleteAdminProduct(id) {
        return this.request(`/admin/products/${id}`, { method: 'DELETE' });
    }

    getAdminStats() {
        return this.request('/admin/stats');
    }

    getCategories() {
        return this.request('/categories');
    }

    getSellerCategories() {
        return this.request('/seller/categories');
    }

    createCategory(name) {
        return this.request('/seller/categories', { method: 'POST', body: { name } });
    }

    createOrder(data) {
        return this.request('/orders', { method: 'POST', body: data });
    }

    getOrders() {
        return this.request('/orders');
    }

    getOrder(id) {
        return this.request(`/orders/${id}`);
    }
}

export const api = new ApiClient();
