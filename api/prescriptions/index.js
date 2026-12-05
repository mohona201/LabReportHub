import {
  ApiError,
  createNotification,
  isValidUuid,
  requireActiveConnection,
  requireApprovedDoctor,
  requireAuthenticatedUser,
  sanitizeDoctorPublicInfo,
  sendJsonError,
  signStoragePath,
  writeAuditLog
} from '../_lib/authHelpers.js';

export default async function handler(req, res) {
  try {
    if (req.method === 'GET') {
      const { supabase, user, profile, doctorProfile } = await requireAuthenticatedUser(req);

      if (profile?.role === 'doctor') {
        if (doctorProfile?.verification_status !== 'approved') {
          throw new ApiError(403, 'Doctor account approval is required to access prescriptions.');
        }
        const patientFilter = req.query?.patientId;

        const { data: activeConns } = await supabase
          .from('doctor_patient_connections')
          .select('patient_id')
          .eq('doctor_id', user.id)
          .eq('status', 'active');

        const activePatientIds = (activeConns || []).map(c => c.patient_id);
        if (patientFilter) {
          if (!isValidUuid(patientFilter)) throw new ApiError(400, 'Invalid patientId.');
          if (!activePatientIds.includes(patientFilter)) {
            throw new ApiError(403, 'No active connection exists for this patient.');
          }
        }

        if (activePatientIds.length === 0) {
          return res.status(200).json({ prescriptions: [] });
        }

        let query = supabase
          .from('prescriptions')
          .select('*')
          .eq('doctor_id', user.id)
          .in('patient_id', patientFilter ? [patientFilter] : activePatientIds)
          .order('prescription_date', { ascending: false })
          .order('created_at', { ascending: false });

        const { data: prescriptions, error } = await query;
        if (error) throw error;

        const patientIds = Array.from(new Set((prescriptions || []).map(rx => rx.patient_id)));
        const patientMap = new Map();
        if (patientIds.length > 0) {
          const { data: patients } = await supabase
            .from('profiles')
            .select('id, full_name, blood_group')
            .in('id', patientIds);
          (patients || []).forEach(p => patientMap.set(p.id, p));
        }

        return res.status(200).json({
          prescriptions: (prescriptions || []).map(rx => ({
            ...rx,
            patientName: patientMap.get(rx.patient_id)?.full_name || 'Patient'
          }))
        });
      }

      // Patient view: return chronological list with sanitized doctor metadata
      const { data: prescriptions, error } = await supabase
        .from('prescriptions')
        .select('*')
        .eq('patient_id', user.id)
        .order('prescription_date', { ascending: false })
        .order('created_at', { ascending: false });

      if (error) throw error;

      const doctorIds = Array.from(new Set((prescriptions || []).map(rx => rx.doctor_id)));
      const doctorMap = new Map();
      if (doctorIds.length > 0) {
        const { data: docs } = await supabase
          .from('doctor_profiles')
          .select('user_id, doctor_code, full_name, professional_title, specialization, country_of_practice, institution, professional_contact, bio, verification_status, avatar_path')
          .in('user_id', doctorIds);
        (docs || []).forEach(d => doctorMap.set(d.user_id, sanitizeDoctorPublicInfo(d)));
      }

      return res.status(200).json({
        prescriptions: (prescriptions || []).map(rx => ({
          ...rx,
          doctor: doctorMap.get(rx.doctor_id) || null
        }))
      });
    }

    if (req.method === 'POST') {
      const { supabase, user, doctorProfile } = await requireApprovedDoctor(req);
      const {
        patientId,
        prescriptionDate,
        followUpDate,
        title,
        notes,
        storagePath,
        fileName,
        fileType,
        fileSize,
        mimeType
      } = req.body || {};

      if (!isValidUuid(patientId)) {
        throw new ApiError(400, 'A valid patientId is required.');
      }

      const { connection } = await requireActiveConnection(supabase, user.id, patientId);

      if (!prescriptionDate || !/^\d{4}-\d{2}-\d{2}$/.test(prescriptionDate)) {
        throw new ApiError(400, 'A valid prescription date (YYYY-MM-DD) is required.');
      }
      const todayIso = new Date().toISOString().slice(0, 10);
      if (prescriptionDate > todayIso) {
        throw new ApiError(400, 'Prescription date cannot be in the future.');
      }
      if (followUpDate) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(followUpDate) || followUpDate < prescriptionDate) {
          throw new ApiError(400, 'Follow-up date must be on or after the prescription date.');
        }
      }

      const expectedPrefix = `${patientId}/prescriptions/${user.id}/`;
      if (!storagePath || !String(storagePath).startsWith(expectedPrefix) || String(storagePath).includes('..')) {
        throw new ApiError(400, 'Invalid prescription document storage path.');
      }
      if (!fileName || !['PDF', 'Image'].includes(fileType)) {
        throw new ApiError(400, 'Valid prescription file metadata is required.');
      }

      // Verify the file exists in private storage before creating metadata
      const folderPath = storagePath.slice(0, storagePath.lastIndexOf('/'));
      const objectName = storagePath.slice(storagePath.lastIndexOf('/') + 1);
      const { data: listedFiles } = await supabase.storage
        .from('medical-reports')
        .list(folderPath, { search: objectName });
      if (!listedFiles || !listedFiles.some(f => f.name === objectName)) {
        throw new ApiError(400, 'Prescription file was not found in private storage.');
      }

      const { data: created, error } = await supabase
        .from('prescriptions')
        .insert({
          patient_id: patientId,
          doctor_id: user.id,
          connection_id: connection.id,
          title: title?.trim() || 'Medical Prescription',
          prescription_date: prescriptionDate,
          follow_up_date: followUpDate || null,
          notes: notes?.trim() || null,
          storage_path: storagePath,
          file_name: fileName,
          file_type: fileType,
          file_size: fileSize || null,
          mime_type: mimeType || null,
          status: 'active'
        })
        .select()
        .single();

      if (error) {
        await supabase.storage.from('medical-reports').remove([storagePath]).catch(() => {});
        throw error;
      }

      await writeAuditLog(supabase, {
        actorId: user.id,
        actorRole: 'doctor',
        action: 'prescription_uploaded',
        entityType: 'prescription',
        entityId: created.id,
        patientId,
        doctorId: user.id,
        metadata: {
          prescriptionDate,
          fileType
        }
      });

      // Notify patient without exposing clinical notes or file contents
      await createNotification(supabase, {
        userId: patientId,
        title: `New Prescription from ${doctorProfile.professional_title} ${doctorProfile.full_name}`,
        description: `A new prescription dated ${prescriptionDate} has been uploaded to your Prescriptions folder.`,
        category: 'Prescription',
        icon: 'file-text',
        actionUrl: `/prescriptions?highlight=${created.id}`,
        metadata: { prescriptionId: created.id, prescriptionDate }
      });

      return res.status(201).json({ prescription: created });
    }

    return res.status(405).json({ error: 'Method Not Allowed' });
  } catch (err) {
    return sendJsonError(res, err, 'Prescription operation failed.');
  }
}
