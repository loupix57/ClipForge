import argparse
import os
import subprocess
import sys
import yaml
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


def run_with_abort(cmd: list[str], abort_url: str | None) -> int:
    print(' '.join(cmd))
    proc = subprocess.Popen(cmd)
    try:
        while True:
            try:
                return proc.wait(timeout=1)
            except subprocess.TimeoutExpired:
                if is_aborted(abort_url):
                    proc.terminate()
                    try:
                        proc.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                    return 137
    finally:
        pass


def build_filtergraph(preset: dict, input_path: str, captions_ass: str | None) -> str:
    width = preset['video']['width']
    height = preset['video']['height']
    filters = []

    base = f"[0:v]scale='min({width},iw)':'min({height},ih)':force_original_aspect_ratio=decrease,pad={width}:{height}:(ow-iw)/2:(oh-ih)/2:black,setsar=1[v0]"
    filters.append(base)

    last = 'v0'

    bars = preset.get('layout', {}).get('bars')
    if bars:
        if 'top' in bars:
            h = bars['top'].get('height', 0)
            color = bars['top'].get('color', '#000000')
            if h > 0:
                filters.append(f"[{last}]drawbox=x=0:y=0:w={width}:h={h}:color={color}:t=fill[v1]")
                last = 'v1'
        if 'bottom' in bars:
            h = bars['bottom'].get('height', 0)
            color = bars['bottom'].get('color', '#000000')
            if h > 0:
                y = height - h
                filters.append(f"[{last}]drawbox=x=0:y={y}:w={width}:h={h}:color={color}:t=fill[v2]")
                last = 'v2'

    progress = preset.get('layout', {}).get('progress', {})
    if progress.get('enabled'):
        y = progress.get('y', height - 20)
        h = progress.get('height', 8)
        color = progress.get('color', '#00E5A8')
        filters.append(f"[{last}]drawbox=x=0:y={y}:w={width}:h={h}:color={color}:t=fill[v3]")
        last = 'v3'

    if captions_ass and os.path.exists(captions_ass):
        filters.append(f"[{last}]subtitles='{captions_ass.replace("'", "\\'")}'[v4]")
        last = 'v4'

    return ','.join(filters), last


def main() -> None:
    parser = argparse.ArgumentParser(description='Render final via FFmpeg et preset YAML')
    parser.add_argument('--input', required=True, help='Vidéo normalisée 9:16')
    parser.add_argument('--captions', required=False, help='Fichier .ass pour sous-titres')
    parser.add_argument('--preset', required=True, help='Fichier YAML de preset')
    parser.add_argument('--out', required=True, help='MP4 de sortie')
    parser.add_argument('--job-id', help='Identifiant de job')
    parser.add_argument('--progress-url', help='URL POST pour /progress')
    parser.add_argument('--abort-url', help='URL GET pour /abort/{jobId}')
    args = parser.parse_args()

    if is_aborted(args.abort_url):
        print('Abort demandé (avant démarrage)')
        sys.exit(130)

    notify(args.progress_url, args.job_id, 'render:start', 0.0, 'Démarrage rendu')

    with open(args.preset, 'r', encoding='utf-8') as f:
        preset = yaml.safe_load(f)

    vf, last_label = build_filtergraph(preset, args.input, args.captions)

    width = preset['video']['width']
    height = preset['video']['height']
    fps = preset['video']['fps']

    cmd = [
        'ffmpeg', '-y',
        '-i', args.input,
        '-filter_complex', vf,
        '-map', f'[{last_label}]', '-map', '0:a?',
        '-r', str(fps),
        '-c:v', 'libx264', '-preset', preset.get('export', {}).get('preset', 'veryfast'), '-crf', str(preset.get('export', {}).get('crf', 20)),
        '-c:a', 'aac', '-b:a', preset.get('export', {}).get('audio_bitrate', '128k'),
        '-s', f'{width}x{height}',
        args.out
    ]

    code = run_with_abort(cmd, args.abort_url)
    if code != 0:
        print('ffmpeg interrompu ou en erreur')
        sys.exit(code)

    notify(args.progress_url, args.job_id, 'render:done', 100.0, 'Rendu terminé')
    print(f'OK -> {args.out}')


if __name__ == '__main__':
    main()