"""Compare Chromium CPU phase uploads with publication-local or presenter-owned scratch.

python -m tests.petz.probe_motion_phase_pool [main-motion-volume.json] --out phase-pool.json
"""
from tests.petz.probe_worker_motion_transfer import run_geometry_probe


def populated_frames():
    # Patch sizes span the range of the 24 archived 12-pet restored-yard frames.
    frames = []
    for i in range(24):
        width, height = 650 + (i*37) % 160, 320 + (i*19) % 112
        layers = []
        for j in range(12):
            x, y = (i*7+j*53) % (width-116), (i*3+j*17) % (height-90)
            layers.append([[x, y, x+116, y+90], j+1, 1+j % 5, -3])
        frames.append(dict(viewport=[0, 0, 1020, 718], patch=[0, 0, width, height], layers=layers))
    return frames


if __name__ == '__main__':
    run_geometry_probe('probe_motion_phase_pool.js', __doc__, populated_frames)
