"""Materialize the local HTTP resources used by the packaged Babyz desktop game."""

from hashlib import sha256
import json
from pathlib import Path
import re
import shutil

from server.petz.runtime_assets import (
    BABYZ_BUNDLE_MANIFEST_LIMIT,
    BUNNY_NOTICE,
    babyz_bundle_manifest_records,
    checked_path,
    parse_json_bytes,
    read_json_bytes,
)
from server.shared.babyz_house import load_stock_house
from server.shared.browser_i18n import browser_i18n_module
from server.shared.changelog import WEB_ROOT, game_root, read_changelog
from tools.petz.desktop_voice import write_desktop_voice


def _write_json(path: Path, value) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, separators=(',', ':')), encoding='utf-8')


def resolve_babyz_bundle_root(house: Path | None) -> Path | None:
    """Discover a Babyz bundle directory inside or beside a built house directory."""
    if house is None:
        return None
    base = Path(house)
    for candidate in (base / 'bundle', base.parent / 'bundle'):
        if (candidate / 'manifest.json').is_file():
            return candidate
    return None


def write_babyz_payload(root: Path, house: Path, bundle: Path | None = None) -> str:
    """Copy the verified stock Babyz house, its runtime bundle and the shared/vendor/voice files it loads."""
    routes = load_stock_house(house)
    page, _, etag, _ = routes['/babyz/']
    bundle_root = Path(bundle) if bundle is not None else resolve_babyz_bundle_root(house)
    if bundle_root is None and b'data-babyz-bundle=' in page:
        raise ValueError('Stock Babyz house requires a Babyz bundle')
    game = root / 'babyz'
    assets = game / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    (game / 'index.html').write_bytes(page)
    for route, (body, _, _, _) in routes.items():
        if route == '/babyz/':
            continue
        name = route.removeprefix('/babyz/assets/')
        (assets / name).write_bytes(body)

    if bundle_root is not None:
        manifest = read_json_bytes(checked_path(bundle_root, 'manifest.json'), BABYZ_BUNDLE_MANIFEST_LIMIT)
        records = babyz_bundle_manifest_records(parse_json_bytes(manifest))
        destination = root / 'api' / 'babyz' / 'bundle'
        destination.mkdir(parents=True, exist_ok=True)
        for name, (size, digest) in records.items():
            path = checked_path(bundle_root, name)
            if not path.is_file():
                raise ValueError('Babyz bundle payload integrity mismatch: ' + name)
            with path.open('rb') as source:
                data = source.read(size + 1)
            if len(data) != size or sha256(data).hexdigest() != digest:
                raise ValueError('Babyz bundle payload integrity mismatch: ' + name)
            (destination / name).write_bytes(data)
        (destination / 'manifest.json').write_bytes(manifest)

    icons = WEB_ROOT / 'babyz' / 'icons'
    shutil.copytree(icons, game / 'icons', dirs_exist_ok=True)
    shutil.copyfile(icons / 'favicon.ico', root / 'favicon.ico')
    shutil.copyfile(WEB_ROOT / 'babyz' / 'loading.jxl', game / 'loading.jxl')

    # Babyz loads its Picture Gallery, File Manager, Voice Rec and desktop shell from /shared/,
    # which in turn import from /vendor/ and /content/. Exclude Petz's ant model helper and
    # materialize browser-i18n.js so WebViews do not rely on JSON import attributes.
    shutil.copytree(WEB_ROOT / 'shared', root / 'shared',
                    ignore=shutil.ignore_patterns('__pycache__', 'backyard-ant-model.js'))
    (root / 'shared' / 'browser-i18n.js').write_bytes(browser_i18n_module(WEB_ROOT))
    shutil.copytree(WEB_ROOT / 'vendor', root / 'vendor',
                    ignore=shutil.ignore_patterns('__pycache__'))
    content = root / 'content'
    content.mkdir(parents=True, exist_ok=True)
    for filename in ('voice-aliases.json', 'licence.md', 'about.md'):
        shutil.copyfile(WEB_ROOT / 'content' / filename, content / filename)
    _write_json(content / 'changelog.json', {'entries': read_changelog(game_root('petz'))})

    _write_json(root / 'api/voice-engine', write_desktop_voice(root))
    return etag.strip('"')


_OMITTED_RABBIT_PACKETS = frozenset({
    'kitchen', 'arabia', 'backYard', 'asianTemple', 'fantasyCastle', 'beach', 'salon',
    'hauntedMansion', 'southSeas', 'snowScene', 'circus', 'wildWest',
    'miniGames', 'scarabCrunch', 'mrBonez', 'mrKnight', 'obstacleCourse', 'garments',
})

_CORE_ROOMS = frozenset({
    'c:/petz/resource/area/family room.env',
    'c:/petz/resource/area/adoption center.env',
    'c:/petz/resource/area/nursery.env',
    'c:/petz/resource/area/editor.env',
})


def _collect_byte_refs(value, out: set[str]) -> None:
    if isinstance(value, list):
        for item in value:
            _collect_byte_refs(item, out)
    elif isinstance(value, dict):
        ref = value.get('$nativeBytes')
        if isinstance(ref, list) and ref and isinstance(ref[0], str):
            out.add(ref[0])
            return
        for item in value.values():
            _collect_byte_refs(item, out)


def _should_keep_mounted_file(path: object, toy_paths: set[str]) -> bool:
    if not isinstance(path, str):
        return False
    normalized = path.replace('\\', '/').lower()
    if normalized.startswith('c:/petz/resource/@heads/'):
        return False
    if normalized.startswith('c:/petz/skinz/'):
        return True
    if normalized in ('c:/petz/resource/translationkit.txt', 'c:/petz/resource/translationkitunicode.txt',
                      'c:/petz/resource/wallpaper/logo.bmp', 'c:/petz/resource/catz/bunny.cat',
                      'c:/petz/resource/bunnyz/bunny.bunny'):
        return True
    if normalized in _CORE_ROOMS or normalized in toy_paths:
        return True
    return normalized.startswith('c:/petz/resource/art/sprites/toyz/ebox')


def _publish_json_packet(destination: Path, value: object) -> dict:
    raw = json.dumps(value, separators=(',', ':'), ensure_ascii=True).encode('utf-8')
    digest = sha256(raw).hexdigest()
    filename = digest + '.json'
    (destination / filename).write_bytes(raw)
    return {'file': filename, 'size': len(raw), 'sha256': digest}


def write_babyz_rabbit_payload(root: Path, releases, runtime) -> None:
    """Include the compiled Petz rabbit engine and a trimmed Petz native-application bundle."""
    if releases is None or runtime is None:
        return
    release = releases.current
    entry_name = release.entries.get('babyzRabbit')
    if not entry_name:
        return

    # 1. Copy the compiled rabbit engine, worker, codecs/WASM and transitive ESM chunks.
    folder = root / 'releases' / release.identifier
    folder.mkdir(parents=True, exist_ok=True)
    names = {entry_name}
    for extra in ('babyz-rabbit-worker.js', 'browser-ballz-pose-worker.js', 'browser-picture-keep-worker.js',
                  'native-wasm-kernels.wasm', 'native-wasm-kernels-scalar.wasm'):
        if extra in release.files:
            names.add(extra)
    names.update(name for name in release.files if name.startswith('jxl') or name.endswith('.LICENSE'))
    pending = list(names)
    while pending:
        name = pending.pop()
        data, _ = release.read(name)
        (folder / name).write_bytes(data)
        if name.endswith('.js'):
            dependencies = {item.decode() for item in re.findall(rb"""["']\./([\w.-]+\.js)["']""", data)}
            dependencies.add(name + '.map')
            new = (dependencies & release.files.keys()) - names
            names.update(new)
            pending.extend(new)

    # 2. Export a trimmed rabbit-only native-application bundle (or copy small v1 fixtures).
    src_bundle = runtime.application_bundle_root
    dst_bundle = root / 'api' / 'native-application'
    manifest = json.loads((src_bundle / 'manifest.json').read_text(encoding='utf-8'))
    if manifest.get('format') == 'petz-native-application-v2' and isinstance(manifest.get('bytes', {}).get('files'), list):
        dst_bundle.mkdir(parents=True, exist_ok=True)
        strings_desc = manifest['strings']
        strings_path = src_bundle / strings_desc['file']
        strings_table = json.loads(strings_path.read_text(encoding='utf-8'))
        shutil.copyfile(strings_path, dst_bundle / strings_desc['file'])

        def resolve_str(val: object) -> str:
            if isinstance(val, str):
                return val
            if isinstance(val, dict) and isinstance(val.get('$nativeString'), str):
                resolved = strings_table.get(val['$nativeString'])
                return resolved if isinstance(resolved, str) else ''
            return ''

        raw_packets = {}
        for entry in manifest['entries']:
            key = entry['key']
            if key in _OMITTED_RABBIT_PACKETS:
                continue
            raw_packets[key] = (entry, json.loads((src_bundle / entry['file']).read_text(encoding='utf-8')))

        toy_paths = set()
        for key in ('case', 'familyToys', 'adoptionToys', 'nursery', 'enchantedBox'):
            packet = raw_packets.get(key, (None, None))[1]
            for mod in (packet.get('modules', []) if isinstance(packet, dict) else []):
                container = resolve_str(mod.get('container')) if isinstance(mod, dict) else ''
                if container.lower().endswith('.toy'):
                    toy_paths.add(('c:/petz/resource/' + container).lower())

        new_entries = []
        referenced_bytes: set[str] = set()
        for entry in manifest['entries']:
            key = entry['key']
            if key in _OMITTED_RABBIT_PACKETS:
                continue
            orig_entry, packet = raw_packets[key]
            rewritten = False
            if key == 'clothes':
                packet = []
                rewritten = True
            elif key == 'breeds' and isinstance(packet, list):
                kept = [b for b in packet if isinstance(b, dict)
                        and isinstance(b.get('modules'), list) and b['modules']
                        and resolve_str(b['modules'][0].get('container')) in ('Catz/Bunny.cat', 'Bunnyz/Bunny.bunny')]
                if not kept:
                    raise ValueError('Prepared Petz bundle is missing Bunnyz/Bunny.bunny (Catz/Bunny.cat) for Babyz rabbit')
                bunny = kept[0]
                bunny_rez = next(
                    (m for m in bunny.get('modules', [])
                     if isinstance(m, dict) and resolve_str(m.get('container')) == 'Petz 5 Rez.dll'
                     and isinstance(m.get('resources'), list)),
                    None,
                )
                if bunny_rez is not None and isinstance(bunny.get('textures'), list):
                    has_hair6 = any(
                        isinstance(r, dict) and resolve_str(r.get('type')) == 'BMP'
                        and resolve_str(r.get('name')).upper() == 'HAIR6'
                        for r in bunny_rez['resources']
                    )
                    if not has_hair6:
                        hair6_res = None
                        hair6_tex = None
                        for other in packet:
                            if not isinstance(other, dict) or other is bunny:
                                continue
                            for mod in (other.get('modules') or []):
                                if not isinstance(mod, dict) or resolve_str(mod.get('container')) != 'Petz 5 Rez.dll':
                                    continue
                                for res in (mod.get('resources') or []):
                                    if (isinstance(res, dict) and resolve_str(res.get('type')) == 'BMP'
                                            and resolve_str(res.get('name')).upper() == 'HAIR6'):
                                        hair6_res = res
                                        break
                                if hair6_res is not None:
                                    break
                            if hair6_res is not None:
                                for tex in (other.get('textures') or []):
                                    if isinstance(tex, dict) and resolve_str(tex.get('name')).upper() == 'HAIR6':
                                        hair6_tex = dict(tex)
                                        break
                                break
                        if hair6_res is not None:
                            tex_entry = hair6_tex or {'name': 'HAIR6', 'type': 'BMP', 'mode': 1}
                            tex_entry['index'] = len(bunny['textures'])
                            bunny['textures'].append(tex_entry)
                            bunny_rez['resources'].append(hair6_res)
                packet = kept
                rewritten = True
            elif key == 'sounds' and isinstance(packet, dict) and 'dog' in packet:
                packet = {k: v for k, v in packet.items() if k != 'dog'}
                rewritten = True
            elif key == 'files' and isinstance(packet, list):
                packet = [f for f in packet if isinstance(f, dict) and _should_keep_mounted_file(resolve_str(f.get('path')), toy_paths)]
                rewritten = True

            refs: set[str] = set()
            _collect_byte_refs(packet, refs)
            referenced_bytes.update(refs)
            if rewritten:
                desc = _publish_json_packet(dst_bundle, packet)
            else:
                shutil.copyfile(src_bundle / orig_entry['file'], dst_bundle / orig_entry['file'])
                desc = {'file': orig_entry['file'], 'size': orig_entry['size'], 'sha256': orig_entry['sha256']}
            row = {'key': key, **desc}
            if refs:
                row['refers'] = sorted(refs)
            new_entries.append(row)

        kept_byte_rows = []
        for row in manifest['bytes']['files']:
            if row['name'] not in referenced_bytes:
                continue
            kept_byte_rows.append(row)
            shipped = row.get('jxl', row)
            shutil.copyfile(src_bundle / shipped['file'], dst_bundle / shipped['file'])

        out_manifest = {
            'format': manifest['format'],
            'strings': strings_desc,
            'entries': new_entries,
        }
        if 'reservedRoomTranslations' in manifest:
            out_manifest['reservedRoomTranslations'] = manifest['reservedRoomTranslations']
        if kept_byte_rows:
            out_manifest['bytes'] = {
                'size': sum(r['size'] for r in kept_byte_rows),
                'files': kept_byte_rows,
            }
        if isinstance(manifest.get('modules'), dict):
            out_manifest['modules'] = {
                mod: info for mod, info in manifest['modules'].items()
                if isinstance(info, list) and info and info[0] in referenced_bytes
            }
        _write_json(dst_bundle / 'manifest.json', out_manifest)
    else:
        shutil.copytree(src_bundle, dst_bundle)

    sizes = {path.name: path.stat().st_size for path in dst_bundle.iterdir()}
    _write_json(dst_bundle / 'sizes.json', {'format': 'petz-native-application-sizes-v1', 'coding': 'identity', 'files': sizes})

    bunny_notice = runtime.root / BUNNY_NOTICE
    if bunny_notice.is_file():
        dst_notice = root / BUNNY_NOTICE
        dst_notice.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(bunny_notice, dst_notice)

    _write_json(root / 'api/babyz/rabbit-runtime.json', {
        'module': f'/releases/{release.identifier}/{entry_name}',
        'assets': '/api/native-application/',
    })
