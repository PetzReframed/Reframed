"""Which application bundle a browser check serves: the shared one, or the check's private prepared one.

A candidate check was written against a private bundle (local/<name>-candidate, built by its
tests/prepare_native_<name>_candidate.py) that adds toy modules or scene packets the published catalog did not have yet.
Once those are published, the shared bundle (build/resources/petz/native-application) carries them and the private one is only an
older copy. served() decides, in one place for every such check:

- the shared bundle, with no module overlays, when every candidate row is in the published family inventory
  unchanged and its module is in the shared bundle, and every packet key the candidate adds is in the shared manifest;
- otherwise the private bundle with its overlays, which must be complete: a private bundle whose manifest names
  files that are not on disk stops the check at once with the command that prepares it again.

Nothing here builds or deletes anything, and nothing is read at import time."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SHARED_BUNDLE = ROOT / 'build/resources/petz/native-application'


class IncompleteBundle(RuntimeError):
    pass


def manifest_files(node):
    """Every {file, size, sha256} entry of a bundle manifest."""
    if isinstance(node, dict):
        if isinstance(node.get('file'), str) and 'sha256' in node: yield node
        for value in node.values(): yield from manifest_files(value)
    elif isinstance(node, list):
        for value in node: yield from manifest_files(value)


def missing_files(bundle):
    """The files a bundle's manifest names that are not on disk, as (file, size); ['manifest.json'] without a manifest."""
    manifest = Path(bundle) / 'manifest.json'
    if not manifest.is_file(): return [('manifest.json', 0)]
    return [(entry['file'], entry.get('size', 0)) for entry in manifest_files(json.loads(manifest.read_text(encoding='utf8'))) if not (Path(bundle) / entry['file']).is_file()]


def require_complete(bundle, refresh):
    """Raises IncompleteBundle, with the command that prepares the bundle again, when files of `bundle` are missing."""
    missing = missing_files(bundle)
    if missing:
        raise IncompleteBundle(f"The prepared bundle {bundle} is incomplete: {len(missing)} of the files its manifest names are not on disk "
                               f"({', '.join(name for name, _ in missing[:3])}{', ...' if len(missing) > 3 else ''}; {sum(size for _, size in missing):,} bytes). "
                               f"The server would answer 422 for them. Prepare it again with `{refresh}` (it rewrites only that folder).")
    return Path(bundle)


def shared_carries(row_files=(), keys=(), packet='familyToys'):
    """True when the shared bundle already has the candidate: every packet key in its manifest, and every candidate row's
    module named in `packet`; rows of the family toy inventory must also be in the published inventory unchanged."""
    manifest = SHARED_BUNDLE / 'manifest.json'
    if not manifest.is_file(): return False
    entries = {entry['key']: entry for entry in json.loads(manifest.read_text(encoding='utf8'))['entries']}
    if not set(keys) <= set(entries): return False
    rows = [row for path in row_files for row in json.loads(Path(path).read_text(encoding='utf8'))]
    if not rows: return True
    if packet == 'familyToys':
        from server.petz.native_family_room_toy_inventory import INVENTORY
        published = {row['container']: row for row in INVENTORY}
        if any(published.get(row['container']) != row for row in rows): return False
    carried = entries.get(packet); text = (SHARED_BUNDLE / carried['file']).read_text(encoding='utf8') if carried and (SHARED_BUNDLE / carried['file']).is_file() else ''
    return all(json.dumps(row['container'])[1:-1] in text for row in rows)


def served(private, overlays, refresh, row_files=(), keys=(), packet='familyToys'):
    """(bundle folder, module overlays) for a check: see the module text. `overlays` is the candidate's own overlay
    reader, called only when the private bundle is served; `refresh` is the command that prepares the private bundle."""
    if shared_carries(row_files, keys, packet): return require_complete(SHARED_BUNDLE, 'python -m server.petz.native_application_bundle'), {}
    return require_complete(private, refresh), (overlays() if overlays else {})
