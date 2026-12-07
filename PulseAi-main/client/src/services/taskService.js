import api from './api';

export const taskService = {
  async getTasks(params = {}) {
    const res = await api.get('/tasks', { params });
    return res.data.data;
  },

  async getTaskById(id) {
    const res = await api.get(`/tasks/${id}`);
    return res.data.data.task;
  },

  async createTask(payload) {
    const res = await api.post('/tasks', payload);
    return res.data.data.task;
  },

  async updateTask(id, payload) {
    const res = await api.patch(`/tasks/${id}`, payload);
    return res.data.data.task;
  },

  async deleteTask(id) {
    const res = await api.delete(`/tasks/${id}`);
    return res.data;
  },

  async getAnalytics(params = {}) {
    const res = await api.get('/tasks/analytics', { params });
    return res.data.data;
  },

  async uploadAttachment(taskId, file, onUploadProgress) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/tasks/${taskId}/attachments`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      onUploadProgress,
    });
    return res.data.data;
  },

  async deleteAttachment(taskId, attachmentId) {
    const res = await api.delete(`/tasks/${taskId}/attachments/${attachmentId}`);
    return res.data.data.task;
  },

  getAttachmentUrl(taskId, attachmentId) {
    const base = import.meta.env.VITE_API_URL || '/api/v1';
    return `${base}/tasks/${taskId}/attachments/${attachmentId}`;
  },

  async generateSummary(taskId) {
    const res = await api.post(`/tasks/${taskId}/ai/summary`);
    return res.data.data;
  },

  async uploadDocument(taskId, file) {
    const formData = new FormData();
    formData.append('file', file);
    const res = await api.post(`/tasks/${taskId}/documents`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data.data.task;
  },

  async deleteDocument(taskId, documentId) {
    const res = await api.delete(`/tasks/${taskId}/documents/${documentId}`);
    return res.data.data.task;
  },

  async askDocuments(taskId, question) {
    const res = await api.post(`/tasks/${taskId}/ai/ask`, { question });
    return res.data.data;
  },
};
