"""Prepare one game's static HTTP root from a validated production web release and assets."""

import argparse
import json
import os
from pathlib import Path
import re
import shutil
from tempfile import TemporaryDirectory

from deploy.web_releases import ODDBALLZ_PREFIX, WebReleases
from server.petz.rehoming import RehomingConfig
from server.petz.runtime_assets import load_runtime_assets
from tools.petz.desktop_voice import write_desktop_voice
from server.shared.changelog import WEB_ROOT, game_root, read_changelog
from server.shared.runtime_config import load_runtime_config
from tools.babyz.desktop_payload import write_babyz_payload
from tools.oddballz.desktop_payload import write_oddballz_payload
from tools.petz.image_maker_desktop_payload import write_image_maker_payload


def write_json(path, value):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(value, separators=(',', ':')), encoding='utf-8')


def write_release(root, releases, game):
    release = releases.current
    oddballz = game == 'oddballz'
    page = releases.oddballz_index if oddballz else releases.index
    if page is None:
        raise ValueError('Web release has no Oddballz entry')
    (root / game).mkdir()
    (root / game / 'index.html').write_bytes(page)
    folder = root / 'releases' / release.identifier
    folder.mkdir(parents=True)
    names = {name for name in release.files if name.startswith(ODDBALLZ_PREFIX) == oddballz}
    if oddballz:
        # The shared picture keeper runs in its own worker and loads its JPEG XL codecs by name.
        names.update(name for name in release.files if name.startswith('jxl') or name.endswith('.LICENSE'))
    pending = list(names)
    while pending:
        name = pending.pop()
        data, _ = release.read(name)
        (folder / name).write_bytes(data)
        if name.endswith('.js'):
            # The release build audits its ESM imports and worker URLs as local string literals.
            # A shared worker can reference chunks emitted by the Petz compilation.
            dependencies = {item.decode() for item in re.findall(rb"""["']\./([\w.-]+\.js)["']""", data)}
            dependencies.add(name + '.map')
            new = (dependencies & release.files.keys()) - names
            names.update(new)
            pending.extend(new)
    return release.identifier


def write_petz_payload(root, assets):
    bundle = root / 'api' / 'native-application'
    shutil.copytree(assets.application_bundle_root, bundle)
    if assets.restored_rooms_root is not None:
        shutil.copytree(assets.restored_rooms_root, root / 'petz' / 'restored-rooms')
    sizes = {path.name: path.stat().st_size for path in bundle.iterdir()}
    write_json(bundle / 'sizes.json', {'format': 'petz-native-application-sizes-v1', 'coding': 'identity', 'files': sizes})
    shutil.copyfile(assets.help_packet, root / 'api/native-help')
    if assets.backyard_ant_model is not None:
        ant_model = root / 'api/petz/backyard-ants/model.json'
        ant_model.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(assets.backyard_ant_model, ant_model)
    if assets.horsez_breeds is not None:
        horsez_packet = root / 'api/petz/horsez/breeds.json'
        horsez_packet.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(assets.horsez_breeds, horsez_packet)
    write_json(root / 'api/voice-vocabulary', {'resources': assets.voice_vocabulary})
    write_json(root / 'api/voice-engine', write_desktop_voice(root))
    if (assets.root / 'notices').is_dir():
        shutil.copytree(assets.root / 'notices', root / 'notices', dirs_exist_ok=True)

    shutil.copytree(WEB_ROOT / 'content', root / 'content', ignore=shutil.ignore_patterns('changelog'))
    if (assets.root / 'widescreen').is_dir():
        shutil.copytree(assets.root / 'widescreen', root / 'content/images', dirs_exist_ok=True)
    write_json(root / 'content/changelog.json', {'entries': read_changelog(game_root('petz'))})
    for name in ('browser-capabilities.js', 'diagnostics.html', 'diagnostics.js', 'diagnostics-syntax.js', 'loading.jxl'):
        shutil.copyfile(WEB_ROOT / 'petz' / name, root / 'petz' / name)
    (root / 'icons').mkdir()
    for name in ('favicon-16.png', 'favicon-32.png', 'icon-96.png', 'icon-192.png', 'icon-512.png'):
        shutil.copyfile(WEB_ROOT / 'icons' / name, root / 'icons' / name)
    shutil.copyfile(WEB_ROOT / 'icons/favicon.ico', root / 'favicon.ico')


def write_game(root, releases, game, runtime, oddballz_bundle, babyz_house=None):
    # The installer is independent of the packager's .env, process environment and online services.
    config = load_runtime_config(Path(os.devnull), environ={})
    config['desktopStorage'] = True
    if game == 'babyz':
        house = runtime.babyz_house_root if runtime else Path(babyz_house)
        if house is None:
            raise ValueError('Prepared runtime has no Babyz house')
        bundle = runtime.babyz_bundle_root if runtime else None
        digest = write_babyz_payload(root, house, bundle=bundle)
        config['buildId'] = releases.current.identifier if releases is not None else digest
    elif game == 'image-maker':
        digest, cross_game = write_image_maker_payload(root, runtime)
        config['buildId'] = releases.current.identifier if releases is not None else digest
        if cross_game:
            config['gameChooser'] = True
    else:
        build = write_release(root, releases, game)
        config['buildId'] = build
        if game == 'petz':
            write_petz_payload(root, runtime)
            config['roomSet'] = 'restored' if runtime.restored_rooms_root is not None else 'classic'
            # The desktop server forwards player-initiated Rehome requests. Keep startup
            # configuration local even if the hosted service is unavailable.
            rehoming = RehomingConfig(enabled=True)
            config['rehoming'] = {'enabled': rehoming.enabled, 'maxPetBytes': rehoming.max_pet_bytes,
                                  'visitSeconds': rehoming.visit_seconds, 'nameFilter': rehoming.name_filter}
        else:
            bundle = runtime.oddballz_bundle_root if runtime else Path(oddballz_bundle)
            if bundle is None:
                raise ValueError('Prepared runtime has no Oddballz bundle')
            write_oddballz_payload(root, bundle)
            config['oddballzMaxCreatures'] = 100
    write_json(root / 'api/runtime-config', config)
    write_json(root / 'api/health', {'status': 'ok', 'mode': 'native-browser'})


def prepare_desktop(game, web_release, out, assets=None, oddballz_bundle=None, babyz_house=None):
    sources = sum(source is not None for source in (assets, oddballz_bundle, babyz_house))
    if game not in ('petz', 'oddballz', 'babyz', 'image-maker', 'both', 'all') or sources != 1:
        raise ValueError('Invalid desktop game or runtime asset selection')
    if oddballz_bundle is not None and game != 'oddballz':
        raise ValueError('Standalone Oddballz bundle requires --game oddballz')
    if babyz_house is not None and game != 'babyz':
        raise ValueError('Standalone Babyz house requires --game babyz')
    if game not in ('babyz', 'image-maker') and web_release is None:
        raise ValueError('Petz and Oddballz require a compiled web release directory')
    out = Path(out).absolute()
    if out.is_symlink() or (out.exists() and (not out.is_dir() or any(out.iterdir()))):
        raise ValueError('Desktop payload output must be a new or empty directory')
    runtime = load_runtime_assets(Path(assets)) if assets is not None else None
    releases = WebReleases(web_release) if web_release is not None else None
    out.parent.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory(dir=out.parent) as temp:
        root = Path(temp) / 'payload'
        root.mkdir()
        if game in ('both', 'all'):
            names = ('petz', 'oddballz', 'babyz', 'image-maker') if game == 'all' else ('petz', 'oddballz')
            if game == 'all' and (runtime.oddballz_bundle_root is None or runtime.babyz_house_root is None):
                missing = 'Oddballz bundle' if runtime.oddballz_bundle_root is None else 'Babyz house'
                raise ValueError(f'Prepared runtime has no {missing}')
            for name in names:
                (root / name).mkdir()
                write_game(root / name, releases, name, runtime, None, None)
        else:
            write_game(root, releases, game, runtime, oddballz_bundle, babyz_house)
        if out.exists():
            out.rmdir()
        root.rename(out)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--game', choices=('petz', 'oddballz', 'babyz', 'image-maker', 'both', 'all'), required=True)
    parser.add_argument('--web-release', type=Path)
    source = parser.add_mutually_exclusive_group(required=True)
    source.add_argument('--assets', type=Path, help='Validated production runtime assets directory')
    source.add_argument('--oddballz-bundle', type=Path, help='Standalone Oddballz bundle directory')
    source.add_argument('--babyz-house', type=Path, help='Standalone rebuilt stock Babyz house directory')
    parser.add_argument('--out', type=Path, required=True, help='New or empty static HTTP root')
    args = parser.parse_args()
    prepare_desktop(**vars(args))


if __name__ == '__main__':
    main()
