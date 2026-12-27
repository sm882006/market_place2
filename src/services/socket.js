import { io } from 'socket.io-client';
import { getAuthToken } from './api';

let socket = null;

export const getSocket = () => {
  if (!socket) {
    socket = io(window.location.origin, {
      transports: ['websocket', 'polling'],
      reconnectionAttempts: 5,
      reconnectionDelay: 1000,
      auth: (cb) => {
        cb({ token: getAuthToken() });
      },
    });

    socket.on('connect', () => {
      console.log('[Socket] Connected to real-time server:', socket.id);
      socket.emit('join_user');
    });

    socket.on('disconnect', (reason) => {
      console.log('[Socket] Disconnected:', reason);
    });

    socket.on('connect_error', (err) => {
      console.warn('[Socket] Connection rejected:', err.message);
    });
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};
