import apiRequest from './apiClient';

export const referralsService = {
  async listReferrals(patientId = null) {
    const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
    const data = await apiRequest(`/api/referrals${qs}`, { method: 'GET' });
    return data.referrals || [];
  },

  async createReferrals({ patientId, tests }) {
    const data = await apiRequest('/api/referrals', {
      method: 'POST',
      body: {
        action: 'create',
        patientId,
        tests
      }
    });
    return data.referrals || [];
  },

  async selectDiagnosticCenter({ referralId, diagnosticCenterId }) {
    return apiRequest('/api/referrals', {
      method: 'POST',
      body: {
        action: 'select_center',
        referralId,
        diagnosticCenterId
      }
    });
  },

  async attachReport({ referralId, medicalReportId, patientNote = '' }) {
    return apiRequest('/api/referrals', {
      method: 'POST',
      body: {
        action: 'attach_report',
        referralId,
        medicalReportId,
        patientNote
      }
    });
  },

  async reviewAndComplete({ referralId, reviewNote = '', markCompleted = true }) {
    return apiRequest('/api/referrals', {
      method: 'POST',
      body: {
        action: 'review_complete',
        referralId,
        reviewNote,
        markCompleted
      }
    });
  },

  async cancelReferral({ referralId, reason = '' }) {
    return apiRequest('/api/referrals', {
      method: 'POST',
      body: {
        action: 'cancel',
        referralId,
        reason
      }
    });
  }
};

export default referralsService;
