import argparse
import os
import sys
from datetime import timedelta
from faster_whisper import WhisperModel
import json
from urllib import request
from urllib.error import URLError


def notify(progress_url: str | None, job_id: str | None, stage: str, percent: float | None = None, message: str | None = None) -> None:
    if not progress_url or not job_id:
        return
    data = {"jobId": job_id, "stage": stage}
    if percent is not None:
        data["percent"] = percent
    if message is not None:
        data["message"] = message
    try:
        req = request.Request(progress_url, data=json.dumps(data).encode('utf-8'), headers={'Content-Type': 'application/json'})
        request.urlopen(req, timeout=3)
    except Exception:
        pass


def is_aborted(abort_url: str | None) -> bool:
    if not abort_url:
        return False
    try:
        with request.urlopen(abort_url, timeout=2) as resp:
            data = json.loads(resp.read().decode('utf-8'))
            return bool(data.get('aborted'))
    except URLError:
        return False
    except Exception:
        return False


def format_timestamp(t: float) -> str:
    td = timedelta(seconds=max(t, 0))
    total_seconds = int(td.total_seconds())
    hours = total_seconds // 3600
    minutes = (total_seconds % 3600) // 60
    seconds = total_seconds % 60
    milliseconds = int(td.microseconds / 1000)
    return f"{hours:02d}:{minutes:02d}:{seconds:02d},{milliseconds:03d}"


def write_srt(segments, out_path: str) -> None:
    lines = []
    for i, seg in enumerate(segments, start=1):
        start = format_timestamp(seg.start)
        end = format_timestamp(seg.end)
        text = seg.text.strip()
        lines.append(f"{i}")
        lines.append(f"{start} --> {end}")
        lines.append(text)
        lines.append("")
    with open(out_path, 'w', encoding='utf-8') as f:
        f.write("\n".join(lines))


def write_ass(segments, out_path: str, style_file: str | None = None) -> None:
    if style_file and os.path.exists(style_file):
        with open(style_file, 'r', encoding='utf-8') as sf:
            header = sf.read()
    else:
        header = (
            "[Script Info]\nPlayResX: 1080\nPlayResY: 1920\n\n"
            "[V4+ Styles]\nFormat: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding\n"
            "Style: Subtitle,Inter Bold,62,&H00FFFFFF,&H00F4E842,&H00111111,&H66000000,0,0,0,0,100,100,0,0,1,3.2,0,2,60,60,160,1\n\n"
            "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"
        )
    lines = [header]
    for seg in segments:
        def ass_time(t: float) -> str:
            td = timedelta(seconds=max(t, 0))
            total_seconds = int(td.total_seconds())
            h = total_seconds // 3600
            m = (total_seconds % 3600) // 60
            s = total_seconds % 60
            cs = int(td.microseconds / 10000)
            return f"{h}:{m:02d}:{s:02d}.{cs:02d}"

        start = ass_time(seg.start)
        end = ass_time(seg.end)
        text = seg.text.strip().replace('\n', ' ')
        line = f"Dialogue: 0,{start},{end},Subtitle,,0,0,0,,{text}"
        lines.append(line)

    with open(out_path, 'w', encoding='utf-8') as f:
        f.write("\n".join(lines))


def main() -> None:
    parser = argparse.ArgumentParser(description='STT -> SRT/ASS via faster-whisper')
    parser.add_argument('--input', required=True, help='Chemin d\'entrée audio/vidéo')
    parser.add_argument('--outdir', required=False, default='./shared/captions', help='Dossier de sortie')
    parser.add_argument('--model', default='small', choices=['tiny', 'base', 'small', 'medium'], help='Modèle Whisper')
    parser.add_argument('--device', default='cpu')
    parser.add_argument('--style', default='./templates/styles/captions_karaoke.ass', help='Style ASS')
    parser.add_argument('--job-id', help='Identifiant de job')
    parser.add_argument('--progress-url', help='URL POST pour /progress')
    args = parser.parse_args()

    os.makedirs(args.outdir, exist_ok=True)

    notify(args.progress_url, args.job_id, 'stt:start', 0.0, 'Démarrage transcription')
    model = WhisperModel(args.model, device=args.device, compute_type='int8')
    segments, _ = model.transcribe(args.input, language='fr', vad_filter=True)

    segments_list = list(segments)
    base = os.path.splitext(os.path.basename(args.input))[0]
    srt_path = os.path.join(args.outdir, f"{base}.srt")
    ass_path = os.path.join(args.outdir, f"{base}.ass")

    write_srt(segments_list, srt_path)
    write_ass(segments_list, ass_path, style_file=args.style)

    notify(args.progress_url, args.job_id, 'stt:done', 100.0, 'Transcription terminée')
    print(f"SRT: {srt_path}")
    print(f"ASS: {ass_path}")


if __name__ == '__main__':
    main()