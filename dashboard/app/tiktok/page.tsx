'use client';

import { useState } from 'react';

const API_BASE = process.env.NEXT_PUBLIC_API_BASE || 'http://localhost:3000';

export default function TikTokPage() {
  const [path, setPath] = useState('./shared/renders/final.mp4');
  const [title, setTitle] = useState('');
  const [storage, setStorage] = useState('./tiktok-storage.json');
  const [sending, setSending] = useState(false);
  const [result, setResult] = useState<string>('');

  async function upload() {
    setSending(true);
    setResult('');
    try {
      const res = await fetch(`${API_BASE}/tiktok/upload`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path, title, storageStatePath: storage })
      });
      const json = await res.json();
      setResult(JSON.stringify(json, null, 2));
    } finally {
      setSending(false);
    }
  }

  return (
    <div>
      <h2 style={{ fontSize: 18, marginBottom: 12 }}>Upload TikTok</h2>
      <div style={{ display: 'grid', gap: 8, maxWidth: 600 }}>
        <input value={path} onChange={(e) => setPath(e.target.value)} placeholder="Chemin MP4" style={{ padding: 8, borderRadius: 6, border: '1px solid #333' }} />
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre (optionnel)" style={{ padding: 8, borderRadius: 6, border: '1px solid #333' }} />
        <input value={storage} onChange={(e) => setStorage(e.target.value)} placeholder="Chemin tiktok-storage.json" style={{ padding: 8, borderRadius: 6, border: '1px solid #333' }} />
        <button onClick={upload} disabled={!path || sending} style={{ background: '#00e5a8', color: '#0b0b0c', border: 0, borderRadius: 6, padding: '10px 12px', cursor: 'pointer' }}>{sending ? 'Envoi...' : 'Envoyer'}</button>
      </div>
      {result && (
        <pre style={{ marginTop: 16, background: '#111215', padding: 12, borderRadius: 8, border: '1px solid #232327' }}>{result}</pre>
      )}
    </div>
  );
}