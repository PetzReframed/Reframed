"""Bound transient macOS disk-image contention without retrying a build."""
import argparse
from pathlib import Path
import shlex
import shutil
import subprocess
import sys
import time


TIMEOUT_SECONDS = 900


def run(command, arguments):
    for attempt in range(4):
        invocation = [command, *arguments]
        if attempt and arguments[:1] == ['create'] and '-ov' not in arguments:
            invocation.insert(2, '-ov')  # Replace a partial image left by this operation.
        result = subprocess.run(invocation, capture_output=True, timeout=TIMEOUT_SECONDS)
        sys.stdout.buffer.write(result.stdout)
        sys.stderr.buffer.write(result.stderr)
        sys.stdout.flush()
        sys.stderr.flush()
        busy = b'Resource busy' in result.stdout + result.stderr
        if not (result.returncode and busy and arguments[:1] == ['create'] and attempt < 3):
            return result.returncode
        delay = 2 ** (attempt + 1)
        print(f'hdiutil {arguments[0]} is busy; retrying that operation in {delay}s '
              f'(attempt {attempt + 2}/4).', file=sys.stderr, flush=True)
        time.sleep(delay)


def install(directory):
    command = shutil.which('hdiutil')
    if command is None:
        raise RuntimeError('hdiutil is required to package a macOS disk image')
    directory = Path(directory)
    directory.mkdir(parents=True, exist_ok=True)
    wrapper = directory / 'hdiutil'
    if wrapper.resolve() == Path(command).resolve():
        raise RuntimeError('The hdiutil wrapper must be installed before changing PATH')
    invocation = [sys.executable, str(Path(__file__).resolve()), '--command', command]
    wrapper.write_text('#!/bin/sh\nexec ' + shlex.join(invocation) + ' "$@"\n', encoding='utf-8', newline='\n')
    wrapper.chmod(0o755)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    selection = parser.add_mutually_exclusive_group(required=True)
    selection.add_argument('--install', type=Path)
    selection.add_argument('--command')
    parser.add_argument('arguments', nargs=argparse.REMAINDER)
    args = parser.parse_args()
    if args.install:
        install(args.install)
    else:
        sys.exit(run(args.command, args.arguments))
