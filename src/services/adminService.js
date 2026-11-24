import apiRequest from './apiClient';

export const adminService = {
  async listDoctors(status = 'all') {
    const qs = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : '';
    return apiRequest(`/api/admin/doctors${qs}`, { method: 'GET' });
  },

  async verifyDoctor({ doctorUserId, action, notes = '' }) {
    return apiRequest('/api/admin/doctors', {
      method: 'POST',
      body: {
        doctorUserId,
        action,
        notes
      }
    });
  }
};

export default adminService;
