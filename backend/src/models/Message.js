const mongoose = require('mongoose');

const messageSchema = new mongoose.Schema({
  sender: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  encryptedContent: {
    type: String,
    required: true
  },
  iv: {
    type: String,
    required: true
  },
  delivered: {
    type: Boolean,
    default: false
  },
  read: {
    type: Boolean,
    default: false
  },
  timestamp: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Index for faster queries
messageSchema.index({ sender: 1, receiver: 1, timestamp: -1 });
messageSchema.index({ timestamp: -1 });

// Static method to get conversation between two users
messageSchema.statics.getConversation = async function(userId1, userId2, limit = 50) {
  return this.find({
    $or: [
      { sender: userId1, receiver: userId2 },
      { sender: userId2, receiver: userId1 }
    ]
  })
  .sort({ timestamp: -1 })
  .limit(limit)
  .populate('sender', 'username email')
  .populate('receiver', 'username email');
};

// Static method to mark messages as delivered
messageSchema.statics.markAsDelivered = async function(senderId, receiverId) {
  return this.updateMany(
    { sender: senderId, receiver: receiverId, delivered: false },
    { $set: { delivered: true } }
  );
};

// Static method to mark messages as read
messageSchema.statics.markAsRead = async function(senderId, receiverId) {
  return this.updateMany(
    { sender: senderId, receiver: receiverId, read: false },
    { $set: { read: true, delivered: true } }
  );
};

// Static method to get unread message count
messageSchema.statics.getUnreadCount = async function(userId) {
  return this.countDocuments({
    receiver: userId,
    read: false
  });
};

// Static method to delete conversation
messageSchema.statics.deleteConversation = async function(userId1, userId2) {
  return this.deleteMany({
    $or: [
      { sender: userId1, receiver: userId2 },
      { sender: userId2, receiver: userId1 }
    ]
  });
};

const Message = mongoose.model('Message', messageSchema);

module.exports = Message;