import { getSupabase } from './supabaseClient';

const VALID_BLOOD_GROUPS = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

export const profileService = {
  /**
   * Fetch patient profile by user ID.
   */
  async getProfile(userId) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error && error.code !== 'PGRST116') {
      throw error;
    }
    return data;
  },

  /**
   * Update profile fields with strict input validation.
   */
  async updateProfile(userId, updates) {
    const supabase = getSupabase();
    if (!supabase) throw new Error('Supabase client is not configured.');

    const payload = {
      updated_at: new Date().toISOString()
    };

    if (updates.full_name !== undefined) {
      if (!updates.full_name.trim()) throw new Error('Full name is required.');
      payload.full_name = updates.full_name.trim();
    }

    if (updates.blood_group !== undefined) {
      if (updates.blood_group && !VALID_BLOOD_GROUPS.includes(updates.blood_group)) {
        throw new Error(`Invalid blood group. Supported values: ${VALID_BLOOD_GROUPS.join(', ')}`);
      }
      payload.blood_group = updates.blood_group || null;
    }

    if (updates.height_cm !== undefined) {
      const h = Number(updates.height_cm);
      if (updates.height_cm !== null && updates.height_cm !== '') {
        if (Number.isNaN(h) || h < 30 || h > 260) {
          throw new Error('Height must be a positive number between 30 cm and 260 cm.');
        }
        payload.height_cm = h;
      } else {
        payload.height_cm = null;
      }
    }

    if (updates.weight_kg !== undefined) {
      const w = Number(updates.weight_kg);
      if (updates.weight_kg !== null && updates.weight_kg !== '') {
        if (Number.isNaN(w) || w < 2 || w > 400) {
          throw new Error('Weight must be a positive number between 2 kg and 400 kg.');
        }
        payload.weight_kg = w;
      } else {
        payload.weight_kg = null;
      }
    }

    if (updates.timezone !== undefined) {
      payload.timezone = updates.timezone || 'UTC';
    }

    if (updates.phone !== undefined) payload.phone = updates.phone;
    if (updates.address !== undefined) payload.address = updates.address;
    if (updates.username !== undefined) payload.username = updates.username;

    const { data, error } = await supabase
      .from('profiles')
      .update(payload)
      .eq('id', userId)
      .select()
      .single();

    if (error) throw error;
    return data;
  }
};

export default profileService;

