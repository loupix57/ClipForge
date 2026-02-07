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


def run(cmd: list[str], abort_url: str | None) -> int:
    print(' '.join(cmd))
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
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
    parser = argparse.ArgumentParser(description='TTS via piper (texte -> wav)')
    parser.add_argument('--text', required=True, help='Texte pour la voix off')
    parser.add_argument('--voice', required=True, help='Chemin .onnx de la voix piper')
    parser.add_argument('--out', required=False, default='./shared/audio/voice.wav', help='Fichier wav de sortie')
    parser.add_argument('--rate', type=float, default=1.0, help='Vitesse de la voix')
    parser.add_argument('--job-id', help='Identifiant de job')
    parser.add_argument('--progress-url', help='URL POST pour /progress')
    parser.add_argument('--abort-url', help='URL GET pour /abort/{jobId}')
    args = parser.parse_args()

    os.makedirs(os.path.dirname(args.out), exist_ok=True)

    if is_aborted(args.abort_url):
        print('Abort demandé (avant démarrage)')
        sys.exit(130)

    notify(args.progress_url, args.job_id, 'tts:start', 0.0, 'Démarrage TTS')
    length_scale = 1.0 / max(args.rate, 0.1)
    cmd = [
        'piper',
        '--model', args.voice,
        '--output_file', args.out,
        '--length_scale', str(length_scale)
    ]

    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    assert proc.stdin is not None
    proc.stdin.write(args.text.encode('utf-8'))
    proc.stdin.close()

    try:
        while True:
            try:
                code = proc.wait(timeout=1)
                break
            except subprocess.TimeoutExpired:
                if is_aborted(args.abort_url):
                    proc.terminate()
                    try:
                        proc.wait(timeout=3)
                    except subprocess.TimeoutExpired:
                        proc.kill()
                    print('TTS interrompu')
                    sys.exit(137)
    finally:
        pass

    if code != 0:
        sys.exit(code)

    notify(args.progress_url, args.job_id, 'tts:done', 100.0, 'TTS terminé')
    print(f'OK -> {args.out}')


if __name__ == '__main__':
    main()