"""Publish the six checked desktop installers from a trusted GitHub Actions run."""

import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess


REPOSITORY = 'PetzReframed/Reframed'
ASSETS = tuple(f'{game}-Reframed-{platform}'
               for game in ('Petz-5', 'Oddballz')
               for platform in ('windows-x64.exe', 'macos-universal.dmg', 'linux-x64.deb'))


def release_tag(env, event):
    repo = event.get('repository', {})
    if (env.get('GITHUB_REPOSITORY') != REPOSITORY or repo.get('full_name') != REPOSITORY
            or env.get('GITHUB_EVENT_NAME') not in ('push', 'workflow_dispatch') or event.get('deleted')):
        raise ValueError('Desktop publication requires a trusted push or manual run in the release repository')
    ref, sha = env['GITHUB_REF'], env['GITHUB_SHA']
    if not re.fullmatch('[0-9a-f]{40}', sha):
        raise ValueError('Invalid workflow commit')
    if ref == 'refs/heads/main' and repo.get('default_branch') == 'main':
        return 'desktop-' + sha
    match = re.fullmatch(r'refs/tags/(v[0-9]+\.[0-9]+\.[0-9]+(?:-[0-9A-Za-z][0-9A-Za-z.-]*)?)', ref)
    if match and len(match[1]) <= 128:
        return match[1]
    raise ValueError('Desktop releases require main or a version tag')


def asset_digests(directory):
    if {p.name for p in directory.iterdir()} != set(ASSETS):
        raise ValueError('Expected exactly six desktop installers: ' + ', '.join(ASSETS))
    digests = {}
    for name in ASSETS:
        path = directory / name
        if path.is_symlink() or not path.is_file() or not path.stat().st_size:
            raise ValueError('Invalid desktop installer: ' + name)
        with path.open('rb') as source:
            digests[name] = 'sha256:' + hashlib.file_digest(source, 'sha256').hexdigest()
    return digests


def gh(*args):
    return subprocess.run(['gh', *args], check=True, text=True, stdout=subprocess.PIPE).stdout


def api(path, *args):
    return json.loads(gh('api', 'repos/' + REPOSITORY + '/' + path, *args))


def pages(path):
    return [row for page in api(path, '--paginate', '--slurp') for row in page]


def check_tag(tag, sha):
    ref = 'refs/tags/' + tag
    refs = api('git/matching-refs/tags/' + tag)
    obj = next((row['object'] for row in refs if row['ref'] == ref), None)
    if obj is None:
        if tag != 'desktop-' + sha:
            raise ValueError('The version tag is missing')
        return False
    while obj['type'] == 'tag':
        obj = api('git/tags/' + obj['sha'])['object']
    if (obj['type'], obj['sha']) != ('commit', sha):
        raise ValueError('Release tag belongs to another commit: ' + tag)
    return True


def publish(directory, tag, sha):
    digests = asset_digests(directory)
    tagged = check_tag(tag, sha)
    matches = [r for r in pages('releases?per_page=100') if r['tag_name'] == tag]
    if len(matches) > 1:
        raise ValueError('Multiple releases have the same tag: ' + tag)
    if matches:
        release = matches[0]
        if not tagged and (not release['draft'] or release['target_commitish'] != sha):
            raise ValueError('Existing release targets a different commit')
    else:
        release = api('releases', '-X', 'POST', '-f', 'tag_name=' + tag,
                      '-f', 'target_commitish=' + sha, '-f', 'name=' + tag, '-F', 'draft=true')
    endpoint = 'releases/' + str(release['id'])

    def inventory():
        return {row['name']: row for row in pages(endpoint + '/assets?per_page=100')}

    existing = inventory()
    if not release['draft']:
        for name, digest in digests.items():
            row = existing.get(name)
            if row and (row['state'] != 'uploaded' or row.get('digest') != digest):
                raise ValueError('Published installer differs from the checked file: ' + name)
    for name, digest in digests.items():
        row = existing.get(name)
        if row and row['state'] == 'uploaded' and row.get('digest') == digest:
            continue
        # An interrupted upload can leave an incomplete asset on the draft.
        gh('release', 'upload', tag, str((directory / name).resolve()), '--repo', REPOSITORY,
           *(['--clobber'] if row else []))
    final = inventory()
    for name, digest in digests.items():
        row = final.get(name, {})
        if row.get('state') != 'uploaded' or row.get('digest') != digest:
            raise ValueError('Release asset verification failed: ' + name)
    check_tag(tag, sha)
    if release['draft']:
        published = api(endpoint, '-X', 'PATCH', '-F', 'draft=false')
        if published['draft'] or published['tag_name'] != tag or not check_tag(tag, sha):
            raise ValueError('GitHub did not publish the verified tag: ' + tag)
    print('https://github.com/' + REPOSITORY + '/releases/tag/' + tag)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--assets', required=True, type=Path)
    args = parser.parse_args()
    event = json.loads(Path(os.environ['GITHUB_EVENT_PATH']).read_text(encoding='utf-8'))
    publish(args.assets, release_tag(os.environ, event), os.environ['GITHUB_SHA'])


if __name__ == '__main__':
    main()
