import React, { useState, useEffect, useRef } from 'react';
import { messageAPI } from '../../services/api';
import socketService from '../../services/socket';
import cryptoService from '../../services/crypto';
import MessageList from './MessageList';
import MessageInput from './MessageInput';
import { toast } from 'react-toastify';
import './Chat.css';

const ChatWindow = ({ selectedUser, currentUser }) => {
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(false);
  const [isTyping, setIsTyping] = useState(false);
  const typingTimeoutRef = useRef(null);

  useEffect(() => {
    if (selectedUser) {
      loadConversation();
      setupSocketListeners();
    }

    return () => {
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    };
  }, [selectedUser]);

  const loadConversation = async () => {
    if (!selectedUser) return;

    setLoading(true);
    try {
      const response = await messageAPI.getConversation(selectedUser._id);
      if (response.data.success) {
        const decryptedMessages = response.data.data.messages.map(msg => {
          try {
            const key = cryptoService.getKey(selectedUser._id);
            const decryptedContent = cryptoService.decryptMessage(
              msg.encryptedContent,
              key,
              msg.iv
            );
            return { ...msg, content: decryptedContent };
          } catch (error) {
            console.error('Error decrypting message:', error);
            return { ...msg, content: '[Encrypted Message]' };
          }
        });
        setMessages(decryptedMessages);

        // Mark messages as read
        await messageAPI.markAsRead(selectedUser._id);
      }
    } catch (error) {
      console.error('Error loading conversation:', error);
      toast.error('Failed to load conversation');
    } finally {
      setLoading(false);
    }
  };

  const setupSocketListeners = () => {
    // Listen for incoming messages
    socketService.onMessage((data) => {
      console.log('📥 Received message event:', data);
      
      if (data.senderId === selectedUser._id) {
        try {
          const key = cryptoService.getKey(selectedUser._id);
          const decryptedContent = cryptoService.decryptMessage(
            data.encryptedContent,
            key,
            data.iv
          );

          console.log('✅ Decrypted message:', decryptedContent);

          const newMessage = {
            _id: data.messageId,
            sender: data.sender,
            receiver: { _id: currentUser._id },
            content: decryptedContent,
            encryptedContent: data.encryptedContent,
            iv: data.iv,
            timestamp: data.timestamp,
            delivered: true,
            read: false
          };

          setMessages(prev => [...prev, newMessage]);

          // Send read receipt
          socketService.sendReadReceipt(data.messageId, data.senderId);

          // Mark as read in database
          messageAPI.markAsRead(data.senderId).catch(console.error);
        } catch (error) {
          console.error('Error processing received message:', error);
        }
      }
    });

    // ✅ FIXED: Listen for message sent confirmation (this was missing!)
    socketService.onMessageSent((data) => {
      console.log('📤 Message sent confirmation:', data);
      
      // Only update if this message is for the current conversation
      if (data.receiverId === selectedUser._id) {
        setMessages(prev =>
          prev.map(msg => {
            // Update temporary message with real message data
            if (msg.pending && msg._id.startsWith('temp_')) {
              try {
                const key = cryptoService.getKey(selectedUser._id);
                const decryptedContent = cryptoService.decryptMessage(
                  data.encryptedContent,
                  key,
                  data.iv
                );
                
                console.log('✅ Updated sent message with content:', decryptedContent);
                
                return {
                  ...msg,
                  _id: data.messageId,
                  content: decryptedContent,
                  pending: false,
                  delivered: true
                };
              } catch (error) {
                console.error('Error decrypting sent message:', error);
                return {
                  ...msg,
                  _id: data.messageId,
                  pending: false,
                  delivered: true
                };
              }
            }
            return msg;
          })
        );
      }
    });

    // Listen for typing indicators
    socketService.onTypingStart((data) => {
      if (data.senderId === selectedUser._id) {
        setIsTyping(true);
      }
    });

    socketService.onTypingStop((data) => {
      if (data.senderId === selectedUser._id) {
        setIsTyping(false);
      }
    });

    // Listen for message delivery confirmation
    socketService.onMessageDelivered((data) => {
      setMessages(prev =>
        prev.map(msg =>
          msg._id === data.messageId ? { ...msg, delivered: true } : msg
        )
      );
    });

    // Listen for message read confirmation
    socketService.onMessageRead((data) => {
      setMessages(prev =>
        prev.map(msg =>
          msg._id === data.messageId ? { ...msg, read: true } : msg
        )
      );
    });
  };

  const handleSendMessage = async (messageText) => {
    if (!messageText.trim() || !selectedUser) return;

    try {
      // Encrypt message
      const key = cryptoService.getKey(selectedUser._id);
      const { encryptedContent, iv } = cryptoService.encryptMessage(messageText, key);

      console.log('📤 Sending message:', messageText);

      // Create optimistic message
      const tempMessage = {
        _id: 'temp_' + Date.now(),
        sender: { _id: currentUser._id, username: currentUser.username },
        receiver: { _id: selectedUser._id },
        content: messageText,
        encryptedContent,
        iv,
        timestamp: new Date(),
        delivered: false,
        read: false,
        pending: true
      };

      setMessages(prev => [...prev, tempMessage]);

      // Send via socket
      socketService.sendMessage({
        receiverId: selectedUser._id,
        senderId: currentUser._id,
        encryptedContent,
        iv
      });

      // Also save to database (backup in case socket fails)
      try {
        const response = await messageAPI.sendMessage({
          receiverId: selectedUser._id,
          encryptedContent,
          iv
        });

        if (response.data.success) {
          console.log('✅ Message saved to database:', response.data.data.message._id);
        }
      } catch (dbError) {
        console.error('Database save error (message still sent via socket):', dbError);
      }
    } catch (error) {
      console.error('❌ Error sending message:', error);
      toast.error('Failed to send message');
      
      // Remove failed message
      setMessages(prev =>
        prev.filter(msg => !(msg.pending && msg._id.startsWith('temp_')))
      );
    }
  };

  const handleTyping = (isTyping) => {
    if (!selectedUser || !currentUser) return;

    if (isTyping) {
      socketService.startTyping(selectedUser._id, currentUser._id);
      
      // Clear existing timeout
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }

      // Set timeout to stop typing indicator
      typingTimeoutRef.current = setTimeout(() => {
        socketService.stopTyping(selectedUser._id, currentUser._id);
      }, 3000);
    } else {
      socketService.stopTyping(selectedUser._id, currentUser._id);
      
      if (typingTimeoutRef.current) {
        clearTimeout(typingTimeoutRef.current);
      }
    }
  };

  if (!selectedUser) {
    return (
      <div className="chat-window-empty">
        <div className="empty-state">
          <h2>💬</h2>
          <h3>No conversation selected</h3>
          <p>Select a user from the list to start chatting</p>
        </div>
      </div>
    );
  }

  return (
    <div className="chat-window">
      <div className="chat-header">
        <div className="user-info">
          <div className={`user-avatar ${selectedUser.isOnline ? 'online' : 'offline'}`}>
            {selectedUser.username.charAt(0).toUpperCase()}
          </div>
          <div className="user-details">
            <h3>{selectedUser.username}</h3>
            <span className={`status ${selectedUser.isOnline ? 'online' : 'offline'}`}>
              {selectedUser.isOnline ? '🟢 Online' : '⚫ Offline'}
            </span>
          </div>
        </div>
        <div className="chat-actions">
          <button 
            className="icon-button" 
            title="Refresh"
            onClick={loadConversation}
          >
            🔄
          </button>
        </div>
      </div>

      <MessageList 
        messages={messages}
        currentUserId={currentUser._id}
        loading={loading}
        isTyping={isTyping}
        selectedUser={selectedUser}
      />

      <MessageInput 
        onSendMessage={handleSendMessage}
        onTyping={handleTyping}
        disabled={!selectedUser}
      />
    </div>
  );
};

export default ChatWindow;