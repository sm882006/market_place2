import mongoose from 'mongoose';
import Chat from '../models/Chat.js';
import Notification from '../models/Notification.js';
import { authenticateToken } from '../middleware/auth.js';

const isChatParticipant = (chat, user) => {
  if (!chat || !user) return false;
  return chat.participants.includes(user.username) || user.role === 'admin';
};

export const setupSocketHandlers = (io) => {
  // Authenticate every Socket.IO connection using the same JWT verification as REST routes
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token) {
        return next(new Error('Authentication required'));
      }
      const user = await authenticateToken(token);
      socket.data.user = user;
      return next();
    } catch {
      return next(new Error('Invalid or expired authentication token'));
    }
  });

  io.on('connection', (socket) => {
    const authUser = socket.data.user;
    if (!authUser) {
      socket.disconnect(true);
      return;
    }

    // Automatically join only the authenticated user's own notification rooms
    socket.join(`user_${authUser._id}`);
    socket.join(`user_${authUser.username}`);

    // Ignore any client-supplied userId/username argument
    socket.on('join_user', () => {
      socket.join(`user_${authUser._id}`);
      socket.join(`user_${authUser.username}`);
    });

    // User joins specific chat conversation room only if they are a participant
    socket.on('join_chat', async (chatId) => {
      try {
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) return;
        const chat = await Chat.findById(chatId).select('participants');
        if (!isChatParticipant(chat, authUser)) return;
        socket.join(`chat_${chatId}`);
      } catch (err) {
        console.error('[Socket] Error handling join_chat:', err.message);
      }
    });

    // Simple per-socket rate limiter for send_message (max 5 msgs/sec)
    const msgTimestamps = [];
    const allowMessage = () => {
      const now = Date.now();
      while (msgTimestamps.length && now - msgTimestamps[0] > 1000) {
        msgTimestamps.shift();
      }
      if (msgTimestamps.length >= 5) return false;
      msgTimestamps.push(now);
      return true;
    };

    // Real-time message exchange (sender & recipient derived server-side)
    socket.on('send_message', async (data) => {
      try {
        if (!allowMessage()) {
          socket.emit('error_message', { message: 'Sending messages too fast. Please slow down.' });
          return;
        }
        const { chatId, text } = data || {};
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) return;
        if (typeof text !== 'string') return;
        const trimmedText = text.trim();
        if (!trimmedText || trimmedText.length > 2000) return;

        const chat = await Chat.findById(chatId);
        if (!isChatParticipant(chat, authUser)) return;

        const sender = authUser.username;
        const recipient = chat.participants.find((p) => p !== sender);

        const messageObj = {
          sender,
          text: trimmedText,
          timestamp: new Date(),
          read: false,
        };

        chat.messages.push(messageObj);
        chat.lastMessage = trimmedText;
        chat.lastMessageAt = new Date();
        await chat.save();

        const savedMsg = chat.messages[chat.messages.length - 1];

        // Broadcast to chat room
        io.to(`chat_${chatId}`).emit('new_message', {
          chatId,
          message: savedMsg,
        });

        // Push notification to the actual recipient participant
        if (recipient) {
          const notif = await Notification.create({
            recipient,
            sender,
            title: `New message from ${sender}`,
            message: trimmedText.length > 50 ? `${trimmedText.substring(0, 50)}...` : trimmedText,
            type: 'chat',
            link: `/profile?tab=messages&chatId=${chatId}`,
            data: { chatId },
          });

          io.to(`user_${recipient}`).emit('new_notification', notif);
        }
      } catch (err) {
        console.error('[Socket] Error handling send_message:', err.message);
      }
    });

    // Typing indicators (verified participant, server-derived username)
    socket.on('typing', async (data) => {
      try {
        const { chatId, isTyping } = data || {};
        if (!chatId || !mongoose.Types.ObjectId.isValid(chatId)) return;
        const chat = await Chat.findById(chatId).select('participants');
        if (!isChatParticipant(chat, authUser)) return;

        socket.to(`chat_${chatId}`).emit('user_typing', {
          chatId,
          username: authUser.username,
          isTyping: Boolean(isTyping),
        });
      } catch (err) {
        console.error('[Socket] Error handling typing:', err.message);
      }
    });

    socket.on('disconnect', () => {
      // Clean up if needed
    });
  });
};
