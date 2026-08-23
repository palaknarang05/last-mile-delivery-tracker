import { useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { LocateFixed, X } from 'lucide-react';
import 'leaflet/dist/leaflet.css';

// Default Leaflet marker images break under Vite's bundler (relative asset
// paths don't resolve). Rather than fight that, use a small glowing div-icon
// that matches the app's own visual language instead of Leaflet's default pin.
const glowIcon = L.divIcon({
  className: '',
  html: `<div style="width:16px;height:16px;border-radius:50%;background:radial-gradient(circle,#00e5ff,#0891b2);box-shadow:0 0 0 6px rgba(0,229,255,0.25),0 0 18px rgba(0,229,255,0.7);border:2px solid #05070d;"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8],
});

const DEFAULT_CENTER = [28.6139, 77.209]; // New Delhi - reasonable default, user can pan/search

function ClickCapture({ onPick }) {
  useMapEvents({
    click(e) {
      onPick(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

/**
 * Reverse-geocodes lat/lng into { line1, city, pincode } via OpenStreetMap's
 * free Nominatim API. No API key needed, but Nominatim's usage policy caps
 * this at light/dev traffic - swap for a paid geocoder (Mapbox, Google,
 * Maptiler) before any real production volume.
 */
async function reverseGeocode(lat, lng) {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
    { headers: { Accept: 'application/json' } }
  );
  if (!res.ok) throw new Error('Reverse geocoding failed');
  const data = await res.json();
  const a = data.address || {};
  const line1 = [a.house_number, a.road || a.neighbourhood || a.suburb].filter(Boolean).join(' ') || data.display_name?.split(',')[0] || '';
  const city = a.city || a.town || a.village || a.suburb || a.state_district || a.state || '';
  const pincode = a.postcode || '';
  return { line1, city, pincode, raw: data.display_name };
}

export default function MapPicker({ title, onSelect, onClose }) {
  const [marker, setMarker] = useState(null);
  const [resolving, setResolving] = useState(false);
  const [resolved, setResolved] = useState(null);
  const [error, setError] = useState('');

  async function handlePick(lat, lng) {
    setMarker([lat, lng]);
    setResolving(true);
    setError('');
    setResolved(null);
    try {
      const addr = await reverseGeocode(lat, lng);
      setResolved(addr);
    } catch (err) {
      setError('Could not resolve an address for this point - try another spot, or enter details manually.');
    } finally {
      setResolving(false);
    }
  }

  function useMyLocation() {
    if (!navigator.geolocation) {
      setError('Location is not available in this browser');
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => handlePick(pos.coords.latitude, pos.coords.longitude),
      () => setError('Could not get your location - pick a point on the map instead')
    );
  }

  function confirm() {
    if (!resolved) return;
    onSelect(resolved);
    onClose();
  }

  return (
    <div className="cmdk-backdrop" onClick={onClose}>
      <div className="cmdk-panel" style={{ maxWidth: 620 }} onClick={(e) => e.stopPropagation()}>
        <div className="cmdk-input-row" style={{ justifyContent: 'space-between' }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>{title} — click the map to drop a pin</div>
          <button className="ghost" onClick={onClose}><X size={16} /></button>
        </div>

        <div style={{ height: 320, position: 'relative' }}>
          <MapContainer center={DEFAULT_CENTER} zoom={12} style={{ height: '100%', width: '100%' }}>
            <TileLayer
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            />
            <ClickCapture onPick={handlePick} />
            {marker && <Marker position={marker} icon={glowIcon} />}
          </MapContainer>
          <button
            className="secondary"
            onClick={useMyLocation}
            style={{ position: 'absolute', top: 10, right: 10, zIndex: 500, display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px' }}
          >
            <LocateFixed size={14} /> My location
          </button>
        </div>

        <div style={{ padding: 16 }}>
          {resolving && <p className="hint">Resolving address…</p>}
          {error && <div className="error">{error}</div>}
          {resolved && !resolving && (
            <div className="quote-box" style={{ marginTop: 0 }}>
              <div className="quote-row"><span>Address</span><span style={{ color: 'var(--text)', textAlign: 'right', maxWidth: 320 }}>{resolved.line1 || '—'}</span></div>
              <div className="quote-row"><span>City</span><span style={{ color: 'var(--text)' }}>{resolved.city || '—'}</span></div>
              <div className="quote-row"><span>Pincode</span><span className="mono" style={{ color: resolved.pincode ? 'var(--cyan)' : 'var(--rose)' }}>{resolved.pincode || 'Not detected — edit manually after'}</span></div>
            </div>
          )}
          <div style={{ marginTop: 14, display: 'flex', gap: 10 }}>
            <button onClick={confirm} disabled={!resolved || resolving}>Use this location</button>
            <button className="secondary" onClick={onClose}>Cancel</button>
          </div>
        </div>
      </div>
    </div>
  );
}
