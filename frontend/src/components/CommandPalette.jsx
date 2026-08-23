import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, MapPin, User2 } from 'lucide-react';
import api from '../api/client';
import { useAuth } from '../AuthContext.jsx';

export default function CommandPalette() {
  const { user } = useAuth();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [zones, setZones] = useState([]);
  const [agents, setAgents] = useState([]);
  const inputRef = useRef(null);

  // Only admins get this tool - it exists to look up pincode coverage /
  // agent roster instantly instead of digging through tabs.
  const isAdmin = user?.role === 'admin';

  useEffect(() => {
    function onKeyDown(e) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (isAdmin) setOpen((o) => !o);
      }
      if (e.key === 'Escape') setOpen(false);
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isAdmin]);

  useEffect(() => {
    if (open && isAdmin) {
      api.get('/zones').then((r) => setZones(r.data));
      api.get('/users/agents').then((r) => setAgents(r.data));
      setTimeout(() => inputRef.current?.focus(), 30);
    }
  }, [open, isAdmin]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const pincodeHits = [];
    zones.forEach((z) => {
      z.pincodes.forEach((p) => {
        if (!q || p.includes(q) || z.name.toLowerCase().includes(q)) {
          pincodeHits.push({ type: 'pincode', label: p, meta: z.name, key: `${z._id}-${p}` });
        }
      });
    });
    const agentHits = agents
      .filter((a) => !q || a.name.toLowerCase().includes(q) || a.email.toLowerCase().includes(q))
      .map((a) => ({ type: 'agent', label: a.name, meta: `${a.zone?.name || 'No zone'} · ${a.isAvailable ? 'Available' : 'Unavailable'}`, key: a._id }));

    return [...pincodeHits.slice(0, 8), ...agentHits.slice(0, 8)];
  }, [query, zones, agents]);

  if (!isAdmin || !open) return null;

  function selectResult(r) {
    setOpen(false);
    setQuery('');
    nav('/admin');
  }

  return (
    <div className="cmdk-backdrop" onClick={() => setOpen(false)}>
      <div className="cmdk-panel" onClick={(e) => e.stopPropagation()}>
        <div className="cmdk-input-row">
          <Search size={17} color="var(--text-faint)" />
          <input
            ref={inputRef}
            placeholder="Search pincode or agent…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
        <div className="cmdk-results">
          {results.length === 0 && <div className="cmdk-empty">No matches for "{query}"</div>}
          {results.map((r) => (
            <div key={r.key} className="cmdk-item" onClick={() => selectResult(r)}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {r.type === 'pincode' ? <MapPin size={15} color="var(--cyan)" /> : <User2 size={15} color="var(--violet)" />}
                <span className="cmdk-item-title mono">{r.label}</span>
              </div>
              <span className="cmdk-item-meta">{r.meta}</span>
            </div>
          ))}
        </div>
        <div className="cmdk-hint">
          <span><kbd>↵</kbd> select</span>
          <span><kbd>esc</kbd> close</span>
        </div>
      </div>
    </div>
  );
}
