"""Describe optional desktop speech downloads from byte-pinned public distributions."""
import hashlib
import json
from pathlib import Path
import shutil

from server.petz import voice_engine as voice

VOSK_MODEL_SOURCE = ("https://huggingface.co/Migueldrm/vosk-model-small-en-us-0.15/resolve/"
                     "5d7ac4d8c5fe12d637d0bba3358ba808b7f6fe6a/")
MOONSHINE_DIST = f"https://cdn.jsdelivr.net/npm/{voice.PACKAGE['name']}@{voice.PACKAGE['version']}/dist/"


def write_desktop_voice(root):
    engines = {"vosk": [], "moonshine": []}
    model_prefix = f"vosk/model/{voice.VOSK_MODEL_NAME}/"
    store = []
    for path, size, digest in voice.VOICE_ENGINE_FILES:
        row = {"path": path, "size": size, "sha256": digest}
        store.append(row)
        if path.startswith(model_prefix):
            source = {"url": VOSK_MODEL_SOURCE + path.removeprefix(model_prefix)}
        else:
            bundled = "voice-bootstrap/" + path
            target = root / bundled
            target.parent.mkdir(parents=True, exist_ok=True)
            data = (voice.VOICE_ROOT / path).read_bytes()
            if len(data) != size or hashlib.sha256(data).hexdigest() != digest:
                raise ValueError(f"Invalid desktop voice bootstrap file {path}")
            target.write_bytes(data)
            source = {"bundled": bundled}
        engines["vosk"].append({**row, **source})
        if path.startswith("dictionary/"):
            engines["moonshine"].append({**row, **source})

    modules = json.loads(Path(__file__).with_name("moonshine-package-files.json").read_bytes())
    if set(modules) != set(voice.ENGINE_FILES):
        raise ValueError("Moonshine desktop module inventory differs from pinned package")
    for name, (size, digest) in modules.items():
        engines["moonshine"].append({"path": "engine/" + name, "size": size, "sha256": digest,
                                     "url": MOONSHINE_DIST + name})
    for name, (digest, size) in voice.MODEL_FILES.items():
        engines["moonshine"].append({"path": f"model/{voice.MODEL_NAME}/{name}", "size": size,
                                     "sha256": digest, "url": voice.MODEL_BASE + name})
    (root / "voice-packages.json").write_text(json.dumps({"engines": engines}), encoding="utf-8")
    for name in [*voice.kept_licence_files(), "notices/moonshine-LICENSE.txt", "notices/moonshine-third-party.txt"]:
        notice = root / "notices/voice" / name
        notice.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(voice.VOICE_ROOT / name, notice)

    moonshine = {"available": True, "engine": f"{voice.PACKAGE['name']} {voice.PACKAGE['version']}",
                 "model": voice.MODEL_NAME, "store": [row for row in store if row["path"].startswith("dictionary/")]}
    vosk = {"available": True, "engine": f"{voice.VOSK_PACKAGE['name']} {voice.VOSK_PACKAGE['version']}",
            "model": voice.VOSK_MODEL_NAME, "files": list(voice.VOSK_MODEL_FILES), "store": store}
    return {**moonshine, "engines": {"moonshine": moonshine, "vosk": vosk}}
