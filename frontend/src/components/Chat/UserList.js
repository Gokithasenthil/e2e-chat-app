import React from 'react';
import moment from 'moment';

const UserList = ({ users, selectedUser, onSelectUser, currentUser }) => {
  return (
    <div className="user-list">
      <div className="user-list-header">
        <h3>Conversations</h3>
        <span className="online-count">
          {users.filter(u => u.isOnline).length} online
        </span>
      </div>
      <div className="users-container">
        {users.length === 0 ? (
          <div className="no-users">
            <p>No other users available</p>
            <small>Invite friends to join!</small>
          </div>
        ) : (
          users.map(user => (
            <div
              key={user._id}
              className={`user-item ${selectedUser?._id === user._id ? 'active' : ''}`}
              onClick={() => onSelectUser(user)}
            >
              <div className={`user-avatar ${user.isOnline ? 'online' : 'offline'}`}>
                {user.username.charAt(0).toUpperCase()}
                <span className="status-indicator"></span>
              </div>
              <div className="user-info">
                <div className="user-name">{user.username}</div>
                <div className="user-email">{user.email}</div>
                {!user.isOnline && user.lastSeen && (
                  <div className="last-seen">
                    Last seen {moment(user.lastSeen).fromNow()}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default UserList;