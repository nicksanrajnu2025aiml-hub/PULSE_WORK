import api from './api';

export const authService = {
  async signup(payload) {
    const res = await api.post('/auth/signup', payload);
    return res.data.data.user;
  },

  async login(payload) {
    const res = await api.post('/auth/login', payload);
    return res.data.data.user;
  },

  async logout() {
    const res = await api.post('/auth/logout');
    return res.data;
  },

  async getMe() {
    const res = await api.get('/auth/me');
    return res.data.data.user;
  },

  async updateProfile(payload) {
    const res = await api.patch('/auth/me', payload);
    return res.data.data.user;
  },

  async changePassword(payload) {
    const res = await api.patch('/auth/password', payload);
    return res.data;
  },
};
