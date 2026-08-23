import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { reverseGeocode } from "../lib/geocode";

// Goa, Camarines Sur — center the map on the jurisdiction the citizen app serves.
const DEFAULT_CENTER = [13.6435, 123.4989];
const DEFAULT_ZOOM = 12;

const STATUS_COLOR = { pending: "#f0a93a", acknowledged: "#2f7cf6", resolved: "#20c96b" };
const SELECTED_COLOR = "#ff3b3b";
const EMERGENCY_COLOR = "#ff3b3b";

// The citizen app sends SOS alerts with incident_type = "SOS: <type>" (e.g.
// "SOS: Fire") since it now lets the reporter pick the kind of emergency.
// Anything with that prefix is an SOS, regardless of which type follows.
function isEmergency(inc) {
  return inc.status === "pending" && typeof inc.incident_type === "string" && inc.incident_type.startsWith("SOS:");
}

function markerIcon(color, selected, pulsing) {
  const size = selected ? 26 : pulsing ? 20 : 16;
  const extra =
    selected || pulsing
      ? `box-shadow:0 0 0 6px ${color}40, 0 0 0 2px #fff; animation: marker-pulse 1.4s ease-in-out infinite;`
      : `box-shadow:0 0 0 2px ${color}55;`;
  return L.divIcon({
    className: "",
    html: `<div style="width:${size}px;height:${size}px;border-radius:50%;background:${color};border:2px solid #fff;${extra}"></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function reporterName(inc) {
  const p = inc.profiles;
  const name = [p?.first_name, p?.last_name].filter(Boolean).join(" ").trim();
  return name || "Unknown citizen";
}

function locationLabel(inc, resolvedAddress) {
  if (inc.address) return inc.address;
  if (resolvedAddress) return resolvedAddress;
  if (inc.latitude != null && inc.longitude != null) {
    return `${inc.latitude.toFixed(6)}, ${inc.longitude.toFixed(6)}`;
  }
  return "Location unavailable";
}

function popupHtml(inc, isEmergency_, statusColor, where) {
  const when = new Date(inc.created_at).toLocaleString();
  const name = reporterName(inc);
  return (
    `<strong>${isEmergency_ ? "🚨 " + inc.incident_type.replace(/^SOS:\s*/, "") + " (SOS)" : inc.incident_type}</strong><br/>` +
    `<span style="font-weight:600;">${name}</span>${inc.profiles?.municipality ? " · " + inc.profiles.municipality : ""}<br/>` +
    `<span style="color:#555;">📍 ${where}</span><br/>` +
    `${(inc.description || "").slice(0, 90)}${inc.description?.length > 90 ? "…" : ""}<br/>` +
    `<span style="color:${statusColor};font-weight:700;">${inc.status}</span> · ${when}`
  );
}

export default function IncidentMap({ incidents, selectedId, onSelect, height = 420 }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef({});
  const addressCacheRef = useRef({}); // incident id -> resolved address string | null (still loading) | undefined (not started)
  const unlocated = incidents.filter((i) => i.latitude == null || i.longitude == null);

  useEffect(() => {
    if (mapRef.current || !containerRef.current) return;
    const map = L.map(containerRef.current, { zoomControl: true }).setView(DEFAULT_CENTER, DEFAULT_ZOOM);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map);
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = {}; // the destroyed map's markers are gone with it — don't let stale refs survive a remount
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const seen = new Set();
    const located = incidents.filter((i) => i.latitude != null && i.longitude != null);

    for (const inc of located) {
      seen.add(inc.id);
      const statusColor = STATUS_COLOR[inc.status] ?? "#8a929c";
      const isSelected = inc.id === selectedId;
      const isEmergency_ = isEmergency(inc);
      const pinColor = isSelected ? SELECTED_COLOR : isEmergency_ ? EMERGENCY_COLOR : statusColor;
      const existing = markersRef.current[inc.id];
      const latlng = [inc.latitude, inc.longitude];

      if (existing && map.hasLayer(existing)) {
        existing.setLatLng(latlng);
        existing.setIcon(markerIcon(pinColor, isSelected, isEmergency_));
        existing.setZIndexOffset(isSelected || isEmergency_ ? 1000 : 0);
      } else {
        const marker = L.marker(latlng, {
          icon: markerIcon(pinColor, isSelected, isEmergency_),
          zIndexOffset: isSelected || isEmergency_ ? 1000 : 0,
        }).addTo(map);
        marker.on("click", () => onSelect?.(inc.id));
        markersRef.current[inc.id] = marker;
      }

      const resolved = addressCacheRef.current[inc.id];
      const where = locationLabel(inc, resolved);
      markersRef.current[inc.id].bindPopup(popupHtml(inc, isEmergency_, statusColor, where));

      // No stored address yet, and we haven't already kicked off a lookup
      // for this incident — reverse-geocode its coordinates and refresh the
      // popup text in place once we get a result back.
      if (!inc.address && resolved === undefined && inc.latitude != null && inc.longitude != null) {
        addressCacheRef.current[inc.id] = null; // mark "in progress" so we don't fetch twice
        reverseGeocode(inc.latitude, inc.longitude).then((label) => {
          addressCacheRef.current[inc.id] = label;
          const marker = markersRef.current[inc.id];
          if (!marker) return;
          const newWhere = locationLabel(inc, label);
          marker.setPopupContent(popupHtml(inc, isEmergency_, statusColor, newWhere));
        });
      }
    }

    // remove markers for incidents no longer in the list
    for (const id of Object.keys(markersRef.current)) {
      if (!seen.has(id) && !seen.has(Number(id))) {
        map.removeLayer(markersRef.current[id]);
        delete markersRef.current[id];
      }
    }

    if (located.length && !selectedId) {
      const bounds = L.latLngBounds(located.map((i) => [i.latitude, i.longitude]));
      map.fitBounds(bounds.pad(0.25), { maxZoom: 15 });
    }
  }, [incidents, selectedId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const map = mapRef.current;
    const marker = selectedId != null ? markersRef.current[selectedId] : null;
    if (map && marker) {
      map.flyTo(marker.getLatLng(), 16, { duration: 0.6 });
      marker.openPopup();
    }
  }, [selectedId]);

  return (
    <div>
      <div ref={containerRef} className="map-wrap" style={{ height }} />
      {unlocated.length > 0 && (
        <div
          style={{
            marginTop: 8, padding: "8px 12px", borderRadius: 8, background: "#fdeaea",
            color: "#b3261e", fontSize: 12, fontWeight: 600, display: "flex",
            alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6,
          }}
        >
          <span>
            ⚠️ {unlocated.length} {unlocated.length === 1 ? "report has" : "reports have"} no GPS location and
            {unlocated.length === 1 ? " isn't" : " aren't"} shown on the map — check the list for details.
          </span>
        </div>
      )}
    </div>
  );
}
