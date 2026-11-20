"""Prepare a local egg pack bound to the operator's exact served base manifest."""

import json
from pathlib import Path
from tempfile import TemporaryDirectory

from server.petz.runtime_assets import ODDBALLZ_MANIFEST_LIMIT, oddballz_manifest_records, parse_json_bytes, read_json_bytes

from .bundle import INSTALLABLE_EGGS, bundle
from .egg_pack import egg_pack
from .tree import TreeError


def prepare_egg_pack(tree: Path, base: Path, out: Path, code: str) -> dict:
    base, out = Path(base), Path(out)
    try:
        if code not in INSTALLABLE_EGGS:
            raise TreeError(f'Unsupported downloadable hatchable egg: {code}')
        if out.exists() or out.is_symlink():
            raise TreeError(f'Egg pack destination already exists: {out}')
        path = base / 'manifest.json' if base.is_dir() else base
        raw = read_json_bytes(path, ODDBALLZ_MANIFEST_LIMIT)
        served = parse_json_bytes(raw)
        oddballz_manifest_records(served)
        if type(served.get('stageContents')) is not int or served['stageContents'] != 1:
            raise TreeError('An egg pack requires a food-enabled base bundle')
        selections = [row['code'] for row in served['eggs'] if row['code'] in INSTALLABLE_EGGS]
        if code in selections or not any(row['code'] == code for row in served['downloads']):
            raise TreeError(f'{code} must be an available download in the base')
        # Installing the new egg may replace its Info page and omit its old
        # fallback resources. Check the untouched base first, including those
        # otherwise hidden differences and every non-egg manifest setting.
        with TemporaryDirectory() as prepared:
            rebuilt = bundle(tree, Path(prepared), include_food=True, install_egg=selections)
            if json.dumps(rebuilt, sort_keys=True) != json.dumps(served, sort_keys=True):
                raise TreeError('The local asset tree does not reproduce the served base manifest')
        with TemporaryDirectory() as temporary:
            work = Path(temporary)
            exact = work / 'base'
            exact.mkdir()
            (exact / 'manifest.json').write_bytes(raw)
            installed = work / 'installed'
            bundle(tree, installed, include_food=True, install_egg=[*selections, code])
            return egg_pack(exact, installed, out, code)
    except (OSError, ValueError, KeyError, TypeError, AttributeError) as exc:
        raise TreeError(f'Cannot prepare {code} egg pack: {exc}') from exc
