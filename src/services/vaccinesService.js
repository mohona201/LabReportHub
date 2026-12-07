import { getSupabase } from './supabaseClient';
import { storageService } from './storageService';
import { isDateInFuture, isDateAfter } from '../utils/dateUtils';
import { validateDocumentFile } from './ocr/imagePreprocessor';

export const vaccinesService = {
  /**
   * Fetch all vaccine records for the authenticated patient.
   */
  async getVaccines(userId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('vaccine_records')
      .select('*')
      .eq('user_id', userId)
      .order('date_given', { ascending: false });

    if (error) throw error;
    return data || [];
  },

  /**
   * Create a new vaccine record.
   */
  async createVaccine(userId, vaccineData, file = null) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    // Validate date given is not in future
    if (isDateInFuture(vaccineData.date_given)) {
      throw new Error('Date given cannot be in the future.');
    }

    // Validate next due date is after date given
    if (vaccineData.next_due_date && !isDateAfter(vaccineData.date_given, vaccineData.next_due_date)) {
      throw new Error('Next due date must be strictly after the date the dose was given.');
    }

    let attachmentPath = null;
    if (file) {
      await validateDocumentFile(file);
      const uploadResult = await storageService.uploadReportFile(userId, `vac_${Date.now()}`, file);
      attachmentPath = uploadResult.filePath;
    }

    const payload = {
      user_id: userId,
      vaccine_name: vaccineData.vaccine_name,
      dose_label: vaccineData.dose_label,
      date_given: vaccineData.date_given,
      next_due_date: vaccineData.next_due_date || null,
      provider_center: vaccineData.provider_center || null,
      notes: vaccineData.notes || null,
      attachment_path: attachmentPath,
      status: vaccineData.status || (vaccineData.next_due_date ? 'Reminder Set' : 'Completed')
    };

    const { data, error } = await supabase
      .from('vaccine_records')
      .insert(payload)
      .select()
      .single();

    if (error) {
      if (attachmentPath) await storageService.deleteReportFile(attachmentPath);
      throw error;
    }

    return data;
  },

  /**
   * Update existing vaccine record.
   */
  async updateVaccine(vaccineId, updates) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    if (updates.date_given && isDateInFuture(updates.date_given)) {
      throw new Error('Date given cannot be in the future.');
    }

    if (updates.date_given && updates.next_due_date && !isDateAfter(updates.date_given, updates.next_due_date)) {
      throw new Error('Next due date must be strictly after the date given.');
    }

    const { data, error } = await supabase
      .from('vaccine_records')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', vaccineId)
      .select()
      .single();

    if (error) throw error;
    return data;
  },

  /**
   * Delete vaccine record and attachment.
   */
  async deleteVaccine(vaccineId, attachmentPath = null) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { error } = await supabase
      .from('vaccine_records')
      .delete()
      .eq('id', vaccineId);

    if (error) throw error;

    if (attachmentPath) {
      await storageService.deleteReportFile(attachmentPath);
    }
  }
};

export default vaccinesService;

