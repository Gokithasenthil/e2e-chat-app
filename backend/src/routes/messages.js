const express = require('express');
const Message = require('../models/Message');
const User = require('../models/User');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

/**
 * @route   POST /api/messages/send
 * @desc    Send a message
 * @access  Private
 */
router.post('/send', authMiddleware, async (req, res) => {
  try {
    const { receiverId, encryptedContent, iv } = req.body;

    // Validation
    if (!receiverId || !encryptedContent || !iv) {
      return res.status(400).json({
        success: false,
        message: 'Receiver ID, encrypted content, and IV are required'
      });
    }

    // Check if receiver exists
    const receiver = await User.findById(receiverId);
    if (!receiver) {
      return res.status(404).json({
        success: false,
        message: 'Receiver not found'
      });
    }

    // Create message
    const message = new Message({
      sender: req.userId,
      receiver: receiverId,
      encryptedContent,
      iv,
      timestamp: new Date()
    });

    await message.save();

    // Populate sender and receiver info
    await message.populate('sender', 'username email');
    await message.populate('receiver', 'username email');

    console.log(`📨 Message sent from ${req.user.email} to ${receiver.email}`);

    res.status(201).json({
      success: true,
      message: 'Message sent successfully',
      data: { message }
    });

  } catch (error) {
    console.error('Send message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error sending message',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/messages/conversation/:userId
 * @desc    Get conversation with a specific user
 * @access  Private
 */
router.get('/conversation/:userId', authMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;
    const limit = parseInt(req.query.limit) || 50;

    // Check if other user exists
    const otherUser = await User.findById(userId);
    if (!otherUser) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Get conversation
    const messages = await Message.getConversation(req.userId, userId, limit);

    // Mark messages from other user as read
    await Message.markAsRead(userId, req.userId);

    res.json({
      success: true,
      data: { 
        messages: messages.reverse(), // Oldest first
        count: messages.length
      }
    });

  } catch (error) {
    console.error('Get conversation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching conversation',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/messages/recent
 * @desc    Get recent conversations
 * @access  Private
 */
router.get('/recent', authMiddleware, async (req, res) => {
  try {
    const messages = await Message.find({
      $or: [
        { sender: req.userId },
        { receiver: req.userId }
      ]
    })
    .sort({ timestamp: -1 })
    .limit(100)
    .populate('sender', 'username email isOnline')
    .populate('receiver', 'username email isOnline');

    // Group by conversation partner
    const conversationsMap = new Map();
    
    messages.forEach(msg => {
      const partnerId = msg.sender._id.toString() === req.userId.toString() 
        ? msg.receiver._id.toString() 
        : msg.sender._id.toString();
      
      if (!conversationsMap.has(partnerId)) {
        conversationsMap.set(partnerId, {
          user: msg.sender._id.toString() === req.userId.toString() 
            ? msg.receiver 
            : msg.sender,
          lastMessage: msg,
          unreadCount: 0
        });
      }

      // Count unread messages
      if (msg.receiver._id.toString() === req.userId.toString() && !msg.read) {
        conversationsMap.get(partnerId).unreadCount++;
      }
    });

    const conversations = Array.from(conversationsMap.values());

    res.json({
      success: true,
      data: { conversations }
    });

  } catch (error) {
    console.error('Get recent conversations error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching recent conversations',
      error: error.message
    });
  }
});

/**
 * @route   PUT /api/messages/mark-delivered
 * @desc    Mark messages as delivered
 * @access  Private
 */
router.put('/mark-delivered', authMiddleware, async (req, res) => {
  try {
    const { senderId } = req.body;

    if (!senderId) {
      return res.status(400).json({
        success: false,
        message: 'Sender ID is required'
      });
    }

    const result = await Message.markAsDelivered(senderId, req.userId);

    res.json({
      success: true,
      message: 'Messages marked as delivered',
      data: { modifiedCount: result.modifiedCount }
    });

  } catch (error) {
    console.error('Mark delivered error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking messages as delivered',
      error: error.message
    });
  }
});

/**
 * @route   PUT /api/messages/mark-read
 * @desc    Mark messages as read
 * @access  Private
 */
router.put('/mark-read', authMiddleware, async (req, res) => {
  try {
    const { senderId } = req.body;

    if (!senderId) {
      return res.status(400).json({
        success: false,
        message: 'Sender ID is required'
      });
    }

    const result = await Message.markAsRead(senderId, req.userId);

    res.json({
      success: true,
      message: 'Messages marked as read',
      data: { modifiedCount: result.modifiedCount }
    });

  } catch (error) {
    console.error('Mark read error:', error);
    res.status(500).json({
      success: false,
      message: 'Error marking messages as read',
      error: error.message
    });
  }
});

/**
 * @route   GET /api/messages/unread-count
 * @desc    Get unread message count
 * @access  Private
 */
router.get('/unread-count', authMiddleware, async (req, res) => {
  try {
    const count = await Message.getUnreadCount(req.userId);

    res.json({
      success: true,
      data: { count }
    });

  } catch (error) {
    console.error('Get unread count error:', error);
    res.status(500).json({
      success: false,
      message: 'Error fetching unread count',
      error: error.message
    });
  }
});

/**
 * @route   DELETE /api/messages/conversation/:userId
 * @desc    Delete conversation with a user
 * @access  Private
 */
router.delete('/conversation/:userId', authMiddleware, async (req, res) => {
  try {
    const { userId } = req.params;

    const result = await Message.deleteConversation(req.userId, userId);

    res.json({
      success: true,
      message: 'Conversation deleted successfully',
      data: { deletedCount: result.deletedCount }
    });

  } catch (error) {
    console.error('Delete conversation error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting conversation',
      error: error.message
    });
  }
});

/**
 * @route   DELETE /api/messages/:messageId
 * @desc    Delete a specific message
 * @access  Private
 */
router.delete('/:messageId', authMiddleware, async (req, res) => {
  try {
    const { messageId } = req.params;

    const message = await Message.findById(messageId);

    if (!message) {
      return res.status(404).json({
        success: false,
        message: 'Message not found'
      });
    }

    // Only sender can delete message
    if (message.sender.toString() !== req.userId.toString()) {
      return res.status(403).json({
        success: false,
        message: 'You can only delete your own messages'
      });
    }

    await message.deleteOne();

    res.json({
      success: true,
      message: 'Message deleted successfully'
    });

  } catch (error) {
    console.error('Delete message error:', error);
    res.status(500).json({
      success: false,
      message: 'Error deleting message',
      error: error.message
    });
  }
});

module.exports = router;