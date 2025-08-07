const logger = require('../utils/logger');
const User = require('../models/User');

const socketService = (io) => {
  // Store connected users
  const connectedUsers = new Map();
  const userRooms = new Map();

  io.on('connection', (socket) => {
    logger.info(`User connected: ${socket.id}`);

    // Authenticate user
    socket.on('authenticate', async (token) => {
      try {
        const jwt = require('jsonwebtoken');
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        
        const user = await User.findById(decoded.id);
        if (!user) {
          socket.emit('auth_error', { message: 'User not found' });
          return;
        }

        // Store user info
        socket.userId = user._id;
        socket.user = user;
        connectedUsers.set(user._id.toString(), socket.id);

        // Join user to their personal room
        socket.join(`user:${user._id}`);
        
        // Join user to role-based room
        socket.join(`role:${user.role}`);

        socket.emit('authenticated', {
          userId: user._id,
          user: {
            id: user._id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role,
          },
        });

        // Notify other users that this user is online
        socket.broadcast.emit('user_online', {
          userId: user._id,
          user: {
            id: user._id,
            firstName: user.firstName,
            lastName: user.lastName,
          },
        });

        logger.info(`User authenticated: ${user.email} (${socket.id})`);
      } catch (error) {
        logger.error('Socket authentication error:', error);
        socket.emit('auth_error', { message: 'Authentication failed' });
      }
    });

    // Join chat room
    socket.on('join_room', (roomId) => {
      socket.join(`room:${roomId}`);
      userRooms.set(socket.id, roomId);
      
      socket.emit('room_joined', { roomId });
      socket.to(`room:${roomId}`).emit('user_joined_room', {
        userId: socket.userId,
        user: socket.user,
        roomId,
      });
      
      logger.info(`User ${socket.userId} joined room ${roomId}`);
    });

    // Leave chat room
    socket.on('leave_room', (roomId) => {
      socket.leave(`room:${roomId}`);
      userRooms.delete(socket.id);
      
      socket.to(`room:${roomId}`).emit('user_left_room', {
        userId: socket.userId,
        user: socket.user,
        roomId,
      });
      
      logger.info(`User ${socket.userId} left room ${roomId}`);
    });

    // Send message
    socket.on('send_message', (data) => {
      const { roomId, message, type = 'text' } = data;
      
      const messageData = {
        id: Date.now().toString(),
        roomId,
        senderId: socket.userId,
        sender: {
          id: socket.user._id,
          firstName: socket.user.firstName,
          lastName: socket.user.lastName,
        },
        message,
        type,
        timestamp: new Date(),
      };

      // Broadcast to room
      io.to(`room:${roomId}`).emit('new_message', messageData);
      
      logger.info(`Message sent in room ${roomId} by ${socket.userId}`);
    });

    // Typing indicator
    socket.on('typing_start', (roomId) => {
      socket.to(`room:${roomId}`).emit('user_typing', {
        userId: socket.userId,
        user: socket.user,
        roomId,
      });
    });

    socket.on('typing_stop', (roomId) => {
      socket.to(`room:${roomId}`).emit('user_stopped_typing', {
        userId: socket.userId,
        user: socket.user,
        roomId,
      });
    });

    // Read receipts
    socket.on('mark_read', (data) => {
      const { roomId, messageIds } = data;
      
      socket.to(`room:${roomId}`).emit('messages_read', {
        userId: socket.userId,
        user: socket.user,
        roomId,
        messageIds,
      });
    });

    // File upload progress
    socket.on('file_upload_progress', (data) => {
      const { roomId, fileId, progress } = data;
      
      socket.to(`room:${roomId}`).emit('file_upload_progress_update', {
        fileId,
        progress,
        userId: socket.userId,
      });
    });

    // Private message
    socket.on('send_private_message', (data) => {
      const { recipientId, message, type = 'text' } = data;
      
      const messageData = {
        id: Date.now().toString(),
        senderId: socket.userId,
        recipientId,
        sender: {
          id: socket.user._id,
          firstName: socket.user.firstName,
          lastName: socket.user.lastName,
        },
        message,
        type,
        timestamp: new Date(),
      };

      // Send to recipient
      const recipientSocketId = connectedUsers.get(recipientId);
      if (recipientSocketId) {
        io.to(recipientSocketId).emit('new_private_message', messageData);
      }

      // Send back to sender
      socket.emit('new_private_message', messageData);
      
      logger.info(`Private message sent from ${socket.userId} to ${recipientId}`);
    });

    // Notification
    socket.on('send_notification', (data) => {
      const { recipientId, type, title, message, data: notificationData } = data;
      
      const notification = {
        id: Date.now().toString(),
        type,
        title,
        message,
        data: notificationData,
        timestamp: new Date(),
        read: false,
      };

      // Send to specific user
      if (recipientId) {
        const recipientSocketId = connectedUsers.get(recipientId);
        if (recipientSocketId) {
          io.to(recipientSocketId).emit('new_notification', notification);
        }
      } else {
        // Broadcast to all users (admin notifications)
        io.emit('new_notification', notification);
      }
      
      logger.info(`Notification sent: ${type} - ${title}`);
    });

    // User status
    socket.on('update_status', (status) => {
      socket.broadcast.emit('user_status_changed', {
        userId: socket.userId,
        user: socket.user,
        status,
      });
    });

    // Disconnect
    socket.on('disconnect', () => {
      logger.info(`User disconnected: ${socket.id}`);
      
      if (socket.userId) {
        connectedUsers.delete(socket.userId.toString());
        
        // Notify other users that this user is offline
        socket.broadcast.emit('user_offline', {
          userId: socket.userId,
          user: socket.user,
        });
      }
    });

    // Error handling
    socket.on('error', (error) => {
      logger.error('Socket error:', error);
    });
  });

  // Utility functions
  const sendToUser = (userId, event, data) => {
    const socketId = connectedUsers.get(userId.toString());
    if (socketId) {
      io.to(socketId).emit(event, data);
    }
  };

  const sendToRoom = (roomId, event, data) => {
    io.to(`room:${roomId}`).emit(event, data);
  };

  const sendToRole = (role, event, data) => {
    io.to(`role:${role}`).emit(event, data);
  };

  const broadcastToAll = (event, data) => {
    io.emit(event, data);
  };

  const getConnectedUsers = () => {
    return Array.from(connectedUsers.keys());
  };

  const getConnectedUsersCount = () => {
    return connectedUsers.size;
  };

  return {
    sendToUser,
    sendToRoom,
    sendToRole,
    broadcastToAll,
    getConnectedUsers,
    getConnectedUsersCount,
  };
};

module.exports = socketService; 