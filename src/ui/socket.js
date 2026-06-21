import { io } from 'socket.io-client';

let socket = null;

export function connectSocket(user) {
    if (socket?.connected) return socket;

    socket = io({ autoConnect: true });

    socket.on('connect', () => {
        if (user) {
            socket.emit('authenticate', {
                id: user.id,
                role: user.role,
                name: user.name
            });
        }
    });

    return socket;
}

export function disconnectSocket() {
    if (socket) {
        socket.disconnect();
        socket = null;
    }
}

export function getSocket() {
    return socket;
}

export function joinProductRoom(productId) {
    socket?.emit('joinProduct', productId);
}

export function leaveProductRoom(productId) {
    socket?.emit('leaveProduct', productId);
}
