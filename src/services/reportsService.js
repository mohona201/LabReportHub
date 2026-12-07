import { getSupabase } from './supabaseClient';
import { storageService } from './storageService';
import { isDateInFuture } from '../utils/dateUtils';
import { validateDocumentFile } from './ocr/imagePreprocessor';

function normalizeOcrStatus(status) {
  if (!status) return 'verified';
  const s = String(status).toLowerCase();
  if (s === 'ocr_verified') return 'verified';
  if (s === 'manual_entry') return 'manual';
  if (['pending', 'extracted', 'verified', 'manual'].includes(s)) return s;
  return 'verified';
}

function normalizeCategory(category) {
  const map = {
    'Lipid Profile': 'Lipid',
    'Renal Function': 'Renal',
    'Thyroid Profile': 'Thyroid',
    'General': 'Other',
    'Biochemistry': 'Other',
    'Liver Function': 'Other',
    'Immunology': 'Other'
  };
  if (!category) return 'Hematology';
  if (['Hematology', 'Diabetes', 'Lipid', 'Renal', 'Thyroid', 'Other'].includes(category)) {
    return category;
  }
  return map[category] || 'Other';
}

export const reportsService = {
  /**
   * Fetch all medical reports for the authenticated user, ordered by test_date descending.
   */
  async getReports(userId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('medical_reports')
      .select(`
        *,
        test_results (*)
      `)
      .eq('user_id', userId)
      .order('test_date', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Fetch a single report by ID along with its verified test parameters.
   */
  async getReportById(reportId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('medical_reports')
      .select(`
        *,
        test_results (*)
      `)
      .eq('id', reportId)
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Create a new medical report with verified test results and optional file upload.
   */
  async createReport(userId, reportData, parameters = [], file = null) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    // 1. Validate test date is not in the future
    if (isDateInFuture(reportData.test_date)) {
      throw new Error('Test date cannot be in the future.');
    }

    let storagePath = null;
    let fileMeta = {
      fileSize: reportData.file_size || 'N/A',
      fileType: reportData.file_type || 'PDF'
    };

    // 2. Validate & upload original file if provided
    const tempRecordId = `rep_${Date.now()}`;
    if (file) {
      await validateDocumentFile(file);
      try {
        const uploadResult = await storageService.uploadReportFile(userId, tempRecordId, file);
        storagePath = uploadResult.filePath;
        fileMeta = {
          fileSize: uploadResult.fileSize,
          fileType: uploadResult.fileType
        };
      } catch (uploadErr) {
        throw new Error(`File upload failed: ${uploadErr.message}`);
      }
    }

    try {
      // 3. Insert report record
      const reportPayload = {
        user_id: userId,
        test_name: reportData.test_name,
        short_name: reportData.short_name || reportData.test_name.split(' ')[0],
        category: normalizeCategory(reportData.category),
        test_date: reportData.test_date,
        diagnostic_center: reportData.diagnostic_center,
        doctor: reportData.doctor || null,
        notes: reportData.notes || null,
        file_path: storagePath,
        file_type: fileMeta.fileType,
        file_size: fileMeta.fileSize,
        ocr_status: normalizeOcrStatus(reportData.ocr_status)
      };

      const { data: newReport, error: reportError } = await supabase
        .from('medical_reports')
        .insert(reportPayload)
        .select()
        .single();

      if (reportError) throw reportError;

      // 4. Insert parameters if any
      if (parameters && parameters.length > 0) {
        const resultsPayload = parameters.map(p => ({
          user_id: userId,
          report_id: newReport.id,
          parameter_name: p.name,
          parameter_key: p.key || p.name.toLowerCase().replace(/\s+/g, '_'),
          result_value: String(p.result),
          numeric_value: Number.isFinite(Number(p.result)) ? Number(p.result) : null,
          unit: p.unit || '',
          reference_range: p.reference || null,
          status: p.status || 'Verified'
        }));

        const { error: resultsError } = await supabase
          .from('test_results')
          .insert(resultsPayload);

        if (resultsError) {
          try {
            await supabase.from('medical_reports').delete().eq('id', newReport.id);
          } catch (_) {
            // Best-effort DB cleanup on partial insert failure
          }
          throw resultsError;
        }
      }

      // Re-fetch created report with test results
      return await this.getReportById(newReport.id);
    } catch (dbError) {
      // Clean up orphaned storage object if DB insert fails
      if (storagePath) {
        await storageService.deleteReportFile(storagePath);
      }
      throw dbError;
    }
  },

  /**
   * Delete a report, its parameters, and associated storage file.
   */
  async deleteReport(reportId, filePath = null) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    // 1. Delete database row (CASCADE automatically removes test_results)
    const { error } = await supabase
      .from('medical_reports')
      .delete()
      .eq('id', reportId);

    if (error) throw error;

    // 2. Remove private storage object
    if (filePath) {
      await storageService.deleteReportFile(filePath);
    }
  }
};

export default reportsService;

