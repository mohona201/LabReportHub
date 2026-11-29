import apiRequest from './apiClient';
import { getSupabase } from './supabaseClient';
import { validateDocumentFile } from './ocr/imagePreprocessor';

export const diagnosticOrdersService = {
  async listData(patientId = null) {
    const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
    return apiRequest(`/api/diagnostic-orders${qs}`, { method: 'GET' });
  },

  async acceptReferral({ referralId, status = 'accepted' }) {
    return apiRequest('/api/diagnostic-orders', {
      method: 'POST',
      body: {
        action: 'accept_referral',
        referralId,
        status
      }
    });
  },

  async createOrder(payload) {
    return apiRequest('/api/diagnostic-orders', {
      method: 'POST',
      body: {
        action: 'create_order',
        ...payload
      }
    });
  },

  async recordPayment(payload) {
    return apiRequest('/api/diagnostic-orders', {
      method: 'POST',
      body: {
        action: 'record_payment',
        ...payload
      }
    });
  },

  async uploadReportFile(patientId, centerUserId, orderId, file) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const validation = await validateDocumentFile(file);
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const storagePath = `${patientId}/diagnostic/${centerUserId}/${orderId}/${Date.now()}_${cleanName}`;

    const { data, error } = await supabase.storage
      .from('medical-reports')
      .upload(storagePath, file, { cacheControl: '3600', upsert: false });

    if (error) {
      throw new Error(error.message || 'Storage upload blocked by security or payment policy.');
    }

    return {
      storagePath: data.path,
      fileType: validation.fileType === 'pdf' ? 'PDF' : 'Image',
      fileSize: `${(file.size / (1024 * 1024)).toFixed(2)} MB`
    };
  },

  async submitUploadedReport(payload) {
    return apiRequest('/api/diagnostic-orders', {
      method: 'POST',
      body: {
        action: 'upload_report',
        ...payload
      }
    });
  }
};

export default diagnosticOrdersService;
