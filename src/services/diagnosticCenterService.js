import apiRequest from './apiClient';

export const diagnosticCenterService = {
  async registerCenter(payload) {
    return apiRequest('/api/diagnostic-center', {
      method: 'POST',
      requireAuth: false,
      body: {
        action: 'register',
        ...payload
      }
    });
  },

  async getOverview() {
    return apiRequest('/api/diagnostic-center', { method: 'GET' });
  },

  async updateProfile(updates) {
    return apiRequest('/api/diagnostic-center', {
      method: 'PATCH',
      body: updates
    });
  },

  async listApprovedDirectory({ includeCatalog = false } = {}) {
    const qs = includeCatalog ? '&includeCatalog=1' : '';
    const data = await apiRequest(`/api/diagnostic-center?action=directory${qs}`, { method: 'GET' });
    return data.centers || [];
  },

  async searchPatients(query = '') {
    const qs = query ? `&q=${encodeURIComponent(query)}` : '';
    const data = await apiRequest(`/api/diagnostic-center?action=patients${qs}`, { method: 'GET' });
    return data.patients || [];
  },

  async createPatient(payload) {
    return apiRequest('/api/diagnostic-center', {
      method: 'POST',
      body: {
        action: 'create_patient',
        ...payload
      }
    });
  },

  async saveCatalogTest(payload) {
    return apiRequest('/api/diagnostic-center', {
      method: 'POST',
      body: {
        action: 'save_catalog_test',
        ...payload
      }
    });
  },

  async deleteCatalogTest(id) {
    return apiRequest('/api/diagnostic-center', {
      method: 'POST',
      body: {
        action: 'delete_catalog_test',
        id
      }
    });
  }
};

export default diagnosticCenterService;
