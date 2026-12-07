import { getSupabase } from './supabaseClient';
import apiRequest from './apiClient';

const BUCKET_NAME = 'medical-reports';

export const storageService = {
  /**
   * Upload an original medical report or vaccine card attachment.
   * Path convention: {userId}/{recordId}/{timestamp}_{filename}
   */
  async uploadReportFile(userId, recordId, file) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    // Enforce 10 MB limit (10 * 1024 * 1024 bytes)
    const MAX_SIZE = 10 * 1024 * 1024;
    if (file.size > MAX_SIZE) {
      throw new Error(`File size (${(file.size / (1024 * 1024)).toFixed(1)} MB) exceeds the 10 MB limit.`);
    }

    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const filePath = `${userId}/${recordId}/${Date.now()}_${cleanName}`;

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (error) throw error;
    return {
      filePath: data.path,
      fileSize: `${(file.size / (1024 * 1024)).toFixed(1)} MB`,
      fileType: file.type.includes('pdf') ? 'PDF' : 'Image'
    };
  },

  /**
   * Generate a short-lived signed URL for an authorized private storage object.
   */
  async getSignedUrl(filePath, expiresInSeconds = 300) {
    const supabase = getSupabase();
    if (!supabase || !filePath) return null;

    const { data, error } = await supabase.storage
      .from(BUCKET_NAME)
      .createSignedUrl(filePath, expiresInSeconds);

    if (error) {
      console.warn('Could not generate signed URL:', error.message);
      return null;
    }
    return data.signedUrl;
  },

  /**
   * Server-verified short-lived inline and download signed URLs for documents and avatars.
   */
  async getAuthorizedSignedUrls(filePath, { kind = 'report', downloadFileName = null } = {}) {
    if (!filePath) return { signedUrl: null, downloadUrl: null, expiresIn: 0 };
    const data = await apiRequest('/api/files/signed-url', {
      method: 'POST',
      body: {
        filePath,
        kind,
        downloadFileName
      }
    });
    return {
      signedUrl: data?.signedUrl || null,
      downloadUrl: data?.downloadUrl || data?.signedUrl || null,
      expiresIn: data?.expiresIn || 0
    };
  },

  /**
   * Server-verified short-lived signed URL endpoint for reports, prescriptions, and doctor avatars.
   */
  async getAuthorizedSignedUrl(filePath, { kind = 'report', downloadFileName = null } = {}) {
    const { signedUrl } = await this.getAuthorizedSignedUrls(filePath, { kind, downloadFileName });
    return signedUrl;
  },

  /**
   * Delete a file from private storage.
   */
  async deleteReportFile(filePath) {
    const supabase = getSupabase();
    if (!supabase || !filePath) return;

    const { error } = await supabase.storage
      .from(BUCKET_NAME)
      .remove([filePath]);

    if (error) {
      console.warn('Failed to delete storage object:', error.message);
    }
  }
};

export default storageService;
