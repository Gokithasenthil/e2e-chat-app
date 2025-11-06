import React, { useState, useEffect } from 'react';
import { authAPI } from '../services/api';
import socketService from '../services/socket';
import { toast } from 'react-toastify';
import UserList from './Chat/UserList';
import ChatWindow from './Chat/ChatWindow';
import './Dashboard.css';

const Dashboard = ({ onLogout }) => {
  const [users, setUsers] = useState([]);
  const [selectedUser, setSelectedUser] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    initializeDashboard();

    return () => {
      socketService.disconnect();
    };
  }, []);

  const initializeDashboard = async () => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const user = JSON.parse(userStr);
        setCurrentUser(user);

        // IMPORTANT: Connect socket with correct user ID
        socketService.connect(user._id || user.id);

        await loadUsers();
        setupSocketListeners();
      }
    } catch (error) {
      console.error('Error initializing dashboard:', error);
      toast.error('Failed to initialize chat');
    } finally {
      setLoading(false);
    }
  };

  const loadUsers = async () => {
    try {
      const response = await authAPI.getUsers();
      if (response.data.success) {
        console.log('Loaded users:', response.data.data.users);
        setUsers(response.data.data.users);
      }
    } catch (error) {
      console.error('Error loading users:', error);
      toast.error('Failed to load users');
    }
  };

  const setupSocketListeners = () => {
    socketService.onUserOnline((userId) => {
      console.log('User came online:', userId);
      setUsers(prev =>
        prev.map(user =>
          user._id === userId ? { ...user, isOnline: true } : user
        )
      );
      if (selectedUser?._id === userId) {
        setSelectedUser(prev => ({ ...prev, isOnline: true }));
      }
      toast.info('User came online');
    });

    socketService.onUserOffline((userId) => {
      console.log('User went offline:', userId);
      setUsers(prev =>
        prev.map(user =>
          user._id === userId ? { ...user, isOnline: false, lastSeen: new Date() } : user
        )
      );
      if (selectedUser?._id === userId) {
        setSelectedUser(prev => ({ ...prev, isOnline: false, lastSeen: new Date() }));
      }
      toast.info('User went offline');
    });

    socketService.onUsersOnline((userIds) => {
      console.log('Online users:', userIds);
      setUsers(prev =>
        prev.map(user => ({
          ...user,
          isOnline: userIds.includes(user._id)
        }))
      );
    });
  };

  const handleSelectUser = (user) => {
    setSelectedUser(user);
  };

  const handleLogout = async () => {
    try {
      await authAPI.logout();
      socketService.disconnect();
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      sessionStorage.clear();
      toast.success('Logged out successfully');
      onLogout();
    } catch (error) {
      console.error('Logout error:', error);
      toast.error('Error logging out');
    }
  };

  if (loading) {
    return (
      <div className="dashboard-loading">
        <div className="spinner-large"></div>
        <p>Loading chat...</p>
      </div>
    );
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <div className="header-left">
          <h1>🔐 E2E Chat</h1>
          <span className="user-badge">{currentUser?.username}</span>
        </div>
        <button onClick={handleLogout} className="btn-logout">
          Logout 🚪
        </button>
      </div>

      <div className="dashboard-content">
        <UserList
          users={users}
          selectedUser={selectedUser}
          onSelectUser={handleSelectUser}
          currentUser={currentUser}
        />
        <ChatWindow
          selectedUser={selectedUser}
          currentUser={currentUser}
        />
      </div>
    </div>
  );
};

export default Dashboard;