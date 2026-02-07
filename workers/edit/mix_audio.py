import argparse
import os
import subprocess
import sys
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


def main() -> None:
    parser = argparse.ArgumentParser(description='Mixage audio avec ducking')
    parser.add_argument('--voice', required=True, help='Fichier wav voix off')
    parser.add_argument('--source', required=True, help='Fichier audio/vidéo source pour BGM')
    parser.add_argument('--out', required=False, default='./shared/audio/mix.wav', help='Sortie wav mixée')
    parser.add_argument('--duck', type=float, default=0.4, help='Atténuation BGM pendant la voix (0.0-1.0)')
    parser.add_argument('--bgm_gain', type=float, default=0.0, help='Gain global BGM en dB (ex: -6.0)')
    parser.add_argument('--job-id', help='Identifiant de job')
    parser.add_argument('--progress-url', help='URL POST pour /progress')
    parser.add_argument('--abort-url', help='URL GET pour /abort/{jobId}')
    args = parser.parse_args()

    os.makedirs(os.path.dirname(args.out), exist_ok=True)

    if is_aborted(args.abort_url):
        print('Abort demandé (avant démarrage)')
        sys.exit(130)

    notify(args.progress_url, args.job_id, 'mix:start', 0.0, 'Démarrage mixage')
    cmd = [
        'ffmpeg', '-y',
        '-i', args.source,
        '-i', args.voice,
        '-filter_complex',
        f"[0:a]volume={10 ** (args.bgm_gain/20)}[bgm];[bgm][1:a]sidechaincompress=threshold=0.02:ratio=8:attack=5:release=200:makeup=4:level_in=1:level_sc={args.duck}[ducked];[ducked]dynaudnorm=m=10:s=5[p]",
        '-map', '[p]',
        '-ar', '48000',
        '-ac', '2',
        args.out
    ]

    code = run_with_abort(cmd, args.abort_url)
    if code != 0:
        print('ffmpeg interrompu ou en erreur')
        sys.exit(code)

    notify(args.progress_url, args.job_id, 'mix:done', 100.0, 'Mixage terminé')
    print(f'OK -> {args.out}')


if __name__ == '__main__':
    main()