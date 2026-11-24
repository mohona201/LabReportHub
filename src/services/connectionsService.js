import apiRequest from './apiClient';

export const connectionsService = {
  async listConnections() {
    const data = await apiRequest('/api/connections', { method: 'GET' });
    return data.connections || [];
  },

  async lookupDoctorByCode(code) {
    const clean = String(code || '').trim().toUpperCase();
    if (!clean) throw new Error('Please enter a doctor identification code.');
    const data = await apiRequest(`/api/connections?lookupCode=${encodeURIComponent(clean)}`, {
      method: 'GET'
    });
    return data.doctor;
  },

  async requestByEmail(patientEmail, requestNote = '') {
    return apiRequest('/api/connections', {
      method: 'POST',
      body: {
        action: 'request_by_email',
        patientEmail,
        requestNote
      }
    });
  },

  async requestByCode(doctorCode, consentAccepted, requestNote = '') {
    return apiRequest('/api/connections', {
      method: 'POST',
      body: {
        action: 'request_by_code',
        doctorCode,
        consentAccepted,
        requestNote
      }
    });
  },

  async respond(connectionId, decision, consentAccepted = false) {
    return apiRequest('/api/connections', {
      method: 'POST',
      body: {
        action: 'respond',
        connectionId,
        decision,
        consentAccepted
      }
    });
  },

  async revoke(connectionId, reason = '') {
    return apiRequest('/api/connections', {
      method: 'POST',
      body: {
        action: 'revoke',
        connectionId,
        reason
      }
    });
  }
};

export default connectionsService;
