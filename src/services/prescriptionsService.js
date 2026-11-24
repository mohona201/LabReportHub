import apiRequest from './apiClient';
import { getSupabase } from './supabaseClient';
import { validateDocumentFile } from './ocr/imagePreprocessor';
import { isDateInFuture } from '../utils/dateUtils';

const BUCKET_NAME = 'medical-reports';

export const prescriptionsService = {
  async listPrescriptions(patientId = null) {
    const qs = patientId ? `?patientId=${encodeURIComponent(patientId)}` : '';
    const data = await apiRequest(`/api/prescriptions${qs}`, { method: 'GET' });
    return data.prescriptions || [];
  },

  async uploadPrescription({
    patientId,
    doctorId,
    file,
    title = '',
    prescriptionDate,
    followUpDate = '',
    notes = ''
  }) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');
    if (!patientId || !doctorId) throw new Error('Patient and doctor identifiers are required.');
    if (!file) throw new Error('Please select a prescription file (PDF, JPG, JPEG, or PNG).');
    if (!prescriptionDate) throw new Error('Prescription date is required.');
    if (isDateInFuture(prescriptionDate)) {
      throw new Error('Prescription date cannot be in the future.');
    }

    const validation = await validateDocumentFile(file);
    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const rxFolderId = `rx_${Date.now()}`;
    const storagePath = `${patientId}/prescriptions/${doctorId}/${rxFolderId}/${Date.now()}_${cleanName}`;

    const { data: uploaded, error: uploadErr } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(storagePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadErr) {
      throw new Error(`Failed to upload prescription file: ${uploadErr.message}`);
    }

    const fileType = validation.fileType === 'pdf' ? 'PDF' : 'Image';
    const fileSize = `${(file.size / (1024 * 1024)).toFixed(2)} MB`;

    try {
      const res = await apiRequest('/api/prescriptions', {
        method: 'POST',
        body: {
          patientId,
          title: title?.trim() || 'Medical Prescription',
          prescriptionDate,
          followUpDate: followUpDate || null,
          notes: notes?.trim() || '',
          storagePath: uploaded.path,
          fileName: file.name,
          fileType,
          fileSize,
          mimeType: file.type || (fileType === 'PDF' ? 'application/pdf' : 'image/jpeg')
        }
      });
      return res.prescription;
    } catch (err) {
      await supabase.storage.from(BUCKET_NAME).remove([uploaded.path]).catch(() => {});
      throw err;
    }
  }
};

export default prescriptionsService;
