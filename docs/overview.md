### Vue d'ensemble

- Front local: Next.js (dashboard, suivi jobs, export)
- API/Orchestrateur: Node.js (NestJS) + WebSocket (progress)
- Workers: Python (FFmpeg, yt-dlp, faster-whisper, piper)
- Queue: BullMQ + Redis (à venir)
- Stockage: dossier `shared/` (ou MinIO en option)

### Suivi d'avancement
- WebSocket `progress`: évènements `{ jobId, stage, percent, message }`
- Endpoint POST `/progress` pour relayer depuis les workers

### Audio
- TTS piper: texte -> wav
- Mix: ducking de la source sous la voix, sortie wav 48 kHz

### Pipeline
1. Ingest (yt-dlp, normalisation 9:16)
2. Transcription (faster-whisper small/int8)
3. Script court (règles ou LLM local via Ollama)
4. TTS (piper)
5. Montage (FFmpeg + presets)
6. Rendu MP4 H.264
7. Export / Publication manuelle

### TikTok (options)

- Option 1 (simple, local): automatisation Playwright de l'upload web (session persistée).
- Option 2 (officiel): TikTok for Business API, nécessite compte développeur et quotas.
- Reco: commencer par Playwright local, passer à l'API si besoin.
- Avertissement: respecter CGU, éviter contenu protégé, prévoir modération.