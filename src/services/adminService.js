import apiRequest from './apiClient';

export const adminService = {
  // Provider Verification Console
  async listDoctors(status = 'all', entity = 'all') {
    const params = new URLSearchParams();
    if (status && status !== 'all') params.set('status', status);
    if (entity && entity !== 'all') params.set('entity', entity);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return apiRequest(`/api/admin/doctors${qs}`, { method: 'GET' });
  },

  async verifyDoctor({ doctorUserId, action, notes = '' }) {
    return apiRequest('/api/admin/doctors', {
      method: 'POST',
      body: {
        entityType: 'doctor',
        doctorUserId,
        action,
        notes
      }
    });
  },

  async verifyDiagnosticCenter({ centerUserId, action, notes = '' }) {
    return apiRequest('/api/admin/doctors', {
      method: 'POST',
      body: {
        entityType: 'diagnostic_center',
        centerUserId,
        action,
        notes
      }
    });
  },

  // Initial Forced Password Rotation
  async completeFirstPasswordChange({ currentPassword, newPassword }) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: {
        action: 'complete_first_password_change',
        currentPassword,
        newPassword
      }
    });
  },

  // Admin Dashboard & Governance
  async getDashboardSummary() {
    return apiRequest('/api/admin/platform?resource=dashboard', { method: 'GET' });
  },

  async listUsers({ q = '', role = 'all', status = 'all' } = {}) {
    const params = new URLSearchParams({ resource: 'users' });
    if (q) params.set('q', q);
    if (role && role !== 'all') params.set('role', role);
    if (status && status !== 'all') params.set('status', status);
    return apiRequest(`/api/admin/platform?${params.toString()}`, { method: 'GET' });
  },

  async createUser(payload) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'create_user', ...payload }
    });
  },

  async updateUser(payload) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'update_user', ...payload }
    });
  },

  async changeUserRole({ userId, newRole, reason = '' }) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'change_role', userId, newRole, reason }
    });
  },

  async setAccountStatus({ userId, accountStatus, reason = '' }) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'set_account_status', userId, accountStatus, reason }
    });
  },

  async deleteUser({ userId, mode = 'soft', reason = '', confirmText = '' }) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'delete_user', userId, mode, reason, confirmText }
    });
  },

  // Platform Entities CRUD & Audit Oversight
  async listPlatformResource(resource, extraParams = {}) {
    const params = new URLSearchParams({ resource, ...extraParams });
    return apiRequest(`/api/admin/platform?${params.toString()}`, { method: 'GET' });
  },

  async createPlatformRecord(entity, payload) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'create_record', entity, payload }
    });
  },

  async updatePlatformRecord(entity, id, payload) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'update_record', entity, id, payload }
    });
  },

  async deletePlatformRecord(entity, id) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'delete_record', entity, id }
    });
  },

  async recordPaymentAdjustment(payload) {
    return apiRequest('/api/admin/platform', {
      method: 'POST',
      body: { action: 'record_payment_adjustment', ...payload }
    });
  }
};

export default adminService;
