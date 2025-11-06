require('dotenv').config();
const express = require('express');
const http = require('http');
const socketIO = require('socket.io');
const cors = require('cors');
const connectDB = require('./config/database');
const authRoutes = require('./routes/auth');
const messageRoutes = require('./routes/messages');
const User = require('./models/User');
const Message = require('./models/Message');

const app = express();
const server = http.createServer(app);

const io = socketIO(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
    methods: ['GET', 'POST'],
    credentials: true
  },
  transports: ['websocket', 'polling']
});

app.use(cors({
  origin: process.env.CORS_ORIGIN || 'http://localhost:3000',
  credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/messages', messageRoutes);

app.get('/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server is running',
    timestamp: new Date().toISOString(),
    onlineUsers: onlineUsers.size
  });
});

app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'E2E Encrypted Chat API',
    version: '1.0.0',
    onlineUsers: onlineUsers.size
  });
});

const onlineUsers = new Map();

io.on('connection', (socket) => {
  console.log(`🔌 New socket connection: ${socket.id}`);

  socket.on('user:join', async (userId) => {
    try {
      console.log(`👤 User joining: ${userId} with socket ${socket.id}`);
      onlineUsers.set(userId, socket.id);
      socket.userId = userId;

      await User.findByIdAndUpdate(userId, {
        isOnline: true,
        socketId: socket.id,
        lastSeen: new Date()
      });

      io.emit('user:online', userId);

      const onlineUserIds = Array.from(onlineUsers.keys());
      socket.emit('users:online', onlineUserIds);

      console.log(`✅ User ${userId} is now online. Total online: ${onlineUsers.size}`);
    } catch (error) {
      console.error('Error in user:join:', error);
    }
  });

  socket.on('message:send', async (data) => {
    try {
      const { receiverId, encryptedContent, iv, senderId } = data;

      if (!receiverId || !encryptedContent || !iv || !senderId) {
        console.error('❌ Missing required fields:', { receiverId, encryptedContent, iv, senderId });
        socket.emit('message:error', {
          message: 'Missing required fields',
          error: 'receiverId, encryptedContent, iv, and senderId are required'
        });
        return;
      }

      const message = new Message({
        sender: senderId,
        receiver: receiverId,
        encryptedContent,
        iv,
        timestamp: new Date()
      });

      await message.save();
      await message.populate('sender', 'username email');
      await message.populate('receiver', 'username email');

      const receiverSocketId = onlineUsers.get(receiverId);

      if (receiverSocketId) {
        io.to(receiverSocketId).emit('message:receive', {
          messageId: message._id,
          senderId,
          encryptedContent,
          iv,
          timestamp: message.timestamp,
          sender: message.sender
        });

        message.delivered = true;
        await message.save();

        socket.emit('message:delivered', {
          messageId: message._id,
          timestamp: new Date()
        });
      } else {
        console.log(`📭 Receiver ${receiverId} is offline`);
      }

      socket.emit('message:sent', {
        messageId: message._id,
        timestamp: message.timestamp,
        encryptedContent,
        iv,
        receiverId
      });

    } catch (error) {
      console.error('❌ Error in message:send:', error);
      socket.emit('message:error', {
        message: 'Failed to send message',
        error: error.message
      });
    }
  });

  socket.on('typing:start', (data) => {
    const { receiverId, senderId } = data;
    const receiverSocketId = onlineUsers.get(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('typing:start', { senderId });
    }
  });

  socket.on('typing:stop', (data) => {
    const { receiverId, senderId } = data;
    const receiverSocketId = onlineUsers.get(receiverId);
    if (receiverSocketId) {
      io.to(receiverSocketId).emit('typing:stop', { senderId });
    }
  });

  socket.on('message:read', async (data) => {
    try {
      const { messageId, senderId } = data;
      await Message.findByIdAndUpdate(messageId, { read: true, delivered: true });
      const senderSocketId = onlineUsers.get(senderId);
      if (senderSocketId) {
        io.to(senderSocketId).emit('message:read', {
          messageId,
          timestamp: new Date()
        });
      }
    } catch (error) {
      console.error('Error in message:read:', error);
    }
  });

  socket.on('disconnect', async () => {
    try {
      const userId = socket.userId;
      if (userId) {
        onlineUsers.delete(userId);
        await User.findByIdAndUpdate(userId, {
          isOnline: false,
          lastSeen: new Date(),
          socketId: null
        });
        io.emit('user:offline', userId);
        console.log(`👋 User ${userId} disconnected. Total online: ${onlineUsers.size}`);
      }
    } catch (error) {
      console.error('Error in disconnect:', error);
    }
  });

  socket.on('error', (error) => {
    console.error('Socket error:', error);
  });
});

app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Route not found',
    path: req.path
  });
});

app.use((err, req, res, next) => {
  console.error('Global error handler:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.stack : undefined
  });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  try {
    await connectDB();

    server.listen(PORT, '0.0.0.0', () => {
      console.log('\n═══════════════════════════════════════════════════════');
      console.log('🚀 E2E Encrypted Chat Server Running');
      console.log('═══════════════════════════════════════════════════════');
      console.log(`📍 Server: http://localhost:${PORT}`);
      console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
      console.log(`🔌 Socket.IO: Active`);
      console.log('═══════════════════════════════════════════════════════\n');
    });

  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();

process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Promise Rejection:', err);
  server.close(() => process.exit(1));
});

process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  server.close(() => process.exit(1));
});

module.exports = { app, server, io };
