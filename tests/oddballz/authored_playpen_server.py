"""Serve the authored playpen on a temporary loopback port through the game handler."""
import subprocess
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

from tests.oddballz.check_browser_oddballz_playpen import ROOT, serve


@contextmanager
def authored_playpen_server(*, egg_aging=False):
    with TemporaryDirectory() as directory:
        root = Path(directory)
        folder = root / "bundle"
        command = ["node", "tests/oddballz/write-authored-playpen-bundle.mjs", str(folder)]
        if egg_aging:
            command.append("--egg-aging")
        subprocess.run(command, cwd=ROOT, check=True, timeout=30)
        server = serve(root, folder, production=False)
        try:
            yield f"http://127.0.0.1:{server.server_port}", folder
        finally:
            server.shutdown()
            server.server_close()
