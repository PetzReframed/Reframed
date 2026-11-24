"""Opt-in asset-free acceptance across sibling checkouts. Requires Git, Python and Node 24."""
import argparse
import hashlib
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT))
from tools.shared.build_game_artifact import MOD_VALIDATOR_FILES, package
from tests.shared.test_game_build_artifact import GameBuildArtifactTests


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mods = os.environ.get('PETZ_MODS_REPOSITORY')
    parser.add_argument('--mods', type=Path, default=Path(mods) if mods else None,
                        help='the Mods checkout (default: PETZ_MODS_REPOSITORY)')
    parser.add_argument('--node', default='node')
    parser.add_argument('--engine-commit', help='stamp the test engine with the verified game checkout HEAD')
    args = parser.parse_args()
    if args.mods is None:
        parser.error('Set PETZ_MODS_REPOSITORY to the Mods checkout, or pass --mods.')
    tools = args.mods.resolve()/'tooling'
    node = shutil.which(args.node)
    if node is None or not (tools/'reviewed_feed.py').is_file():
        parser.error('Node 24 and a Mods checkout containing tooling/reviewed_feed.py are required')
    node = Path(node).resolve()
    env = {**os.environ, 'PATH': str(Path(node).parent)+os.pathsep+os.environ['PATH']}
    def run(*command, cwd=ROOT):
        return subprocess.check_output(command, cwd=cwd, env=env, text=True, timeout=45).strip()
    def digest(path):
        return hashlib.sha256(path.read_bytes()).hexdigest()

    with tempfile.TemporaryDirectory() as directory:
        temp = Path(directory)
        repo, engine, receipt, candidate = temp/'mods', temp/'engine', temp/'receipt.json', temp/'candidate.petzmod'
        manifest = 'mods/test/gallery/versions/1.0.0/manifest.json'
        commit = '2'*40  # fixture revision for local worktrees with uncommitted changes
        if args.engine_commit:
            commit = run('git', 'rev-parse', 'HEAD')
            if args.engine_commit != commit:
                parser.error('--engine-commit must match the game checkout HEAD')
        files = GameBuildArtifactTests().files() | {p:(ROOT/p).read_bytes() for p in MOD_VALIDATOR_FILES | {'package.json'}}
        package(files, commit, engine)
        repo.mkdir()
        seed_catalog = repo/'catalog/v1/index.json'
        seed_catalog.parent.mkdir(parents=True)
        seed_catalog.write_text('{"catalogVersion":1,"supportedAssetTypes":[],"projects":[]}\n', encoding='utf-8')
        helper = ROOT/'tests/petz/reviewed-room-feed-fixture.mjs'
        run(node, helper, 'source', repo)
        run('git', 'init', '-q', cwd=repo)
        run('git', 'config', 'core.autocrlf', 'false', cwd=repo)
        run('git', 'add', '.', cwd=repo)
        run('git', '-c', 'user.name=Room Fixture', '-c', 'user.email=fixture@example.invalid',
            '-c', 'commit.gpgsign=false', 'commit', '-qm', 'Synthetic Editor room', cwd=repo)
        source = run('git', 'rev-parse', 'HEAD', cwd=repo)
        py = [sys.executable, '-B', '-I']
        run(*py, tools/'catalog.py', 'build-version', repo, '--manifest', manifest, '--output', candidate)
        run(*py, tools/'engine_check.py', '--engine', engine, '--expected-commit', commit,
            '--expected-contract-sha256', digest(engine/'game-build-contract.json'),
            '--expected-validator-sha256', digest(engine/'game-validator-contract.json'),
            '--package', candidate, '--receipt-out', receipt, '--source-commit', source)
        run(*py, tools/'reviewed_feed.py', '--repository', repo, '--commit', source,
            '--expected-engine-commit', commit, '--release', manifest, receipt, digest(receipt), '--out', temp/'feed')
        print(run(node, helper, 'install', temp/'feed', 'git-'+commit, digest(candidate), source, digest(receipt)))


if __name__ == '__main__':
    main()
