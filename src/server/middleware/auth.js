export function createAuthMiddleware() {
    return async function authMiddleware(request, reply) {
        try {
            await request.jwtVerify();
        } catch {
            reply.code(401).send({ error: 'Требуется авторизация' });
        }
    };
}

export function requireRole(...roles) {
    return async function roleMiddleware(request, reply) {
        const userRole = request.user?.role;
        if (!roles.includes(userRole)) {
            reply.code(403).send({ error: 'Недостаточно прав' });
        }
    };
}
