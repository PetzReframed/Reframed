"""Bunny's own rabbit recordings (port addition, owner decision 2026-11-07).

Petz 5's Bunny.cat, like Petz 4's, ships no WAV of its own: its sound list BNSND names
shared adult cat and kitten recordings. Under the pigs and bunnies option the port plays
these real rabbit recordings instead (web/petz/native-pig-bunny-sounds.js). They are CC0 port
assets (resources/petz/sounds/bunnyz/LICENSE.md), not installation files, so they are
pinned here rather than in the import manifest. They travel as "port" WAV rows of the
unchanged Bunny.cat startup packet, where XLoad's resource search (FindResource 442300,
by file stem) finds them in the breed's own module like Pig.dog's PG_* recordings.
"""
from __future__ import annotations

import base64
from hashlib import sha256
from pathlib import Path

from server.petz.assets import AssetError

BUNNY_SOUND_FOLDER = "bunny-sounds"
BUNNY_SOUND_CONTAINER = "Catz/Bunny.cat"
BUNNY_SOUND_MODULE_SHA256 = "8b41c1f2082bd1412e63945f289c2eca797df7cdf7fcb602faab90c3efdb243a"
# A label in the bundle's breeds packet, kept byte for byte: it names where the notice was when the recordings were
# pinned (the tree keeps it as sounds/bunnyz/LICENSE.md). server.petz.runtime_assets serves the notice when a packet carries
# "bunny-sounds/LICENSE.md"; a new label would change that packet, its address and every player's download of it.
BUNNY_SOUND_SOURCE = "port: CC0 rabbit recording (assets/source/bunny-sounds/LICENSE.md)"
# (resource name = file stem, size, SHA-256); 16-bit PCM mono 22,050 Hz.
BUNNY_SOUND_FILES = (
    ("BN_CHEW01", 18964, "3de5ff6d3b9269877e99e131f4e4f548fd6b04934782631f63d8867ac6f97e4a"),
    ("BN_CHEW02", 22094, "25723b91a4b80c2bba3e3b617c74989ee842b39a36879eecd29af58feb496399"),
    ("BN_CHEW03", 19890, "69519ea93500047166b1fc38a5efc553fca3d4343d763d36624b63dd443c8dd6"),
    ("BN_CHEW04", 28710, "7d7eba1532de13e409d15a7eceb8b481995e100914f53a2af8976fc0c8a34eee"),
    ("BN_DRINK01", 22094, "19c2773eec8172b0190f90ce96805865dfba1dc6c6e9d248681ca00da14779f7"),
    ("BN_DRINK02", 11070, "3adce1109538b184016ba49b85c645946f9eb64ed8dbf28bd7708aa5c1cd375c"),
    ("BN_DRINK03", 11068, "d48d84fc8291ef091a8ee6db29f90f65fb6d538f893b3a84d459f14e5312a36f"),
    ("BN_DRINK04", 8864, "772511aede8f25d2afeaf7828e0127ef3de5df490de27be601676e91f303346d"),
    ("BN_GRUNT01", 22976, "5123c3c94e59d401b865223e207b672d151b0abefb23bd09b8a474d2d49b2c1e"),
    ("BN_GRUNT02", 7980, "52764884100b9b82c3d5c50a89e19604f4cf202b4591710cdee11acbe128d3ae"),
    ("BN_OINK01", 33120, "e91d97317f53294b4770e1059b0f3d67057cc7463eea2c7e7efa1579e4b295de"),
    ("BN_OINK02", 17684, "99efedf63e87ffef03dfcb76119f5279c7946afc0d26ea5d27d0a955ae7b52a3"),
    ("BN_OINK03", 19888, "3a20971922d28ffcc5958bf185bdfe5a61c9acdd3a7f8b614a0bc852d1b6c4c3"),
    ("BN_OINK04", 22094, "72622f9fc1ddf30112d4fab98fbcec9c6cc53dd0511ee1aedda10f8de18e0650"),
    ("BN_PURR01", 26504, "5875806f1c186ea6b484ff5b94aeecf1539ec0380afc673304661aa414b255eb"),
    ("BN_PURR02", 26502, "be16a6a297ff0ffb971001dfc541fd156ef056f682c2eae786fa4e6d019ff6af"),
    ("BN_PURR03", 24298, "32f646ae37f7b0f48052aa465691c598558bf5795023782788a6cea167b86dff"),
    ("BN_PURR04", 22094, "d59534926cbd92aee8cdbc0b88e7078cfcf80223060b4dbe80cb91fef46d34fb"),
    ("BN_SNEEZE01", 17684, "97d3e5ef97d56fe2bd88418e2ade8cab34920b93db44f0838e0507561796e51e"),
    ("BN_SQUEAK01", 19890, "7bc9313557e129ac8d26f4a20725e21059aa1c95c38c5a3ccafcc2ccb9eb1795"),
    ("BN_SQUEAK02", 13904, "555bcd0a9d1f6b8ac8968de4e6450e877233a82c1ebd642dd299ef224d0261a9"),
    ("BN_SQUEAK03", 23584, "024211d080cea76011666497b4bf60c58d766ba9b732df0595e771eaa2589e22"),
    ("BN_SQUEAK04", 18964, "d2bf14ec7cabdb21974b49e2c79d3959787d6021fa56105f68f5e15e1237c71a"),
    ("BN_THUMP01", 15004, "e921516f6234b1e29fa4d8f7064898f4b4c14f3fb158494e33959401645b8ced"),
    ("BN_THUMP02", 18964, "50c7ad58abef13663cebd4823d16db5c895c60e2902c69de553594d5a1f113e4"),
)


def bunny_sound_rows(assets, container: str, module_sha256: str) -> list[dict]:
    """The port WAV rows for the unchanged Petz 5 Bunny.cat; empty for every other module
    and for a store without the folder (the --game-dir research mode)."""
    if container != BUNNY_SOUND_CONTAINER or module_sha256 != BUNNY_SOUND_MODULE_SHA256:
        return []
    if getattr(assets, "root", None) is None:
        return []
    folder = (Path(assets.root) if isinstance(assets.root, str) else assets.root) / BUNNY_SOUND_FOLDER
    if not folder.is_dir():
        return []
    rows = []
    for name, size, digest in BUNNY_SOUND_FILES:
        try:
            data = (folder / f"{name}.wav").read_bytes()
        except FileNotFoundError as exc:
            raise AssetError(f"Missing bunny sound {name}.wav") from exc
        if len(data) != size or sha256(data).hexdigest() != digest:
            raise AssetError(f"Bunny sound {name}.wav differs from its pin")
        rows.append({"type": "WAV", "name": name, "language": "1033", "size": size, "sha256": digest,
                     "encoded": base64.b64encode(data).decode("ascii"), "source": BUNNY_SOUND_SOURCE})
    return rows
