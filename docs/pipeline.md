### Pipeline local (détail)

1. Ingest
- yt-dlp télécharge la source
- ffmpeg: normalisation 9:16 (1080x1920), 30 fps, audio 48 kHz

2. Transcription
- faster-whisper small/int8 sur Pi (ou medium sur machine principale)
- Utilisation:
```bash
cd workers
conda activate clipforge
python stt/stt.py --input ./shared/renders/test.mp4 --model small --device cpu
```
Sorties:
- `shared/captions/test.srt`
- `shared/captions/test.ass`

3. Script
- Règles: extraire 1-2 punchlines, CTA en fin
- Option Ollama: llama3/phi-3 mini pour reformuler

4. TTS (piper)
```bash
cd workers
conda activate clipforge
python tts/tts_piper.py --text "Ton texte de voix off ici" --voice /path/to/fr-voice.onnx --out ./shared/audio/voice.wav
```

5. Mix audio (ducking)
```bash
python edit/mix_audio.py --voice ./shared/audio/voice.wav --source ./shared/renders/test.mp4 --out ./shared/audio/mix.wav --duck 0.4 --bgm_gain -6.0
```

6. Rendu
- Utilisation:
```bash
python render/render.py --input ./shared/renders/test.mp4 --captions ./shared/captions/test.ass --preset ./templates/presets/hook_broll.yaml --out ./shared/renders/final.mp4
```
- export MP4 H.264 + AAC

### Suivi en temps réel

- Lancer les workers avec `--job-id` et `--progress-url http://localhost:3000/progress`.

Exemple chaîne complète:
```bash
cd workers
conda activate clipforge
python ingest/ingest.py --url "https://www.youtube.com/watch?v=dQw4w9WgXcQ" --out ./shared/renders/test.mp4 --job-id JOB123 --progress-url http://localhost:3000/progress
python stt/stt.py --input ./shared/renders/test.mp4 --model small --device cpu --job-id JOB123 --progress-url http://localhost:3000/progress
python tts/tts_piper.py --text "Ton texte" --voice /path/to/fr-voice.onnx --out ./shared/audio/voice.wav --job-id JOB123 --progress-url http://localhost:3000/progress
python edit/mix_audio.py --voice ./shared/audio/voice.wav --source ./shared/renders/test.mp4 --out ./shared/audio/mix.wav --duck 0.4 --bgm_gain -6.0 --job-id JOB123 --progress-url http://localhost:3000/progress
python render/render.py --input ./shared/renders/test.mp4 --captions ./shared/captions/test.ass --preset ./templates/presets/hook_broll.yaml --out ./shared/renders/final.mp4 --job-id JOB123 --progress-url http://localhost:3000/progress
```

Côté client, abonne-toi à l'évènement WebSocket `progress`.

8. Publication
- Export local, upload manuel ou automatisé plus tard

### Annulation (abort)

- Endpoints API:
  - `POST /abort` body `{ jobId: string, abort: boolean }` pour demander/annuler l'abort
  - `GET /abort/:jobId` pour connaître l'état
- Workers: passer `--abort-url http://localhost:3000/abort/JOB123`

Exemple test:
```bash
# Lancer un long job
python workers/render/render.py --input ./shared/renders/test.mp4 --captions ./shared/captions/test.ass --preset ./templates/presets/hook_broll.yaml --out ./shared/renders/final.mp4 --job-id JOB123 --progress-url http://localhost:3000/progress --abort-url http://localhost:3000/abort/JOB123

# Demander l'annulation depuis un autre terminal
curl -X POST http://localhost:3000/abort -H "Content-Type: application/json" -d '{"jobId":"JOB123","abort":true}'
```
Résultat attendu: le process s'arrête proprement (code 137) et un event `abort:requested` est émis côté WebSocket.