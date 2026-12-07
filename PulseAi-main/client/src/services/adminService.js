import api from './api';

export const adminService = {
  async getUsers(params = {}) {
    const res = await api.get('/admin/users', { params });
    return res.data.data;
  },

  async getUserById(id) {
    const res = await api.get(`/admin/users/${id}`);
    return res.data.data;
  },
};
