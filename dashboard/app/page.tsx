'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000';

type ProgressEvent = {
  jobId: string;
  stage: string;
  percent?: number;
  message?: string;
};

type Job = {
  jobId: string;
  url: string;
  status: string;
  output?: string;
  createdAt: string;
};

type JobDetail = {
  job: Job | null;
  events: ProgressEvent[];
};

export default function Page() {
  const [events, setEvents] = useState<ProgressEvent[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [detail, setDetail] = useState<JobDetail | null>(null);
  const [url, setUrl] = useState('');
  const [text, setText] = useState('');
  const [voice, setVoice] = useState('');
  const [preset, setPreset] = useState('');
  const [launching, setLaunching] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  // Live progress via WS
  useEffect(() => {
    const s = io(API_BASE);
    socketRef.current = s;
    s.on('progress', (evt: ProgressEvent) => {
      setEvents((prev) => [...prev, evt].slice(-500));
      // auto-refresh detail si on regarde ce job
      if (evt.jobId === selected) {
        fetchDetail(evt.jobId);
      }
    });
    return () => {
      s.disconnect();
    };
  }, [selected]);

  // Load jobs periodically
  useEffect(() => {
    let stop = false;
    async function load() {
      try {
        const res = await fetch(`${API_BASE}/jobs`);
        const json = await res.json();
        if (!stop) setJobs(json);
      } catch {}
    }
    load();
    const t = setInterval(load, 3000);
    return () => { stop = true; clearInterval(t); };
  }, []);

  async function fetchDetail(jobId: string) {
    try {
      const res = await fetch(`${API_BASE}/jobs/${jobId}`);
      const json = await res.json();
      setDetail(json);
    } catch {}
  }

  const byJob = useMemo(() => {
    const map = new Map<string, ProgressEvent[]>();
    for (const e of events) {
      if (!map.has(e.jobId)) map.set(e.jobId, []);
      map.get(e.jobId)!.push(e);
    }
    return Array.from(map.entries());
  }, [events]);

  async function abort(jobId: string) {
    await fetch(`${API_BASE}/abort`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobId, abort: true })
    });
  }

  async function launch() {
    setLaunching(true);
    try {
      const body: any = { url };
      if (text && voice) { body.text = text; body.voice = voice; }
      if (preset) { body.preset = preset; }
      const res = await fetch(`${API_BASE}/jobs/start`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      const json = await res.json();
      // Sélectionner le job lancé
      if (json.jobId) {
        setSelected(json.jobId);
        fetchDetail(json.jobId);
      }
    } finally {
      setLaunching(false);
    }
  }

  return (
    <div>
      <div style={{ marginBottom: 16 }}>
        <span>API: {API_BASE}</span>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, marginBottom: 24 }}>
        <div style={{ border: '1px solid #232327', borderRadius: 8, padding: 12 }}>
          <h2 style={{ fontSize: 16, marginBottom: 8 }}>Lancer un job</h2>
          <div style={{ display: 'grid', gap: 8 }}>
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="URL source" style={{ padding: 8, borderRadius: 6, border: '1px solid #333' }} />
            <input value={voice} onChange={(e) => setVoice(e.target.value)} placeholder="Chemin voix piper .onnx (optionnel)" style={{ padding: 8, borderRadius: 6, border: '1px solid #333' }} />
            <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Texte TTS (optionnel)" rows={4} style={{ padding: 8, borderRadius: 6, border: '1px solid #333' }} />
            <input value={preset} onChange={(e) => setPreset(e.target.value)} placeholder="Chemin preset YAML (optionnel)" style={{ padding: 8, borderRadius: 6, border: '1px solid #333' }} />
            <button onClick={launch} disabled={!url || launching} style={{ background: '#00e5a8', color: '#0b0b0c', border: 0, borderRadius: 6, padding: '10px 12px', cursor: 'pointer' }}>{launching ? 'Lancement...' : 'Lancer'}</button>
          </div>
        </div>
        <div style={{ border: '1px solid #232327', borderRadius: 8, padding: 12 }}>
          <h2 style={{ fontSize: 16, marginBottom: 8 }}>Historique jobs</h2>
          <div style={{ maxHeight: 260, overflow: 'auto' }}>
            {jobs.map((j) => (
              <div key={j.jobId} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #1a1b20' }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 420 }} title={j.url}>
                  <strong style={{ marginRight: 6 }}>{j.status}</strong> {j.jobId}
                </div>
                <button onClick={() => { setSelected(j.jobId); fetchDetail(j.jobId); }} style={{ background: '#2d2f36', color: '#e7e7ea', border: 0, borderRadius: 6, padding: '6px 10px', cursor: 'pointer' }}>Voir</button>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div>
          {byJob.length === 0 && <div>Aucun évènement live pour l'instant.</div>}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
            {byJob.map(([jobId, list]) => {
              const last = list[list.length - 1];
              const percent = last?.percent ?? 0;
              return (
                <div key={jobId} style={{ border: '1px solid #232327', borderRadius: 8, padding: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <strong>{jobId}</strong>
                    <button onClick={() => abort(jobId)} style={{ background: '#b91c1c', color: 'white', border: 0, borderRadius: 6, padding: '6px 10px', cursor: 'pointer' }}>Annuler</button>
                  </div>
                  <div style={{ height: 6, background: '#1a1b20', borderRadius: 4, overflow: 'hidden', marginBottom: 8 }}>
                    <div style={{ width: `${Math.min(100, Math.max(0, percent))}%`, background: '#00e5a8', height: '100%' }} />
                  </div>
                  <div style={{ fontSize: 12, opacity: 0.8, marginBottom: 8 }}>{last?.stage} {last?.message ? `- ${last.message}` : ''}</div>
                  <div style={{ maxHeight: 160, overflow: 'auto', fontSize: 12 }}>
                    {list.slice(-20).map((e, i) => (
                      <div key={i}>
                        {e.stage} {e.percent != null ? `(${e.percent}%)` : ''} {e.message ? `- ${e.message}` : ''}
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div>
          <h2 style={{ fontSize: 16, marginBottom: 8 }}>Détails job</h2>
          {!selected && <div>Sélectionne un job dans l'historique.</div>}
          {detail && detail.job && (
            <div style={{ border: '1px solid #232327', borderRadius: 8, padding: 12 }}>
              <div style={{ marginBottom: 8 }}>
                <div><strong>ID:</strong> {detail.job.jobId}</div>
                <div><strong>Statut:</strong> {detail.job.status}</div>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}><strong>Source:</strong> {detail.job.url}</div>
                {detail.job.output && <div><strong>Sortie:</strong> {detail.job.output}</div>}
              </div>
              <div style={{ fontSize: 12, maxHeight: 200, overflow: 'auto' }}>
                {detail.events.map((e, i) => (
                  <div key={i}>{e.stage} {e.percent != null ? `(${e.percent}%)` : ''} {e.message ? `- ${e.message}` : ''}</div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}