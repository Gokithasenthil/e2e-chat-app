import io from 'socket.io-client';

const SOCKET_URL = process.env.REACT_APP_SOCKET_URL || 'http://localhost:5000';

class SocketService {
  constructor() {
    this.socket = null;
    this.isConnected = false;
  }

  connect(userId) {
    if (this.socket && this.isConnected) {
      console.log('Socket already connected');
      return;
    }

    console.log('Connecting socket for user:', userId);

    this.socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 10,
      timeout: 20000
    });

    this.socket.on('connect', () => {
      console.log('✅ Socket connected:', this.socket.id);
      this.isConnected = true;
      
      if (userId) {
        console.log('Emitting user:join for:', userId);
        this.socket.emit('user:join', userId);
      }
    });

    this.socket.on('disconnect', () => {
      console.log('❌ Socket disconnected');
      this.isConnected = false;
    });

    this.socket.on('connect_error', (error) => {
      console.error('Socket connection error:', error);
      this.isConnected = false;
    });

    this.socket.on('error', (error) => {
      console.error('Socket error:', error);
    });

    this.socket.on('reconnect', (attemptNumber) => {
      console.log('🔄 Socket reconnected after', attemptNumber, 'attempts');
      if (userId) {
        this.socket.emit('user:join', userId);
      }
    });
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.isConnected = false;
      console.log('Socket disconnected manually');
    }
  }

  sendMessage(data) {
    if (this.socket && this.isConnected) {
      console.log('Sending message:', data);
      this.socket.emit('message:send', data);
    } else {
      console.error('Socket not connected, cannot send message');
    }
  }

  onMessage(callback) {
    if (this.socket) {
      this.socket.on('message:receive', (data) => {
        console.log('Message received:', data);
        callback(data);
      });
    }
  }

  onMessageSent(callback) {
    if (this.socket) {
      this.socket.on('message:sent', callback);
    }
  }

  onMessageDelivered(callback) {
    if (this.socket) {
      this.socket.on('message:delivered', callback);
    }
  }

  onMessageRead(callback) {
    if (this.socket) {
      this.socket.on('message:read', callback);
    }
  }

  sendReadReceipt(messageId, senderId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('message:read', { messageId, senderId });
    }
  }

  onUserOnline(callback) {
    if (this.socket) {
      this.socket.on('user:online', (userId) => {
        console.log('Event: user:online', userId);
        callback(userId);
      });
    }
  }

  onUserOffline(callback) {
    if (this.socket) {
      this.socket.on('user:offline', (userId) => {
        console.log('Event: user:offline', userId);
        callback(userId);
      });
    }
  }

  onUsersOnline(callback) {
    if (this.socket) {
      this.socket.on('users:online', (userIds) => {
        console.log('Event: users:online', userIds);
        callback(userIds);
      });
    }
  }

  startTyping(receiverId, senderId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('typing:start', { receiverId, senderId });
    }
  }

  stopTyping(receiverId, senderId) {
    if (this.socket && this.isConnected) {
      this.socket.emit('typing:stop', { receiverId, senderId });
    }
  }

  onTypingStart(callback) {
    if (this.socket) {
      this.socket.on('typing:start', callback);
    }
  }

  onTypingStop(callback) {
    if (this.socket) {
      this.socket.on('typing:stop', callback);
    }
  }

  removeAllListeners() {
    if (this.socket) {
      this.socket.removeAllListeners();
    }
  }

  isSocketConnected() {
    return this.socket && this.isConnected;
  }
}

export default new SocketService();