"""Compare private CPU phase scratch restoration against the full copy on a Chromium page.

python -m tests.petz.probe_motion_phase_restore [main-motion-volume.json] --out phase-restore.json
"""
from tests.petz.probe_worker_motion_transfer import run_geometry_probe


if __name__ == '__main__':
    run_geometry_probe('probe_motion_phase_restore.js', __doc__)
