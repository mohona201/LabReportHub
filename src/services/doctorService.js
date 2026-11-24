import apiRequest from './apiClient';
import { getSupabase } from './supabaseClient';
import { validateDocumentFile } from './ocr/imagePreprocessor';

export const doctorService = {
  async registerDoctor(payload) {
    return apiRequest('/api/doctor', {
      method: 'POST',
      requireAuth: false,
      body: {
        action: 'register',
        ...payload
      }
    });
  },

  async getOverview() {
    return apiRequest('/api/doctor', { method: 'GET' });
  },

  async getPatientMedicalProfile(patientId) {
    return apiRequest(`/api/doctor?patientId=${encodeURIComponent(patientId)}`, {
      method: 'GET'
    });
  },

  async updateProfile(updates) {
    return apiRequest('/api/doctor', {
      method: 'PATCH',
      body: updates
    });
  },

  async uploadAvatar(userId, file) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const validation = await validateDocumentFile(file);
    if (validation.fileType !== 'image') {
      throw new Error('Profile photograph must be a JPG, JPEG, or PNG image.');
    }
    if (file.size > 2 * 1024 * 1024) {
      throw new Error('Profile photograph must be 2 MB or smaller.');
    }

    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${userId}/profile/${Date.now()}_${cleanName}`;

    const { data, error } = await supabase.storage
      .from('medical-reports')
      .upload(filePath, file, { cacheControl: '3600', upsert: false });

    if (error) throw error;
    return data.path;
  }
};

export default doctorService;
