import React, { useEffect, useRef } from 'react';
import moment from 'moment';

const MessageList = ({ messages, currentUserId, loading, isTyping, selectedUser }) => {
  const messagesEndRef = useRef(null);

  useEffect(() => {
    scrollToBottom();
  }, [messages, isTyping]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  if (loading) {
    return (
      <div className="messages-container">
        <div className="loading-messages">
          <div className="spinner-large"></div>
          <p>Loading messages...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="messages-container">
      {messages.length === 0 ? (
        <div className="no-messages">
          <p>No messages yet. Start the conversation! 👋</p>
        </div>
      ) : (
        <div className="messages-list">
          {messages.map((message, index) => {
            const isOwnMessage = message.sender._id === currentUserId;
            const showAvatar = index === 0 || 
              messages[index - 1].sender._id !== message.sender._id;

            return (
              <div
                key={message._id}
                className={`message ${isOwnMessage ? 'own-message' : 'other-message'}`}
              >
                {!isOwnMessage && showAvatar && (
                  <div className="message-avatar">
                    {message.sender.username.charAt(0).toUpperCase()}
                  </div>
                )}
                <div className="message-content">
                  <div className="message-bubble">
                    {message.content}
                    <div className="message-meta">
                      <span className="message-time">
                        {moment(message.timestamp).format('HH:mm')}
                      </span>
                      {isOwnMessage && (
                        <span className="message-status">
                          {message.read ? '✓✓' : message.delivered ? '✓' : '○'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
          {isTyping && (
            <div className="message other-message typing-indicator">
              <div className="message-avatar">
                {selectedUser.username.charAt(0).toUpperCase()}
              </div>
              <div className="message-content">
                <div className="message-bubble">
                  <div className="typing-dots">
                    <span></span>
                    <span></span>
                    <span></span>
                  </div>
                </div>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>
      )}
    </div>
  );
};

export default MessageList;