import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000';

// Create axios instance
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json'
  }
});

// Add token to requests
api.interceptors.request.use((config) => {
  
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Handle response errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      // Token expired or invalid
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

// Auth API
export const authAPI = {
  register: (data) => api.post('/api/auth/register', data),
  login: (data) => api.post('/api/auth/login', data),
  logout: () => api.post('/api/auth/logout'),
  getMe: () => api.get('/api/auth/me'),
  getUsers: () => api.get('/api/auth/users'),
  getOnlineUsers: () => api.get('/api/auth/online-users')
};

// Message API
export const messageAPI = {
  sendMessage: (data) => api.post('/api/messages/send', data),
  getConversation: (userId, limit = 50) => 
    api.get(`/api/messages/conversation/${userId}?limit=${limit}`),
  getRecentConversations: () => api.get('/api/messages/recent'),
  markAsDelivered: (senderId) => 
    api.put('/api/messages/mark-delivered', { senderId }),
  markAsRead: (senderId) => 
    api.put('/api/messages/mark-read', { senderId }),
  getUnreadCount: () => api.get('/api/messages/unread-count'),
  deleteConversation: (userId) => 
    api.delete(`/api/messages/conversation/${userId}`),
  deleteMessage: (messageId) => 
    api.delete(`/api/messages/${messageId}`)
};

export default api;