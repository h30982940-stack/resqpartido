import { supabase } from "../lib/supabase";

const BUCKET = "alert-media";

async function uploadAlertFile(dispatcherId, alertId, file) {
  const ext = file.name.split(".").pop();
  const path = `${dispatcherId}/${alertId}/${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(BUCKET).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  const { data } = supabase.storage.from(BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/**
 * Posts a new broadcast alert notification for citizens to see.
 *
 * alert: {
 *   title, description, alertType, threatLevel,
 *   municipality?, address?, latitude?, longitude?,
 *   photoFile?, videoFile?
 * }
 */
export async function postAlert(dispatcherId, alert) {
  const { data: row, error } = await supabase
    .from("emergency_alerts")
    .insert({
      dispatcher_id: dispatcherId,
      title: alert.title,
      description: alert.description,
      alert_type: alert.alertType,
      threat_level: alert.threatLevel,
      municipality: alert.municipality || null,
      address: alert.address || null,
      latitude: alert.latitude ?? null,
      longitude: alert.longitude ?? null,
    })
    .select()
    .single();

  if (error) throw error;

  const mediaRows = [];
  if (alert.photoFile) {
    const url = await uploadAlertFile(dispatcherId, row.id, alert.photoFile);
    mediaRows.push({ alert_id: row.id, file_url: url, file_type: "photo" });
  }
  if (alert.videoFile) {
    const url = await uploadAlertFile(dispatcherId, row.id, alert.videoFile);
    mediaRows.push({ alert_id: row.id, file_url: url, file_type: "video" });
  }

  if (mediaRows.length) {
    const { error: mediaError } = await supabase.from("emergency_alert_media").insert(mediaRows);
    if (mediaError) throw mediaError;
  }

  return row;
}

export async function getAlerts() {
  const { data, error } = await supabase
    .from("emergency_alerts")
    .select("*, emergency_alert_media(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return data;
}

// Toggle an alert's visibility to citizens without deleting its history.
export async function setAlertActive(id, isActive) {
  const { data, error } = await supabase
    .from("emergency_alerts")
    .update({ is_active: isActive })
    .eq("id", id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

export function subscribeToAlerts(callback) {
  const channel = supabase
    .channel("dispatcher-emergency-alerts")
    .on("postgres_changes", { event: "*", schema: "public", table: "emergency_alerts" }, callback)
    .subscribe();
  return () => supabase.removeChannel(channel);
}
