import { Server } from 'socket.io';

export function initSocketIO(httpServer, fastify) {
    const io = new Server(httpServer, {
        cors: { origin: '*', methods: ['GET', 'POST'] }
    });

    const onlineUsers = new Map();

    io.on('connection', (socket) => {
        console.log(`[Socket] Подключение: ${socket.id}`);

        socket.on('authenticate', (userData) => {
            if (userData?.id) {
                onlineUsers.set(socket.id, userData);
                socket.join(`user:${userData.id}`);

                if (userData.role === 'seller') {
                    socket.join(`seller:${userData.id}`);
                }
                if (userData.role === 'admin') {
                    socket.join('admins');
                }

                io.emit('onlineCount', onlineUsers.size);
            }
        });

        socket.on('joinProduct', (productId) => {
            socket.join(`product:${productId}`);
        });

        socket.on('leaveProduct', (productId) => {
            socket.leave(`product:${productId}`);
        });

        socket.on('disconnect', () => {
            onlineUsers.delete(socket.id);
            io.emit('onlineCount', onlineUsers.size);
            console.log(`[Socket] Отключение: ${socket.id}`);
        });
    });

    fastify.decorate('io', io);
    return io;
}
