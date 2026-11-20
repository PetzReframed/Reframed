"""Install a prepared egg pack into a new, independently servable playpen bundle."""

from pathlib import Path
from tempfile import TemporaryDirectory

from server.petz.runtime_assets import ODDBALLZ_MANIFEST_LIMIT, checked_path, oddballz_manifest_records, read_json, read_json_bytes

from .egg_pack import prepared_json_bytes, read_blob, reconstruct_egg_manifest
from .tree import TreeError


def apply_egg_pack(base: Path, pack: Path | list[Path] | tuple[Path, ...], out: Path) -> dict:
    """Materialize and verify every referenced blob before publishing the new bundle."""
    base, out = Path(base), Path(out)
    packs = pack if isinstance(pack, (list, tuple)) else [pack]
    try:
        if out.exists() or out.is_symlink():
            raise TreeError(f'Bundle destination already exists: {out}')
        if not packs:
            raise TreeError('At least one egg pack is required')
        raw = read_json_bytes(checked_path(base, 'manifest.json'), ODDBALLZ_MANIFEST_LIMIT)
        deltas = [read_json(checked_path(Path(folder), 'pack.json'), ODDBALLZ_MANIFEST_LIMIT) for folder in packs]
        manifest = reconstruct_egg_manifest(raw, *deltas)
        sources = {}
        for folder, delta in zip(packs, deltas):
            for name in {row['file'] for row in delta['files'].values()}:
                sources.setdefault(name, []).append(Path(folder))
        out.parent.mkdir(parents=True, exist_ok=True)
        with TemporaryDirectory(dir=out.parent) as temporary:
            staged = Path(temporary) / 'bundle'
            staged.mkdir()
            (staged / 'manifest.json').write_bytes(prepared_json_bytes(manifest))
            for name, (size, digest) in oddballz_manifest_records(manifest).items():
                folders = sources.get(name, [base])
                (staged / name).write_bytes(read_blob(folders[0], name, size, digest))
                for other in folders[1:]:
                    read_blob(other, name, size, digest)
            staged.rename(out)
        return manifest
    except TreeError:
        raise
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        raise TreeError(f'Cannot apply egg pack: {exc}') from exc
