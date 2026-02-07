import argparse
import os
import subprocess
import sys
import tempfile
import json
from urllib import request
from urllib.error import URLError
from time import sleep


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


def ensure_dir(path: str) -> None:
    os.makedirs(path, exist_ok=True)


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


def main() -> None:
    parser = argparse.ArgumentParser(description='Ingest URL -> MP4 9:16')
    parser.add_argument('--url', required=True, help='URL YouTube/Dailymotion/etc')
    parser.add_argument('--out', required=False, default='./shared/renders/output.mp4', help='Chemin de sortie MP4')
    parser.add_argument('--width', type=int, default=1080)
    parser.add_argument('--height', type=int, default=1920)
    parser.add_argument('--fps', type=int, default=30)
    parser.add_argument('--job-id', help='Identifiant de job')
    parser.add_argument('--progress-url', help='URL POST pour /progress')
    parser.add_argument('--abort-url', help='URL GET pour /abort/{jobId}')
    args = parser.parse_args()

    out_dir = os.path.dirname(args.out)
    ensure_dir(out_dir)

    if is_aborted(args.abort_url):
        print('Abort demandé (avant démarrage)')
        sys.exit(130)

    notify(args.progress_url, args.job_id, 'ingest:start', 0.0, 'Démarrage du téléchargement')
    with tempfile.TemporaryDirectory() as tmp:
        input_path = os.path.join(tmp, 'input.mp4')
        # 1) Télécharger
        code = run_with_abort(['yt-dlp', '-f', 'mp4', '-o', input_path, args.url], args.abort_url)
        if code != 0:
            print('yt-dlp interrompu ou en erreur')
            sys.exit(code)
        notify(args.progress_url, args.job_id, 'ingest:downloaded', 40.0, 'Téléchargement terminé')
        if is_aborted(args.abort_url):
            print('Abort demandé après téléchargement')
            sys.exit(130)
        # 2) Normaliser 9:16
        vf = f"scale='min({args.width},iw)':'min({args.height},ih)':force_original_aspect_ratio=decrease,pad={args.width}:{args.height}:(ow-iw)/2:(oh-ih)/2:black,fps={args.fps}"
        code = run_with_abort([
            'ffmpeg', '-y', '-i', input_path,
            '-vf', vf,
            '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20',
            '-c:a', 'aac', '-b:a', '128k',
            args.out
        ], args.abort_url)
        if code != 0:
            print('ffmpeg interrompu ou en erreur')
            sys.exit(code)
        notify(args.progress_url, args.job_id, 'ingest:normalized', 100.0, 'Normalisation terminée')

    print(f'OK -> {args.out}')


if __name__ == '__main__':
    main()