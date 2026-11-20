"""Local-only development server. Not a public production HTTP server."""

from __future__ import annotations

import argparse
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import logging
import socket
import threading
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

from petz.runtime_config import load_runtime_config
from petz.browser_i18n import browser_i18n_module
from petz.crash_reports import CrashReportStore, ReportRejected, load_crash_report_config, report_build_id, validate_crash_report_json, warn_crash_report_storage
from petz.rehoming import RehomingRejected, RehomingStore, load_breeds, load_rehoming_config
from petz.mods import load_mods_config
from petz.public_url import load_public_url, with_public_url
from petz.game_chooser import GAMES_PAGE, ODDBALLZ_BUNDLE, ODDBALLZ_PAGE, load_game_chooser
from petz.assets import MAX_FRAME_TRACE, AssetError, AssetStore
from petz.audio import AUDIO_ROOT, SoundLibrary
from petz.import_assets import ASSET_ROOT, load_project_assets
from petz.scp import ScriptLibrary
from petz.textures import TEXTURE_ROOT, TextureLibrary
from petz.ui_assets import ToolboxAssets
from petz.cursor import CursorAssets
from petz.native_palette_resources import native_palette_sources
from petz.native_state_name_resources import native_state_name_sources
from petz.native_shell_media_resources import native_shell_media_sources
from petz.native_application_icon_resources import native_application_icon_sources
from petz.native_application_splash_resources import native_application_splash_sources
from petz.native_help_resources import HELP_PACKET
from petz.native_application_ui_resources import native_application_ui_sources
from petz.native_texture_resources import native_startup_resource_packet
from petz.native_adoption_resources import native_adoption_resource_packet
from petz.native_family_room_resources import native_family_room_resource_packet
from petz.native_nursery_resources import native_nursery_resource_packet
from petz.native_enchanted_box_resources import native_enchanted_box_resource_packet
from petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from petz.native_case_resources import native_case_resource_packet
from petz.native_mouse_resources import native_mouse_resource_packet
from petz.native_intro_resources import native_intro_resource_packet
from petz.native_editor_resources import native_editor_resource_packet
from petz.native_case_toy_resources import native_case_toy_resource_packet
from petz.native_sound_resources import native_sound_resource_packet
from petz.native_font_transport import load_native_font_packet
from petz.native_toy_resources import native_toy_resource_packet
from petz.native_clothing_resources import native_clothing_catalog, native_clothing_resource_packet
from petz.native_voice_resources import native_voice_resources
from petz.voice_engine import KEPT_ROUTES, VOICE_ROOT, kept_voice_file, load_voice_engine_dir, voice_engine_file, voice_engines

# Worker scripts of the voice commands option (see send_data).
VOICE_WORKER_SCRIPTS = frozenset({"/browser-voice-recognizer-worker.js", "/voice/engine/moonshine.mjs"})

WEB_ROOT = Path(__file__).resolve().parent.parent / "web"
PET_SAMPLE_ROOT = WEB_ROOT.parent / "local" / "pet-samples"
PET_SAMPLES = {"chip": "Chip.pet", "jester": "Jester.pet"}
STATIC = {"/ui-availability.js": ("ui-availability.js", "text/javascript; charset=utf-8"),
          "/": ("index.html", "text/html; charset=utf-8"),
          # The site icon: the paw in a frame, drawn by tools/petz/make_site_icons.py. The other files in web/icons
          # (larger sizes and the logo on a background) are kept for the project and are not served.
          "/favicon.ico": ("icons/favicon.ico", "image/x-icon"),
          "/icons/favicon-16.png": ("icons/favicon-16.png", "image/png"),
          "/icons/favicon-32.png": ("icons/favicon-32.png", "image/png"),
          "/icons/icon-192.png": ("icons/icon-192.png", "image/png"),
          "/icons/icon-512.png": ("icons/icon-512.png", "image/png"),
          "/icons/icon-96.png": ("icons/icon-96.png", "image/png"),
          "/native-application-page.js": ("native-application-page.js", "text/javascript; charset=utf-8"),
          "/browser-i18n.js": ("browser-i18n.js", "text/javascript; charset=utf-8"),
          "/browser-native-resource-labels.js": ("browser-native-resource-labels.js", "text/javascript; charset=utf-8"),
          "/browser-pet-limit-setting.js": ("browser-pet-limit-setting.js", "text/javascript; charset=utf-8"),
          "/content/ui-en.json": ("content/ui-en.json", "application/json; charset=utf-8"),
          "/browser-pet-names.js": ("browser-pet-names.js", "text/javascript; charset=utf-8"),
          "/browser-audio-unlock.js": ("browser-audio-unlock.js", "text/javascript; charset=utf-8"),
          "/browser-capabilities.js": ("browser-capabilities.js", "text/javascript; charset=utf-8"),
          "/browser-saved-data.js": ("browser-saved-data.js", "text/javascript; charset=utf-8"),
          "/diagnostics.html": ("diagnostics.html", "text/html; charset=utf-8"),
          "/diagnostics.js": ("diagnostics.js", "text/javascript; charset=utf-8"),
          "/diagnostics-syntax.js": ("diagnostics-syntax.js", "text/javascript; charset=utf-8"),
          "/browser-mobile-controls.js": ("browser-mobile-controls.js", "text/javascript; charset=utf-8"),
          "/browser-mobile-layout.js": ("browser-mobile-layout.js", "text/javascript; charset=utf-8"),
          "/browser-player-transfer-panel.js": ("browser-player-transfer-panel.js", "text/javascript; charset=utf-8"),
          "/browser-back-up-now.js": ("browser-back-up-now.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-rooms.js": ("browser-cheat-rooms.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-room-context.js": ("browser-cheat-room-context.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-room-time.js": ("browser-cheat-room-time.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-room-weather.js": ("browser-cheat-room-weather.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-hosts.js": ("browser-cheat-hosts.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-hosts-panel.js": ("browser-cheat-hosts-panel.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-room-items.js": ("browser-cheat-room-items.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-room-items-panel.js": ("browser-cheat-room-items-panel.js", "text/javascript; charset=utf-8"),
          "/browser-host-about.js": ("browser-host-about.js", "text/javascript; charset=utf-8"),
          "/browser-host-options.js": ("browser-host-options.js", "text/javascript; charset=utf-8"),
          "/native-room-hosts.js": ("native-room-hosts.js", "text/javascript; charset=utf-8"),
          "/native-room-host-reconciliation.js": ("native-room-host-reconciliation.js", "text/javascript; charset=utf-8"),
          "/native-room-host-list.js": ("native-room-host-list.js", "text/javascript; charset=utf-8"),
          "/native-room-host-policy.js": ("native-room-host-policy.js", "text/javascript; charset=utf-8"),
          "/browser-adoption-name.js": ("browser-adoption-name.js", "text/javascript; charset=utf-8"),
          "/content/pet-names/en/alley-cat.json": ("content/pet-names/en/alley-cat.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/b-and-w-shorthair.json": ("content/pet-names/en/b-and-w-shorthair.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/bunny.json": ("content/pet-names/en/bunny.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/calico.json": ("content/pet-names/en/calico.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/chinchilla-persian.json": ("content/pet-names/en/chinchilla-persian.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/desert-lynx.json": ("content/pet-names/en/desert-lynx.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/egyptian-mau.json": ("content/pet-names/en/egyptian-mau.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/honey-bear.json": ("content/pet-names/en/honey-bear.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/japanese-bobtail.json": ("content/pet-names/en/japanese-bobtail.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/maine-coon.json": ("content/pet-names/en/maine-coon.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/orange-shorthair.json": ("content/pet-names/en/orange-shorthair.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/persian.json": ("content/pet-names/en/persian.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/russian-blue.json": ("content/pet-names/en/russian-blue.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/scottish-fold.json": ("content/pet-names/en/scottish-fold.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/siamese.json": ("content/pet-names/en/siamese.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/tabby.json": ("content/pet-names/en/tabby.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/bulldog.json": ("content/pet-names/en/bulldog.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/chihuahua.json": ("content/pet-names/en/chihuahua.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/dachshund.json": ("content/pet-names/en/dachshund.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/dalmatian.json": ("content/pet-names/en/dalmatian.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/german-shepherd.json": ("content/pet-names/en/german-shepherd.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/golden-retriever.json": ("content/pet-names/en/golden-retriever.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/great-dane.json": ("content/pet-names/en/great-dane.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/jack-russell.json": ("content/pet-names/en/jack-russell.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/labrador.json": ("content/pet-names/en/labrador.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/mutt.json": ("content/pet-names/en/mutt.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/papillon.json": ("content/pet-names/en/papillon.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/pig.json": ("content/pet-names/en/pig.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/poodle.json": ("content/pet-names/en/poodle.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/pug.json": ("content/pet-names/en/pug.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/scottie.json": ("content/pet-names/en/scottie.json", "application/json; charset=utf-8"),
          "/content/pet-names/en/sheepdog.json": ("content/pet-names/en/sheepdog.json", "application/json; charset=utf-8"),
          "/browser-help-viewer.js": ("browser-help-viewer.js", "text/javascript; charset=utf-8"),
          "/browser-help-content.js": ("browser-help-content.js", "text/javascript; charset=utf-8"),
          "/browser-help-find.js": ("browser-help-find.js", "text/javascript; charset=utf-8"),
          "/content/help-menu.json": ("content/help-menu.json", "application/json; charset=utf-8"),
          "/content/help.md": ("content/help.md", "text/markdown; charset=utf-8"),
          "/content/about.md": ("content/about.md", "text/markdown; charset=utf-8"),
          "/content/voice-aliases.json": ("content/voice-aliases.json", "application/json; charset=utf-8"),
          "/browser-sound-routing.js": ("browser-sound-routing.js", "text/javascript; charset=utf-8"),
          "/browser-sound-options.js": ("browser-sound-options.js", "text/javascript; charset=utf-8"),
          "/browser-music-box-song-transport.js": ("browser-music-box-song-transport.js", "text/javascript; charset=utf-8"),
          "/browser-music-box-controller.js": ("browser-music-box-controller.js", "text/javascript; charset=utf-8"),
          "/browser-music-box-jukebox.js": ("browser-music-box-jukebox.js", "text/javascript; charset=utf-8"),
          "/browser-debug-options.js": ("browser-debug-options.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-options.js": ("browser-cheat-options.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-inventory.js": ("browser-cheat-inventory.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-pets.js": ("browser-cheat-pets.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-panel.js": ("browser-cheat-panel.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-confirm.js": ("browser-cheat-confirm.js", "text/javascript; charset=utf-8"),
          "/browser-cheat-neglect.js": ("browser-cheat-neglect.js", "text/javascript; charset=utf-8"),
          "/native-pet-removal.js": ("native-pet-removal.js", "text/javascript; charset=utf-8"),
          "/browser-game-reset.js": ("browser-game-reset.js", "text/javascript; charset=utf-8"),
          "/browser-options-panels.js": ("browser-options-panels.js", "text/javascript; charset=utf-8"),
          "/browser-port-window-stacking.js": ("browser-port-window-stacking.js", "text/javascript; charset=utf-8"),
          "/browser-trackbar-wheel.js": ("browser-trackbar-wheel.js", "text/javascript; charset=utf-8"),
          "/app.js": ("app.js", "text/javascript; charset=utf-8"),
          "/browser-file-library.js": ("browser-file-library.js", "text/javascript; charset=utf-8"),
          "/browser-file-backup.js": ("browser-file-backup.js", "text/javascript; charset=utf-8"),
          "/tests/petz/browser-file-backup.test.js": (WEB_ROOT.parent / "tests" / "petz" / "browser-file-backup.test.js", "text/javascript; charset=utf-8"),
          "/vendor/fflate.js": ("vendor/fflate.js", "text/javascript; charset=utf-8"),
          "/vendor/fflate.LICENSE": ("vendor/fflate.LICENSE", "text/plain; charset=utf-8"),
          "/browser-picture-jxl.js": ("browser-picture-jxl.js", "text/javascript; charset=utf-8"),
          "/browser-picture-keep.js": ("browser-picture-keep.js", "text/javascript; charset=utf-8"),
          "/browser-picture-codec-slots.js": ("browser-picture-codec-slots.js", "text/javascript; charset=utf-8"),
          "/browser-picture-keep-worker.js": ("browser-picture-keep-worker.js", "text/javascript; charset=utf-8"),
          "/browser-picture-gallery.js": ("browser-picture-gallery.js", "text/javascript; charset=utf-8"),
          "/browser-picture-gallery-panel.js": ("browser-picture-gallery-panel.js", "text/javascript; charset=utf-8"),
          "/browser-picture-gallery-runtime.js": ("browser-picture-gallery-runtime.js", "text/javascript; charset=utf-8"),
          "/vendor/jxl_dec.js": ("vendor/jxl_dec.js", "text/javascript; charset=utf-8"),
          "/vendor/jxl_dec.wasm": ("vendor/jxl_dec.wasm", "application/wasm"),
          "/vendor/jxl_enc.js": ("vendor/jxl_enc.js", "text/javascript; charset=utf-8"),
          "/vendor/jxl_enc.wasm": ("vendor/jxl_enc.wasm", "application/wasm"),
          "/vendor/jxl.LICENSE": ("vendor/jxl.LICENSE", "text/plain; charset=utf-8"),
          "/vendor/jxl-third-party.LICENSE": ("vendor/jxl-third-party.LICENSE", "text/plain; charset=utf-8"),
          "/tests/petz/browser-file-library.test.js": (WEB_ROOT.parent / "tests" / "petz" / "browser-file-library.test.js", "text/javascript; charset=utf-8"),
          "/simulation-clock.js": ("simulation-clock.js", "text/javascript; charset=utf-8"),
          "/native-frame-pose.js": ("native-frame-pose.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-pose.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-pose.test.js", "text/javascript; charset=utf-8"),
          "/native-cat-leg-extensions.js": ("native-cat-leg-extensions.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cat-leg-extensions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cat-leg-extensions.test.js", "text/javascript; charset=utf-8"),
          "/native-dog-leg-extensions.js": ("native-dog-leg-extensions.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-dog-leg-extensions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-dog-leg-extensions.test.js", "text/javascript; charset=utf-8"),
          "/native-species-pose-mods.js": ("native-species-pose-mods.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-species-pose-mods.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-species-pose-mods.test.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-composition.js": ("native-raw-frame-composition.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-composition.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-composition.test.js", "text/javascript; charset=utf-8"),
          "/native-cartesian-pose-cache.js": ("native-cartesian-pose-cache.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cartesian-pose-cache.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cartesian-pose-cache.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-execution-cartesian-state.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-execution-cartesian-state.test.js", "text/javascript; charset=utf-8"),
          "/native-retained-vector.js": ("native-retained-vector.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-retained-vector.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-retained-vector.test.js", "text/javascript; charset=utf-8"),
          "/native-retained-destruction.js": ("native-retained-destruction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-retained-destruction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-retained-destruction.test.js", "text/javascript; charset=utf-8"),
          "/native-reference-link.js": ("native-reference-link.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-reference-link.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-reference-link.test.js", "text/javascript; charset=utf-8"),
          "/native-cartesian-buffers.js": ("native-cartesian-buffers.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cartesian-buffers.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cartesian-buffers.test.js", "text/javascript; charset=utf-8"),
          "/native-cartesian-invalidation.js": ("native-cartesian-invalidation.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cartesian-invalidation.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cartesian-invalidation.test.js", "text/javascript; charset=utf-8"),
          "/cartesian-lifecycle-host.js": ("cartesian-lifecycle-host.js", "text/javascript; charset=utf-8"),
          "/tests/petz/cartesian-lifecycle-host.test.js": (WEB_ROOT.parent / "tests" / "petz" / "cartesian-lifecycle-host.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-actor-cache-host.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-actor-cache-host.test.js", "text/javascript; charset=utf-8"),
          "/native-frame-bounds.js": ("native-frame-bounds.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-bounds.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-bounds.test.js", "text/javascript; charset=utf-8"),
          "/native-live-pose.js": ("native-live-pose.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-pose.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-pose.test.js", "text/javascript; charset=utf-8"),
          "/native-live-frame-host.js": ("native-live-frame-host.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-frame-host.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-frame-host.test.js", "text/javascript; charset=utf-8"),
          "/native-live-anatomy.js": ("native-live-anatomy.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-anatomy.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-anatomy.test.js", "text/javascript; charset=utf-8"),
          "/native-live-head.js": ("native-live-head.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-head.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-head.test.js", "text/javascript; charset=utf-8"),
          "/native-live-move-project.js": ("native-live-move-project.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-move-project.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-move-project.test.js", "text/javascript; charset=utf-8"),
          "/native-live-coordinate-transform.js": ("native-live-coordinate-transform.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-coordinate-transform.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-coordinate-transform.test.js", "text/javascript; charset=utf-8"),
          "/native-live-head-rotation.js": ("native-live-head-rotation.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-head-rotation.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-head-rotation.test.js", "text/javascript; charset=utf-8"),
          "/native-live-feet.js": ("native-live-feet.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-feet.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-feet.test.js", "text/javascript; charset=utf-8"),
          "/native-live-sizing.js": ("native-live-sizing.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-sizing.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-sizing.test.js", "text/javascript; charset=utf-8"),
          "/native-live-added-pose.js": ("native-live-added-pose.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-added-pose.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-added-pose.test.js", "text/javascript; charset=utf-8"),
          "/native-ball-state-construction.js": ("native-ball-state-construction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ball-state-construction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ball-state-construction.test.js", "text/javascript; charset=utf-8"),
          "/native-live-cartesian-cache.js": ("native-live-cartesian-cache.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-cartesian-cache.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-cartesian-cache.test.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-storage.js": ("native-raw-frame-storage.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-storage.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-storage.test.js", "text/javascript; charset=utf-8"),
          "/native-live-raw-resources.js": ("native-live-raw-resources.js", "text/javascript; charset=utf-8"),
          "/native-individual-resources.js": ("native-individual-resources.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-individual-resources.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-individual-resources.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-individual-rendering.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-individual-rendering.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-raw-resources.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-raw-resources.test.js", "text/javascript; charset=utf-8"),
          "/native-raw-memory.js": ("native-raw-memory.js", "text/javascript; charset=utf-8"),
          "/native-runtime-memory.js": ("native-runtime-memory.js", "text/javascript; charset=utf-8"),
          "/native-memory-storage.js": ("native-memory-storage.js", "text/javascript; charset=utf-8"),
          "/native-stack-storage.js": ("native-stack-storage.js", "text/javascript; charset=utf-8"),
          "/native-stack-destruction.js": ("native-stack-destruction.js", "text/javascript; charset=utf-8"),
          "/native-shell-construction.js": ("native-shell-construction.js", "text/javascript; charset=utf-8"),
          "/native-sound-mixer.js": ("native-sound-mixer.js", "text/javascript; charset=utf-8"),
          "/native-pet-startup-info.js": ("native-pet-startup-info.js", "text/javascript; charset=utf-8"),
          "/native-pet-registry.js": ("native-pet-registry.js", "text/javascript; charset=utf-8"),
          "/native-resource-data-module-platform.js": ("native-resource-data-module-platform.js", "text/javascript; charset=utf-8"),
          "/native-pet-startup-world-references.js": ("native-pet-startup-world-references.js", "text/javascript; charset=utf-8"),
          "/native-cursor-construction.js": ("native-cursor-construction.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-owned-destruction.js": ("native-petz-info-owned-destruction.js", "text/javascript; charset=utf-8"),
          "/native-script-action-storage.js": ("native-script-action-storage.js", "text/javascript; charset=utf-8"),
          "/native-alpo-draw-point.js": ("native-alpo-draw-point.js", "text/javascript; charset=utf-8"),
          "/native-lnz-destruction.js": ("native-lnz-destruction.js", "text/javascript; charset=utf-8"),
          "/native-pet-manager-storage.js": ("native-pet-manager-storage.js", "text/javascript; charset=utf-8"),
          "/native-goal-history.js": ("native-goal-history.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-dispatch.js": ("native-pet-goal-dispatch.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-dispatch.js": ("native-pet-state-dispatch.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-virtuals.js": ("native-pet-state-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-gaze.js": ("native-pet-state-gaze.js", "text/javascript; charset=utf-8"),
          "/native-frame-update-virtuals.js": ("native-frame-update-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-frame-point-virtuals.js": ("native-frame-point-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-alpo-sprite-tables.js": ("native-alpo-sprite-tables.js", "text/javascript; charset=utf-8"),
          "/native-ball-group-master.js": ("native-ball-group-master.js", "text/javascript; charset=utf-8"),
          "/native-ballz-alignment.js": ("native-ballz-alignment.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-groups.js": ("native-raw-frame-groups.js", "text/javascript; charset=utf-8"),
          "/native-heap-frame-geometry.js": ("native-heap-frame-geometry.js", "text/javascript; charset=utf-8"),
          "/native-frame-constraints.js": ("native-frame-constraints.js", "text/javascript; charset=utf-8"),
          "/native-ballz-morphology.js": ("native-ballz-morphology.js", "text/javascript; charset=utf-8"),
          "/native-shell-timer.js": ("native-shell-timer.js", "text/javascript; charset=utf-8"),
          "/native-application-update.js": ("native-application-update.js", "text/javascript; charset=utf-8"),
          "/native-application-construction.js": ("native-application-construction.js", "text/javascript; charset=utf-8"),
          "/native-toy-pickup.js": ("native-toy-pickup.js", "text/javascript; charset=utf-8"),
          "/native-edible-toy-clicks.js": ("native-edible-toy-clicks.js", "text/javascript; charset=utf-8"),
          "/native-auto-rolling-ball.js": ("native-auto-rolling-ball.js", "text/javascript; charset=utf-8"),
          "/native-toy-use.js": ("native-toy-use.js", "text/javascript; charset=utf-8"),
          "/native-toy-spawn.js": ("native-toy-spawn.js", "text/javascript; charset=utf-8"),
          "/native-toy-case-placement.js": ("native-toy-case-placement.js", "text/javascript; charset=utf-8"),
          "/native-toy-module-event-sound.js": ("native-toy-module-event-sound.js", "text/javascript; charset=utf-8"),
          "/native-toy-class-overrides.js": ("native-toy-class-overrides.js", "text/javascript; charset=utf-8"),
          "/native-toy-ragdoll.js": ("native-toy-ragdoll.js", "text/javascript; charset=utf-8"),
          "/native-toy-plush.js": ("native-toy-plush.js", "text/javascript; charset=utf-8"),
          "/native-plush-behavior.js": ("native-plush-behavior.js", "text/javascript; charset=utf-8"),
          "/native-music-box.js": ("native-music-box.js", "text/javascript; charset=utf-8"),
          "/native-haunted-box.js": ("native-haunted-box.js", "text/javascript; charset=utf-8"),
          "/native-haunted-box-ghost.js": ("native-haunted-box-ghost.js", "text/javascript; charset=utf-8"),
          "/native-music-box-behavior.js": ("native-music-box-behavior.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-music-action.js": ("native-enchanted-box-music-action.js", "text/javascript; charset=utf-8"),
          "/native-downloaded-scripts.js": ("native-downloaded-scripts.js", "text/javascript; charset=utf-8"),
          "/native-pet-carry-baby.js": ("native-pet-carry-baby.js", "text/javascript; charset=utf-8"),
          "/native-world-controller-construction.js": ("native-world-controller-construction.js", "text/javascript; charset=utf-8"),
          "/native-runtime-initialization.js": ("native-runtime-initialization.js", "text/javascript; charset=utf-8"),
          "/native-runtime-catalog-scan.js": ("native-runtime-catalog-scan.js", "text/javascript; charset=utf-8"),
          "/native-application-notice.js": ("native-application-notice.js", "text/javascript; charset=utf-8"),
          "/native-runtime-catalog-storage.js": ("native-runtime-catalog-storage.js", "text/javascript; charset=utf-8"),
          "/native-alpo-event-sound.js": ("native-alpo-event-sound.js", "text/javascript; charset=utf-8"),
          "/native-runtime-area-file-filter.js": ("native-runtime-area-file-filter.js", "text/javascript; charset=utf-8"),
          "/browser-runtime-filesystem.js": ("browser-runtime-filesystem.js", "text/javascript; charset=utf-8"),
          "/browser-process-platform.js": ("browser-process-platform.js", "text/javascript; charset=utf-8"),
          "/native-shell-media-resources.js": ("native-shell-media-resources.js", "text/javascript; charset=utf-8"),
          "/browser-shell-bitmap-platform.js": ("browser-shell-bitmap-platform.js", "text/javascript; charset=utf-8"),
          "/native-area-module-platform.js": ("native-area-module-platform.js", "text/javascript; charset=utf-8"),
          "/native-runtime-module-platform.js": ("native-runtime-module-platform.js", "text/javascript; charset=utf-8"),
          "/native-case-pet-popup.js": ("native-case-pet-popup.js", "text/javascript; charset=utf-8"),
          "/native-case-icon-cache.js": ("native-case-icon-cache.js", "text/javascript; charset=utf-8"),
          "/native-case-drop-target.js": ("native-case-drop-target.js", "text/javascript; charset=utf-8"),
          "/native-family-room-watch-fire-filter.js": ("native-family-room-watch-fire-filter.js", "text/javascript; charset=utf-8"),
          "/native-plan-mark-territory.js": ("native-plan-mark-territory.js", "text/javascript; charset=utf-8"),
          "/native-plan-pick-up-sprite.js": ("native-plan-pick-up-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-swat-sprite.js": ("native-plan-swat-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-follow-sprite.js": ("native-plan-follow-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-enter-pet-door.js": ("native-plan-enter-pet-door.js", "text/javascript; charset=utf-8"),
          "/native-door-selection.js": ("native-door-selection.js", "text/javascript; charset=utf-8"),
          "/native-pet-state13.js": ("native-pet-state13.js", "text/javascript; charset=utf-8"),
          "/native-pet-basket-helpers.js": ("native-pet-basket-helpers.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-in-basket.js": ("native-pet-state-in-basket.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-enter-basket.js": ("native-pet-state-enter-basket.js", "text/javascript; charset=utf-8"),
          "/native-plan-in-basket.js": ("native-plan-in-basket.js", "text/javascript; charset=utf-8"),
          "/native-pet-swatting-selection.js": ("native-pet-swatting-selection.js", "text/javascript; charset=utf-8"),
          "/native-pet-state62.js": ("native-pet-state62.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-cat-stalking.js": ("native-pet-state-cat-stalking.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-drop-sprite.js": ("native-pet-state-drop-sprite.js", "text/javascript; charset=utf-8"),
          "/native-pet-state63.js": ("native-pet-state63.js", "text/javascript; charset=utf-8"),
          "/native-pet-state71.js": ("native-pet-state71.js", "text/javascript; charset=utf-8"),
          "/native-pet-state65.js": ("native-pet-state65.js", "text/javascript; charset=utf-8"),
          "/native-pet-state36.js": ("native-pet-state36.js", "text/javascript; charset=utf-8"),
          "/native-pet-state57.js": ("native-pet-state57.js", "text/javascript; charset=utf-8"),
          "/native-pet-state50.js": ("native-pet-state50.js", "text/javascript; charset=utf-8"),
          "/native-pet-eat-food.js": ("native-pet-eat-food.js", "text/javascript; charset=utf-8"),
          "/native-pet-state61.js": ("native-pet-state61.js", "text/javascript; charset=utf-8"),
          "/native-ballz-omission.js": ("native-ballz-omission.js", "text/javascript; charset=utf-8"),
          "/native-pet-state37.js": ("native-pet-state37.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-toss.js": ("native-pet-state-toss.js", "text/javascript; charset=utf-8"),
          "/native-pet-state20.js": ("native-pet-state20.js", "text/javascript; charset=utf-8"),
          "/native-pet-state26.js": ("native-pet-state26.js", "text/javascript; charset=utf-8"),
          "/native-pet-state59.js": ("native-pet-state59.js", "text/javascript; charset=utf-8"),
          "/native-pet-state9.js": ("native-pet-state9.js", "text/javascript; charset=utf-8"),
          "/native-pet-state10.js": ("native-pet-state10.js", "text/javascript; charset=utf-8"),
          "/native-pet-dropped-states.js": ("native-pet-dropped-states.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-lean-on-ledge.js": ("native-pet-state-lean-on-ledge.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-tug-ends.js": ("native-pet-state-tug-ends.js", "text/javascript; charset=utf-8"),
          "/native-pet-state46.js": ("native-pet-state46.js", "text/javascript; charset=utf-8"),
          "/native-pet-state69.js": ("native-pet-state69.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-nip.js": ("native-pet-state-nip.js", "text/javascript; charset=utf-8"),
          "/native-pet-state5.js": ("native-pet-state5.js", "text/javascript; charset=utf-8"),
          "/native-pet-state22.js": ("native-pet-state22.js", "text/javascript; charset=utf-8"),
          "/native-pet-state64.js": ("native-pet-state64.js", "text/javascript; charset=utf-8"),
          "/native-pet-state66.js": ("native-pet-state66.js", "text/javascript; charset=utf-8"),
          "/native-pet-state67.js": ("native-pet-state67.js", "text/javascript; charset=utf-8"),
          "/native-pet-state28.js": ("native-pet-state28.js", "text/javascript; charset=utf-8"),
          "/native-pet-state45.js": ("native-pet-state45.js", "text/javascript; charset=utf-8"),
          "/native-plan-cat-nap.js": ("native-plan-cat-nap.js", "text/javascript; charset=utf-8"),
          "/native-goal-groom-other.js": ("native-goal-groom-other.js", "text/javascript; charset=utf-8"),
          "/native-personality-pair-writing.js": ("native-personality-pair-writing.js", "text/javascript; charset=utf-8"),
          "/native-pet-social-pair.js": ("native-pet-social-pair.js", "text/javascript; charset=utf-8"),
          "/native-plan-malto-script.js": ("native-plan-malto-script.js", "text/javascript; charset=utf-8"),
          "/native-plan-giving-gifts.js": ("native-plan-giving-gifts.js", "text/javascript; charset=utf-8"),
          "/native-goal-give-gift-solo.js": ("native-goal-give-gift-solo.js", "text/javascript; charset=utf-8"),
          "/native-plan-snag-hang-from-sprite.js": ("native-plan-snag-hang-from-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-bring-sprite-to-sprite.js": ("native-plan-bring-sprite-to-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-push-with-nose.js": ("native-plan-push-with-nose.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-snag-pouncing.js": ("native-pet-state-snag-pouncing.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-snag-hanging.js": ("native-pet-state-snag-hanging.js", "text/javascript; charset=utf-8"),
          "/native-pet-end-floor-play.js": ("native-pet-end-floor-play.js", "text/javascript; charset=utf-8"),
          "/native-goal-adoption-kit-faceoff.js": ("native-goal-adoption-kit-faceoff.js", "text/javascript; charset=utf-8"),
          "/native-goal-peer-combat.js": ("native-goal-peer-combat.js", "text/javascript; charset=utf-8"),
          "/native-goal-circle-together.js": ("native-goal-circle-together.js", "text/javascript; charset=utf-8"),
          "/native-plan-circle-together.js": ("native-plan-circle-together.js", "text/javascript; charset=utf-8"),
          "/native-goal-sleepwalk.js": ("native-goal-sleepwalk.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-mate.js": ("native-pet-state-mate.js", "text/javascript; charset=utf-8"),
          "/native-hart-mating.js": ("native-hart-mating.js", "text/javascript; charset=utf-8"),
          "/native-plan-mate.js": ("native-plan-mate.js", "text/javascript; charset=utf-8"),
          "/native-goal-mate.js": ("native-goal-mate.js", "text/javascript; charset=utf-8"),
          "/native-pet-mate-point.js": ("native-pet-mate-point.js", "text/javascript; charset=utf-8"),
          "/native-pet-lifecycle-services.js": ("native-pet-lifecycle-services.js", "text/javascript; charset=utf-8"),
          "/native-plan-drop-zone.js": ("native-plan-drop-zone.js", "text/javascript; charset=utf-8"),
          "/native-pet-child-restoration.js": ("native-pet-child-restoration.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-pre-stalking.js": ("native-pet-state-pre-stalking.js", "text/javascript; charset=utf-8"),
          "/native-lnz-appearance-inheritance.js": ("native-lnz-appearance-inheritance.js", "text/javascript; charset=utf-8"),
          "/native-lnz-appearance-selection.js": ("native-lnz-appearance-selection.js", "text/javascript; charset=utf-8"),
          "/native-lnz-appearance-loading.js": ("native-lnz-appearance-loading.js", "text/javascript; charset=utf-8"),
          "/native-lnz-appearance-descriptor.js": ("native-lnz-appearance-descriptor.js", "text/javascript; charset=utf-8"),
          "/native-lnz-offspring-appearance.js": ("native-lnz-offspring-appearance.js", "text/javascript; charset=utf-8"),
          "/native-eye-pair-inheritance.js": ("native-eye-pair-inheritance.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-kitten.js": ("native-phenotype-kitten.js", "text/javascript; charset=utf-8"),
          "/native-lnz-mate.js": ("native-lnz-mate.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-helpers.js": ("native-phenotype-mix-helpers.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-reset.js": ("native-phenotype-mix-reset.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-tongue.js": ("native-phenotype-mix-tongue.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-base-offset.js": ("native-phenotype-base-offset.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-extra-offset.js": ("native-phenotype-extra-offset.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-clothing-adjustment.js": ("native-phenotype-clothing-adjustment.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-ball-appearance.js": ("native-phenotype-ball-appearance.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-copy-linez.js": ("native-phenotype-copy-linez.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-fur-trait.js": ("native-phenotype-fur-trait.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-texture-lookup.js": ("native-phenotype-texture-lookup.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-copy-ball.js": ("native-phenotype-copy-ball.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-geometry.js": ("native-phenotype-mix-geometry.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-whiskers.js": ("native-phenotype-mix-whiskers.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-fur.js": ("native-phenotype-mix-fur.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-paint.js": ("native-phenotype-mix-paint.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-traits.js": ("native-phenotype-mix-traits.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-mix-spot.js": ("native-phenotype-mix-spot.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-color-area.js": ("native-phenotype-color-area.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-spot-operations.js": ("native-phenotype-spot-operations.js", "text/javascript; charset=utf-8"),
          "/native-lnz-pointer-view.js": ("native-lnz-pointer-view.js", "text/javascript; charset=utf-8"),
          "/native-ballz-quick.js": ("native-ballz-quick.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-construction.js": ("native-phenotype-construction.js", "text/javascript; charset=utf-8"),
          "/native-lnz-object-construction.js": ("native-lnz-object-construction.js", "text/javascript; charset=utf-8"),
          "/native-ancestry-parent-adoption.js": ("native-ancestry-parent-adoption.js", "text/javascript; charset=utf-8"),
          "/native-pet-mating.js": ("native-pet-mating.js", "text/javascript; charset=utf-8"),
          "/native-phenotype-ancestors.js": ("native-phenotype-ancestors.js", "text/javascript; charset=utf-8"),
          "/native-genome-reproduction.js": ("native-genome-reproduction.js", "text/javascript; charset=utf-8"),
          "/native-pet-relationship-predicates.js": ("native-pet-relationship-predicates.js", "text/javascript; charset=utf-8"),
          "/native-pet-peer-relationship-update.js": ("native-pet-peer-relationship-update.js", "text/javascript; charset=utf-8"),
          "/native-pet-child-factory.js": ("native-pet-child-factory.js", "text/javascript; charset=utf-8"),
          "/native-genome-copy.js": ("native-genome-copy.js", "text/javascript; charset=utf-8"),
          "/native-ancestry-copy.js": ("native-ancestry-copy.js", "text/javascript; charset=utf-8"),
          "/native-lnz-object-copy.js": ("native-lnz-object-copy.js", "text/javascript; charset=utf-8"),
          "/native-goal-sleep.js": ("native-goal-sleep.js", "text/javascript; charset=utf-8"),
          "/native-goal-catnap.js": ("native-goal-catnap.js", "text/javascript; charset=utf-8"),
          "/native-goal-batch-3.js": ("native-goal-batch-3.js", "text/javascript; charset=utf-8"),
          "/native-goal-nesting.js": ("native-goal-nesting.js", "text/javascript; charset=utf-8"),
          "/native-plan-sleep-on-sprite.js": ("native-plan-sleep-on-sprite.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-turning-to-angle.js": ("native-pet-state-turning-to-angle.js", "text/javascript; charset=utf-8"),
          "/native-plan-sleep-together.js": ("native-plan-sleep-together.js", "text/javascript; charset=utf-8"),
          "/native-pet-sleep-together-geometry.js": ("native-pet-sleep-together-geometry.js", "text/javascript; charset=utf-8"),
          "/native-plan-look-at-lover.js": ("native-plan-look-at-lover.js", "text/javascript; charset=utf-8"),
          "/native-goal-look-at-lover.js": ("native-goal-look-at-lover.js", "text/javascript; charset=utf-8"),
          "/native-goal-chase-flirt.js": ("native-goal-chase-flirt.js", "text/javascript; charset=utf-8"),
          "/native-plan-chase-flirt.js": ("native-plan-chase-flirt.js", "text/javascript; charset=utf-8"),
          "/native-plan-runaway-flirt.js": ("native-plan-runaway-flirt.js", "text/javascript; charset=utf-8"),
          "/native-pet-viewport-return.js": ("native-pet-viewport-return.js", "text/javascript; charset=utf-8"),
          "/native-goal-runaway-flirt.js": ("native-goal-runaway-flirt.js", "text/javascript; charset=utf-8"),
          "/native-plan-play-with-captured-sprite.js": ("native-plan-play-with-captured-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-peer-combat.js": ("native-plan-peer-combat.js", "text/javascript; charset=utf-8"),
          "/native-plan-ambush-pet.js": ("native-plan-ambush-pet.js", "text/javascript; charset=utf-8"),
          "/native-pet-state21.js": ("native-pet-state21.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-wrestling.js": ("native-pet-state-wrestling.js", "text/javascript; charset=utf-8"),
          "/native-pet-wrestle-helpers.js": ("native-pet-wrestle-helpers.js", "text/javascript; charset=utf-8"),
          "/native-pet-wrestle-transitions.js": ("native-pet-wrestle-transitions.js", "text/javascript; charset=utf-8"),
          "/native-pet-cat-fight-helpers.js": ("native-pet-cat-fight-helpers.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-cat-fight-initiator.js": ("native-pet-state-cat-fight-initiator.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-cat-fight-end.js": ("native-pet-state-cat-fight-end.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-cat-fight-response.js": ("native-pet-state-cat-fight-response.js", "text/javascript; charset=utf-8"),
          "/native-plan-adoption-kit-faceoff.js": ("native-plan-adoption-kit-faceoff.js", "text/javascript; charset=utf-8"),
          "/native-plan-nudged.js": ("native-plan-nudged.js", "text/javascript; charset=utf-8"),
          "/native-plan-capture-sprite.js": ("native-plan-capture-sprite.js", "text/javascript; charset=utf-8"),
          "/native-clothing-slots.js": ("native-clothing-slots.js", "text/javascript; charset=utf-8"),
          "/native-garment-sprite.js": ("native-garment-sprite.js", "text/javascript; charset=utf-8"),
          "/native-utility-sprite-tables.js": ("native-utility-sprite-tables.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-cabinet.js": ("native-kitchen-cabinet.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-resource-inventory.js": ("native-kitchen-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-resources.js": ("native-kitchen-resources.js", "text/javascript; charset=utf-8"),
          "/native-scene-area-virtuals.js": ("native-scene-area-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-lifecycle.js": ("native-kitchen-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-initialization.js": ("native-kitchen-initialization.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-prop-tables.js": ("native-kitchen-prop-tables.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-construction.js": ("native-kitchen-construction.js", "text/javascript; charset=utf-8"),
          "/native-scene-area-tables.js": ("native-scene-area-tables.js", "text/javascript; charset=utf-8"),
          "/native-arabia-resource-inventory.js": ("native-arabia-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-arabia-resources.js": ("native-arabia-resources.js", "text/javascript; charset=utf-8"),
          "/native-arabia-construction.js": ("native-arabia-construction.js", "text/javascript; charset=utf-8"),
          "/native-arabia-initialization.js": ("native-arabia-initialization.js", "text/javascript; charset=utf-8"),
          "/native-arabia-vase-lid.js": ("native-arabia-vase-lid.js", "text/javascript; charset=utf-8"),
          "/native-arabia-lifecycle.js": ("native-arabia-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-back-yard-resource-inventory.js": ("native-back-yard-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-back-yard-resources.js": ("native-back-yard-resources.js", "text/javascript; charset=utf-8"),
          "/native-back-yard-construction.js": ("native-back-yard-construction.js", "text/javascript; charset=utf-8"),
          "/native-back-yard-initialization.js": ("native-back-yard-initialization.js", "text/javascript; charset=utf-8"),
          "/native-back-yard-behavior.js": ("native-back-yard-behavior.js", "text/javascript; charset=utf-8"),
          "/native-back-yard-props.js": ("native-back-yard-props.js", "text/javascript; charset=utf-8"),
          "/native-back-yard-lifecycle.js": ("native-back-yard-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-asian-temple-resource-inventory.js": ("native-asian-temple-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-asian-temple-resources.js": ("native-asian-temple-resources.js", "text/javascript; charset=utf-8"),
          "/native-asian-temple-construction.js": ("native-asian-temple-construction.js", "text/javascript; charset=utf-8"),
          "/native-asian-temple-props.js": ("native-asian-temple-props.js", "text/javascript; charset=utf-8"),
          "/native-asian-temple-initialization.js": ("native-asian-temple-initialization.js", "text/javascript; charset=utf-8"),
          "/native-asian-temple-lifecycle.js": ("native-asian-temple-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-fantasy-castle-resource-inventory.js": ("native-fantasy-castle-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-fantasy-castle-resources.js": ("native-fantasy-castle-resources.js", "text/javascript; charset=utf-8"),
          "/native-fantasy-castle-construction.js": ("native-fantasy-castle-construction.js", "text/javascript; charset=utf-8"),
          "/native-fantasy-castle-props.js": ("native-fantasy-castle-props.js", "text/javascript; charset=utf-8"),
          "/native-fantasy-castle-initialization.js": ("native-fantasy-castle-initialization.js", "text/javascript; charset=utf-8"),
          "/native-fantasy-castle-lifecycle.js": ("native-fantasy-castle-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-salon-resource-inventory.js": ("native-salon-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-salon-resources.js": ("native-salon-resources.js", "text/javascript; charset=utf-8"),
          "/native-salon-construction.js": ("native-salon-construction.js", "text/javascript; charset=utf-8"),
          "/native-salon-props.js": ("native-salon-props.js", "text/javascript; charset=utf-8"),
          "/native-clothes-closet.js": ("native-clothes-closet.js", "text/javascript; charset=utf-8"),
          "/native-garment-resource-inventory.js": ("native-garment-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-garment-resources.js": ("native-garment-resources.js", "text/javascript; charset=utf-8"),
          "/native-garment-factory.js": ("native-garment-factory.js", "text/javascript; charset=utf-8"),
          "/native-salon-initialization.js": ("native-salon-initialization.js", "text/javascript; charset=utf-8"),
          "/native-salon-lifecycle.js": ("native-salon-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-host-character.js": ("native-host-character.js", "text/javascript; charset=utf-8"),
          "/native-toy-snake-basket.js": ("native-toy-snake-basket.js", "text/javascript; charset=utf-8"),
          "/native-flute.js": ("native-flute.js", "text/javascript; charset=utf-8"),
          "/native-toy-genie-lamp.js": ("native-toy-genie-lamp.js", "text/javascript; charset=utf-8"),
          "/native-toy-boomerang.js": ("native-toy-boomerang.js", "text/javascript; charset=utf-8"),
          "/native-sprite-flying-bug.js": ("native-sprite-flying-bug.js", "text/javascript; charset=utf-8"),
          "/native-sprite-crab.js": ("native-sprite-crab.js", "text/javascript; charset=utf-8"),
          "/native-sprite-bttl.js": ("native-sprite-bttl.js", "text/javascript; charset=utf-8"),
          "/native-toy-night-light.js": ("native-toy-night-light.js", "text/javascript; charset=utf-8"),
          "/native-beach-construction.js": ("native-beach-construction.js", "text/javascript; charset=utf-8"),
          "/native-beach-initialization.js": ("native-beach-initialization.js", "text/javascript; charset=utf-8"),
          "/native-beach-props.js": ("native-beach-props.js", "text/javascript; charset=utf-8"),
          "/native-beach-lifecycle.js": ("native-beach-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-beach-resources.js": ("native-beach-resources.js", "text/javascript; charset=utf-8"),
          "/native-beach-resource-inventory.js": ("native-beach-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-initialization.js": ("native-snow-scene-initialization.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-behavior-registration.js": ("native-snow-scene-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-lifecycle.js": ("native-snow-scene-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-snowball.js": ("native-snowball.js", "text/javascript; charset=utf-8"),
          "/native-snowball-goal.js": ("native-snowball-goal.js", "text/javascript; charset=utf-8"),
          "/native-sled.js": ("native-sled.js", "text/javascript; charset=utf-8"),
          "/native-legacy-dogbed.js": ("native-legacy-dogbed.js", "text/javascript; charset=utf-8"),
          "/native-legacy-dogbed-registration.js": ("native-legacy-dogbed-registration.js", "text/javascript; charset=utf-8"),
          "/native-legacy-dogbed-tables.js": ("native-legacy-dogbed-tables.js", "text/javascript; charset=utf-8"),
          "/native-legacy-dogbed-behavior.js": ("native-legacy-dogbed-behavior.js", "text/javascript; charset=utf-8"),
          "/native-legacy-skateboard.js": ("native-legacy-skateboard.js", "text/javascript; charset=utf-8"),
          "/native-legacy-skateboard-tables.js": ("native-legacy-skateboard-tables.js", "text/javascript; charset=utf-8"),
          "/native-legacy-skateboard-registration.js": ("native-legacy-skateboard-registration.js", "text/javascript; charset=utf-8"),
          "/native-legacy-skateboard-behavior.js": ("native-legacy-skateboard-behavior.js", "text/javascript; charset=utf-8"),
          "/native-xmas-tree.js": ("native-xmas-tree.js", "text/javascript; charset=utf-8"),
          "/native-tree-host-payload.js": ("native-tree-host-payload.js", "text/javascript; charset=utf-8"),
          "/native-tree-host-options.js": ("native-tree-host-options.js", "text/javascript; charset=utf-8"),
          "/native-xmas-decoration.js": ("native-xmas-decoration.js", "text/javascript; charset=utf-8"),
          "/native-xmas-box.js": ("native-xmas-box.js", "text/javascript; charset=utf-8"),
          "/native-medicine-bottle.js": ("native-medicine-bottle.js", "text/javascript; charset=utf-8"),
          "/native-catnip-plant.js": ("native-catnip-plant.js", "text/javascript; charset=utf-8"),
          "/native-marble-vase.js": ("native-marble-vase.js", "text/javascript; charset=utf-8"),
          "/native-flea-circus.js": ("native-flea-circus.js", "text/javascript; charset=utf-8"),
          "/native-jack-o-lantern.js": ("native-jack-o-lantern.js", "text/javascript; charset=utf-8"),
          "/native-jack-o-lantern-reactions.js": ("native-jack-o-lantern-reactions.js", "text/javascript; charset=utf-8"),
          "/native-legacy-vacuum.js": ("native-legacy-vacuum.js", "text/javascript; charset=utf-8"),
          "/native-legacy-snow-globe.js": ("native-legacy-snow-globe.js", "text/javascript; charset=utf-8"),
          "/native-legacy-snowflake.js": ("native-legacy-snowflake.js", "text/javascript; charset=utf-8"),
          "/native-paint-module.js": ("native-paint-module.js", "text/javascript; charset=utf-8"),
          "/native-paint-contact.js": ("native-paint-contact.js", "text/javascript; charset=utf-8"),
          "/native-ballz-color.js": ("native-ballz-color.js", "text/javascript; charset=utf-8"),
          "/native-filmstrip-color-remap.js": ("native-filmstrip-color-remap.js", "text/javascript; charset=utf-8"),
          "/native-paint-can.js": ("native-paint-can.js", "text/javascript; charset=utf-8"),
          "/native-paint-brush.js": ("native-paint-brush.js", "text/javascript; charset=utf-8"),
          "/native-paint-lifecycle.js": ("native-paint-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-legacy-feeder.js": ("native-legacy-feeder.js", "text/javascript; charset=utf-8"),
          "/native-legacy-exotic-seeds.js": ("native-legacy-exotic-seeds.js", "text/javascript; charset=utf-8"),
          "/native-legacy-sunflower-seeds.js": ("native-legacy-sunflower-seeds.js", "text/javascript; charset=utf-8"),
          "/native-fish-food.js": ("native-fish-food.js", "text/javascript; charset=utf-8"),
          "/native-goldfish-interface.js": ("native-goldfish-interface.js", "text/javascript; charset=utf-8"),
          "/native-goldfish-bowl.js": ("native-goldfish-bowl.js", "text/javascript; charset=utf-8"),
          "/native-goldfish.js": ("native-goldfish.js", "text/javascript; charset=utf-8"),
          "/native-bug-barn.js": ("native-bug-barn.js", "text/javascript; charset=utf-8"),
          "/native-carpet-scene-query.js": ("native-carpet-scene-query.js", "text/javascript; charset=utf-8"),
          "/native-sprite-carpet.js": ("native-sprite-carpet.js", "text/javascript; charset=utf-8"),
          "/native-sprite-stool.js": ("native-sprite-stool.js", "text/javascript; charset=utf-8"),
          "/native-area-ledge-registration.js": ("native-area-ledge-registration.js", "text/javascript; charset=utf-8"),
          "/native-circus-props.js": ("native-circus-props.js", "text/javascript; charset=utf-8"),
          "/native-circus-area-construction.js": ("native-circus-area-construction.js", "text/javascript; charset=utf-8"),
          "/native-circus-area-initialization.js": ("native-circus-area-initialization.js", "text/javascript; charset=utf-8"),
          "/native-circus-area-destruction.js": ("native-circus-area-destruction.js", "text/javascript; charset=utf-8"),
          "/native-circus-area-lifecycle.js": ("native-circus-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-circus-host.js": ("native-circus-host.js", "text/javascript; charset=utf-8"),
          "/native-circus-room-contents.js": ("native-circus-room-contents.js", "text/javascript; charset=utf-8"),
          "/native-circus-wagon-shelves.js": ("native-circus-wagon-shelves.js", "text/javascript; charset=utf-8"),
          "/native-circus-pump.js": ("native-circus-pump.js", "text/javascript; charset=utf-8"),
          "/native-circus-cannon.js": ("native-circus-cannon.js", "text/javascript; charset=utf-8"),
          "/native-confetti-ball.js": ("native-confetti-ball.js", "text/javascript; charset=utf-8"),
          "/native-balloon.js": ("native-balloon.js", "text/javascript; charset=utf-8"),
          "/native-circus-resources.js": ("native-circus-resources.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-resources.js": ("native-mini-game-resources.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-resource-inventory.js": ("native-mini-game-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-scarab-crunch-resources.js": ("native-scarab-crunch-resources.js", "text/javascript; charset=utf-8"),
          "/native-scarab-crunch-resource-inventory.js": ("native-scarab-crunch-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-mr-bonez-resources.js": ("native-mr-bonez-resources.js", "text/javascript; charset=utf-8"),
          "/native-mr-bonez-resource-inventory.js": ("native-mr-bonez-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-mr-knight-resources.js": ("native-mr-knight-resources.js", "text/javascript; charset=utf-8"),
          "/native-mr-knight-resource-inventory.js": ("native-mr-knight-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-obstacle-course-resources.js": ("native-obstacle-course-resources.js", "text/javascript; charset=utf-8"),
          "/native-obstacle-course-resource-inventory.js": ("native-obstacle-course-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-controller.js": ("native-mini-game-controller.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-smoke.js": ("native-mini-game-smoke.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-initialization.js": ("native-mini-game-initialization.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prize-data.js": ("native-mini-game-prize-data.js", "text/javascript; charset=utf-8"),
          "/native-picture-frame-interactions.js": ("native-picture-frame-interactions.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prize.js": ("native-mini-game-prize.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prairie-dog-initialization.js": ("native-mini-game-prairie-dog-initialization.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prairie-dog-construction.js": ("native-mini-game-prairie-dog-construction.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prairie-dog-children.js": ("native-mini-game-prairie-dog-children.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prairie-dog-children-storage.js": ("native-mini-game-prairie-dog-children-storage.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prairie-dog-child-data.js": ("native-mini-game-prairie-dog-child-data.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prairie-dog-child-behavior.js": ("native-mini-game-prairie-dog-child-behavior.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-prairie-dog-storage.js": ("native-mini-game-prairie-dog-storage.js", "text/javascript; charset=utf-8"),
          "/native-prairie-dog-rules.js": ("native-prairie-dog-rules.js", "text/javascript; charset=utf-8"),
          "/native-prairie-dog-gameplay.js": ("native-prairie-dog-gameplay.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-scarab-crunch.js": ("native-mini-game-scarab-crunch.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-scarab-crunch-children.js": ("native-mini-game-scarab-crunch-children.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-scarab-crunch-children-storage.js": ("native-mini-game-scarab-crunch-children-storage.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-mr-bonez.js": ("native-mini-game-mr-bonez.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-mr-bonez-children.js": ("native-mini-game-mr-bonez-children.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-mr-knight.js": ("native-mini-game-mr-knight.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-mr-knight-children.js": ("native-mini-game-mr-knight-children.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-obstacle-course.js": ("native-mini-game-obstacle-course.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-obstacle-course-children.js": ("native-mini-game-obstacle-course-children.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-base.js": ("native-mini-game-base.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-tables.js": ("native-mini-game-tables.js", "text/javascript; charset=utf-8"),
          "/native-mini-game-sound.js": ("native-mini-game-sound.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-resources.js": ("native-wild-west-resources.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-resource-inventory.js": ("native-wild-west-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-props.js": ("native-wild-west-props.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-poster.js": ("native-wild-west-poster.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-hummingbird.js": ("native-wild-west-hummingbird.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-gopher.js": ("native-wild-west-gopher.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-pump.js": ("native-wild-west-pump.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-room-contents.js": ("native-wild-west-room-contents.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-area-construction.js": ("native-wild-west-area-construction.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-area-destruction.js": ("native-wild-west-area-destruction.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-area-initialization.js": ("native-wild-west-area-initialization.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-area-lifecycle.js": ("native-wild-west-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-host.js": ("native-wild-west-host.js", "text/javascript; charset=utf-8"),
          "/native-picture-selection-command.js": ("native-picture-selection-command.js", "text/javascript; charset=utf-8"),
          "/browser-picture-storage.js": ("browser-picture-storage.js", "text/javascript; charset=utf-8"),
          "/browser-picture-picker.js": ("browser-picture-picker.js", "text/javascript; charset=utf-8"),
          "/browser-picture-png.js": ("browser-picture-png.js", "text/javascript; charset=utf-8"),
          "/browser-camera-options.js": ("browser-camera-options.js", "text/javascript; charset=utf-8"),
          "/browser-touch-long-press.js": ("browser-touch-long-press.js", "text/javascript; charset=utf-8"),
          "/native-wild-west-finds.js": ("native-wild-west-finds.js", "text/javascript; charset=utf-8"),
          "/native-tumbleweed.js": ("native-tumbleweed.js", "text/javascript; charset=utf-8"),
          "/native-desert-tortoise.js": ("native-desert-tortoise.js", "text/javascript; charset=utf-8"),
          "/native-bird-feeder.js": ("native-bird-feeder.js", "text/javascript; charset=utf-8"),
          "/native-legacy-easter-tables.js": ("native-legacy-easter-tables.js", "text/javascript; charset=utf-8"),
          "/native-legacy-easter-basket.js": ("native-legacy-easter-basket.js", "text/javascript; charset=utf-8"),
          "/native-legacy-easter-egg.js": ("native-legacy-easter-egg.js", "text/javascript; charset=utf-8"),
          "/native-legacy-menorah.js": ("native-legacy-menorah.js", "text/javascript; charset=utf-8"),
          "/native-legacy-toy-load-info.js": ("native-legacy-toy-load-info.js", "text/javascript; charset=utf-8"),
          "/native-propeller-plane.js": ("native-propeller-plane.js", "text/javascript; charset=utf-8"),
          "/native-propeller-plane-motion.js": ("native-propeller-plane-motion.js", "text/javascript; charset=utf-8"),
          "/native-red-toy-car.js": ("native-red-toy-car.js", "text/javascript; charset=utf-8"),
          "/native-red-toy-car-goals.js": ("native-red-toy-car-goals.js", "text/javascript; charset=utf-8"),
          "/native-red-toy-car-update.js": ("native-red-toy-car-update.js", "text/javascript; charset=utf-8"),
          "/native-yellow-cat-dancer.js": ("native-yellow-cat-dancer.js", "text/javascript; charset=utf-8"),
          "/native-surprise.js": ("native-surprise.js", "text/javascript; charset=utf-8"),
          "/native-simple-clock.js": ("native-simple-clock.js", "text/javascript; charset=utf-8"),
          "/native-circus-resource-inventory.js": ("native-circus-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-sled-behavior.js": ("native-sled-behavior.js", "text/javascript; charset=utf-8"),
          "/native-pet-case-kick.js": ("native-pet-case-kick.js", "text/javascript; charset=utf-8"),
          "/native-sled-behavior-registration.js": ("native-sled-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/native-coal.js": ("native-coal.js", "text/javascript; charset=utf-8"),
          "/native-coal-bag.js": ("native-coal-bag.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-run-and-slide.js": ("native-snow-scene-run-and-slide.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-watch-snowman.js": ("native-snow-scene-watch-snowman.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-act-cold.js": ("native-snow-scene-act-cold.js", "text/javascript; charset=utf-8"),
          "/native-snow-sprite.js": ("native-snow-sprite.js", "text/javascript; charset=utf-8"),
          "/native-carrot-seed.js": ("native-carrot-seed.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-construction.js": ("native-snow-scene-construction.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-props.js": ("native-snow-scene-props.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-resources.js": ("native-snow-scene-resources.js", "text/javascript; charset=utf-8"),
          "/native-snow-scene-resource-inventory.js": ("native-snow-scene-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-south-seas-construction.js": ("native-south-seas-construction.js", "text/javascript; charset=utf-8"),
          "/native-south-seas-initialization.js": ("native-south-seas-initialization.js", "text/javascript; charset=utf-8"),
          "/native-south-seas-props.js": ("native-south-seas-props.js", "text/javascript; charset=utf-8"),
          "/native-south-seas-lifecycle.js": ("native-south-seas-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-south-seas-resources.js": ("native-south-seas-resources.js", "text/javascript; charset=utf-8"),
          "/native-south-seas-resource-inventory.js": ("native-south-seas-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-haunted-mansion-construction.js": ("native-haunted-mansion-construction.js", "text/javascript; charset=utf-8"),
          "/native-haunted-mansion-initialization.js": ("native-haunted-mansion-initialization.js", "text/javascript; charset=utf-8"),
          "/native-haunted-mansion-props.js": ("native-haunted-mansion-props.js", "text/javascript; charset=utf-8"),
          "/native-haunted-mansion-lifecycle.js": ("native-haunted-mansion-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-haunted-mansion-hourly-reference.js": ("native-haunted-mansion-hourly-reference.js", "text/javascript; charset=utf-8"),
          "/native-haunted-mansion-resources.js": ("native-haunted-mansion-resources.js", "text/javascript; charset=utf-8"),
          "/native-haunted-mansion-resource-inventory.js": ("native-haunted-mansion-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-sprite-bask.js": ("native-sprite-bask.js", "text/javascript; charset=utf-8"),
          "/native-sprite-shel.js": ("native-sprite-shel.js", "text/javascript; charset=utf-8"),
          "/native-general-options.js": ("native-general-options.js", "text/javascript; charset=utf-8"),
          "/native-about-dialogs.js": ("native-about-dialogs.js", "text/javascript; charset=utf-8"),
          "/native-birth-dialog.js": ("native-birth-dialog.js", "text/javascript; charset=utf-8"),
          "/native-birth-command.js": ("native-birth-command.js", "text/javascript; charset=utf-8"),
          "/native-happy-pet-certificate.js": ("native-happy-pet-certificate.js", "text/javascript; charset=utf-8"),
          "/native-independence-command.js": ("native-independence-command.js", "text/javascript; charset=utf-8"),
          "/native-independence-dialog.js": ("native-independence-dialog.js", "text/javascript; charset=utf-8"),
          "/native-petz-profile.js": ("native-petz-profile.js", "text/javascript; charset=utf-8"),
          "/native-photo-dialog.js": ("native-photo-dialog.js", "text/javascript; charset=utf-8"),
          "/native-postcard-dialog.js": ("native-postcard-dialog.js", "text/javascript; charset=utf-8"),
          "/native-open-dib.js": ("native-open-dib.js", "text/javascript; charset=utf-8"),
          "/native-petz-family-tree.js": ("native-petz-family-tree.js", "text/javascript; charset=utf-8"),
          "/native-screen-saver-options.js": ("native-screen-saver-options.js", "text/javascript; charset=utf-8"),
          "/browser-windows-shell-platform.js": ("browser-windows-shell-platform.js", "text/javascript; charset=utf-8"),
          "/native-personality-peer-departure.js": ("native-personality-peer-departure.js", "text/javascript; charset=utf-8"),
          "/native-relationship-identity-rows.js": ("native-relationship-identity-rows.js", "text/javascript; charset=utf-8"),
          "/native-plan-hairball.js": ("native-plan-hairball.js", "text/javascript; charset=utf-8"),
          "/native-goal-naughty-execution.js": ("native-goal-naughty-execution.js", "text/javascript; charset=utf-8"),
          "/native-goal-gravity-execution.js": ("native-goal-gravity-execution.js", "text/javascript; charset=utf-8"),
          "/native-goal-idle-with-pet.js": ("native-goal-idle-with-pet.js", "text/javascript; charset=utf-8"),
          "/native-goal-giving-gifts-together.js": ("native-goal-giving-gifts-together.js", "text/javascript; charset=utf-8"),
          "/native-goal-hairball.js": ("native-goal-hairball.js", "text/javascript; charset=utf-8"),
          "/native-goal-paired-actions.js": ("native-goal-paired-actions.js", "text/javascript; charset=utf-8"),
          "/native-goal-deal-with-enemy.js": ("native-goal-deal-with-enemy.js", "text/javascript; charset=utf-8"),
          "/native-goal-adult-and-child-together.js": ("native-goal-adult-and-child-together.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-malto-script.js": ("native-pet-state-malto-script.js", "text/javascript; charset=utf-8"),
          "/native-plan-naughty-metascript.js": ("native-plan-naughty-metascript.js", "text/javascript; charset=utf-8"),
          "/native-plan-naughty-make-a-mess.js": ("native-plan-naughty-make-a-mess.js", "text/javascript; charset=utf-8"),
          "/native-pet-state8.js": ("native-pet-state8.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-trip-and-skid.js": ("native-pet-state-trip-and-skid.js", "text/javascript; charset=utf-8"),
          "/native-cursor-move.js": ("native-cursor-move.js", "text/javascript; charset=utf-8"),
          "/native-plan-cursor-affection.js": ("native-plan-cursor-affection.js", "text/javascript; charset=utf-8"),
          "/native-plan-want-attention.js": ("native-plan-want-attention.js", "text/javascript; charset=utf-8"),
          "/native-pet-sleep-after-petting.js": ("native-pet-sleep-after-petting.js", "text/javascript; charset=utf-8"),
          "/native-pet-i-love-you-mom.js": ("native-pet-i-love-you-mom.js", "text/javascript; charset=utf-8"),
          "/native-plan-bat-eyes.js": ("native-plan-bat-eyes.js", "text/javascript; charset=utf-8"),
          "/native-plan-emotional.js": ("native-plan-emotional.js", "text/javascript; charset=utf-8"),
          "/native-plan-lonely.js": ("native-plan-lonely.js", "text/javascript; charset=utf-8"),
          "/native-plan-investigate-sprite.js": ("native-plan-investigate-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-go-to-sprite.js": ("native-plan-go-to-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-stalk-attack-sprite.js": ("native-plan-stalk-attack-sprite.js", "text/javascript; charset=utf-8"),
          "/native-pet-locomote-to-sprite.js": ("native-pet-locomote-to-sprite.js", "text/javascript; charset=utf-8"),
          "/native-pet-territory.js": ("native-pet-territory.js", "text/javascript; charset=utf-8"),
          "/native-shell-translation.js": ("native-shell-translation.js", "text/javascript; charset=utf-8"),
          "/native-application-command-line.js": ("native-application-command-line.js", "text/javascript; charset=utf-8"),
          "/native-application-interface-construction.js": ("native-application-interface-construction.js", "text/javascript; charset=utf-8"),
          "/browser-application-ui-bitmap-platform.js": ("browser-application-ui-bitmap-platform.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-bounce-dock.js": ("native-pet-state-bounce-dock.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-look-around-at-toys.js": ("native-pet-state-look-around-at-toys.js", "text/javascript; charset=utf-8"),
          "/native-application-splash.js": ("native-application-splash.js", "text/javascript; charset=utf-8"),
          "/native-application-splash-bitmap.js": ("native-application-splash-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-application-splash-resources.js": ("native-application-splash-resources.js", "text/javascript; charset=utf-8"),
          "/native-application-splash-dialog.js": ("native-application-splash-dialog.js", "text/javascript; charset=utf-8"),
          "/native-pet-look-random.js": ("native-pet-look-random.js", "text/javascript; charset=utf-8"),
          "/native-script-sprite-clone.js": ("native-script-sprite-clone.js", "text/javascript; charset=utf-8"),
          "/native-application-scalar-options.js": ("native-application-scalar-options.js", "text/javascript; charset=utf-8"),
          "/native-application-splash-crt.js": ("native-application-splash-crt.js", "text/javascript; charset=utf-8"),
          "/browser-application-splash-dialog-platform.js": ("browser-application-splash-dialog-platform.js", "text/javascript; charset=utf-8"),
          "/native-alpo-physics.js": ("native-alpo-physics.js", "text/javascript; charset=utf-8"),
          "/native-alpo-physics-motion.js": ("native-alpo-physics-motion.js", "text/javascript; charset=utf-8"),
          "/native-alpo-physics-area.js": ("native-alpo-physics-area.js", "text/javascript; charset=utf-8"),
          "/native-area-world-boundary.js": ("native-area-world-boundary.js", "text/javascript; charset=utf-8"),
          "/native-plan-sharpen-claws.js": ("native-plan-sharpen-claws.js", "text/javascript; charset=utf-8"),
          "/native-pet-locomote-point-query.js": ("native-pet-locomote-point-query.js", "text/javascript; charset=utf-8"),
          "/native-pet-pickup-attachment.js": ("native-pet-pickup-attachment.js", "text/javascript; charset=utf-8"),
          "/native-plan-be-on-ledge.js": ("native-plan-be-on-ledge.js", "text/javascript; charset=utf-8"),
          "/native-mouse-sprite-construction.js": ("native-mouse-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/native-application-world-initialization.js": ("native-application-world-initialization.js", "text/javascript; charset=utf-8"),
          "/native-pet-ledge-actions.js": ("native-pet-ledge-actions.js", "text/javascript; charset=utf-8"),
          "/native-script-attachment-core.js": ("native-script-attachment-core.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-turn.js": ("native-pet-state-turn.js", "text/javascript; charset=utf-8"),
          "/native-mouse-sprite-traits.js": ("native-mouse-sprite-traits.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-ledge-entry.js": ("native-pet-state-ledge-entry.js", "text/javascript; charset=utf-8"),
          "/native-mouse-state-machine.js": ("native-mouse-state-machine.js", "text/javascript; charset=utf-8"),
          "/native-mouse-sprite-initialization.js": ("native-mouse-sprite-initialization.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-ledge-jump.js": ("native-pet-state-ledge-jump.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-wall-jump.js": ("native-pet-state-wall-jump.js", "text/javascript; charset=utf-8"),
          "/native-mouse-resources.js": ("native-mouse-resources.js", "text/javascript; charset=utf-8"),
          "/native-mouse-resource-inventory.js": ("native-mouse-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-mouse-state-name-inventory.js": ("native-mouse-state-name-inventory.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-on-ledge.js": ("native-pet-state-on-ledge.js", "text/javascript; charset=utf-8"),
          "/native-pet-ledge-fall-point.js": ("native-pet-ledge-fall-point.js", "text/javascript; charset=utf-8"),
          "/native-application-resource-platform.js": ("native-application-resource-platform.js", "text/javascript; charset=utf-8"),
          "/browser-application-client-input.js": ("browser-application-client-input.js", "text/javascript; charset=utf-8"),
          "/native-application-area-messages.js": ("native-application-area-messages.js", "text/javascript; charset=utf-8"),
          "/native-goto-icon-resources.js": ("native-goto-icon-resources.js", "text/javascript; charset=utf-8"),
          "/native-goto-icon-resource-inventory.js": ("native-goto-icon-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/browser-device-platform.js": ("browser-device-platform.js", "text/javascript; charset=utf-8"),
          "/browser-storage-filename.js": ("browser-storage-filename.js", "text/javascript; charset=utf-8"),
          "/browser-native-pet-storage.js": ("browser-native-pet-storage.js", "text/javascript; charset=utf-8"),
          "/browser-native-pet-persistence.js": ("browser-native-pet-persistence.js", "text/javascript; charset=utf-8"),
          "/browser-native-save-pets.js": ("browser-native-save-pets.js", "text/javascript; charset=utf-8"),
          "/browser-active-pet-save.js": ("browser-active-pet-save.js", "text/javascript; charset=utf-8"),
          "/browser-pet-autosave.js": ("browser-pet-autosave.js", "text/javascript; charset=utf-8"),
          "/browser-language-settings.js": ("browser-language-settings.js", "text/javascript; charset=utf-8"),
          "/browser-keybind-settings.js": ("browser-keybind-settings.js", "text/javascript; charset=utf-8"),
          "/browser-photo-format-settings.js": ("browser-photo-format-settings.js", "text/javascript; charset=utf-8"),
          "/browser-photo-encoding.js": ("browser-photo-encoding.js", "text/javascript; charset=utf-8"),
          "/browser-pet-autosave-settings.js": ("browser-pet-autosave-settings.js", "text/javascript; charset=utf-8"),
          "/browser-native-playscene-storage.js": ("browser-native-playscene-storage.js", "text/javascript; charset=utf-8"),
          "/browser-native-photo-storage.js": ("browser-native-photo-storage.js", "text/javascript; charset=utf-8"),
          "/browser-native-upload-storage.js": ("browser-native-upload-storage.js", "text/javascript; charset=utf-8"),
          "/browser-player-backup.js": ("browser-player-backup.js", "text/javascript; charset=utf-8"),
          "/browser-native-save-boundary.js": ("browser-native-save-boundary.js", "text/javascript; charset=utf-8"),
          "/browser-native-application.js": ("browser-native-application.js", "text/javascript; charset=utf-8"),
          "/native-application-loader.js": ("native-application-loader.js", "text/javascript; charset=utf-8"),
          "/native-application-jxl.js": ("native-application-jxl.js", "text/javascript; charset=utf-8"),
          "/native-asset-store.js": ("native-asset-store.js", "text/javascript; charset=utf-8"),
          "/native-application-activation.js": ("native-application-activation.js", "text/javascript; charset=utf-8"),
          "/browser-application-input-platform.js": ("browser-application-input-platform.js", "text/javascript; charset=utf-8"),
          "/native-shell-progress.js": ("native-shell-progress.js", "text/javascript; charset=utf-8"),
          "/native-script-frame-count.js": ("native-script-frame-count.js", "text/javascript; charset=utf-8"),
          "/native-application-math-initialization.js": ("native-application-math-initialization.js", "text/javascript; charset=utf-8"),
          "/native-application-graphics-initialization.js": ("native-application-graphics-initialization.js", "text/javascript; charset=utf-8"),
          "/native-application-codec-check.js": ("native-application-codec-check.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-pickup.js": ("native-pet-state-pickup.js", "text/javascript; charset=utf-8"),
          "/native-application-startup-options.js": ("native-application-startup-options.js", "text/javascript; charset=utf-8"),
          "/native-application-initialization.js": ("native-application-initialization.js", "text/javascript; charset=utf-8"),
          "/native-application-main-window.js": ("native-application-main-window.js", "text/javascript; charset=utf-8"),
          "/native-application-ui-resources.js": ("native-application-ui-resources.js", "text/javascript; charset=utf-8"),
          "/native-import-any-petz.js": ("native-import-any-petz.js", "text/javascript; charset=utf-8"),
          "/native-import-legacy-petz.js": ("native-import-legacy-petz.js", "text/javascript; charset=utf-8"),
          "/native-import-skin.js": ("native-import-skin.js", "text/javascript; charset=utf-8"),
          "/native-shell-launch-commands.js": ("native-shell-launch-commands.js", "text/javascript; charset=utf-8"),
          "/browser-open-file-picker.js": ("browser-open-file-picker.js", "text/javascript; charset=utf-8"),
          "/browser-mod-backup-lock.js": ("browser-mod-backup-lock.js", "text/javascript; charset=utf-8"),
          "/browser-mod-boot.js": ("browser-mod-boot.js", "text/javascript; charset=utf-8"),
          "/browser-mod-catalog.js": ("browser-mod-catalog.js", "text/javascript; charset=utf-8"),
          "/browser-mod-content-types.js": ("browser-mod-content-types.js", "text/javascript; charset=utf-8"),
          "/browser-mod-manifest-schema.js": ("browser-mod-manifest-schema.js", "text/javascript; charset=utf-8"),
          "/browser-mod-music-profile.js": ("browser-mod-music-profile.js", "text/javascript; charset=utf-8"),
          "/browser-mod-music-storage.js": ("browser-mod-music-storage.js", "text/javascript; charset=utf-8"),
          "/browser-mod-saved-references.js": ("browser-mod-saved-references.js", "text/javascript; charset=utf-8"),
          "/browser-mod-archive-client.js": ("browser-mod-archive-client.js", "text/javascript; charset=utf-8"),
          "/browser-mod-archive-worker.js": ("browser-mod-archive-worker.js", "text/javascript; charset=utf-8"),
          "/browser-mod-engine.js": ("browser-mod-engine.js", "text/javascript; charset=utf-8"),
          "/browser-mod-pack.js": ("browser-mod-pack.js", "text/javascript; charset=utf-8"),
          "/browser-mod-resolver.js": ("browser-mod-resolver.js", "text/javascript; charset=utf-8"),
          "/browser-mod-runtime.js": ("browser-mod-runtime.js", "text/javascript; charset=utf-8"),
          "/browser-mod-service.js": ("browser-mod-service.js", "text/javascript; charset=utf-8"),
          "/browser-mod-store.js": ("browser-mod-store.js", "text/javascript; charset=utf-8"),
          "/browser-mods-panel.js": ("browser-mods-panel.js", "text/javascript; charset=utf-8"),
          "/browser-local-files-types.js": ("browser-local-files-types.js", "text/javascript; charset=utf-8"),
          "/browser-local-files-store.js": ("browser-local-files-store.js", "text/javascript; charset=utf-8"),
          "/browser-local-files-runtime.js": ("browser-local-files-runtime.js", "text/javascript; charset=utf-8"),
          "/browser-local-files-panel.js": ("browser-local-files-panel.js", "text/javascript; charset=utf-8"),
          "/browser-local-pet-files.js": ("browser-local-pet-files.js", "text/javascript; charset=utf-8"),
          "/browser-local-pet-upload.js": ("browser-local-pet-upload.js", "text/javascript; charset=utf-8"),
          "/browser-local-files-pets.js": ("browser-local-files-pets.js", "text/javascript; charset=utf-8"),
          "/native-content-switch.js": ("native-content-switch.js", "text/javascript; charset=utf-8"),
          "/browser-playscene-file.js": ("browser-playscene-file.js", "text/javascript; charset=utf-8"),
          "/native-playscene-files.js": ("native-playscene-files.js", "text/javascript; charset=utf-8"),
          "/custom-breed-file.js": ("custom-breed-file.js", "text/javascript; charset=utf-8"),
          "/native-breed-code-evidence.js": ("native-breed-code-evidence.js", "text/javascript; charset=utf-8"),
          "/browser-custom-breed-store.js": ("browser-custom-breed-store.js", "text/javascript; charset=utf-8"),
          "/native-custom-breeds.js": ("native-custom-breeds.js", "text/javascript; charset=utf-8"),
          "/native-pet-palettes.js": ("native-pet-palettes.js", "text/javascript; charset=utf-8"),
          "/native-application-hidden-window.js": ("native-application-hidden-window.js", "text/javascript; charset=utf-8"),
          "/native-application-icon-resources.js": ("native-application-icon-resources.js", "text/javascript; charset=utf-8"),
          "/native-application-window-procedure.js": ("native-application-window-procedure.js", "text/javascript; charset=utf-8"),
          "/native-application-messages.js": ("native-application-messages.js", "text/javascript; charset=utf-8"),
          "/native-pet-pickup-approach.js": ("native-pet-pickup-approach.js", "text/javascript; charset=utf-8"),
          "/browser-application-menu-platform.js": ("browser-application-menu-platform.js", "text/javascript; charset=utf-8"),
          "/browser-application-window-platform.js": ("browser-application-window-platform.js", "text/javascript; charset=utf-8"),
          "/native-alpo-grabbed.js": ("native-alpo-grabbed.js", "text/javascript; charset=utf-8"),
          "/native-error-message.js": ("native-error-message.js", "text/javascript; charset=utf-8"),
          "/browser-native-error-dialog.js": ("browser-native-error-dialog.js", "text/javascript; charset=utf-8"),
          "/native-footprint.js": ("native-footprint.js", "text/javascript; charset=utf-8"),
          "/native-sprite-hole.js": ("native-sprite-hole.js", "text/javascript; charset=utf-8"),
          "/native-sprite-bowl.js": ("native-sprite-bowl.js", "text/javascript; charset=utf-8"),
          "/native-sprite-treat-box.js": ("native-sprite-treat-box.js", "text/javascript; charset=utf-8"),
          "/native-sprite-food.js": ("native-sprite-food.js", "text/javascript; charset=utf-8"),
          "/native-sprite-spray.js": ("native-sprite-spray.js", "text/javascript; charset=utf-8"),
          "/native-sprite-seed.js": ("native-sprite-seed.js", "text/javascript; charset=utf-8"),
          "/native-sprite-watering-can.js": ("native-sprite-watering-can.js", "text/javascript; charset=utf-8"),
          "/native-sprite-flowers.js": ("native-sprite-flowers.js", "text/javascript; charset=utf-8"),
          "/native-sprite-hotc.js": ("native-sprite-hotc.js", "text/javascript; charset=utf-8"),
          "/native-sprite-dirt.js": ("native-sprite-dirt.js", "text/javascript; charset=utf-8"),
          "/native-download-area-footstep.js": ("native-download-area-footstep.js", "text/javascript; charset=utf-8"),
          "/native-application-case-messages.js": ("native-application-case-messages.js", "text/javascript; charset=utf-8"),
          "/native-runaway-pet-command.js": ("native-runaway-pet-command.js", "text/javascript; charset=utf-8"),
          "/native-adopted-file-move.js": ("native-adopted-file-move.js", "text/javascript; charset=utf-8"),
          "/native-sound-pause.js": ("native-sound-pause.js", "text/javascript; charset=utf-8"),
          "/browser-cursor-platform.js": ("browser-cursor-platform.js", "text/javascript; charset=utf-8"),
          "/browser-cursor-pull.js": ("browser-cursor-pull.js", "text/javascript; charset=utf-8"),
          "/native-alpo-drop-targets.js": ("native-alpo-drop-targets.js", "text/javascript; charset=utf-8"),
          "/native-application-commands.js": ("native-application-commands.js", "text/javascript; charset=utf-8"),
          "/native-application-popup.js": ("native-application-popup.js", "text/javascript; charset=utf-8"),
          "/native-application-close.js": ("native-application-close.js", "text/javascript; charset=utf-8"),
          "/native-adoption-pet-insertion.js": ("native-adoption-pet-insertion.js", "text/javascript; charset=utf-8"),
          "/native-adoption-pet-menu.js": ("native-adoption-pet-menu.js", "text/javascript; charset=utf-8"),
          "/native-adoption-adopt-now.js": ("native-adoption-adopt-now.js", "text/javascript; charset=utf-8"),
          "/native-adoption-dialogs.js": ("native-adoption-dialogs.js", "text/javascript; charset=utf-8"),
          "/native-warning-message.js": ("native-warning-message.js", "text/javascript; charset=utf-8"),
          "/browser-adoption-dialog-gdi.js": ("browser-adoption-dialog-gdi.js", "text/javascript; charset=utf-8"),
          "/native-adopted-pets-directory-update.js": ("native-adopted-pets-directory-update.js", "text/javascript; charset=utf-8"),
          "/native-adoption-saved-pets.js": ("native-adoption-saved-pets.js", "text/javascript; charset=utf-8"),
          "/native-clothing-module-platform.js": ("native-clothing-module-platform.js", "text/javascript; charset=utf-8"),
          "/native-adoption-background-destruction.js": ("native-adoption-background-destruction.js", "text/javascript; charset=utf-8"),
          "/native-case-destruction.js": ("native-case-destruction.js", "text/javascript; charset=utf-8"),
          "/native-mouse-sprite-destruction.js": ("native-mouse-sprite-destruction.js", "text/javascript; charset=utf-8"),
          "/native-editor-area-destruction.js": ("native-editor-area-destruction.js", "text/javascript; charset=utf-8"),
          "/native-adoption-sprite-destruction.js": ("native-adoption-sprite-destruction.js", "text/javascript; charset=utf-8"),
          "/native-breed-deletion.js": ("native-breed-deletion.js", "text/javascript; charset=utf-8"),
          "/native-ledge-destruction.js": ("native-ledge-destruction.js", "text/javascript; charset=utf-8"),
          "/native-adoption-toy-destruction.js": ("native-adoption-toy-destruction.js", "text/javascript; charset=utf-8"),
          "/native-family-room-toy-destruction.js": ("native-family-room-toy-destruction.js", "text/javascript; charset=utf-8"),
          "/native-actor-deletion.js": ("native-actor-deletion.js", "text/javascript; charset=utf-8"),
          "/native-application-cleanup.js": ("native-application-cleanup.js", "text/javascript; charset=utf-8"),
          "/native-area-vector-retirement.js": ("native-area-vector-retirement.js", "text/javascript; charset=utf-8"),
          "/native-area-head-deletion.js": ("native-area-head-deletion.js", "text/javascript; charset=utf-8"),
          "/native-world-controller-destruction.js": ("native-world-controller-destruction.js", "text/javascript; charset=utf-8"),
          "/native-shell-media-retirement.js": ("native-shell-media-retirement.js", "text/javascript; charset=utf-8"),
          "/native-application-scene-retirement.js": ("native-application-scene-retirement.js", "text/javascript; charset=utf-8"),
          "/native-application-settings-save.js": ("native-application-settings-save.js", "text/javascript; charset=utf-8"),
          "/native-application-graphics-destruction.js": ("native-application-graphics-destruction.js", "text/javascript; charset=utf-8"),
          "/native-pet-history-snapshot.js": ("native-pet-history-snapshot.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-preparation.js": ("native-pet-save-preparation.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-all.js": ("native-pet-save-all.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-application-persistence-fixture.js": ("../tests/petz/native-application-persistence-fixture.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-two-pet-persistence-fixture.js": ("../tests/petz/native-two-pet-persistence-fixture.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-save-pets-case-fixture.js": ("../tests/petz/native-save-pets-case-fixture.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-peer-relationship-diff.js": ("../tests/petz/native-peer-relationship-diff.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-two-pet-relationships.js": ("../tests/petz/native-two-pet-relationships.js", "text/javascript; charset=utf-8"),
          "/tests/petz/browser-interaction-persistence-fixture.js": ("../tests/petz/browser-interaction-persistence-fixture.js", "text/javascript; charset=utf-8"),
          "/browser-native-popup-platform.js": ("browser-native-popup-platform.js", "text/javascript; charset=utf-8"),
          "/browser-native-popup-look.js": ("browser-native-popup-look.js", "text/javascript; charset=utf-8"),
          "/browser-case-search.js": ("browser-case-search.js", "text/javascript; charset=utf-8"),
          "/browser-clothes-closet-filter.js": ("browser-clothes-closet-filter.js", "text/javascript; charset=utf-8"),
          "/browser-rehoming.js": ("browser-rehoming.js", "text/javascript; charset=utf-8"),
          "/browser-rehoming-pet-file.js": ("browser-rehoming-pet-file.js", "text/javascript; charset=utf-8"),
          "/browser-rehoming-name-filter.js": ("browser-rehoming-name-filter.js", "text/javascript; charset=utf-8"),
          "/native-adoption-rehome.js": ("native-adoption-rehome.js", "text/javascript; charset=utf-8"),
          "/browser-vase-send.js": ("browser-vase-send.js", "text/javascript; charset=utf-8"),
          "/native-vase-send.js": ("native-vase-send.js", "text/javascript; charset=utf-8"),
          "/browser-uuid-platform.js": ("browser-uuid-platform.js", "text/javascript; charset=utf-8"),
          "/native-world-cursor.js": ("native-world-cursor.js", "text/javascript; charset=utf-8"),
          "/native-world-scene-changes.js": ("native-world-scene-changes.js", "text/javascript; charset=utf-8"),
          "/native-world-scene-order.js": ("native-world-scene-order.js", "text/javascript; charset=utf-8"),
          "/native-area-media-state.js": ("native-area-media-state.js", "text/javascript; charset=utf-8"),
          "/native-world-frame-output.js": ("native-world-frame-output.js", "text/javascript; charset=utf-8"),
          "/native-surface-brightness.js": ("native-surface-brightness.js", "text/javascript; charset=utf-8"),
          "/native-world-frame-publication.js": ("native-world-frame-publication.js", "text/javascript; charset=utf-8"),
          "/native-world-frame-drawing.js": ("native-world-frame-drawing.js", "text/javascript; charset=utf-8"),
          "/native-world-frame-actor-drawing.js": ("native-world-frame-actor-drawing.js", "text/javascript; charset=utf-8"),
          "/native-ballz-bitmap-rendering.js": ("native-ballz-bitmap-rendering.js", "text/javascript; charset=utf-8"),
          "/native-pet-picture.js": ("native-pet-picture.js", "text/javascript; charset=utf-8"),
          "/native-surface-dib-export.js": ("native-surface-dib-export.js", "text/javascript; charset=utf-8"),
          "/native-surface-blit.js": ("native-surface-blit.js", "text/javascript; charset=utf-8"),
          "/native-surface-platform.js": ("native-surface-platform.js", "text/javascript; charset=utf-8"),
          "/native-surface-virtuals.js": ("native-surface-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-surface-fill.js": ("native-surface-fill.js", "text/javascript; charset=utf-8"),
          "/native-surface-circle.js": ("native-surface-circle.js", "text/javascript; charset=utf-8"),
          "/native-filled-circle.js": ("native-filled-circle.js", "text/javascript; charset=utf-8"),
          "/native-circle-texture.js": ("native-circle-texture.js", "text/javascript; charset=utf-8"),
          "/native-highlight-circle.js": ("native-highlight-circle.js", "text/javascript; charset=utf-8"),
          "/native-thin-circle.js": ("native-thin-circle.js", "text/javascript; charset=utf-8"),
          "/native-thick-circle.js": ("native-thick-circle.js", "text/javascript; charset=utf-8"),
          "/native-clipped-circle.js": ("native-clipped-circle.js", "text/javascript; charset=utf-8"),
          "/native-rotated-circle.js": ("native-rotated-circle.js", "text/javascript; charset=utf-8"),
          "/native-ballz-iris.js": ("native-ballz-iris.js", "text/javascript; charset=utf-8"),
          "/native-ballz-whiskers.js": ("native-ballz-whiskers.js", "text/javascript; charset=utf-8"),
          "/browser-message-platform.js": ("browser-message-platform.js", "text/javascript; charset=utf-8"),
          "/browser-native-runtime-loop.js": ("browser-native-runtime-loop.js", "text/javascript; charset=utf-8"),
          "/native-social-candidate-query.js": ("native-social-candidate-query.js", "text/javascript; charset=utf-8"),
          "/browser-palette-platform.js": ("browser-palette-platform.js", "text/javascript; charset=utf-8"),
          "/native-adoption-area-lifecycle.js": ("native-adoption-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-adoption-area-sprites.js": ("native-adoption-area-sprites.js", "text/javascript; charset=utf-8"),
          "/native-adoption-background-construction.js": ("native-adoption-background-construction.js", "text/javascript; charset=utf-8"),
          "/native-adoption-background-initialization.js": ("native-adoption-background-initialization.js", "text/javascript; charset=utf-8"),
          "/native-adoption-thumbnail-bitmap.js": ("native-adoption-thumbnail-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-adoption-thumbnails.js": ("native-adoption-thumbnails.js", "text/javascript; charset=utf-8"),
          "/native-alpo-destruction.js": ("native-alpo-destruction.js", "text/javascript; charset=utf-8"),
          "/native-world-admission.js": ("native-world-admission.js", "text/javascript; charset=utf-8"),
          "/native-world-admission-realization.js": ("native-world-admission-realization.js", "text/javascript; charset=utf-8"),
          "/native-script-sprite-selection.js": ("native-script-sprite-selection.js", "text/javascript; charset=utf-8"),
          "/native-world-backdrop.js": ("native-world-backdrop.js", "text/javascript; charset=utf-8"),
          "/native-surface-destruction.js": ("native-surface-destruction.js", "text/javascript; charset=utf-8"),
          "/native-pet-area-exit.js": ("native-pet-area-exit.js", "text/javascript; charset=utf-8"),
          "/native-area-animation.js": ("native-area-animation.js", "text/javascript; charset=utf-8"),
          "/native-pet-locomotion-virtuals.js": ("native-pet-locomotion-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-locomotion.js": ("native-pet-state-locomotion.js", "text/javascript; charset=utf-8"),
          "/native-scene-graphics-removal.js": ("native-scene-graphics-removal.js", "text/javascript; charset=utf-8"),
          "/browser-system-time.js": ("browser-system-time.js", "text/javascript; charset=utf-8"),
          "/native-option-storage.js": ("native-option-storage.js", "text/javascript; charset=utf-8"),
          "/native-area-weather.js": ("native-area-weather.js", "text/javascript; charset=utf-8"),
          "/native-weather-destruction.js": ("native-weather-destruction.js", "text/javascript; charset=utf-8"),
          "/native-goal-cursor-affection-execution.js": ("native-goal-cursor-affection-execution.js", "text/javascript; charset=utf-8"),
          "/native-goal-emotional-execution.js": ("native-goal-emotional-execution.js", "text/javascript; charset=utf-8"),
          "/native-goal-bat-eyes-execution.js": ("native-goal-bat-eyes-execution.js", "text/javascript; charset=utf-8"),
          "/native-pet-opposite-corner.js": ("native-pet-opposite-corner.js", "text/javascript; charset=utf-8"),
          "/native-goal-play-sprite-execution.js": ("native-goal-play-sprite-execution.js", "text/javascript; charset=utf-8"),
          "/native-goal-tug-execution.js": ("native-goal-tug-execution.js", "text/javascript; charset=utf-8"),
          "/native-plan-social-approach.js": ("native-plan-social-approach.js", "text/javascript; charset=utf-8"),
          "/native-plan-bounce-off-shelf.js": ("native-plan-bounce-off-shelf.js", "text/javascript; charset=utf-8"),
          "/native-plan-snub-sprite.js": ("native-plan-snub-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-lure-mouse.js": ("native-plan-lure-mouse.js", "text/javascript; charset=utf-8"),
          "/native-pet-lure-mouse.js": ("native-pet-lure-mouse.js", "text/javascript; charset=utf-8"),
          "/native-plan-put-to-bed.js": ("native-plan-put-to-bed.js", "text/javascript; charset=utf-8"),
          "/native-plan-tug-on-sprite.js": ("native-plan-tug-on-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-run-away-from-sprite.js": ("native-plan-run-away-from-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-sprayed.js": ("native-plan-sprayed.js", "text/javascript; charset=utf-8"),
          "/native-plan-watch-clouds.js": ("native-plan-watch-clouds.js", "text/javascript; charset=utf-8"),
          "/native-plan-suckle-sprite.js": ("native-plan-suckle-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-roll-on-ground.js": ("native-plan-roll-on-ground.js", "text/javascript; charset=utf-8"),
          "/native-plan-fierce-infant.js": ("native-plan-fierce-infant.js", "text/javascript; charset=utf-8"),
          "/native-plan-chew-on-sprite.js": ("native-plan-chew-on-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-batch-j.js": ("native-plan-batch-j.js", "text/javascript; charset=utf-8"),
          "/native-pet-hoard-target.js": ("native-pet-hoard-target.js", "text/javascript; charset=utf-8"),
          "/native-plan-go-to-open-fullscreen-area.js": ("native-plan-go-to-open-fullscreen-area.js", "text/javascript; charset=utf-8"),
          "/native-plan-defend-toy.js": ("native-plan-defend-toy.js", "text/javascript; charset=utf-8"),
          "/native-plan-scare-pet.js": ("native-plan-scare-pet.js", "text/javascript; charset=utf-8"),
          "/native-plan-mount-sprite.js": ("native-plan-mount-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-play-fetch.js": ("native-plan-play-fetch.js", "text/javascript; charset=utf-8"),
          "/native-plan-trick-pre-wait.js": ("native-plan-trick-pre-wait.js", "text/javascript; charset=utf-8"),
          "/native-plan-trick-perform.js": ("native-plan-trick-perform.js", "text/javascript; charset=utf-8"),
          "/native-plan-trick-sprite.js": ("native-plan-trick-sprite.js", "text/javascript; charset=utf-8"),
          "/native-pet-tricks.js": ("native-pet-tricks.js", "text/javascript; charset=utf-8"),
          "/native-pet-state38.js": ("native-pet-state38.js", "text/javascript; charset=utf-8"),
          "/native-plan-nurse.js": ("native-plan-nurse.js", "text/javascript; charset=utf-8"),
          "/native-plan-ride-on-sprite.js": ("native-plan-ride-on-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-act-neglected.js": ("native-plan-act-neglected.js", "text/javascript; charset=utf-8"),
          "/native-plan-bring-toy-in-shame.js": ("native-plan-bring-toy-in-shame.js", "text/javascript; charset=utf-8"),
          "/native-plan-comfort-pet.js": ("native-plan-comfort-pet.js", "text/javascript; charset=utf-8"),
          "/native-plan-jump-through-hoop.js": ("native-plan-jump-through-hoop.js", "text/javascript; charset=utf-8"),
          "/native-plan-mothering.js": ("native-plan-mothering.js", "text/javascript; charset=utf-8"),
          "/native-plan-carry-pet.js": ("native-plan-carry-pet.js", "text/javascript; charset=utf-8"),
          "/native-plan-dig.js": ("native-plan-dig.js", "text/javascript; charset=utf-8"),
          "/native-plan-newborn-crawl.js": ("native-plan-newborn-crawl.js", "text/javascript; charset=utf-8"),
          "/native-plan-nip-at-pet.js": ("native-plan-nip-at-pet.js", "text/javascript; charset=utf-8"),
          "/native-plan-spray-sprite.js": ("native-plan-spray-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-switch-sprite.js": ("native-plan-switch-sprite.js", "text/javascript; charset=utf-8"),
          "/native-pet-dig-target.js": ("native-pet-dig-target.js", "text/javascript; charset=utf-8"),
          "/native-plan-chase-sprite.js": ("native-plan-chase-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-eat-drink-from-bowl.js": ("native-plan-eat-drink-from-bowl.js", "text/javascript; charset=utf-8"),
          "/native-plan-insanity.js": ("native-plan-insanity.js", "text/javascript; charset=utf-8"),
          "/native-plan-toss-sprite-with-pet.js": ("native-plan-toss-sprite-with-pet.js", "text/javascript; charset=utf-8"),
          "/native-plan-painted.js": ("native-plan-painted.js", "text/javascript; charset=utf-8"),
          "/native-plan-sniff-sprite.js": ("native-plan-sniff-sprite.js", "text/javascript; charset=utf-8"),
          "/native-plan-sun-yourself.js": ("native-plan-sun-yourself.js", "text/javascript; charset=utf-8"),
          "/native-plan-climb-wall.js": ("native-plan-climb-wall.js", "text/javascript; charset=utf-8"),
          "/native-plan-run-around.js": ("native-plan-run-around.js", "text/javascript; charset=utf-8"),
          "/native-pet-state11-actions.js": ("native-pet-state11-actions.js", "text/javascript; charset=utf-8"),
          "/native-pet-state11.js": ("native-pet-state11.js", "text/javascript; charset=utf-8"),
          "/native-mouse-update.js": ("native-mouse-update.js", "text/javascript; charset=utf-8"),
          "/native-mouse-input.js": ("native-mouse-input.js", "text/javascript; charset=utf-8"),
          "/native-mouse-area-exit.js": ("native-mouse-area-exit.js", "text/javascript; charset=utf-8"),
          "/native-cat-mouse-food.js": ("native-cat-mouse-food.js", "text/javascript; charset=utf-8"),
          "/native-pet-emotion-behavior.js": ("native-pet-emotion-behavior.js", "text/javascript; charset=utf-8"),
          "/native-case-pet-admission.js": ("native-case-pet-admission.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-enter-door.js": ("native-pet-state-enter-door.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-exit-door.js": ("native-pet-state-exit-door.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-inactive.js": ("native-pet-state-inactive.js", "text/javascript; charset=utf-8"),
          "/native-weather-sprite-construction.js": ("native-weather-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/native-weather-sprite-initialization.js": ("native-weather-sprite-initialization.js", "text/javascript; charset=utf-8"),
          "/native-weather-particles.js": ("native-weather-particles.js", "text/javascript; charset=utf-8"),
          "/native-pet-locomotion-adjustment.js": ("native-pet-locomotion-adjustment.js", "text/javascript; charset=utf-8"),
          "/native-pet-action-mapping.js": ("native-pet-action-mapping.js", "text/javascript; charset=utf-8"),
          "/native-breed-vocal-actions.js": ("native-breed-vocal-actions.js", "text/javascript; charset=utf-8"),
          "/native-breed-friendly-expression.js": ("native-breed-friendly-expression.js", "text/javascript; charset=utf-8"),
          "/native-sprite-pixel-encoding.js": ("native-sprite-pixel-encoding.js", "text/javascript; charset=utf-8"),
          "/browser-readonly-file-platform.js": ("browser-readonly-file-platform.js", "text/javascript; charset=utf-8"),
          "/browser-window-platform.js": ("browser-window-platform.js", "text/javascript; charset=utf-8"),
          "/native-pet-locomotion-case.js": ("native-pet-locomotion-case.js", "text/javascript; charset=utf-8"),
          "/native-host-children-query.js": ("native-host-children-query.js", "text/javascript; charset=utf-8"),
          "/native-pet-candidate-query.js": ("native-pet-candidate-query.js", "text/javascript; charset=utf-8"),
          "/native-pet-social-objects.js": ("native-pet-social-objects.js", "text/javascript; charset=utf-8"),
          "/native-hart-construction.js": ("native-hart-construction.js", "text/javascript; charset=utf-8"),
          "/native-hart-drawing.js": ("native-hart-drawing.js", "text/javascript; charset=utf-8"),
          "/native-hart-update.js": ("native-hart-update.js", "text/javascript; charset=utf-8"),
          "/native-area-lookup.js": ("native-area-lookup.js", "text/javascript; charset=utf-8"),
          "/native-area-saved-pets.js": ("native-area-saved-pets.js", "text/javascript; charset=utf-8"),
          "/native-case-saved-pets.js": ("native-case-saved-pets.js", "text/javascript; charset=utf-8"),
          "/native-sound-pool-lifetime.js": ("native-sound-pool-lifetime.js", "text/javascript; charset=utf-8"),
          "/native-area-saved-state.js": ("native-area-saved-state.js", "text/javascript; charset=utf-8"),
          "/native-area-restored-pets.js": ("native-area-restored-pets.js", "text/javascript; charset=utf-8"),
          "/native-adoption-background-update.js": ("native-adoption-background-update.js", "text/javascript; charset=utf-8"),
          "/native-adoption-background-drawing.js": ("native-adoption-background-drawing.js", "text/javascript; charset=utf-8"),
          "/native-toy-drawing.js": ("native-toy-drawing.js", "text/javascript; charset=utf-8"),
          "/native-yarn-drawing.js": ("native-yarn-drawing.js", "text/javascript; charset=utf-8"),
          "/native-shell-labels.js": ("native-shell-labels.js", "text/javascript; charset=utf-8"),
          "/native-shell-startup-media.js": ("native-shell-startup-media.js", "text/javascript; charset=utf-8"),
          "/native-shell-menu-bitmap.js": ("native-shell-menu-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-adoption-sprite-drawing.js": ("native-adoption-sprite-drawing.js", "text/javascript; charset=utf-8"),
          "/native-adoption-pet-icons.js": ("native-adoption-pet-icons.js", "text/javascript; charset=utf-8"),
          "/native-weather-particle-drawing.js": ("native-weather-particle-drawing.js", "text/javascript; charset=utf-8"),
          "/native-cursor-drawing.js": ("native-cursor-drawing.js", "text/javascript; charset=utf-8"),
          "/native-goal-manager-request.js": ("native-goal-manager-request.js", "text/javascript; charset=utf-8"),
          "/native-goal-manager-selection.js": ("native-goal-manager-selection.js", "text/javascript; charset=utf-8"),
          "/native-goal-manager-candidates.js": ("native-goal-manager-candidates.js", "text/javascript; charset=utf-8"),
          "/native-download-area-sound.js": ("native-download-area-sound.js", "text/javascript; charset=utf-8"),
          "/native-personality-willingness.js": ("native-personality-willingness.js", "text/javascript; charset=utf-8"),
          "/native-goal-candidate-filters.js": ("native-goal-candidate-filters.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-social-filter.js": ("native-pet-goal-social-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-cursor-affection-filter.js": ("native-goal-cursor-affection-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-ledge-filter.js": ("native-goal-ledge-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-bury-filter.js": ("native-goal-bury-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-catnap-filter.js": ("native-goal-catnap-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-chase-filter.js": ("native-goal-chase-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-chew-filter.js": ("native-goal-chew-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-climb-filter.js": ("native-goal-climb-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-defend-toy-filter.js": ("native-goal-defend-toy-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-dig-up-filter.js": ("native-goal-dig-up-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-readiness.js": ("native-pet-goal-readiness.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-target-readiness.js": ("native-pet-goal-target-readiness.js", "text/javascript; charset=utf-8"),
          "/native-drama-target-value.js": ("native-drama-target-value.js", "text/javascript; charset=utf-8"),
          "/native-personality-affinity.js": ("native-personality-affinity.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-target-info.js": ("native-pet-goal-target-info.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-pairing.js": ("native-pet-goal-pairing.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-target-config.js": ("native-pet-goal-target-config.js", "text/javascript; charset=utf-8"),
          "/native-pet-food-selection.js": ("native-pet-food-selection.js", "text/javascript; charset=utf-8"),
          "/native-pet-food-prop.js": ("native-pet-food-prop.js", "text/javascript; charset=utf-8"),
          "/native-goal-eat-filter.js": ("native-goal-eat-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-candidate-selection.js": ("native-pet-candidate-selection.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-social-gate.js": ("native-pet-goal-social-gate.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-target-predicate.js": ("native-pet-goal-target-predicate.js", "text/javascript; charset=utf-8"),
          "/native-goal-fierce-infant-filter.js": ("native-goal-fierce-infant-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-follow-filter.js": ("native-goal-follow-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-gift-filter.js": ("native-goal-gift-filter.js", "text/javascript; charset=utf-8"),
          "/native-personality-trait-descriptor.js": ("native-personality-trait-descriptor.js", "text/javascript; charset=utf-8"),
          "/native-goal-history-query.js": ("native-goal-history-query.js", "text/javascript; charset=utf-8"),
          "/native-goal-gravity-filter.js": ("native-goal-gravity-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-groom-filter.js": ("native-goal-groom-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-groom-captured-filter.js": ("native-goal-groom-captured-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-hoard-filter.js": ("native-goal-hoard-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-target-types.js": ("native-goal-target-types.js", "text/javascript; charset=utf-8"),
          "/native-goal-hairball-filter.js": ("native-goal-hairball-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-idle-filter.js": ("native-goal-idle-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-basket-filter.js": ("native-goal-basket-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-lure-mouse-filter.js": ("native-goal-lure-mouse-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-hoop-filter.js": ("native-goal-hoop-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-mark-territory-filter.js": ("native-goal-mark-territory-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-mothering-filter.js": ("native-goal-mothering-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-naughty-filter.js": ("native-goal-naughty-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-nesting-filter.js": ("native-goal-nesting-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-newborn-filter.js": ("native-goal-newborn-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-nurse-filter.js": ("native-goal-nurse-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-nesting-target.js": ("native-pet-nesting-target.js", "text/javascript; charset=utf-8"),
          "/native-sprite-holder-query.js": ("native-sprite-holder-query.js", "text/javascript; charset=utf-8"),
          "/native-pet-target-gate.js": ("native-pet-target-gate.js", "text/javascript; charset=utf-8"),
          "/native-pet-case-open.js": ("native-pet-case-open.js", "text/javascript; charset=utf-8"),
          "/native-pet-play-selection.js": ("native-pet-play-selection.js", "text/javascript; charset=utf-8"),
          "/native-reference-candidate-filter.js": ("native-reference-candidate-filter.js", "text/javascript; charset=utf-8"),
          "/native-load-info-reading.js": ("native-load-info-reading.js", "text/javascript; charset=utf-8"),
          "/native-goal-play-fetch-filter.js": ("native-goal-play-fetch-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-play-sprite-filter.js": ("native-goal-play-sprite-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-prop-used-filter.js": ("native-goal-prop-used-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-run-around-filter.js": ("native-goal-run-around-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-object-selection.js": ("native-pet-object-selection.js", "text/javascript; charset=utf-8"),
          "/native-genome-reading.js": ("native-genome-reading.js", "text/javascript; charset=utf-8"),
          "/native-pet-nose-target.js": ("native-pet-nose-target.js", "text/javascript; charset=utf-8"),
          "/native-goal-runaway-filter.js": ("native-goal-runaway-filter.js", "text/javascript; charset=utf-8"),
          "/native-area-permissions.js": ("native-area-permissions.js", "text/javascript; charset=utf-8"),
          "/native-pet-ride-target.js": ("native-pet-ride-target.js", "text/javascript; charset=utf-8"),
          "/native-goal-sharpen-filter.js": ("native-goal-sharpen-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-gift-targets.js": ("native-pet-gift-targets.js", "text/javascript; charset=utf-8"),
          "/native-goal-sink-drink-filter.js": ("native-goal-sink-drink-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-sleep-filter.js": ("native-goal-sleep-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-sharpen-target.js": ("native-pet-sharpen-target.js", "text/javascript; charset=utf-8"),
          "/native-attitude-reading.js": ("native-attitude-reading.js", "text/javascript; charset=utf-8"),
          "/native-goal-sniff-filter.js": ("native-goal-sniff-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-snub-filter.js": ("native-goal-snub-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-fetch-target.js": ("native-pet-fetch-target.js", "text/javascript; charset=utf-8"),
          "/native-relationship-reading.js": ("native-relationship-reading.js", "text/javascript; charset=utf-8"),
          "/native-pet-identity-reading.js": ("native-pet-identity-reading.js", "text/javascript; charset=utf-8"),
          "/native-goal-spray-filter.js": ("native-goal-spray-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-steal-filter.js": ("native-goal-steal-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-suckle-filter.js": ("native-goal-suckle-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-sun-filter.js": ("native-goal-sun-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-switch-filter.js": ("native-goal-switch-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-alert-actions.js": ("native-pet-alert-actions.js", "text/javascript; charset=utf-8"),
          "/native-pet-nearby-target.js": ("native-pet-nearby-target.js", "text/javascript; charset=utf-8"),
          "/native-pet-container-selection.js": ("native-pet-container-selection.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-output.js": ("native-pet-save-output.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-writing.js": ("native-pet-save-writing.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-writing.js": ("native-petz-info-writing.js", "text/javascript; charset=utf-8"),
          "/native-lnz-save-writing.js": ("native-lnz-save-writing.js", "text/javascript; charset=utf-8"),
          "/native-lnz-materialized-writing.js": ("native-lnz-materialized-writing.js", "text/javascript; charset=utf-8"),
          "/native-lnz-materialized-sections.js": ("native-lnz-materialized-sections.js", "text/javascript; charset=utf-8"),
          "/native-lnz-text-output.js": ("native-lnz-text-output.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-writing.js": ("native-lnz-clothing-writing.js", "text/javascript; charset=utf-8"),
          "/native-lnz-fur-writing.js": ("native-lnz-fur-writing.js", "text/javascript; charset=utf-8"),
          "/native-goal-manager-queries.js": ("native-goal-manager-queries.js", "text/javascript; charset=utf-8"),
          "/native-goal-toss-filter.js": ("native-goal-toss-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-tug-filter.js": ("native-goal-tug-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-watch-clouds-filter.js": ("native-goal-watch-clouds-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-deserialization.js": ("native-pet-save-deserialization.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-synchronization.js": ("native-pet-save-synchronization.js", "text/javascript; charset=utf-8"),
          "/native-door-opening.js": ("native-door-opening.js", "text/javascript; charset=utf-8"),
          "/browser-menubar.js": ("browser-menubar.js", "text/javascript; charset=utf-8"),
          "/browser-menu-platform.js": ("browser-menu-platform.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-framing.js": ("native-pet-save-framing.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-coordinator.js": ("native-pet-save-coordinator.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-bitmap.js": ("native-pet-save-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-saved-dib-bitmap.js": ("native-saved-dib-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-goal-watch-filter.js": ("native-goal-watch-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-toss-tug-targets.js": ("native-pet-toss-tug-targets.js", "text/javascript; charset=utf-8"),
          "/native-goal-target-class-queries.js": ("native-goal-target-class-queries.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-file-loading.js": ("native-pet-save-file-loading.js", "text/javascript; charset=utf-8"),
          "/native-plan-cat-moment.js": ("native-plan-cat-moment.js", "text/javascript; charset=utf-8"),
          "/native-pet-biorhythm-goals.js": ("native-pet-biorhythm-goals.js", "text/javascript; charset=utf-8"),
          "/native-pet-registry-identity.js": ("native-pet-registry-identity.js", "text/javascript; charset=utf-8"),
          "/native-saved-guid.js": ("native-saved-guid.js", "text/javascript; charset=utf-8"),
          "/native-pet-proximity-biorhythm.js": ("native-pet-proximity-biorhythm.js", "text/javascript; charset=utf-8"),
          "/native-pet-biorhythm-position.js": ("native-pet-biorhythm-position.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-cat-moment.js": ("native-pet-state-cat-moment.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-file-list.js": ("native-pet-save-file-list.js", "text/javascript; charset=utf-8"),
          "/native-pet-registry-normalization.js": ("native-pet-registry-normalization.js", "text/javascript; charset=utf-8"),
          "/native-neglect-protection.js": ("native-neglect-protection.js", "text/javascript; charset=utf-8"),
          "/native-pet-registry-loading.js": ("native-pet-registry-loading.js", "text/javascript; charset=utf-8"),
          "/native-pet-registry-offspring.js": ("native-pet-registry-offspring.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-destruction.js": ("native-petz-info-destruction.js", "text/javascript; charset=utf-8"),
          "/native-goal-manager-plan-control.js": ("native-goal-manager-plan-control.js", "text/javascript; charset=utf-8"),
          "/native-plan-ss-bring-prop.js": ("native-plan-ss-bring-prop.js", "text/javascript; charset=utf-8"),
          "/native-pet-locomotion-choice.js": ("native-pet-locomotion-choice.js", "text/javascript; charset=utf-8"),
          "/native-script-sprite-screensaver.js": ("native-script-sprite-screensaver.js", "text/javascript; charset=utf-8"),
          "/native-breed-module-platform.js": ("native-breed-module-platform.js", "text/javascript; charset=utf-8"),
          "/native-pet-restored-admission.js": ("native-pet-restored-admission.js", "text/javascript; charset=utf-8"),
          "/native-weather-spawning.js": ("native-weather-spawning.js", "text/javascript; charset=utf-8"),
          "/native-actor-removal.js": ("native-actor-removal.js", "text/javascript; charset=utf-8"),
          "/native-pet-event-insertion.js": ("native-pet-event-insertion.js", "text/javascript; charset=utf-8"),
          "/native-pet-event-dispatch.js": ("native-pet-event-dispatch.js", "text/javascript; charset=utf-8"),
          "/native-pet-target-removal.js": ("native-pet-target-removal.js", "text/javascript; charset=utf-8"),
          "/native-pet-cursor-interaction.js": ("native-pet-cursor-interaction.js", "text/javascript; charset=utf-8"),
          "/native-pet-vocalization-selection.js": ("native-pet-vocalization-selection.js", "text/javascript; charset=utf-8"),
          "/native-pet-interaction-history.js": ("native-pet-interaction-history.js", "text/javascript; charset=utf-8"),
          "/native-pet-chew-selection.js": ("native-pet-chew-selection.js", "text/javascript; charset=utf-8"),
          "/native-family-room-construction.js": ("native-family-room-construction.js", "text/javascript; charset=utf-8"),
          "/native-family-room-lair.js": ("native-family-room-lair.js", "text/javascript; charset=utf-8"),
          "/native-family-room-initialization.js": ("native-family-room-initialization.js", "text/javascript; charset=utf-8"),
          "/native-family-room-behavior-registration.js": ("native-family-room-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/native-family-room-background.js": ("native-family-room-background.js", "text/javascript; charset=utf-8"),
          "/native-family-room-background-destruction.js": ("native-family-room-background-destruction.js", "text/javascript; charset=utf-8"),
          "/native-family-room-background-phases.js": ("native-family-room-background-phases.js", "text/javascript; charset=utf-8"),
          "/native-family-room-toy-phases.js": ("native-family-room-toy-phases.js", "text/javascript; charset=utf-8"),
          "/native-area-case-movement.js": ("native-area-case-movement.js", "text/javascript; charset=utf-8"),
          "/native-case-restored-objects.js": ("native-case-restored-objects.js", "text/javascript; charset=utf-8"),
          "/native-case-phases.js": ("native-case-phases.js", "text/javascript; charset=utf-8"),
          "/native-case-drawing.js": ("native-case-drawing.js", "text/javascript; charset=utf-8"),
          "/native-lair-phases.js": ("native-lair-phases.js", "text/javascript; charset=utf-8"),
          "/browser-option-checkpoint.js": ("browser-option-checkpoint.js", "text/javascript; charset=utf-8"),
          "/browser-world-checkpoint.js": ("browser-world-checkpoint.js", "text/javascript; charset=utf-8"),
          "/browser-option-file-platform.js": ("browser-option-file-platform.js", "text/javascript; charset=utf-8"),
          "/native-family-room-lifecycle.js": ("native-family-room-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-family-room-resources.js": ("native-family-room-resources.js", "text/javascript; charset=utf-8"),
          "/native-nursery-resources.js": ("native-nursery-resources.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-drawing.js": ("native-enchanted-box-drawing.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-phases.js": ("native-enchanted-box-phases.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-input.js": ("native-enchanted-box-input.js", "text/javascript; charset=utf-8"),
          "/native-wave-file-loading.js": ("native-wave-file-loading.js", "text/javascript; charset=utf-8"),
          "/browser-native-read-file-platform.js": ("browser-native-read-file-platform.js", "text/javascript; charset=utf-8"),
          "/native-sound-named-playback.js": ("native-sound-named-playback.js", "text/javascript; charset=utf-8"),
          "/native-sound-file-playback.js": ("native-sound-file-playback.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-properties.js": ("native-enchanted-box-properties.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-willingness.js": ("native-enchanted-box-willingness.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-behavior-registration.js": ("native-enchanted-box-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-goal-filter.js": ("native-enchanted-box-goal-filter.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-construction.js": ("native-enchanted-box-construction.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-factory.js": ("native-enchanted-box-factory.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-initialization.js": ("native-enchanted-box-initialization.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-destruction.js": ("native-enchanted-box-destruction.js", "text/javascript; charset=utf-8"),
          "/native-nursery-prop-phases.js": ("native-nursery-prop-phases.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-resources.js": ("native-enchanted-box-resources.js", "text/javascript; charset=utf-8"),
          "/native-enchanted-box-resource-inventory.js": ("native-enchanted-box-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-nursery-construction.js": ("native-nursery-construction.js", "text/javascript; charset=utf-8"),
          "/native-nursery-initialization.js": ("native-nursery-initialization.js", "text/javascript; charset=utf-8"),
          "/native-nursery-lifecycle.js": ("native-nursery-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-nursery-pet-transfer.js": ("native-nursery-pet-transfer.js", "text/javascript; charset=utf-8"),
          "/native-nursery-destruction.js": ("native-nursery-destruction.js", "text/javascript; charset=utf-8"),
          "/native-nursery-props.js": ("native-nursery-props.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-props.js": ("native-kitchen-props.js", "text/javascript; charset=utf-8"),
          "/native-kitchen-prop-phases.js": ("native-kitchen-prop-phases.js", "text/javascript; charset=utf-8"),
          "/native-nursery-prop-construction.js": ("native-nursery-prop-construction.js", "text/javascript; charset=utf-8"),
          "/native-nursery-resource-inventory.js": ("native-nursery-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-family-room-toy-resources.js": ("native-family-room-toy-resources.js", "text/javascript; charset=utf-8"),
          "/native-family-room-toy-construction.js": ("native-family-room-toy-construction.js", "text/javascript; charset=utf-8"),
          "/native-family-room-picture-frame.js": ("native-family-room-picture-frame.js", "text/javascript; charset=utf-8"),
          "/native-picture-frame-bitmap.js": ("native-picture-frame-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-family-room-toy-initialization.js": ("native-family-room-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/native-family-room-toy-factory.js": ("native-family-room-toy-factory.js", "text/javascript; charset=utf-8"),
          "/native-toy-resource-initialization.js": ("native-toy-resource-initialization.js", "text/javascript; charset=utf-8"),
          "/native-download-filmstrip.js": ("native-download-filmstrip.js", "text/javascript; charset=utf-8"),
          "/native-family-room-toy-resource-inventory.js": ("native-family-room-toy-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-family-room-resource-inventory.js": ("native-family-room-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-case-construction.js": ("native-case-construction.js", "text/javascript; charset=utf-8"),
          "/native-case-skin-loading.js": ("native-case-skin-loading.js", "text/javascript; charset=utf-8"),
          "/native-case-skin-frames.js": ("native-case-skin-frames.js", "text/javascript; charset=utf-8"),
          "/native-case-size.js": ("native-case-size.js", "text/javascript; charset=utf-8"),
          "/native-case-slots.js": ("native-case-slots.js", "text/javascript; charset=utf-8"),
          "/native-case-button-frames.js": ("native-case-button-frames.js", "text/javascript; charset=utf-8"),
          "/native-case-geometry.js": ("native-case-geometry.js", "text/javascript; charset=utf-8"),
          "/native-case-options.js": ("native-case-options.js", "text/javascript; charset=utf-8"),
          "/native-case-host-add.js": ("native-case-host-add.js", "text/javascript; charset=utf-8"),
          "/native-case-cleanup.js": ("native-case-cleanup.js", "text/javascript; charset=utf-8"),
          "/native-case-initialization.js": ("native-case-initialization.js", "text/javascript; charset=utf-8"),
          "/native-case-startup.js": ("native-case-startup.js", "text/javascript; charset=utf-8"),
          "/native-case-toy-resource-inventory.js": ("native-case-toy-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-case-toy-resources.js": ("native-case-toy-resources.js", "text/javascript; charset=utf-8"),
          "/native-case-toy-factory.js": ("native-case-toy-factory.js", "text/javascript; charset=utf-8"),
          "/native-sprite-boundary.js": ("native-sprite-boundary.js", "text/javascript; charset=utf-8"),
          "/native-case-resources.js": ("native-case-resources.js", "text/javascript; charset=utf-8"),
          "/native-case-resource-inventory.js": ("native-case-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-goal-stalk-filter.js": ("native-goal-stalk-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-target-motion.js": ("native-pet-target-motion.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-tail-reading.js": ("native-petz-info-tail-reading.js", "text/javascript; charset=utf-8"),
          "/native-pet-social-target-selection.js": ("native-pet-social-target-selection.js", "text/javascript; charset=utf-8"),
          "/native-goal-roll-filter.js": ("native-goal-roll-filter.js", "text/javascript; charset=utf-8"),
          "/native-goal-ride-filter.js": ("native-goal-ride-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-history-reading.js": ("native-pet-history-reading.js", "text/javascript; charset=utf-8"),
          "/native-goal-put-to-bed-filter.js": ("native-goal-put-to-bed-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-fetch-partner.js": ("native-pet-fetch-partner.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-reading.js": ("native-petz-info-reading.js", "text/javascript; charset=utf-8"),
          "/native-goal-push-with-nose-filter.js": ("native-goal-push-with-nose-filter.js", "text/javascript; charset=utf-8"),
          "/native-pet-preferred-play-target.js": ("native-pet-preferred-play-target.js", "text/javascript; charset=utf-8"),
          "/native-personality-preferred-target.js": ("native-personality-preferred-target.js", "text/javascript; charset=utf-8"),
          "/native-lnz-aggregate-reading.js": ("native-lnz-aggregate-reading.js", "text/javascript; charset=utf-8"),
          "/native-pet-play-targets.js": ("native-pet-play-targets.js", "text/javascript; charset=utf-8"),
          "/native-lnz-save-reading.js": ("native-lnz-save-reading.js", "text/javascript; charset=utf-8"),
          "/native-lnz-save-stream-platform.js": ("native-lnz-save-stream-platform.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-base-reading.js": ("native-petz-info-base-reading.js", "text/javascript; charset=utf-8"),
          "/native-pet-save-input.js": ("native-pet-save-input.js", "text/javascript; charset=utf-8"),
          "/native-pet-food-preference.js": ("native-pet-food-preference.js", "text/javascript; charset=utf-8"),
          "/native-data-value-comparison.js": ("native-data-value-comparison.js", "text/javascript; charset=utf-8"),
          "/native-personality-trait-scoring.js": ("native-personality-trait-scoring.js", "text/javascript; charset=utf-8"),
          "/native-personality-goal-scoring.js": ("native-personality-goal-scoring.js", "text/javascript; charset=utf-8"),
          "/browser-font-platform.js": ("browser-font-platform.js", "text/javascript; charset=utf-8"),
          "/native-alpo-update-phases.js": ("native-alpo-update-phases.js", "text/javascript; charset=utf-8"),
          "/native-pet-action-request.js": ("native-pet-action-request.js", "text/javascript; charset=utf-8"),
          "/native-adoption-lost-pets.js": ("native-adoption-lost-pets.js", "text/javascript; charset=utf-8"),
          "/native-lost-pet-readoption.js": ("native-lost-pet-readoption.js", "text/javascript; charset=utf-8"),
          "/native-adoption-ball-update.js": ("native-adoption-ball-update.js", "text/javascript; charset=utf-8"),
          "/native-toy-update-virtuals.js": ("native-toy-update-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-milk-update.js": ("native-milk-update.js", "text/javascript; charset=utf-8"),
          "/native-adoption-sprite-update.js": ("native-adoption-sprite-update.js", "text/javascript; charset=utf-8"),
          "/native-cursor-update.js": ("native-cursor-update.js", "text/javascript; charset=utf-8"),
          "/native-door-update.js": ("native-door-update.js", "text/javascript; charset=utf-8"),
          "/native-weather-update.js": ("native-weather-update.js", "text/javascript; charset=utf-8"),
          "/native-weather-dormancy.js": ("native-weather-dormancy.js", "text/javascript; charset=utf-8"),
          "/native-pigs-bunnies.js": ("native-pigs-bunnies.js", "text/javascript; charset=utf-8"),
          "/native-pig-bunny-sounds.js": ("native-pig-bunny-sounds.js", "text/javascript; charset=utf-8"),
          "/native-pig-bunny-icons.js": ("native-pig-bunny-icons.js", "text/javascript; charset=utf-8"),
          "/native-bunny-looks.js": ("native-bunny-looks.js", "text/javascript; charset=utf-8"),
          "/native-special-breed-behavior.js": ("native-special-breed-behavior.js", "text/javascript; charset=utf-8"),
          "/native-adoption-area-update.js": ("native-adoption-area-update.js", "text/javascript; charset=utf-8"),
          "/native-adoption-post-rebuild.js": ("native-adoption-post-rebuild.js", "text/javascript; charset=utf-8"),
          "/native-filmstrip-build-dib.js": ("native-filmstrip-build-dib.js", "text/javascript; charset=utf-8"),
          "/native-dib-from-bitmap.js": ("native-dib-from-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-pet-adult-sound.js": ("native-pet-adult-sound.js", "text/javascript; charset=utf-8"),
          "/native-sound-cache-storage.js": ("native-sound-cache-storage.js", "text/javascript; charset=utf-8"),
          "/native-sound-wave-playback.js": ("native-sound-wave-playback.js", "text/javascript; charset=utf-8"),
          "/native-wave-conversion.js": ("native-wave-conversion.js", "text/javascript; charset=utf-8"),
          "/browser-acm-platform.js": ("browser-acm-platform.js", "text/javascript; charset=utf-8"),
          "/browser-audio-platform.js": ("browser-audio-platform.js", "text/javascript; charset=utf-8"),
          "/native-wave-mixer.js": ("native-wave-mixer.js", "text/javascript; charset=utf-8"),
          "/native-wave-buffer.js": ("native-wave-buffer.js", "text/javascript; charset=utf-8"),
          "/native-sound-resources.js": ("native-sound-resources.js", "text/javascript; charset=utf-8"),
          "/native-sound-resource-inventory.js": ("native-sound-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-pet-action-viewport.js": ("native-pet-action-viewport.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-action.js": ("native-pet-state-action.js", "text/javascript; charset=utf-8"),
          "/native-adjective-predicate.js": ("native-adjective-predicate.js", "text/javascript; charset=utf-8"),
          "/native-area-activation.js": ("native-area-activation.js", "text/javascript; charset=utf-8"),
          "/native-display-surface.js": ("native-display-surface.js", "text/javascript; charset=utf-8"),
          "/native-ballz-pen.js": ("native-ballz-pen.js", "text/javascript; charset=utf-8"),
          "/native-ballz-paint.js": ("native-ballz-paint.js", "text/javascript; charset=utf-8"),
          "/native-filmstrip-playback.js": ("native-filmstrip-playback.js", "text/javascript; charset=utf-8"),
          "/native-texture-surface-virtuals.js": ("native-texture-surface-virtuals.js", "text/javascript; charset=utf-8"),
          "/native-surface-line.js": ("native-surface-line.js", "text/javascript; charset=utf-8"),
          "/native-line-scanlines.js": ("native-line-scanlines.js", "text/javascript; charset=utf-8"),
          "/native-screen-surface.js": ("native-screen-surface.js", "text/javascript; charset=utf-8"),
          "/native-adoption-sprite-construction.js": ("native-adoption-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/native-adoption-door.js": ("native-adoption-door.js", "text/javascript; charset=utf-8"),
          "/native-adoption-resources.js": ("native-adoption-resources.js", "text/javascript; charset=utf-8"),
          "/native-fixed-resources.js": ("native-fixed-resources.js", "text/javascript; charset=utf-8"),
          "/native-base64.js": ("native-base64.js", "text/javascript; charset=utf-8"),
          "/native-ansi-text.js": ("native-ansi-text.js", "text/javascript; charset=utf-8"),
          "/native-toy-resources.js": ("native-toy-resources.js", "text/javascript; charset=utf-8"),
          "/native-toy-resource-inventory.js": ("native-toy-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-adoption-resource-inventory.js": ("native-adoption-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-filmstrip-frames.js": ("native-filmstrip-frames.js", "text/javascript; charset=utf-8"),
          "/native-adoption-sprite-initialization.js": ("native-adoption-sprite-initialization.js", "text/javascript; charset=utf-8"),
          "/native-adoption-geometry.js": ("native-adoption-geometry.js", "text/javascript; charset=utf-8"),
          "/browser-surface-platform.js": ("browser-surface-platform.js", "text/javascript; charset=utf-8"),
          "/browser-frame-presenter.js": ("browser-frame-presenter.js", "text/javascript; charset=utf-8"),
          "/browser-frame-gpu.js": ("browser-frame-gpu.js", "text/javascript; charset=utf-8"),
          "/browser-gpu-detection.js": ("browser-gpu-detection.js", "text/javascript; charset=utf-8"),
          "/browser-frame-producer.js": ("browser-frame-producer.js", "text/javascript; charset=utf-8"),
          "/browser-frame-rate-setting.js": ("browser-frame-rate-setting.js", "text/javascript; charset=utf-8"),
          "/browser-game-speed.js": ("browser-game-speed.js", "text/javascript; charset=utf-8"),
          "/browser-rate-overlay.js": ("browser-rate-overlay.js", "text/javascript; charset=utf-8"),
          "/browser-general-options-extension.js": ("browser-general-options-extension.js", "text/javascript; charset=utf-8"),
          "/native-palette-spans.js": ("native-palette-spans.js", "text/javascript; charset=utf-8"),
          "/native-wasm-kernels.js": ("native-wasm-kernels.js", "text/javascript; charset=utf-8"),
          "/native-wasm-kernels.wasm": ("native-wasm-kernels.wasm", "application/wasm"),
          "/native-wasm-kernels-scalar.wasm": ("native-wasm-kernels-scalar.wasm", "application/wasm"),
          "/native-draw-spans.js": ("native-draw-spans.js", "text/javascript; charset=utf-8"),
          "/browser-remote-channel.js": ("browser-remote-channel.js", "text/javascript; charset=utf-8"),
          "/browser-frame-motion.js": ("browser-frame-motion.js", "text/javascript; charset=utf-8"),
          "/browser-ballz-pose-frames.js": ("browser-ballz-pose-frames.js", "text/javascript; charset=utf-8"),
          "/browser-ballz-pose-source.js": ("browser-ballz-pose-source.js", "text/javascript; charset=utf-8"),
          "/browser-ballz-pose-replica.js": ("browser-ballz-pose-replica.js", "text/javascript; charset=utf-8"),
          "/browser-ballz-pose-drawer.js": ("browser-ballz-pose-drawer.js", "text/javascript; charset=utf-8"),
          "/browser-ballz-pose-worker.js": ("browser-ballz-pose-worker.js", "text/javascript; charset=utf-8"),
          "/browser-ballz-pose-link.js": ("browser-ballz-pose-link.js", "text/javascript; charset=utf-8"),
          "/browser-remote-objects.js": ("browser-remote-objects.js", "text/javascript; charset=utf-8"),
          "/browser-worker-canvas.js": ("browser-worker-canvas.js", "text/javascript; charset=utf-8"),
          "/browser-remote-audio.js": ("browser-remote-audio.js", "text/javascript; charset=utf-8"),
          "/browser-worker-bridge.js": ("browser-worker-bridge.js", "text/javascript; charset=utf-8"),
          "/browser-native-application-worker.js": ("browser-native-application-worker.js", "text/javascript; charset=utf-8"),
          "/browser-native-application-host.js": ("browser-native-application-host.js", "text/javascript; charset=utf-8"),
          "/native-download-area-construction.js": ("native-download-area-construction.js", "text/javascript; charset=utf-8"),
          "/native-area-surface-map.js": ("native-area-surface-map.js", "text/javascript; charset=utf-8"),
          "/native-download-area-initialization.js": ("native-download-area-initialization.js", "text/javascript; charset=utf-8"),
          "/native-pet-relative-point.js": ("native-pet-relative-point.js", "text/javascript; charset=utf-8"),
          "/native-pet-case-position.js": ("native-pet-case-position.js", "text/javascript; charset=utf-8"),
          "/native-pet-drawing.js": ("native-pet-drawing.js", "text/javascript; charset=utf-8"),
          "/native-ballz-draw-order.js": ("native-ballz-draw-order.js", "text/javascript; charset=utf-8"),
          "/native-ballz-draw-kernel.js": ("native-ballz-draw-kernel.js", "text/javascript; charset=utf-8"),
          "/native-ballz-drawing.js": ("native-ballz-drawing.js", "text/javascript; charset=utf-8"),
          "/native-ballz-line-drawing.js": ("native-ballz-line-drawing.js", "text/javascript; charset=utf-8"),
          "/native-adoption-area-initialization.js": ("native-adoption-area-initialization.js", "text/javascript; charset=utf-8"),
          "/native-adoption-download-objects.js": ("native-adoption-download-objects.js", "text/javascript; charset=utf-8"),
          "/native-host-toy-initialization.js": ("native-host-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/native-toy-scene-membership.js": ("native-toy-scene-membership.js", "text/javascript; charset=utf-8"),
          "/native-edible-toy-scene-membership.js": ("native-edible-toy-scene-membership.js", "text/javascript; charset=utf-8"),
          "/native-adoption-starter-toy-construction.js": ("native-adoption-starter-toy-construction.js", "text/javascript; charset=utf-8"),
          "/native-adoption-starter-toy-initialization.js": ("native-adoption-starter-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/native-adoption-ball-construction.js": ("native-adoption-ball-construction.js", "text/javascript; charset=utf-8"),
          "/native-adoption-ball-initialization.js": ("native-adoption-ball-initialization.js", "text/javascript; charset=utf-8"),
          "/native-starter-toy-factory.js": ("native-starter-toy-factory.js", "text/javascript; charset=utf-8"),
          "/native-starter-toy-module-platform.js": ("native-starter-toy-module-platform.js", "text/javascript; charset=utf-8"),
          "/native-edible-toy-initialization.js": ("native-edible-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/native-area-initialization.js": ("native-area-initialization.js", "text/javascript; charset=utf-8"),
          "/native-download-area-loading.js": ("native-download-area-loading.js", "text/javascript; charset=utf-8"),
          "/native-download-registry.js": ("native-download-registry.js", "text/javascript; charset=utf-8"),
          "/native-download-loading.js": ("native-download-loading.js", "text/javascript; charset=utf-8"),
          "/native-world-renderer-construction.js": ("native-world-renderer-construction.js", "text/javascript; charset=utf-8"),
          "/native-world-renderer-surfaces.js": ("native-world-renderer-surfaces.js", "text/javascript; charset=utf-8"),
          "/native-region-add.js": ("native-region-add.js", "text/javascript; charset=utf-8"),
          "/native-area-update.js": ("native-area-update.js", "text/javascript; charset=utf-8"),
          "/native-area-media-transition.js": ("native-area-media-transition.js", "text/javascript; charset=utf-8"),
          "/native-host-saved-objects.js": ("native-host-saved-objects.js", "text/javascript; charset=utf-8"),
          "/native-saved-toy-read-identity.js": ("native-saved-toy-read-identity.js", "text/javascript; charset=utf-8"),
          "/native-persistent-retirement.js": ("native-persistent-retirement.js", "text/javascript; charset=utf-8"),
          "/native-pet-update-environment.js": ("native-pet-update-environment.js", "text/javascript; charset=utf-8"),
          "/native-pet-social-awareness.js": ("native-pet-social-awareness.js", "text/javascript; charset=utf-8"),
          "/native-pet-user-tugging.js": ("native-pet-user-tugging.js", "text/javascript; charset=utf-8"),
          "/native-scene-candidate-query.js": ("native-scene-candidate-query.js", "text/javascript; charset=utf-8"),
          "/native-shift-sprite-update.js": ("native-shift-sprite-update.js", "text/javascript; charset=utf-8"),
          "/native-pet-biorhythm-update.js": ("native-pet-biorhythm-update.js", "text/javascript; charset=utf-8"),
          "/native-pet-case-z-sort.js": ("native-pet-case-z-sort.js", "text/javascript; charset=utf-8"),
          "/native-banner-loading.js": ("native-banner-loading.js", "text/javascript; charset=utf-8"),
          "/native-banner-parser.js": ("native-banner-parser.js", "text/javascript; charset=utf-8"),
          "/native-banner-crt.js": ("native-banner-crt.js", "text/javascript; charset=utf-8"),
          "/native-sprite-loading.js": ("native-sprite-loading.js", "text/javascript; charset=utf-8"),
          "/native-filmstrip-loading.js": ("native-filmstrip-loading.js", "text/javascript; charset=utf-8"),
          "/native-breed-frame-loading.js": ("native-breed-frame-loading.js", "text/javascript; charset=utf-8"),
          "/native-breed-load-info.js": ("native-breed-load-info.js", "text/javascript; charset=utf-8"),
          "/native-load-string.js": ("native-load-string.js", "text/javascript; charset=utf-8"),
          "/native-application-string-inventory.js": ("native-application-string-inventory.js", "text/javascript; charset=utf-8"),
          "/native-breed-initialization.js": ("native-breed-initialization.js", "text/javascript; charset=utf-8"),
          "/native-breed-initialization-evidence.js": ("native-breed-initialization-evidence.js", "text/javascript; charset=utf-8"),
          "/native-special-breed-initialization.js": ("native-special-breed-initialization.js", "text/javascript; charset=utf-8"),
          "/native-behavior-registration.js": ("native-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/native-shared-world-routing.js": ("native-shared-world-routing.js", "text/javascript; charset=utf-8"),
          "/native-behavior-registry.js": ("native-behavior-registry.js", "text/javascript; charset=utf-8"),
          "/native-behavior-registry-data.js": ("native-behavior-registry-data.js", "text/javascript; charset=utf-8"),
          "/native-pet-new-info.js": ("native-pet-new-info.js", "text/javascript; charset=utf-8"),
          "/native-pet-trick-selection.js": ("native-pet-trick-selection.js", "text/javascript; charset=utf-8"),
          "/native-trait-mapping.js": ("native-trait-mapping.js", "text/javascript; charset=utf-8"),
          "/native-pet-biorhythms.js": ("native-pet-biorhythms.js", "text/javascript; charset=utf-8"),
          "/native-pet-identity-info.js": ("native-pet-identity-info.js", "text/javascript; charset=utf-8"),
          "/native-pet-drama-startup.js": ("native-pet-drama-startup.js", "text/javascript; charset=utf-8"),
          "/native-breed-dispatch.js": ("native-breed-dispatch.js", "text/javascript; charset=utf-8"),
          "/native-pet-matchmaker.js": ("native-pet-matchmaker.js", "text/javascript; charset=utf-8"),
          "/native-personality-startup.js": ("native-personality-startup.js", "text/javascript; charset=utf-8"),
          "/native-genome-phenotypes.js": ("native-genome-phenotypes.js", "text/javascript; charset=utf-8"),
          "/native-genome-startup.js": ("native-genome-startup.js", "text/javascript; charset=utf-8"),
          "/native-breed-genome.js": ("native-breed-genome.js", "text/javascript; charset=utf-8"),
          "/native-genome-lnz.js": ("native-genome-lnz.js", "text/javascript; charset=utf-8"),
          "/native-relationship-manager.js": ("native-relationship-manager.js", "text/javascript; charset=utf-8"),
          "/native-breed-startup-values.js": ("native-breed-startup-values.js", "text/javascript; charset=utf-8"),
          "/native-pet-script-loading.js": ("native-pet-script-loading.js", "text/javascript; charset=utf-8"),
          "/native-area-construction.js": ("native-area-construction.js", "text/javascript; charset=utf-8"),
          "/native-area-registration.js": ("native-area-registration.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-storage.js": ("native-petz-info-storage.js", "text/javascript; charset=utf-8"),
          "/native-lnz-storage.js": ("native-lnz-storage.js", "text/javascript; charset=utf-8"),
          "/native-ballz-storage.js": ("native-ballz-storage.js", "text/javascript; charset=utf-8"),
          "/native-oberon-construction.js": ("native-oberon-construction.js", "text/javascript; charset=utf-8"),
          "/native-oberon-initialization.js": ("native-oberon-initialization.js", "text/javascript; charset=utf-8"),
          "/native-banner-sprite-construction.js": ("native-banner-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/native-banner-globals.js": ("native-banner-globals.js", "text/javascript; charset=utf-8"),
          "/native-oberon-area-loading.js": ("native-oberon-area-loading.js", "text/javascript; charset=utf-8"),
          "/native-goto-menu.js": ("native-goto-menu.js", "text/javascript; charset=utf-8"),
          "/native-oberon-pick-area.js": ("native-oberon-pick-area.js", "text/javascript; charset=utf-8"),
          "/native-goto-scene-list.js": ("native-goto-scene-list.js", "text/javascript; charset=utf-8"),
          "/browser-goto-scene-list-policy.js": ("browser-goto-scene-list-policy.js", "text/javascript; charset=utf-8"),
          "/native-winmenu-events.js": ("native-winmenu-events.js", "text/javascript; charset=utf-8"),
          "/native-menu-strings.js": ("native-menu-strings.js", "text/javascript; charset=utf-8"),
          "/native-oberon-menu-bitmap.js": ("native-oberon-menu-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-editor-menu-icon.js": ("native-editor-menu-icon.js", "text/javascript; charset=utf-8"),
          "/native-editor-resources.js": ("native-editor-resources.js", "text/javascript; charset=utf-8"),
          "/native-editor-area-initialization.js": ("native-editor-area-initialization.js", "text/javascript; charset=utf-8"),
          "/native-editor-area-lifecycle.js": ("native-editor-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-editor-area-exit.js": ("native-editor-area-exit.js", "text/javascript; charset=utf-8"),
          "/native-editor-area-state.js": ("native-editor-area-state.js", "text/javascript; charset=utf-8"),
          "/native-editor-page.js": ("native-editor-page.js", "text/javascript; charset=utf-8"),
          "/native-editor-dialog.js": ("native-editor-dialog.js", "text/javascript; charset=utf-8"),
          "/native-editor-delete.js": ("native-editor-delete.js", "text/javascript; charset=utf-8"),
          "/native-editor-save.js": ("native-editor-save.js", "text/javascript; charset=utf-8"),
          "/native-editor-scene-name.js": ("native-editor-scene-name.js", "text/javascript; charset=utf-8"),
          "/native-editor-objects.js": ("native-editor-objects.js", "text/javascript; charset=utf-8"),
          "/native-editor-media.js": ("native-editor-media.js", "text/javascript; charset=utf-8"),
          "/native-editor-sounds.js": ("native-editor-sounds.js", "text/javascript; charset=utf-8"),
          "/native-editor-path-sprite.js": ("native-editor-path-sprite.js", "text/javascript; charset=utf-8"),
          "/native-x87-math.js": ("native-x87-math.js", "text/javascript; charset=utf-8"),
          "/native-editor-sliders.js": ("native-editor-sliders.js", "text/javascript; charset=utf-8"),
          "/native-editor-browse-hook.js": ("native-editor-browse-hook.js", "text/javascript; charset=utf-8"),
          "/native-editor-property-pages.js": ("native-editor-property-pages.js", "text/javascript; charset=utf-8"),
          "/native-draw-port-line.js": ("native-draw-port-line.js", "text/javascript; charset=utf-8"),
          "/native-editor-open.js": ("native-editor-open.js", "text/javascript; charset=utf-8"),
          "/native-smart-message-box.js": ("native-smart-message-box.js", "text/javascript; charset=utf-8"),
          "/native-editor-backdrop.js": ("native-editor-backdrop.js", "text/javascript; charset=utf-8"),
          "/native-editor-update.js": ("native-editor-update.js", "text/javascript; charset=utf-8"),
          "/browser-error-report.js": ("browser-error-report.js", "text/javascript; charset=utf-8"),
          "/browser-crash-dialog.js": ("browser-crash-dialog.js", "text/javascript; charset=utf-8"),
          "/browser-crash-attachments.js": ("browser-crash-attachments.js", "text/javascript; charset=utf-8"),
          "/browser-bug-report-dialog.js": ("browser-bug-report-dialog.js", "text/javascript; charset=utf-8"),
          "/native-case-null-watch.js":("native-case-null-watch.js", "text/javascript; charset=utf-8"),
          "/native-editor-timer.js": ("native-editor-timer.js", "text/javascript; charset=utf-8"),
          "/native-pirate-flag.js": ("native-pirate-flag.js", "text/javascript; charset=utf-8"),
          "/native-treasure-chest.js": ("native-treasure-chest.js", "text/javascript; charset=utf-8"),
          "/native-salon-toys.js": ("native-salon-toys.js", "text/javascript; charset=utf-8"),
          "/native-pet-color-restore.js": ("native-pet-color-restore.js", "text/javascript; charset=utf-8"),
          "/native-editor-bitmap.js": ("native-editor-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-editor-outline.js": ("native-editor-outline.js", "text/javascript; charset=utf-8"),
          "/native-editor-object-state.js": ("native-editor-object-state.js", "text/javascript; charset=utf-8"),
          "/native-editor-area-construction.js": ("native-editor-area-construction.js", "text/javascript; charset=utf-8"),
          "/native-editor-globals.js": ("native-editor-globals.js", "text/javascript; charset=utf-8"),
          "/native-directory-watchers.js": ("native-directory-watchers.js", "text/javascript; charset=utf-8"),
          "/native-texture-cache-globals.js": ("native-texture-cache-globals.js", "text/javascript; charset=utf-8"),
          "/native-application-help.js": ("native-application-help.js", "text/javascript; charset=utf-8"),
          "/native-intro-dialog.js": ("native-intro-dialog.js", "text/javascript; charset=utf-8"),
          "/native-intro-bitmap.js": ("native-intro-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-intro-dib-bitmap.js": ("native-intro-dib-bitmap.js", "text/javascript; charset=utf-8"),
          "/browser-intro-dialog-platform.js": ("browser-intro-dialog-platform.js", "text/javascript; charset=utf-8"),
          "/browser-intro-pages.js": ("browser-intro-pages.js", "text/javascript; charset=utf-8"),
          "/browser-classic-dialog-style.js": ("browser-classic-dialog-style.js", "text/javascript; charset=utf-8"),
          "/browser-caption-drag.js": ("browser-caption-drag.js", "text/javascript; charset=utf-8"),
          "/browser-game-area.js": ("browser-game-area.js", "text/javascript; charset=utf-8"),
          "/native-dialog-template.js": ("native-dialog-template.js", "text/javascript; charset=utf-8"),
          "/native-application-intro-sequence.js": ("native-application-intro-sequence.js", "text/javascript; charset=utf-8"),
          "/native-catalog-directory-refresh.js": ("native-catalog-directory-refresh.js", "text/javascript; charset=utf-8"),
          "/native-area-directory-refresh.js": ("native-area-directory-refresh.js", "text/javascript; charset=utf-8"),
          "/native-editor-custom-scene.js": ("native-editor-custom-scene.js", "text/javascript; charset=utf-8"),
          "/native-surface-map-allocation.js": ("native-surface-map-allocation.js", "text/javascript; charset=utf-8"),
          "/native-application-scene-window.js": ("native-application-scene-window.js", "text/javascript; charset=utf-8"),
          "/native-application-registration.js": ("native-application-registration.js", "text/javascript; charset=utf-8"),
          "/native-pet-registry-refresh.js": ("native-pet-registry-refresh.js", "text/javascript; charset=utf-8"),
          "/native-pet-v2-validation.js": ("native-pet-v2-validation.js", "text/javascript; charset=utf-8"),
          "/native-pet-v2-conversion.js": ("native-pet-v2-conversion.js", "text/javascript; charset=utf-8"),
          "/native-legacy-breed-name.js": ("native-legacy-breed-name.js", "text/javascript; charset=utf-8"),
          "/native-directory-change-messages.js": ("native-directory-change-messages.js", "text/javascript; charset=utf-8"),
          "/browser-directory-watch-platform.js": ("browser-directory-watch-platform.js", "text/javascript; charset=utf-8"),
          "/native-mouse-state-activation.js": ("native-mouse-state-activation.js", "text/javascript; charset=utf-8"),
          "/native-mouse-idle-state.js": ("native-mouse-idle-state.js", "text/javascript; charset=utf-8"),
          "/native-mouse-proximity.js": ("native-mouse-proximity.js", "text/javascript; charset=utf-8"),
          "/native-mouse-state-active.js": ("native-mouse-state-active.js", "text/javascript; charset=utf-8"),
          "/native-mouse-state-navigation.js": ("native-mouse-state-navigation.js", "text/javascript; charset=utf-8"),
          "/native-mouse-state-interaction.js": ("native-mouse-state-interaction.js", "text/javascript; charset=utf-8"),
          "/native-mouse-state-contact.js": ("native-mouse-state-contact.js", "text/javascript; charset=utf-8"),
          "/browser-native-close-confirmation.js": ("browser-native-close-confirmation.js", "text/javascript; charset=utf-8"),
          "/native-runtime-continuation.js": ("native-runtime-continuation.js", "text/javascript; charset=utf-8"),
          "/browser-native-task-driver.js": ("browser-native-task-driver.js", "text/javascript; charset=utf-8"),
          "/native-live-pet-save.js": ("native-live-pet-save.js", "text/javascript; charset=utf-8"),
          "/native-shell-label-lifetime.js": ("native-shell-label-lifetime.js", "text/javascript; charset=utf-8"),
          "/native-filmstrip-cache-destruction.js": ("native-filmstrip-cache-destruction.js", "text/javascript; charset=utf-8"),
          "/native-area-backdrop-ownership.js": ("native-area-backdrop-ownership.js", "text/javascript; charset=utf-8"),
          "/native-application-menu-command.js": ("native-application-menu-command.js", "text/javascript; charset=utf-8"),
          "/native-application-menu-preparation.js": ("native-application-menu-preparation.js", "text/javascript; charset=utf-8"),
          "/native-mouse-activity.js": ("native-mouse-activity.js", "text/javascript; charset=utf-8"),
          "/native-mouse-pet-proximity.js": ("native-mouse-pet-proximity.js", "text/javascript; charset=utf-8"),
          "/native-mouse-object-collision.js": ("native-mouse-object-collision.js", "text/javascript; charset=utf-8"),
          "/native-mouse-target-selection.js": ("native-mouse-target-selection.js", "text/javascript; charset=utf-8"),
          "/native-mouse-navigation-geometry.js": ("native-mouse-navigation-geometry.js", "text/javascript; charset=utf-8"),
          "/native-mouse-trait-mapping.js": ("native-mouse-trait-mapping.js", "text/javascript; charset=utf-8"),
          "/native-mouse-target.js": ("native-mouse-target.js", "text/javascript; charset=utf-8"),
          "/native-mouse-object-deletion.js": ("native-mouse-object-deletion.js", "text/javascript; charset=utf-8"),
          "/native-download-area-destruction.js": ("native-download-area-destruction.js", "text/javascript; charset=utf-8"),
          "/native-editor-resource-inventory.js": ("native-editor-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-special-area-construction.js": ("native-special-area-construction.js", "text/javascript; charset=utf-8"),
          "/native-renderer-margin-initialization.js": ("native-renderer-margin-initialization.js", "text/javascript; charset=utf-8"),
          "/native-intro-resources.js": ("native-intro-resources.js", "text/javascript; charset=utf-8"),
          "/native-intro-resource-inventory.js": ("native-intro-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/native-intro-module-platform.js": ("native-intro-module-platform.js", "text/javascript; charset=utf-8"),
          "/native-actor-storage.js": ("native-actor-storage.js", "text/javascript; charset=utf-8"),
          "/native-scene-membership.js": ("native-scene-membership.js", "text/javascript; charset=utf-8"),
          "/native-update-interface-construction.js": ("native-update-interface-construction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-memory.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-memory.test.js", "text/javascript; charset=utf-8"),
          "/native-memory-destruction.js": ("native-memory-destruction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-memory-destruction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-memory-destruction.test.js", "text/javascript; charset=utf-8"),
          "/native-geometry-rebuild.js": ("native-geometry-rebuild.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-geometry-rebuild.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-geometry-rebuild.test.js", "text/javascript; charset=utf-8"),
          "/native-added-ball-initialization.js": ("native-added-ball-initialization.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-added-ball-initialization.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-added-ball-initialization.test.js", "text/javascript; charset=utf-8"),
          "/native-ball-frame-construction.js": ("native-ball-frame-construction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ball-frame-construction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ball-frame-construction.test.js", "text/javascript; charset=utf-8"),
          "/native-ball-frame-destruction.js": ("native-ball-frame-destruction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ball-frame-destruction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ball-frame-destruction.test.js", "text/javascript; charset=utf-8"),
          "/native-ballz-frame-allocation.js": ("native-ballz-frame-allocation.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ballz-frame-allocation.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ballz-frame-allocation.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/simulation-clock.test.js": (WEB_ROOT.parent / "tests" / "petz" / "simulation-clock.test.js", "text/javascript; charset=utf-8"),
          "/renderer.js": ("renderer.js", "text/javascript; charset=utf-8"),
          "/motion.js": ("motion.js", "text/javascript; charset=utf-8"),
          "/eyelids.js": ("eyelids.js", "text/javascript; charset=utf-8"),
          "/audio.js": ("audio.js", "text/javascript; charset=utf-8"),
          "/scripts": ("scripts.html", "text/html; charset=utf-8"),
          "/scripts.js": ("scripts.js", "text/javascript; charset=utf-8"),
          "/textures": ("textures.html", "text/html; charset=utf-8"),
          "/textures.js": ("textures.js", "text/javascript; charset=utf-8"),
          "/texture-placement.js": ("texture-placement.js", "text/javascript; charset=utf-8"),
          "/texture-orientation.js": ("texture-orientation.js", "text/javascript; charset=utf-8"),
          "/texture-body.js": ("texture-body.js", "text/javascript; charset=utf-8"),
          "/ball-surface.js": ("ball-surface.js", "text/javascript; charset=utf-8"),
          "/color-state.js": ("color-state.js", "text/javascript; charset=utf-8"),
          "/line-surface.js": ("line-surface.js", "text/javascript; charset=utf-8"),
          "/paintball-geometry.js": ("paintball-geometry.js", "text/javascript; charset=utf-8"),
          "/paintball-surface.js": ("paintball-surface.js", "text/javascript; charset=utf-8"),
          "/pets": ("pets.html", "text/html; charset=utf-8"),
          "/pets.js": ("pets.js", "text/javascript; charset=utf-8"),
          "/pet-save.js": ("pet-save.js", "text/javascript; charset=utf-8"),
          "/pet-document.js": ("pet-document.js", "text/javascript; charset=utf-8"),
          "/byte-patches.js": ("byte-patches.js", "text/javascript; charset=utf-8"),
          "/breed-file.js": ("breed-file.js", "text/javascript; charset=utf-8"),
          "/pet-preview.js": ("pet-preview.js", "text/javascript; charset=utf-8"),
          "/individual-model.js": ("individual-model.js", "text/javascript; charset=utf-8"),
          "/script-trace.js": ("script-trace.js", "text/javascript; charset=utf-8"),
          "/goal-selection.js": ("goal-selection.js", "text/javascript; charset=utf-8"),
          "/tug-goal.js": ("tug-goal.js", "text/javascript; charset=utf-8"),
          "/food-acceptance.js": ("food-acceptance.js", "text/javascript; charset=utf-8"),
          "/sprite-scene.js": ("sprite-scene.js", "text/javascript; charset=utf-8"),
          "/toy-search.js": ("toy-search.js", "text/javascript; charset=utf-8"),
          "/sprite-context.js": ("sprite-context.js", "text/javascript; charset=utf-8"),
          "/favorite-toy.js": ("favorite-toy.js", "text/javascript; charset=utf-8"),
          "/toy-probe.js": ("toy-probe.js", "text/javascript; charset=utf-8"),
          "/tug-execution.js": ("tug-execution.js", "text/javascript; charset=utf-8"),
          "/tug-execution-probe.js": ("tug-execution-probe.js", "text/javascript; charset=utf-8"),
          "/tug-reward.js": ("tug-reward.js", "text/javascript; charset=utf-8"),
          "/native-action-resets.js": ("native-action-resets.js", "text/javascript; charset=utf-8"),
          "/native-docking-actions.js": ("native-docking-actions.js", "text/javascript; charset=utf-8"),
          "/native-pickup-action.js": ("native-pickup-action.js", "text/javascript; charset=utf-8"),
          "/native-play-actions.js": ("native-play-actions.js", "text/javascript; charset=utf-8"),
          "/native-locomotion-action.js": ("native-locomotion-action.js", "text/javascript; charset=utf-8"),
          "/native-pet-state.js": ("native-pet-state.js", "text/javascript; charset=utf-8"),
          "/native-petting.js": ("native-petting.js", "text/javascript; charset=utf-8"),
          "/native-petting-contact.js": ("native-petting-contact.js", "text/javascript; charset=utf-8"),
          "/native-petting-cleanup.js": ("native-petting-cleanup.js", "text/javascript; charset=utf-8"),
          "/native-petting-cursor.js": ("native-petting-cursor.js", "text/javascript; charset=utf-8"),
          "/native-cursor-frame.js": ("native-cursor-frame.js", "text/javascript; charset=utf-8"),
          "/native-pet-notices.js": ("native-pet-notices.js", "text/javascript; charset=utf-8"),
          "/native-pet-update.js": ("native-pet-update.js", "text/javascript; charset=utf-8"),
          "/native-voice-vocabulary.js": ("native-voice-vocabulary.js", "text/javascript; charset=utf-8"),
          "/native-voice-recognition.js": ("native-voice-recognition.js", "text/javascript; charset=utf-8"),
          "/browser-voice-game.js": ("browser-voice-game.js", "text/javascript; charset=utf-8"),
          "/browser-voice-matcher.js": ("browser-voice-matcher.js", "text/javascript; charset=utf-8"),
          "/browser-voice-capture.js": ("browser-voice-capture.js", "text/javascript; charset=utf-8"),
          "/browser-voice-capture-worklet.js": ("browser-voice-capture-worklet.js", "text/javascript; charset=utf-8"),
          "/browser-voice-recognizer-worker.js": ("browser-voice-recognizer-worker.js", "text/javascript; charset=utf-8"),
          "/browser-voice-panel.js": ("browser-voice-panel.js", "text/javascript; charset=utf-8"),
          "/browser-voice-feedback.js": ("browser-voice-feedback.js", "text/javascript; charset=utf-8"),
          "/browser-voice-vosk.js": ("browser-voice-vosk.js", "text/javascript; charset=utf-8"),
          "/browser-voice-engine-store.js": ("browser-voice-engine-store.js", "text/javascript; charset=utf-8"),
          "/native-pet-initialization.js": ("native-pet-initialization.js", "text/javascript; charset=utf-8"),
          "/native-pet-startup.js": ("native-pet-startup.js", "text/javascript; charset=utf-8"),
          "/native-pet-lnz-loading.js": ("native-pet-lnz-loading.js", "text/javascript; charset=utf-8"),
          "/native-pet-lnz-libraries.js": ("native-pet-lnz-libraries.js", "text/javascript; charset=utf-8"),
          "/native-pet-lnz-cleanup.js": ("native-pet-lnz-cleanup.js", "text/javascript; charset=utf-8"),
          "/native-breed-construction.js": ("native-breed-construction.js", "text/javascript; charset=utf-8"),
          "/native-breed-construction-evidence.js": ("native-breed-construction-evidence.js", "text/javascript; charset=utf-8"),
          "/native-state-name-resources.js": ("native-state-name-resources.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-names.js": ("native-pet-state-names.js", "text/javascript; charset=utf-8"),
          "/native-state-machine-destruction.js": ("native-state-machine-destruction.js", "text/javascript; charset=utf-8"),
          "/native-pet-manager-destruction.js": ("native-pet-manager-destruction.js", "text/javascript; charset=utf-8"),
          "/native-character-destruction.js": ("native-character-destruction.js", "text/javascript; charset=utf-8"),
          "/native-pet-internals-destruction.js": ("native-pet-internals-destruction.js", "text/javascript; charset=utf-8"),
          "/native-pet-destruction.js": ("native-pet-destruction.js", "text/javascript; charset=utf-8"),
          "/native-host-object-saving.js": ("native-host-object-saving.js", "text/javascript; charset=utf-8"),
          "/native-ballz-destruction.js": ("native-ballz-destruction.js", "text/javascript; charset=utf-8"),
          "/native-device-control.js": ("native-device-control.js", "text/javascript; charset=utf-8"),
          "/native-reference-head-destruction.js": ("native-reference-head-destruction.js", "text/javascript; charset=utf-8"),
          "/native-memory-resource-loading.js": ("native-memory-resource-loading.js", "text/javascript; charset=utf-8"),
          "/native-lnz-added-balls.js": ("native-lnz-added-balls.js", "text/javascript; charset=utf-8"),
          "/native-lnz-add-ball-sections.js": ("native-lnz-add-ball-sections.js", "text/javascript; charset=utf-8"),
          "/native-lnz-ball-info.js": ("native-lnz-ball-info.js", "text/javascript; charset=utf-8"),
          "/native-lnz-lines-paint.js": ("native-lnz-lines-paint.js", "text/javascript; charset=utf-8"),
          "/native-lnz-float-stream.js": ("native-lnz-float-stream.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-loading.js": ("native-lnz-clothing-loading.js", "text/javascript; charset=utf-8"),
          "/native-lnz-fur-finish.js": ("native-lnz-fur-finish.js", "text/javascript; charset=utf-8"),
          "/native-lnz-fur-storage.js": ("native-lnz-fur-storage.js", "text/javascript; charset=utf-8"),
          "/native-lnz-fur-lifecycle.js": ("native-lnz-fur-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-lnz-fur-parser.js": ("native-lnz-fur-parser.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-construction.js": ("native-lnz-clothing-construction.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-resources.js": ("native-lnz-clothing-resources.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-flat.js": ("native-lnz-clothing-flat.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-added.js": ("native-lnz-clothing-added.js", "text/javascript; charset=utf-8"),
          "/native-module-loading.js": ("native-module-loading.js", "text/javascript; charset=utf-8"),
          "/native-pet-construction.js": ("native-pet-construction.js", "text/javascript; charset=utf-8"),
          "/native-pet-emotions.js": ("native-pet-emotions.js", "text/javascript; charset=utf-8"),
          "/native-pet-managers.js": ("native-pet-managers.js", "text/javascript; charset=utf-8"),
          "/native-pet-bootstrap.js": ("native-pet-bootstrap.js", "text/javascript; charset=utf-8"),
          "/native-host-initialization.js": ("native-host-initialization.js", "text/javascript; charset=utf-8"),
          "/native-sprite-construction.js": ("native-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/native-alpo-initialization.js": ("native-alpo-initialization.js", "text/javascript; charset=utf-8"),
          "/native-alpo-id-allocation.js": ("native-alpo-id-allocation.js", "text/javascript; charset=utf-8"),
          "/native-ballz-initialization.js": ("native-ballz-initialization.js", "text/javascript; charset=utf-8"),
          "/native-ballz-header.js": ("native-ballz-header.js", "text/javascript; charset=utf-8"),
          "/native-memory-loading.js": ("native-memory-loading.js", "text/javascript; charset=utf-8"),
          "/native-texture-ownership.js": ("native-texture-ownership.js", "text/javascript; charset=utf-8"),
          "/native-texture-images.js": ("native-texture-images.js", "text/javascript; charset=utf-8"),
          "/native-texture-sources.js": ("native-texture-sources.js", "text/javascript; charset=utf-8"),
          "/native-texture-bitmap.js": ("native-texture-bitmap.js", "text/javascript; charset=utf-8"),
          "/native-texture-dib.js": ("native-texture-dib.js", "text/javascript; charset=utf-8"),
          "/native-texture-loading.js": ("native-texture-loading.js", "text/javascript; charset=utf-8"),
          "/native-texture-drawing.js": ("native-texture-drawing.js", "text/javascript; charset=utf-8"),
          "/native-texture-dib-drawing.js": ("native-texture-dib-drawing.js", "text/javascript; charset=utf-8"),
          "/native-texture-codec.js": ("native-texture-codec.js", "text/javascript; charset=utf-8"),
          "/native-texture-conversion.js": ("native-texture-conversion.js", "text/javascript; charset=utf-8"),
          "/native-texture-sprite.js": ("native-texture-sprite.js", "text/javascript; charset=utf-8"),
          "/native-texture-sprite-pixels.js": ("native-texture-sprite-pixels.js", "text/javascript; charset=utf-8"),
          "/native-texture-sprite-pixels-kernel.js": ("native-texture-sprite-pixels-kernel.js", "text/javascript; charset=utf-8"),
          "/native-lnz-textures.js": ("native-lnz-textures.js", "text/javascript; charset=utf-8"),
          "/native-lnz-texture-row.js": ("native-lnz-texture-row.js", "text/javascript; charset=utf-8"),
          "/native-lnz-sections.js": ("native-lnz-sections.js", "text/javascript; charset=utf-8"),
          "/native-lnz-loading.js": ("native-lnz-loading.js", "text/javascript; charset=utf-8"),
          "/native-lnz-ball-groups.js": ("native-lnz-ball-groups.js", "text/javascript; charset=utf-8"),
          "/native-lnz-movement.js": ("native-lnz-movement.js", "text/javascript; charset=utf-8"),
          "/native-lnz-whiskers.js": ("native-lnz-whiskers.js", "text/javascript; charset=utf-8"),
          "/native-lnz-scalar-overrides.js": ("native-lnz-scalar-overrides.js", "text/javascript; charset=utf-8"),
          "/native-palette-state.js": ("native-palette-state.js", "text/javascript; charset=utf-8"),
          "/native-palette-resources.js": ("native-palette-resources.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-palette-browser.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-palette-browser.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-lnz-resource-browser.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-lnz-resource-browser.test.js", "text/javascript; charset=utf-8"),
          "/native-lnz-parser.js": ("native-lnz-parser.js", "text/javascript; charset=utf-8"),
          "/native-lnz-resource.js": ("native-lnz-resource.js", "text/javascript; charset=utf-8"),
          "/native-resource-library.js": ("native-resource-library.js", "text/javascript; charset=utf-8"),
          "/native-lnz-section-ordering.js": ("native-lnz-section-ordering.js", "text/javascript; charset=utf-8"),
          "/native-bitmap-surface.js": ("native-bitmap-surface.js", "text/javascript; charset=utf-8"),
          "/native-texture-resources.js": ("native-texture-resources.js", "text/javascript; charset=utf-8"),
          "/native-resource-inspection.js": ("native-resource-inspection.js", "text/javascript; charset=utf-8"),
          "/native-clothing-resources.js": ("native-clothing-resources.js", "text/javascript; charset=utf-8"),
          "/clothing-definition.js": ("clothing-definition.js", "text/javascript; charset=utf-8"),
          "/native-lnz-copy.js": ("native-lnz-copy.js", "text/javascript; charset=utf-8"),
          "/native-lnz-average.js": ("native-lnz-average.js", "text/javascript; charset=utf-8"),
          "/native-pet-lnz-geometry.js": ("native-pet-lnz-geometry.js", "text/javascript; charset=utf-8"),
          "/native-module-unloading.js": ("native-module-unloading.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-texture-loading.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-texture-loading.test.js", "text/javascript; charset=utf-8"),
          "/native-ballz-textures.js": ("native-ballz-textures.js", "text/javascript; charset=utf-8"),
          "/native-ballz-header-data.js": ("native-ballz-header-data.js", "text/javascript; charset=utf-8"),
          "/native-ballz-appearance.js": ("native-ballz-appearance.js", "text/javascript; charset=utf-8"),
          "/native-lnz-added-storage.js": ("native-lnz-added-storage.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-attachment.js": ("native-lnz-clothing-attachment.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-flat-attachment.js": ("native-lnz-clothing-flat-attachment.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-added-attachment.js": ("native-lnz-clothing-added-attachment.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-added-geometry.js": ("native-lnz-clothing-added-geometry.js", "text/javascript; charset=utf-8"),
          "/native-goal-insertion.js": ("native-goal-insertion.js", "text/javascript; charset=utf-8"),
          "/native-script-sprite-construction.js": ("native-script-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/native-lnz-construction.js": ("native-lnz-construction.js", "text/javascript; charset=utf-8"),
          "/native-alpo-construction.js": ("native-alpo-construction.js", "text/javascript; charset=utf-8"),
          "/native-petz-info-construction.js": ("native-petz-info-construction.js", "text/javascript; charset=utf-8"),
          "/native-pet-lifecycle.js": ("native-pet-lifecycle.js", "text/javascript; charset=utf-8"),
          "/native-pet-update-phases.js": ("native-pet-update-phases.js", "text/javascript; charset=utf-8"),
          "/native-world-admission-prelude.js": ("native-world-admission-prelude.js", "text/javascript; charset=utf-8"),
          "/native-world-update.js": ("native-world-update.js", "text/javascript; charset=utf-8"),
          "/native-petting-states.js": ("native-petting-states.js", "text/javascript; charset=utf-8"),
          "/native-stack-reset.js": ("native-stack-reset.js", "text/javascript; charset=utf-8"),
          "/native-sprite-kinematics.js": ("native-sprite-kinematics.js", "text/javascript; charset=utf-8"),
          "/native-locomotion-reached.js": ("native-locomotion-reached.js", "text/javascript; charset=utf-8"),
          "/native-toy-mouth-distance.js": ("native-toy-mouth-distance.js", "text/javascript; charset=utf-8"),
          "/native-stack-rand.js": ("native-stack-rand.js", "text/javascript; charset=utf-8"),
          "/native-stack-operands.js": ("native-stack-operands.js", "text/javascript; charset=utf-8"),
          "/native-stack-compress.js": ("native-stack-compress.js", "text/javascript; charset=utf-8"),
          "/native-script-queue.js": ("native-script-queue.js", "text/javascript; charset=utf-8"),
          "/native-fudger-setup.js": ("native-fudger-setup.js", "text/javascript; charset=utf-8"),
          "/native-fudger-step.js": ("native-fudger-step.js", "text/javascript; charset=utf-8"),
          "/native-fudger-controls.js": ("native-fudger-controls.js", "text/javascript; charset=utf-8"),
          "/native-fudger-pass.js": ("native-fudger-pass.js", "text/javascript; charset=utf-8"),
          "/native-stack-state.js": ("native-stack-state.js", "text/javascript; charset=utf-8"),
          "/native-stack-playback.js": ("native-stack-playback.js", "text/javascript; charset=utf-8"),
          "/native-frame-reference.js": ("native-frame-reference.js", "text/javascript; charset=utf-8"),
          "/native-playback-context.js": ("native-playback-context.js", "text/javascript; charset=utf-8"),
          "/native-light-frame-update.js": ("native-light-frame-update.js", "text/javascript; charset=utf-8"),
          "/native-light-frame-host.js": ("native-light-frame-host.js", "text/javascript; charset=utf-8"),
          "/native-shell-resource-initialization.js": ("native-shell-resource-initialization.js", "text/javascript; charset=utf-8"),
          "/native-shell-startup.js": ("native-shell-startup.js", "text/javascript; charset=utf-8"),
          "/native-shell-version.js": ("native-shell-version.js", "text/javascript; charset=utf-8"),
          "/native-option-writing.js": ("native-option-writing.js", "text/javascript; charset=utf-8"),
          "/browser-option-platform.js": ("browser-option-platform.js", "text/javascript; charset=utf-8"),
          "/native-banner-phases.js": ("native-banner-phases.js", "text/javascript; charset=utf-8"),
          "/native-banner-drawing.js": ("native-banner-drawing.js", "text/javascript; charset=utf-8"),
          "/native-banner-update.js": ("native-banner-update.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-pouncing.js": ("native-pet-state-pouncing.js", "text/javascript; charset=utf-8"),
          "/native-pet-state-pickup-sprite.js": ("native-pet-state-pickup-sprite.js", "text/javascript; charset=utf-8"),
          "/native-pet-reinforcement.js": ("native-pet-reinforcement.js", "text/javascript; charset=utf-8"),
          "/native-pet-discipline.js": ("native-pet-discipline.js", "text/javascript; charset=utf-8"),
          "/native-pet-handle-catnipped.js": ("native-pet-handle-catnipped.js", "text/javascript; charset=utf-8"),
          "/native-personality-reinforcement.js": ("native-personality-reinforcement.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-notification.js": ("native-pet-goal-notification.js", "text/javascript; charset=utf-8"),
          "/native-pet-goal-pause.js": ("native-pet-goal-pause.js", "text/javascript; charset=utf-8"),
          "/native-surface-text.js": ("native-surface-text.js", "text/javascript; charset=utf-8"),
          "/native-script-sprite-attachment.js": ("native-script-sprite-attachment.js", "text/javascript; charset=utf-8"),
          "/native-adoption-door-drawing.js": ("native-adoption-door-drawing.js", "text/javascript; charset=utf-8"),
          "/native-frame-update.js": ("native-frame-update.js", "text/javascript; charset=utf-8"),
          "/native-frame-geometry.js": ("native-frame-geometry.js", "text/javascript; charset=utf-8"),
          "/native-secondary-playback.js": ("native-secondary-playback.js", "text/javascript; charset=utf-8"),
          "/native-stack-controller-commands.js": ("native-stack-controller-commands.js", "text/javascript; charset=utf-8"),
          "/native-stack-effects.js": ("native-stack-effects.js", "text/javascript; charset=utf-8"),
          "/native-frame-requests.js": ("native-frame-requests.js", "text/javascript; charset=utf-8"),
          "/native-stack-blocks.js": ("native-stack-blocks.js", "text/javascript; charset=utf-8"),
          "/native-layered-actions.js": ("native-layered-actions.js", "text/javascript; charset=utf-8"),
          "/native-stack-scheduling.js": ("native-stack-scheduling.js", "text/javascript; charset=utf-8"),
          "/native-script-callbacks.js": ("native-script-callbacks.js", "text/javascript; charset=utf-8"),
          "/native-stored-actions.js": ("native-stored-actions.js", "text/javascript; charset=utf-8"),
          "/native-primary-action-commands.js": ("native-primary-action-commands.js", "text/javascript; charset=utf-8"),
          "/native-action-transitions.js": ("native-action-transitions.js", "text/javascript; charset=utf-8"),
          "/native-gaze-targets.js": ("native-gaze-targets.js", "text/javascript; charset=utf-8"),
          "/native-gaze-commands.js": ("native-gaze-commands.js", "text/javascript; charset=utf-8"),
          "/native-dialog-coordination.js": ("native-dialog-coordination.js", "text/javascript; charset=utf-8"),
          "/native-spatial-commands.js": ("native-spatial-commands.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-offsets.js": ("native-raw-frame-offsets.js", "text/javascript; charset=utf-8"),
          "/native-sprite-selectors.js": ("native-sprite-selectors.js", "text/javascript; charset=utf-8"),
          "/native-sound-playback.js": ("native-sound-playback.js", "text/javascript; charset=utf-8"),
          "/native-sound-names.js": ("native-sound-names.js", "text/javascript; charset=utf-8"),
          "/native-memory-lines.js": ("native-memory-lines.js", "text/javascript; charset=utf-8"),
          "/native-sound-list.js": ("native-sound-list.js", "text/javascript; charset=utf-8"),
          "/native-sound-startup.js": ("native-sound-startup.js", "text/javascript; charset=utf-8"),
          "/native-pet-lnz-clothing.js": ("native-pet-lnz-clothing.js", "text/javascript; charset=utf-8"),
          "/native-lnz-clothing-descriptors.js": ("native-lnz-clothing-descriptors.js", "text/javascript; charset=utf-8"),
          "/native-pet-utility-sprites.js": ("native-pet-utility-sprites.js", "text/javascript; charset=utf-8"),
          "/native-sound-cache.js": ("native-sound-cache.js", "text/javascript; charset=utf-8"),
          "/native-frame-data.js": ("native-frame-data.js", "text/javascript; charset=utf-8"),
          "/native-script-storage.js": ("native-script-storage.js", "text/javascript; charset=utf-8"),
          "/native-action-residency.js": ("native-action-residency.js", "text/javascript; charset=utf-8"),
          "/native-frame-data-destruction.js": ("native-frame-data-destruction.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-cache.js": ("native-raw-frame-cache.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-release.js": ("native-raw-frame-release.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-modification.js": ("native-raw-frame-modification.js", "text/javascript; charset=utf-8"),
          "/native-raw-ball-modifiers.js": ("native-raw-ball-modifiers.js", "text/javascript; charset=utf-8"),
          "/native-raw-frame-alignment.js": ("native-raw-frame-alignment.js", "text/javascript; charset=utf-8"),
          "/native-raw-body-legs.js": ("native-raw-body-legs.js", "text/javascript; charset=utf-8"),
          "/native-raw-face-head.js": ("native-raw-face-head.js", "text/javascript; charset=utf-8"),
          "/native-raw-ears-feet.js": ("native-raw-ears-feet.js", "text/javascript; charset=utf-8"),
          "/raw-frame-data.js": ("raw-frame-data.js", "text/javascript; charset=utf-8"),
          "/native-base-ball-sizes.js": ("native-base-ball-sizes.js", "text/javascript; charset=utf-8"),
          "/native-fatness-offsets.js": ("native-fatness-offsets.js", "text/javascript; charset=utf-8"),
          "/native-initial-frame-sizing.js": ("native-initial-frame-sizing.js", "text/javascript; charset=utf-8"),
          "/native-dynamic-ball-sizes.js": ("native-dynamic-ball-sizes.js", "text/javascript; charset=utf-8"),
          "/raw-frame-directory.js": ("raw-frame-directory.js", "text/javascript; charset=utf-8"),
          "/raw-frame-size-data.js": ("raw-frame-size-data.js", "text/javascript; charset=utf-8"),
          "/pet-willingness.js": ("pet-willingness.js", "text/javascript; charset=utf-8"),
          "/sprite-relationships.js": ("sprite-relationships.js", "text/javascript; charset=utf-8"),
          "/native-goals.js": ("native-goals.js", "text/javascript; charset=utf-8"),
          "/tests/pet-save": (WEB_ROOT.parent / "tests" / "petz" / "pet-save.html", "text/html; charset=utf-8"),
          "/tests/petz/pet-save.test.js": (WEB_ROOT.parent / "tests" / "petz" / "pet-save.test.js", "text/javascript; charset=utf-8"),
          "/tests/breed-file": (WEB_ROOT.parent / "tests" / "petz" / "breed-file.html", "text/html; charset=utf-8"),
          "/tests/petz/breed-file.test.js": (WEB_ROOT.parent / "tests" / "petz" / "breed-file.test.js", "text/javascript; charset=utf-8"),
          "/script-vm.js": ("script-vm.js", "text/javascript; charset=utf-8"),
          "/transitions.js": ("transitions.js", "text/javascript; charset=utf-8"),
          "/tests/scripts": (WEB_ROOT.parent / "tests" / "petz" / "scripts.html", "text/html; charset=utf-8"),
          "/tests/petz/script-vm.test.js": (WEB_ROOT.parent / "tests" / "petz" / "script-vm.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-action-resets.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-action-resets.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-docking-actions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-docking-actions.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-pickup-action.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-pickup-action.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-play-actions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-play-actions.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-locomotion-action.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-locomotion-action.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-pet-state.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-pet-state.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-reset.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-reset.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-sprite-kinematics.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-sprite-kinematics.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-locomotion-reached.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-locomotion-reached.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-toy-mouth-distance.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-toy-mouth-distance.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-rand.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-rand.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-operands.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-operands.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-compress.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-compress.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-script-queue.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-script-queue.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-fudger-setup.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-fudger-setup.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-fudger-step.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-fudger-step.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-fudger-controls.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-fudger-controls.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-fudger-pass.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-fudger-pass.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-state.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-state.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-playback.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-playback.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-reference.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-reference.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-playback-context.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-playback-context.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-light-frame-update.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-light-frame-update.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-update.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-update.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-geometry.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-geometry.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-secondary-playback.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-secondary-playback.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-controller-commands.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-controller-commands.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-effects.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-effects.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-requests.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-requests.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-blocks.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-blocks.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-layered-actions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-layered-actions.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stack-scheduling.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stack-scheduling.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-script-callbacks.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-script-callbacks.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-stored-actions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-stored-actions.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-primary-action-commands.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-primary-action-commands.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-action-transitions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-action-transitions.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-gaze-targets.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-gaze-targets.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-gaze-commands.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-gaze-commands.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-dialog-coordination.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-dialog-coordination.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-spatial-commands.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-spatial-commands.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-offsets.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-offsets.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-sprite-selectors.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-sprite-selectors.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-sound-playback.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-sound-playback.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-sound-names.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-sound-names.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-sound-cache.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-sound-cache.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-data.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-data.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-script-storage.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-script-storage.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-action-residency.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-action-residency.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-data-destruction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-data-destruction.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-cache.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-cache.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-release.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-release.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-modification.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-modification.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-ball-modifiers.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-ball-modifiers.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-alignment.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-alignment.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-body-legs.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-body-legs.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-face-head.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-face-head.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-ears-feet.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-ears-feet.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/raw-frame-data.test.js": (WEB_ROOT.parent / "tests" / "petz" / "raw-frame-data.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-base-ball-sizes.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-base-ball-sizes.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-fatness-offsets.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-fatness-offsets.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-initial-frame-sizing.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-initial-frame-sizing.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-dynamic-ball-sizes.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-dynamic-ball-sizes.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/raw-frame-directory.test.js": (WEB_ROOT.parent / "tests" / "petz" / "raw-frame-directory.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/raw-frame-size-data.test.js": (WEB_ROOT.parent / "tests" / "petz" / "raw-frame-size-data.test.js", "text/javascript; charset=utf-8"),
          "/tests/renderer": (WEB_ROOT.parent / "tests" / "petz" / "renderer.html", "text/html; charset=utf-8"),
          "/tests/petz/renderer.test.js": (WEB_ROOT.parent / "tests" / "petz" / "renderer.test.js", "text/javascript; charset=utf-8"),
          "/style.css": ("style.css", "text/css; charset=utf-8")}
# The game chooser (PETZ_GAME_CHOOSER, petz/game_chooser.py; off by default): its page (web/games/) and the page of
# Oddballz, the second game (web/oddballz/). These routes are answered only when the chooser is on (do_GET); "/" is
# Petz 5's page either way.
CHOOSER_STATIC = {GAMES_PAGE: ("games/index.html", "text/html; charset=utf-8"),
                  "/games/chooser.css": ("games/chooser.css", "text/css; charset=utf-8"),
                  "/games/chooser.js": ("games/chooser.js", "text/javascript; charset=utf-8"),
                  ODDBALLZ_PAGE: ("oddballz/index.html", "text/html; charset=utf-8"),
                  "/oddballz/app.js": ("oddballz/app.js", "text/javascript; charset=utf-8"),
                  "/oddballz/art.js": ("oddballz/art.js", "text/javascript; charset=utf-8"),
                  "/oddballz/ballz.js": ("oddballz/ballz.js", "text/javascript; charset=utf-8"),
                  "/oddballz/bundle.js": ("oddballz/bundle.js", "text/javascript; charset=utf-8"),
                  "/oddballz/help-pictures.js": ("oddballz/help-pictures.js", "text/javascript; charset=utf-8"),
                  "/oddballz/creature.js": ("oddballz/creature.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cursor.js": ("oddballz/cursor.js", "text/javascript; charset=utf-8"),
                  "/oddballz/draw.js": ("oddballz/draw.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg.js": ("oddballz/egg.js", "text/javascript; charset=utf-8"),
                  "/oddballz/fudger.js": ("oddballz/fudger.js", "text/javascript; charset=utf-8"),
                  "/oddballz/input.js": ("oddballz/input.js", "text/javascript; charset=utf-8"),
                  "/oddballz/lnz.js": ("oddballz/lnz.js", "text/javascript; charset=utf-8"),
                  "/oddballz/background-options.js": ("oddballz/background-options.js", "text/javascript; charset=utf-8"),
                  "/oddballz/playpen.js": ("oddballz/playpen.js", "text/javascript; charset=utf-8"),
                  "/oddballz/pointer.js": ("oddballz/pointer.js", "text/javascript; charset=utf-8"),
                  "/oddballz/raster.js": ("oddballz/raster.js", "text/javascript; charset=utf-8"),
                  "/oddballz/script.js": ("oddballz/script.js", "text/javascript; charset=utf-8"),
                  "/oddballz/shape.js": ("oddballz/shape.js", "text/javascript; charset=utf-8"),
                  "/oddballz/slider.js": ("oddballz/slider.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-sliders.js": ("oddballz/cat-sliders.js", "text/javascript; charset=utf-8"),
                  "/oddballz/food-settings.js": ("oddballz/food-settings.js", "text/javascript; charset=utf-8"),
                  "/oddballz/food.js": ("oddballz/food.js", "text/javascript; charset=utf-8"),
                  "/oddballz/physical-owner.js": ("oddballz/physical-owner.js", "text/javascript; charset=utf-8"),
                  "/oddballz/grub-jar.js": ("oddballz/grub-jar.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-reinforcement.js": ("oddballz/cat-reinforcement.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-petting-input.js": ("oddballz/cat-petting-input.js", "text/javascript; charset=utf-8"),
                  "/oddballz/resting.js": ("oddballz/resting.js", "text/javascript; charset=utf-8"),
                  "/oddballz/tricks.js": ("oddballz/tricks.js", "text/javascript; charset=utf-8"),
                  "/oddballz/food-targets.js": ("oddballz/food-targets.js", "text/javascript; charset=utf-8"),
                  "/oddballz/food-reaction-globals.js": ("oddballz/food-reaction-globals.js", "text/javascript; charset=utf-8"),
                  "/oddballz/slime-food.js": ("oddballz/slime-food.js", "text/javascript; charset=utf-8"),
                  "/oddballz/food-filmstrip.js": ("oddballz/food-filmstrip.js", "text/javascript; charset=utf-8"),
                  "/oddballz/eating-object.js": ("oddballz/eating-object.js", "text/javascript; charset=utf-8"),
                  "/oddballz/gathering-pickup.js": ("oddballz/gathering-pickup.js", "text/javascript; charset=utf-8"),
                  "/oddballz/gathering-return.js": ("oddballz/gathering-return.js", "text/javascript; charset=utf-8"),
                  "/oddballz/fetch.js": ("oddballz/fetch.js", "text/javascript; charset=utf-8"),
                  "/oddballz/flying.js": ("oddballz/flying.js", "text/javascript; charset=utf-8"),
                  "/oddballz/gathering.js": ("oddballz/gathering.js", "text/javascript; charset=utf-8"),
                  "/oddballz/curious.js": ("oddballz/curious.js", "text/javascript; charset=utf-8"),
                  "/oddballz/curious-actions.js": ("oddballz/curious-actions.js", "text/javascript; charset=utf-8"),
                  "/oddballz/idle.js": ("oddballz/idle.js", "text/javascript; charset=utf-8"),
                  "/oddballz/explore-site.js": ("oddballz/explore-site.js", "text/javascript; charset=utf-8"),
                  "/oddballz/big-metal-ball.js": ("oddballz/big-metal-ball.js", "text/javascript; charset=utf-8"),
                  "/oddballz/metal-ball-contacts.js": ("oddballz/metal-ball-contacts.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sprayed.js": ("oddballz/sprayed.js", "text/javascript; charset=utf-8"),
                  "/oddballz/magnet.js": ("oddballz/magnet.js", "text/javascript; charset=utf-8"),
                  "/oddballz/magnet-cat.js": ("oddballz/magnet-cat.js", "text/javascript; charset=utf-8"),
                  "/oddballz/magnet-reaction.js": ("oddballz/magnet-reaction.js", "text/javascript; charset=utf-8"),
                  "/oddballz/pop-box.js": ("oddballz/pop-box.js", "text/javascript; charset=utf-8"),
                  "/oddballz/pop-box-tunes.js": ("oddballz/pop-box-tunes.js", "text/javascript; charset=utf-8"),
                  "/oddballz/toy-settings.js": ("oddballz/toy-settings.js", "text/javascript; charset=utf-8"),
                  "/oddballz/atomic-ball.js": ("oddballz/atomic-ball.js", "text/javascript; charset=utf-8"),
                  "/oddballz/swallowed-magnet.js": ("oddballz/swallowed-magnet.js", "text/javascript; charset=utf-8"),
                  "/oddballz/affection.js": ("oddballz/affection.js", "text/javascript; charset=utf-8"),
                  "/oddballz/singing.js": ("oddballz/singing.js", "text/javascript; charset=utf-8"),
                  "/oddballz/look-objects.js": ("oddballz/look-objects.js", "text/javascript; charset=utf-8"),
                  "/oddballz/attacking.js": ("oddballz/attacking.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-attachment.js": ("oddballz/cat-attachment.js", "text/javascript; charset=utf-8"),
                  "/oddballz/fear.js": ("oddballz/fear.js", "text/javascript; charset=utf-8"),
                  "/oddballz/scary.js": ("oddballz/scary.js", "text/javascript; charset=utf-8"),
                  "/oddballz/playing.js": ("oddballz/playing.js", "text/javascript; charset=utf-8"),
                  "/oddballz/locomotion.js": ("oddballz/locomotion.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-calendar.js": ("oddballz/cat-calendar.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-periodic.js": ("oddballz/cat-periodic.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-periodic-coat.js": ("oddballz/cat-periodic-coat.js", "text/javascript; charset=utf-8"),
                  "/oddballz/snow.js": ("oddballz/snow.js", "text/javascript; charset=utf-8"),
                  "/oddballz/fire.js": ("oddballz/fire.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-events.js": ("oddballz/cat-events.js", "text/javascript; charset=utf-8"),
                  "/oddballz/raygun.js": ("oddballz/raygun.js", "text/javascript; charset=utf-8"),
                  "/oddballz/quark.js": ("oddballz/quark.js", "text/javascript; charset=utf-8"),
                  "/oddballz/flavor-picker.js": ("oddballz/flavor-picker.js", "text/javascript; charset=utf-8"),
                  "/oddballz/dropper.js": ("oddballz/dropper.js", "text/javascript; charset=utf-8"),
                  "/oddballz/robo-pogo.js": ("oddballz/robo-pogo.js", "text/javascript; charset=utf-8"),
                  "/oddballz/jack-head.js": ("oddballz/jack-head.js", "text/javascript; charset=utf-8"),
                  "/oddballz/snow-collision.js": ("oddballz/snow-collision.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cat-sound.js": ("oddballz/cat-sound.js", "text/javascript; charset=utf-8"),
                  "/oddballz/petting.js": ("oddballz/petting.js", "text/javascript; charset=utf-8"),
                  "/oddballz/lollipop.js": ("oddballz/lollipop.js", "text/javascript; charset=utf-8"),
                  "/oddballz/lollipop-geometry.js": ("oddballz/lollipop-geometry.js", "text/javascript; charset=utf-8"),
                  "/oddballz/suckling.js": ("oddballz/suckling.js", "text/javascript; charset=utf-8"),
                  "/oddballz/lollipop-approach.js": ("oddballz/lollipop-approach.js", "text/javascript; charset=utf-8"),
                  "/oddballz/camera.js": ("oddballz/camera.js", "text/javascript; charset=utf-8"),
                  "/oddballz/photo-page.js": ("oddballz/photo-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/photo-gallery-data.js": ("oddballz/photo-gallery-data.js", "text/javascript; charset=utf-8"),
                  "/oddballz/photo-library.js": ("oddballz/photo-library.js", "text/javascript; charset=utf-8"),
                  "/oddballz/shelf-contents.js": ("oddballz/shelf-contents.js", "text/javascript; charset=utf-8"),
                  "/oddballz/shelf-popup.js": ("oddballz/shelf-popup.js", "text/javascript; charset=utf-8"),
                  "/oddballz/stage-contents.js": ("oddballz/stage-contents.js", "text/javascript; charset=utf-8"),
                  "/oddballz/text-tips.js": ("oddballz/text-tips.js", "text/javascript; charset=utf-8"),
                  "/oddballz/text-tips-canvas.js": ("oddballz/text-tips-canvas.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-queue.js": ("oddballz/sound-queue.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-wave.js": ("oddballz/sound-wave.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-pack.js": ("oddballz/egg-pack.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-pack-import.js": ("oddballz/egg-pack-import.js", "text/javascript; charset=utf-8"),
                  "/oddballz/shelf-sound.js": ("oddballz/shelf-sound.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-admission.js": ("oddballz/sound-admission.js", "text/javascript; charset=utf-8"),
                  "/oddballz/response-sound.js": ("oddballz/response-sound.js", "text/javascript; charset=utf-8"),
                  "/oddballz/brain.js": ("oddballz/brain.js", "text/javascript; charset=utf-8"),
                  "/oddballz/model.js": ("oddballz/model.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-table.js": ("oddballz/sound-table.js", "text/javascript; charset=utf-8"),
                  "/oddballz/states.js": ("oddballz/states.js", "text/javascript; charset=utf-8"),
                  "/oddballz/storage.js": ("oddballz/storage.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-info.js": ("oddballz/egg-info.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-profile-page.js": ("oddballz/egg-profile-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-profile-import.js": ("oddballz/egg-profile-import.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-info-page.js": ("oddballz/egg-info-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/texture.js": ("oddballz/texture.js", "text/javascript; charset=utf-8"),
                  "/oddballz/world.js": ("oddballz/world.js", "text/javascript; charset=utf-8"),
                  "/oddballz/style.css": ("oddballz/style.css", "text/css; charset=utf-8"),
                  "/oddballz/content/status.json": ("oddballz/content/status.json", "application/json; charset=utf-8"),
                  "/oddballz/icons/favicon.ico": ("oddballz/icons/favicon.ico", "image/x-icon"),
                  "/oddballz/icons/icon-32.png": ("oddballz/icons/icon-32.png", "image/png"),
                  "/oddballz/icons/icon-192.png": ("oddballz/icons/icon-192.png", "image/png")}
STATIC.update(CHOOSER_STATIC)
LOG = logging.getLogger("petz")


class PetzHTTPServer(ThreadingHTTPServer):
    # Cold module loading can overflow the standard five-connection backlog.
    request_queue_size = 128
    max_request_threads = 64

    def __init__(self, *args, **kwargs):
        self._request_slots = threading.BoundedSemaphore(self.max_request_threads)
        super().__init__(*args, **kwargs)

    def process_request(self, request, client_address):
        # Bound workers before ThreadingMixIn creates a thread, including clients
        # that have not sent their request headers yet.
        if not self._request_slots.acquire(blocking=False):
            self.shutdown_request(request)
            return
        try:
            request.settimeout(10)
            super().process_request(request, client_address)
        except BaseException:
            self._request_slots.release()
            raise

    def process_request_thread(self, request, client_address):
        try:
            super().process_request_thread(request, client_address)
        finally:
            self._request_slots.release()

class RequestError(ValueError):
    """Invalid HTTP query parameters."""


def query_value(query: dict[str, list[str]], key: str) -> str | None:
    values = query.get(key)
    if values is None:
        return None
    if len(values) != 1 or not values[0]:
        raise RequestError(f"{key} must have exactly one non-empty value")
    return values[0]


def query_integer(query: dict[str, list[str]], key: str, *, max_digits: int = 8) -> int | None:
    value = query_value(query, key)
    if value is None:
        return None
    if not value.isascii() or not value.isdigit() or len(value) > max_digits:
        raise RequestError(f"{key} must be a non-negative integer of at most {max_digits} digits")
    return int(value)


def query_variation_seed(query: dict[str, list[str]]) -> int | None:
    seed = query_integer(query, "variationSeed", max_digits=10)
    if seed is not None and seed > 0xffffffff:
        raise RequestError("variationSeed must be an unsigned 32-bit integer")
    return seed


def handler_for(store: AssetStore | None = None, audio_root: Path = AUDIO_ROOT,
                texture_root: Path = TEXTURE_ROOT, pet_sample_root: Path = PET_SAMPLE_ROOT,
                font_packet_path: Path = ASSET_ROOT / "native-fonts.json",
                application_bundle_root: Path | None = None, runtime_config: dict | None = None,
                voice_root: Path = VOICE_ROOT, web_root: Path = WEB_ROOT,
                content_images: Path = WEB_ROOT / "content" / "images",
                crash_report_config=None, prepared_runtime=None, rehoming_config=None, mods_config=None,
                public_url: str | None = None, kept_voice_root: Path | None = None,
                game_chooser: bool | None = None, oddballz_bundle_root: Path | None = None) -> type[BaseHTTPRequestHandler]:
    # web_root serves the STATIC game modules: web/ (checked source, the default
    # here and in tests) or the release build of tools/shared/build_release.py.
    # kept_voice_root: the folder of the voice files a browser keeps (petz/voice_engine.py); without one it is
    # PETZ_VOICE_ENGINE_DIR, else voice_root, and none at all for a prepared runtime, which does not contain them.
    if (store is None) == (prepared_runtime is None):
        raise ValueError('Supply either imported source assets or a prepared runtime')
    if prepared_runtime is not None:
        from petz.runtime_assets import RuntimeAssets
        if not isinstance(prepared_runtime, RuntimeAssets):
            raise TypeError('Expected validated RuntimeAssets')
        if application_bundle_root is not None:
            raise ValueError('Prepared runtime owns its application bundle path')
        application_bundle_root = prepared_runtime.application_bundle_root
        help_packet = prepared_runtime.help_packet
        voice_root = prepared_runtime.voice_root
        kept_voice_root = kept_voice_root or load_voice_engine_dir()
    else:
        kept_voice_root = kept_voice_root or load_voice_engine_dir() or voice_root
        application_bundle_root = application_bundle_root or font_packet_path.parent / "native-application"
        help_packet = font_packet_path.parent / HELP_PACKET
    runtime_config = dict(load_runtime_config() if runtime_config is None else runtime_config)
    build_id = report_build_id(web_root)
    reports = CrashReportStore(crash_report_config or load_crash_report_config(),
        served_roots=(web_root, prepared_runtime.root if prepared_runtime is not None else ASSET_ROOT, content_images), build_id=build_id)
    runtime_config['buildId'] = build_id
    if reports.config.enabled:
        runtime_config['crashReports'] = {
            'enabled': True, 'maxBytes': reports.config.max_bytes, 'buildId': build_id,
            'screenshotEnabled': reports.config.screenshot_enabled,
            'savedDataEnabled': reports.config.saved_data_enabled,
            'maxScreenshotBytes': reports.config.max_screenshot_bytes,
            'maxSavedDataBytes': reports.config.max_saved_data_bytes,
            'maxRequestBytes': reports.config.max_request_bytes}
    else:
        runtime_config.pop('crashReports', None)
    # Rehoming (port addition, off by default): pets given up for other players, petz/rehoming.py.
    rehoming_config = rehoming_config or load_rehoming_config()
    rehoming = RehomingStore(rehoming_config, served_roots=(web_root, prepared_runtime.root if prepared_runtime is not None else ASSET_ROOT, content_images),
                             breeds=load_breeds(web_root) if rehoming_config.enabled else ())
    if rehoming_config.enabled:
        runtime_config['rehoming'] = {'enabled': True, 'maxPetBytes': rehoming_config.max_pet_bytes, 'visitSeconds': rehoming_config.visit_seconds}
        if rehoming.names is not None:
            # The name check of shared pets is on: the page fetches its rules (/api/rehoming/name-rules) when a player may share a pet.
            runtime_config['rehoming']['nameFilter'] = True
    else:
        runtime_config.pop('rehoming', None)
    # Mods (port addition, off by default): the page's installer settings and the origins it may fetch from, petz/mods.py.
    mods_config = mods_config or load_mods_config()
    if mods_config.enabled:
        runtime_config['mods'] = mods_config.public()
    else:
        runtime_config.pop('mods', None)
    mods_connect = "connect-src 'self' " + ' '.join(mods_config.connect_sources()) + '; ' if mods_config.connect_sources() else ''
    # The site's public address for the entry page's link-preview tags (PETZ_PUBLIC_URL, petz/public_url.py); '' is none.
    public_url = load_public_url() if public_url is None else public_url
    # The game chooser (off by default): on, its pages are served and the game is told (its Welcome page's Games button).
    chooser = load_game_chooser() if game_chooser is None else game_chooser
    if chooser:
        runtime_config['gameChooser'] = True
    else:
        runtime_config.pop('gameChooser', None)
    # The Oddballz bundle's folder (python -m tools.oddballz.assets bundle), sent only with the chooser on; a server
    # without it answers its addresses as files that are not there.
    if oddballz_bundle_root is None:
        oddballz_bundle_root = (prepared_runtime.oddballz_bundle_root if prepared_runtime is not None
                               else ASSET_ROOT.parent / "oddballz" / "bundle")
    scripts = ScriptLibrary(store) if store is not None else None
    sounds = SoundLibrary(store, audio_root) if store is not None else None
    textures = TextureLibrary(store, texture_root) if store is not None else None
    toolbox = ToolboxAssets(store) if store is not None else None
    cursors = CursorAssets(store) if store is not None else None

    class Handler(BaseHTTPRequestHandler):
        header_timeout = 10
        body_timeout = 5

        def is_voice_worker_response(self):
            return urlsplit(self.path).path in VOICE_WORKER_SCRIPTS

        def abort_request(self):
            try:
                self.connection.shutdown(socket.SHUT_RDWR)
            except OSError:
                pass

        def handle_one_request(self):
            # Absolute header deadline, not an inactivity timeout a drip-fed
            # request can extend indefinitely. Timer count is worker-bounded.
            self._header_deadline = threading.Timer(self.header_timeout, self.abort_request)
            self._header_deadline.daemon = True
            self._header_deadline.start()
            try:
                super().handle_one_request()
            except (ConnectionError, TimeoutError):
                self.close_connection = True
            finally:
                self._header_deadline.cancel()

        def parse_request(self):
            try:
                return super().parse_request()
            finally:
                self._header_deadline.cancel()

        def log_request(self, code='-', size='-'):
            # Rejected upload floods must not become an unbounded access log.
            path = getattr(self, 'path', '').partition('?')[0]
            if path != '/api/crash-reports' and not path.startswith('/api/rehoming/'):
                super().log_request(code, size)

        # Headers and body are two writes: with Nagle's algorithm a small body waits for the client's delayed
        # acknowledgement of the headers (tens to hundreds of milliseconds per small file).
        disable_nagle_algorithm = True

        def response_cache(self, status: int, body: bytes, content_type: str):
            # Development responses stay fresh; production opts in per route.
            return "no-store", None

        def shared_cache(self, status: int):
            # What a CDN or caching proxy in front of the server may do (CDN-Cache-Control), when that differs
            # from what the browser is told in Cache-Control; production opts in per route.
            return None

        def entry_page(self, raw: bytes) -> bytes:
            # index.html (and the chooser's page) as it is sent: with PETZ_PUBLIC_URL its link-preview tags carry full addresses.
            return with_public_url(raw, public_url, urlsplit(self.path).path)

        def send_file(self, path: Path, content_type: str) -> None:
            body = path.read_bytes()
            self.send_data(200, self.entry_page(body) if urlsplit(self.path).path in ("/", GAMES_PAGE) else body, content_type)

        def send_data(self, status: int, body: bytes, content_type: str, *, content_encoding=None, vary=None) -> None:
            cache_control, etag = self.response_cache(status, body, content_type)
            if status == 200 and self.command == "GET" and etag is not None:
                condition = ",".join(self.headers.get_all("If-None-Match", [])).strip()
                tag = r'(?:W/)?"[\x21\x23-\x7e\x80-\xff]*"'
                valid_list = re.fullmatch(r"\s*" + tag + r"(?:\s*,\s*" + tag + r")*\s*", condition)
                if condition == "*" or (valid_list and any(
                        match.group().removeprefix("W/") == etag
                        for match in re.finditer(tag, condition))):
                    status = 304
            self.send_response(status)
            self.send_header("Content-Type", content_type)
            if content_encoding is not None:
                self.send_header("Content-Encoding", content_encoding)
            if vary is not None:
                self.send_header("Vary", vary)
            if status not in (204, 304):
                self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", cache_control)
            shared = self.shared_cache(status)
            if shared is not None:
                self.send_header("CDN-Cache-Control", shared)
            if etag is not None:
                self.send_header("ETag", etag)
            self.send_header("X-Content-Type-Options", "nosniff")
            # Cross-origin isolation enables SharedArrayBuffer for the worker Application.
            self.send_header("Cross-Origin-Opener-Policy", "same-origin")
            self.send_header("Cross-Origin-Embedder-Policy", "require-corp")
            # The page and the game worker (a dedicated worker takes the policy of
            # its script response) may compile WebAssembly for the pixel kernels
            # (native-wasm-kernels.js), but never eval or the Function constructor.
            # Only the optional voice engine's own worker scripts also get
            # 'unsafe-eval', which the engine's Emscripten bindings need.
            voice_worker = self.is_voice_worker_response()
            self.send_header("Content-Security-Policy",
                             "default-src 'self'; img-src 'self' blob:; " + mods_connect
                             + ("script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; " if voice_worker else "script-src 'self' 'wasm-unsafe-eval'; ")
                             + "style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
            # Only this origin may ask for the microphone (voice commands, off by default).
            self.send_header("Permissions-Policy", "microphone=(self)")
            self.end_headers()
            if status not in (204, 304):
                self.wfile.write(body)

        def send_json(self, status: int, payload: dict) -> None:
            self.send_data(status, json.dumps(payload).encode(), "application/json")

        def json_body(self, limit: int, label: str, *, unique_keys=False, before_parse=None) -> object:
            lengths = self.headers.get_all("Content-Length", [])
            if (len(lengths) != 1 or not lengths[0].isascii() or not lengths[0].isdigit()
                    or len(lengths[0]) > len(str(limit)) or not 0 < int(lengths[0]) <= limit
                    or self.headers.get_all("Transfer-Encoding", [])):
                raise RequestError(f"{label} requires a single Content-Length of 1 to {limit} bytes")
            if (len(self.headers.get_all('Content-Type', [])) != 1
                    or self.headers.get_content_type() != "application/json"
                    or self.headers.get_all('Content-Encoding', [])):
                raise RequestError(f"{label} requires application/json")
            self.connection.settimeout(self.body_timeout)
            deadline = threading.Timer(self.body_timeout, self.abort_request)
            deadline.daemon = True
            deadline.start()
            try:
                data = self.rfile.read(int(lengths[0]))
            finally:
                deadline.cancel()
            if len(data) != int(lengths[0]):
                raise RequestError(f"Truncated {label.lower()} body")
            try:
                if before_parse is not None:
                    before_parse(data)
                def object_pairs(rows):
                    result = {}
                    for key, value in rows:
                        if key in result:
                            raise ValueError('Duplicate JSON key')
                        result[key] = value
                    return result
                return json.loads(data, object_pairs_hook=object_pairs if unique_keys else None)
            except (ValueError, RecursionError) as exc:
                raise RequestError(f"Invalid {label.lower()} JSON") from exc

        @staticmethod
        def frame_ids(value: object, limit: int) -> list[int]:
            if (not isinstance(value, list) or not 1 <= len(value) <= limit
                    or any(type(frame) is not int or not 0 <= frame < 0x40000000 for frame in value)):
                raise RequestError(f"frameIds must contain 1 to {limit} non-negative frame integers")
            return value

        def do_POST(self) -> None:
            self.close_connection = True
            parsed = urlsplit(self.path)
            if parsed.path == '/api/crash-reports':
                self.crash_report(parsed)
                return
            if parsed.path.startswith('/api/rehoming/'):
                self.rehoming_post(parsed)
                return
            if store is None:
                self.send_json(404, {"error": "Not found"})
                return
            individual = parsed.path.startswith("/api/individual-preview/")
            prefix = "/api/individual-preview/" if individual else "/api/frames/"
            breed_id = parsed.path.removeprefix(prefix)
            if not parsed.path.startswith(prefix) or breed_id not in store.breeds:
                self.send_json(404, {"error": "Unknown individual preview breed" if individual else "Unknown frame endpoint or breed"})
                return
            try:
                payload = self.json_body(1048576 if individual else 65536,
                                         "Individual preview request" if individual else "Frame request")
                if individual:
                    if (parsed.query or not isinstance(payload, dict)
                            or set(payload) - {"rawResources"} not in ({"adult", "juvenile", "animation"}, {"adult", "juvenile", "frameIds"})):
                        raise RequestError("Individual preview requires adult, juvenile and either animation or frameIds, without query parameters")
                    if "rawResources" in payload and type(payload["rawResources"]) is not bool:
                        raise RequestError("rawResources must be a boolean")
                    if "frameIds" in payload:
                        frames = self.frame_ids(payload["frameIds"], 256)
                        model, rows = store.individual_model(breed_id, payload["adult"], payload["juvenile"], frame_ids=frames)
                    else:
                        animation = payload["animation"]
                        if type(animation) is not int or not 0 <= animation <= 4095:
                            raise RequestError("Individual animation must be an integer from 0 to 4095")
                        model, rows = store.individual_model(breed_id, payload["adult"], payload["juvenile"], animation)
                    texture_payload = textures.individual(breed_id, rows, model)
                    result = {"model": model, "textures": texture_payload}
                    if payload.get("rawResources", False):
                        result["rawResources"] = store.individual_raw_resources(breed_id, model["resourceFrameIds"])
                        compact = {key: value for key, value in model.items()
                                   if key not in ("rawFrames", "frameRotations", "frameFlags")}
                        compact["sizing"] = {key: value for key, value in model["sizing"].items() if key != "changes"}
                        result["model"] = compact
                    self.send_json(200, result)
                    return
                if not isinstance(payload, dict) or set(payload) != {"frameIds"}:
                    raise RequestError("Frame request must contain only frameIds")
                frames = self.frame_ids(payload["frameIds"], MAX_FRAME_TRACE)
                seed = query_variation_seed(parse_qs(parsed.query, keep_blank_values=True))
                self.send_json(200, store.model(breed_id, frame_ids=frames, variation_seed=seed))
            except RequestError as exc:
                if individual:
                    LOG.warning("Invalid individual preview request")
                else:
                    LOG.warning("Invalid frame request: %s", exc)
                self.send_json(400, {"error": str(exc)})
            except AssetError as exc:
                if individual:
                    LOG.warning("Individual preview failed")
                else:
                    LOG.warning("Frame request failed: %s", exc)
                self.send_json(422, {"error": str(exc)})
            except TimeoutError:
                message = "Individual preview body timed out" if individual else "Frame request body timed out"
                LOG.warning(message)
                self.send_json(408, {"error": message})
            except OSError:
                message = "Could not read individual preview assets" if individual else "Could not read requested frame assets"
                LOG.exception(message)
                self.send_json(500, {"error": message + "; see server log"})

        def crash_report(self, parsed):
            try:
                if parsed.query:
                    raise ReportRejected(400, 'Crash reports do not accept query parameters')
                if not reports.config.enabled:
                    raise ReportRejected(404, 'Crash reporting is disabled')
                origins, hosts = self.headers.get_all('Origin', []), self.headers.get_all('Host', [])
                if len(origins) != 1 or len(hosts) != 1:
                    raise ReportRejected(403, 'Use the game page to send a report')
                origin = urlsplit(origins[0])
                if (origin.scheme not in ('http', 'https') or origin.netloc.lower() != hosts[0].lower()
                        or origin.username or origin.password or origin.path or origin.query or origin.fragment
                        or self.headers.get('Sec-Fetch-Site') not in (None, 'same-origin')):
                    raise ReportRejected(403, 'Use the game page to send a report')
                with reports.admission(self.client_address[0]):
                    # Forwarded address headers are deliberately untrusted.
                    lengths = self.headers.get_all('Content-Length', [])
                    if len(lengths) == 1 and lengths[0].isascii() and lengths[0].isdigit() and len(lengths[0]) <= 10 and int(lengths[0]) > reports.config.max_request_bytes:
                        raise ReportRejected(413, 'Crash report is too large')
                    payload = self.json_body(reports.config.max_request_bytes, 'Crash report', unique_keys=True,
                                             before_parse=validate_crash_report_json)
                    receipt = reports.save(payload)
                self.send_json(201, {'id': receipt})
            except ReportRejected as error:
                self.send_json(error.status, {'error': str(error)})
            except (RequestError, ValueError):
                self.send_json(400, {'error': 'Invalid crash report request'})
            except TimeoutError:
                self.send_json(408, {'error': 'Crash report upload timed out'})
            except OSError:
                self.send_json(503, {'error': 'Crash report storage is unavailable'})

        def rehoming_post(self, parsed):
            try:
                if parsed.query:
                    raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                if not rehoming.config.enabled:
                    raise RehomingRejected(404, 'Rehoming is disabled')
                origins, hosts = self.headers.get_all('Origin', []), self.headers.get_all('Host', [])
                origin = urlsplit(origins[0]) if len(origins) == 1 else None
                if (origin is None or len(hosts) != 1 or origin.scheme not in ('http', 'https') or origin.netloc.lower() != hosts[0].lower()
                        or origin.username or origin.password or origin.path or origin.query or origin.fragment
                        or self.headers.get('Sec-Fetch-Site') not in (None, 'same-origin')):
                    raise RehomingRejected(403, 'Use the game page')
                # Forwarded address headers are untrusted here; deploy/server.py maps a trusted proxy's.
                address = self.client_address[0]
                if parsed.path == '/api/rehoming/pets':
                    with rehoming.admission('upload', address):
                        lengths = self.headers.get_all('Content-Length', [])
                        if (len(lengths) == 1 and lengths[0].isascii() and lengths[0].isdigit() and len(lengths[0]) <= 10
                                and int(lengths[0]) > rehoming.config.max_request_bytes):
                            raise RehomingRejected(413, 'too-large')
                        result = rehoming.upload(self.json_body(rehoming.config.max_request_bytes, 'Pet upload', unique_keys=True))
                    self.send_json(201, result)
                    return
                match = re.fullmatch(r'/api/rehoming/pets/([0-9a-f]{24})/(claim|renew|adopted|release|withdraw)', parsed.path)
                if match is None:
                    raise RehomingRejected(404, 'Not found')
                pet, action = match.groups()
                if action == 'claim':
                    with rehoming.admission('visit', address):
                        if self.json_body(64, 'Adoption request', unique_keys=True) != {}:
                            raise RehomingRejected(400, 'Expected an empty adoption request')
                        result = rehoming.claim(pet, address)
                elif action == 'adopted':
                    result = rehoming.adopted(pet, self.json_body(256, 'Adoption request', unique_keys=True), address)
                else:
                    result = getattr(rehoming, action)(pet, self.json_body(256, 'Adoption request', unique_keys=True))
                self.send_json(200, result)
            except RehomingRejected as error:
                self.send_json(error.status, {'error': str(error)})
            except (RequestError, ValueError):
                self.send_json(400, {'error': 'Invalid rehoming request'})
            except TimeoutError:
                self.send_json(408, {'error': 'Rehoming request timed out'})
            except OSError:
                self.send_json(503, {'error': 'Rehomed pet storage is unavailable'})

        def do_GET(self) -> None:
            parsed = urlsplit(self.path)
            oddballz_file = ODDBALLZ_BUNDLE.fullmatch(parsed.path)
            if (parsed.path in CHOOSER_STATIC or oddballz_file) and not chooser:
                # The game chooser is off: its pages and Oddballz are answered as an address that does not exist.
                self.send_json(404, {"error": "Not found"})
                return
            if prepared_runtime is not None:
                # The prepared package contains gameplay data only. Even when
                # used without the deployment wrapper, never enter research
                # handlers that require an imported source AssetStore.
                public_api = parsed.path in {'/api/runtime-config', '/api/health', '/api/native-help', '/api/rehoming/pets', '/api/rehoming/name-rules',
                    '/api/voice-engine', '/api/voice-vocabulary'} or re.fullmatch(
                    r'/api/native-application/(?:manifest|[a-f0-9]{64})\.json|/api/native-application/[a-f0-9]{64}\.bin'
                    r'|/api/rehoming/pets/[0-9a-f]{24}/preview', parsed.path)
                static = STATIC.get(parsed.path)
                filename = str(static[0]).replace('\\', '/') if static else ''
                if (parsed.path.startswith('/api/') and not (public_api or oddballz_file) or parsed.path.startswith('/tests/')
                        or filename.startswith('../') or filename.endswith('.html') and parsed.path not in ('/', '/diagnostics.html', GAMES_PAGE, ODDBALLZ_PAGE)):
                    self.send_json(404, {'error': 'Not found'})
                    return
            try:
                if parsed.path == "/api/runtime-config":
                    self.send_json(200, runtime_config)
                elif parsed.path == "/" and {("runtime", "prototype"), ("view", "workbench")} & {
                        (key, value) for key, values in parse_qs(parsed.query).items() for value in values}:
                    # The game page has no prototype or workbench mode.
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                elif oddballz_file:
                    path = Path(oddballz_bundle_root) / oddballz_file.group(1) if oddballz_bundle_root is not None else None
                    if path is None or not path.is_file():
                        self.send_json(404, {"error": "Not found"})
                        return
                    self.send_file(path, "application/json" if path.suffix == ".json" else "application/octet-stream")
                elif image := re.fullmatch(r"/content/images/([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(png|jpe?g|gif|jxl))", parsed.path, re.I):
                    # Port addition: pictures of the editable Intro pages (web/content/intro-page-<n>.md).
                    images = Path(content_images).resolve(); path = (images / image.group(1)).resolve()
                    if not path.is_relative_to(images) or not path.is_file():
                        self.send_json(404, {"error": "Image not found"})
                        return
                    self.send_data(200, path.read_bytes(), {"png": "image/png", "gif": "image/gif", "jxl": "image/jxl"}.get(image.group(2).lower(), "image/jpeg"))
                elif re.fullmatch(r"/content/[a-z0-9]+(?:-[a-z0-9]+)*\.md", parsed.path):
                    content_root = (WEB_ROOT / "content").resolve()
                    path = (content_root / parsed.path.rsplit("/", 1)[-1]).resolve()
                    if not path.is_relative_to(content_root) or not path.is_file():
                        self.send_json(404, {"error": "Help page not found"})
                        return
                    self.send_data(200, path.read_bytes(), "text/markdown; charset=utf-8")
                elif parsed.path == "/browser-i18n.js":
                    try:
                        body = browser_i18n_module(web_root)
                    except ValueError:
                        LOG.exception("Could not materialize browser English catalog")
                        self.send_json(500, {"error": "Could not load browser English catalog; see server log"})
                        return
                    self.send_data(200, body, "text/javascript; charset=utf-8")
                elif parsed.path == "/content/changelog.json":
                    from petz.changelog import ChangelogError, read_changelog
                    try:
                        entries = read_changelog(Path(web_root) / "content" / "changelog")
                    except (ChangelogError, OSError):
                        LOG.exception("Could not read dated changelog")
                        self.send_json(500, {"error": "Could not load changelog; see server log"})
                        return
                    self.send_json(200, {"entries": entries})
                elif parsed.path in STATIC:
                    filename, content_type = STATIC[parsed.path]
                    self.send_file(web_root / filename, content_type)
                elif parsed.path == "/api/rehoming/pets":
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, {'pets': rehoming.list()})
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                    except OSError:
                        self.send_json(503, {'error': 'Rehomed pet storage is unavailable'})
                elif parsed.path == "/api/rehoming/name-rules":
                    # Rehoming: the rules of the name check, for the page's own check before an upload (petz/name_filter.py).
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, rehoming.name_rules())
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                elif listed := re.fullmatch(r'/api/rehoming/pets/([0-9a-f]{24})/preview', parsed.path):
                    # Rehoming: the facts and picture of one listed pet (petz/rehoming.py preview).
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, rehoming.preview(listed[1]))
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                    except OSError:
                        self.send_json(503, {'error': 'Rehomed pet storage is unavailable'})
                elif parsed.path == "/api/health":
                    self.send_json(200, {"status": "ok", "mode": "native-browser"})
                elif parsed.path == "/api/voice-vocabulary":
                    # Voice commands (off by default): the player's original resources.
                    if parsed.query:
                        raise RequestError("Voice vocabulary requests do not accept query parameters")
                    resources = prepared_runtime.voice_vocabulary if prepared_runtime is not None else native_voice_resources(store.resource_root)
                    self.send_json(200, {"resources": resources})
                elif parsed.path == "/api/voice-engine":
                    self.send_json(200, voice_engines(voice_root, kept_voice_root))
                elif parsed.path.startswith("/voice/"):
                    # The files a browser keeps come from their own folder; the optional Moonshine files from voice_root.
                    served = None if parsed.query else kept_voice_file(kept_voice_root, parsed.path) if parsed.path.startswith(KEPT_ROUTES) else voice_engine_file(voice_root, parsed.path)
                    if served is None:
                        self.send_json(404, {"error": "Voice engine file not found"})
                        return
                    self.send_file(served[0], served[1])
                elif parsed.path == "/api/catalog":
                    self.send_json(200, store.catalog())
                elif parsed.path == "/api/ui/toolbox":
                    if parsed.query:
                        raise RequestError("Toolbox requests do not accept query parameters")
                    self.send_json(200, toolbox.manifest())
                elif parsed.path == "/api/ui/cursor":
                    if parsed.query:
                        raise RequestError("Cursor requests do not accept query parameters")
                    self.send_json(200, cursors.manifest())
                elif parsed.path.startswith("/api/ui/cursor/"):
                    frame = parsed.path.removeprefix("/api/ui/cursor/")
                    if parsed.query or not frame.isascii() or not frame.isdigit() or len(frame) > 3:
                        raise RequestError("Expected original cursor frame number")
                    self.send_data(200, cursors.image(int(frame)), "image/png")
                elif parsed.path.startswith("/api/ui/toolbox/"):
                    parts = parsed.path.removeprefix("/api/ui/toolbox/").split("/")
                    if (parsed.query or len(parts) != 3 or
                            not parts[2].isascii() or not parts[2].isdigit() or len(parts[2]) > 3):
                        raise RequestError("Expected toolbox sprite/sequence/frame")
                    self.send_data(200, toolbox.image(parts[0], parts[1], int(parts[2])), "image/png")
                elif parsed.path.startswith("/api/foot-sprites/"):
                    if parsed.query:
                        raise RequestError("Foot sprite requests do not accept query parameters")
                    self.send_json(200, store.foot_sprite(parsed.path.removeprefix("/api/foot-sprites/")))
                elif parsed.path == "/api/pet-samples":
                    if parsed.query:
                        raise RequestError("Demo catalog does not accept query parameters")
                    self.send_json(200, {"pets": [
                        {"id": key, "name": name} for key, name in PET_SAMPLES.items()
                        if (pet_sample_root / name).is_file()]})
                elif parsed.path.startswith("/api/pet-samples/"):
                    key = parsed.path.removeprefix("/api/pet-samples/")
                    if parsed.query or key not in PET_SAMPLES or not (pet_sample_root / PET_SAMPLES[key]).is_file():
                        self.send_json(404, {"error": "Unknown private demo copy"})
                    else:
                        with (pet_sample_root / PET_SAMPLES[key]).open("rb") as source:
                            data = source.read(16 * 1024 * 1024 + 1)
                        if len(data) > 16 * 1024 * 1024:
                            raise AssetError("Demo copy exceeds the 16 MiB inspection limit")
                        self.send_data(200, data, "application/octet-stream")
                elif parsed.path.startswith(("/api/age-scales/", "/api/age-anatomy/")):
                    anatomy = parsed.path.startswith("/api/age-anatomy/")
                    prefix = "/api/age-anatomy/" if anatomy else "/api/age-scales/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    if set(query) - {"variationSeed"}:
                        raise RequestError("Age metadata accepts only the variationSeed query parameter")
                    seed = query_variation_seed(query)
                    self.send_json(200, store.age_anatomy(breed_id, variation_seed=seed) if anatomy else
                                   store.age_scales(breed_id, variation_seed=seed))
                elif parsed.path.startswith("/api/texture-model/"):
                    breed_id = parsed.path.removeprefix("/api/texture-model/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    animation = query_integer(query, "animation")
                    if animation is None:
                        raise RequestError("Texture body preview requires animation")
                    self.send_json(200, store.texture_model(breed_id, animation, variation_seed=query_variation_seed(query)))
                elif parsed.path.startswith("/api/native-application/"):
                    name = parsed.path.removeprefix("/api/native-application/")
                    # <file>?nostore is the same file for a loader that keeps its own verified copy (deploy/server.py answers it no-store).
                    if (parsed.query and (parsed.query != "nostore" or name == "manifest.json")) or not re.fullmatch(r"(?:manifest|[a-f0-9]{64})\.json|[a-f0-9]{64}\.bin", name):
                        raise RequestError("Invalid native application resource name")
                    path = (application_bundle_root / name).resolve()
                    if not path.is_relative_to(application_bundle_root.resolve()):
                        raise RequestError("Native application resource escaped its bundle")
                    if not path.is_file():
                        raise AssetError("Native application resources are missing; run python -m petz.native_application_bundle")
                    self.send_file(path, "application/octet-stream" if name.endswith(".bin") else "application/json")
                elif parsed.path == "/api/native-help":
                    # Help > Help...: the help viewer's packet, converted from the imported Petz5.hlp/Petz5.cnt.
                    if parsed.query:
                        raise RequestError("Native help does not accept query parameters")
                    if not help_packet.is_file():
                        raise AssetError("Help is not built; run python -m tools.petz.assets build")
                    self.send_data(200, help_packet.read_bytes(), "application/json")
                elif parsed.path == "/api/native-palette-sources":
                    if parsed.query:
                        raise RequestError("Native palette sources do not accept query parameters")
                    self.send_json(200, native_palette_sources(store))
                elif parsed.path == "/api/native-application-splash-fonts":
                    if parsed.query:
                        raise RequestError("Native font resources do not accept query parameters")
                    self.send_json(200, load_native_font_packet(font_packet_path.with_name("native-splash-fonts.json")))
                elif parsed.path == "/api/native-font-resources":
                    if parsed.query:
                        raise RequestError("Native font resources do not accept query parameters")
                    self.send_json(200, load_native_font_packet(font_packet_path))
                elif parsed.path == "/api/native-state-name-sources":
                    if parsed.query:
                        raise RequestError("Native state-name sources do not accept query parameters")
                    self.send_json(200, native_state_name_sources(store))
                elif parsed.path == "/api/native-shell-media-sources":
                    if parsed.query:
                        raise RequestError("Native shell media sources do not accept query parameters")
                    self.send_json(200, native_shell_media_sources(store))
                elif parsed.path == "/api/native-application-icon-sources":
                    if parsed.query:
                        raise RequestError("Native application icon sources do not accept query parameters")
                    self.send_json(200, native_application_icon_sources(store))
                elif parsed.path == "/api/native-application-splash-sources":
                    if parsed.query:
                        raise RequestError("Native application splash sources do not accept query parameters")
                    self.send_json(200, native_application_splash_sources(store))
                elif parsed.path == "/api/native-application-ui-sources":
                    if parsed.query:
                        raise RequestError("Native application UI sources do not accept query parameters")
                    self.send_json(200, native_application_ui_sources(store))
                elif parsed.path == "/api/native-adoption-resources":
                    if parsed.query:
                        raise RequestError("Native adoption resources do not accept query parameters")
                    self.send_json(200, native_adoption_resource_packet(store))
                elif parsed.path == "/api/native-family-room-resources":
                    if parsed.query:
                        raise RequestError("Native Family Room resources do not accept query parameters")
                    self.send_json(200, native_family_room_resource_packet(store))
                elif parsed.path == "/api/native-enchanted-box-resources":
                    if parsed.query:
                        raise RequestError("Native Enchanted Box resources do not accept query parameters")
                    self.send_json(200, native_enchanted_box_resource_packet(store))
                elif parsed.path == "/api/native-nursery-resources":
                    if parsed.query:
                        raise RequestError("Native Nursery resources do not accept query parameters")
                    self.send_json(200, native_nursery_resource_packet(store))
                elif parsed.path == "/api/native-mouse-resources":
                    if parsed.query:
                        raise RequestError("Native MouseSprite resources do not accept query parameters")
                    self.send_json(200, native_mouse_resource_packet(store))
                elif parsed.path == "/api/native-intro-resources":
                    if parsed.query:
                        raise RequestError("Native Intro Retail resources do not accept query parameters")
                    self.send_json(200, native_intro_resource_packet(store))
                elif parsed.path == "/api/native-editor-resources":
                    if parsed.query:
                        raise RequestError("Native Editor resources do not accept query parameters")
                    self.send_json(200, native_editor_resource_packet(store))
                elif parsed.path == "/api/native-case-resources":
                    if parsed.query:
                        raise RequestError("Native suitcase resources do not accept query parameters")
                    self.send_json(200, native_case_resource_packet(store))
                elif parsed.path == "/api/native-family-room-toy-resources":
                    if parsed.query:
                        raise RequestError("Native Family Room toy resources do not accept query parameters")
                    self.send_json(200, native_family_room_toy_resource_packet(store))
                elif parsed.path == "/api/native-case-toy-resources":
                    if parsed.query:
                        raise RequestError("Native suitcase toy resources do not accept query parameters")
                    self.send_json(200, native_case_toy_resource_packet(store))
                elif parsed.path.startswith("/api/native-sound-resources/"):
                    kind = parsed.path.removeprefix("/api/native-sound-resources/")
                    if parsed.query or kind not in ("cat", "dog", "common"):
                        raise RequestError("Native sound resources require cat, dog or common without query parameters")
                    self.send_json(200, native_sound_resource_packet(store, kind))
                elif parsed.path == "/api/native-toy-resources":
                    if parsed.query:
                        raise RequestError("Native starter toy resources do not accept query parameters")
                    self.send_json(200, native_toy_resource_packet(store))
                elif parsed.path.startswith("/api/native-startup-resources/"):
                    breed_id = parsed.path.removeprefix("/api/native-startup-resources/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Native startup resources do not accept query parameters")
                    self.send_json(200, native_startup_resource_packet(store, breed_id))
                elif parsed.path.startswith("/api/native-lnz-resources/"):
                    breed_id = parsed.path.removeprefix("/api/native-lnz-resources/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Native LnZ resources do not accept query parameters")
                    self.send_json(200, textures.native_lnz_resources(breed_id))
                elif parsed.path == "/api/native-clothing-catalog":
                    if parsed.query:
                        raise RequestError("Native clothing catalog does not accept query parameters")
                    self.send_json(200, native_clothing_catalog(store))
                elif parsed.path.startswith("/api/native-clothing-resources/"):
                    clothing_id = parsed.path.removeprefix("/api/native-clothing-resources/")
                    if parsed.query:
                        raise RequestError("Native clothing resources do not accept query parameters")
                    try:
                        packet = native_clothing_resource_packet(store, clothing_id)
                    except AssetError as exc:
                        if str(exc) != "Unknown clothing":
                            raise
                        self.send_json(404, {"error": "Unknown clothing"})
                        return
                    self.send_json(200, packet)
                elif parsed.path.startswith("/api/native-texture-resources/"):
                    breed_id = parsed.path.removeprefix("/api/native-texture-resources/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Native texture resources do not accept query parameters")
                    self.send_json(200, textures.native_resources(breed_id))
                elif parsed.path.startswith("/api/raw-frame-directory/"):
                    breed_id = parsed.path.removeprefix("/api/raw-frame-directory/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if parsed.query:
                        raise RequestError("Raw frame directory does not accept query parameters")
                    self.send_json(200, store.raw_frame_directory(breed_id))
                elif parsed.path.startswith("/api/raw-frames/"):
                    breed_id = parsed.path.removeprefix("/api/raw-frames/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    if set(query) - {"animation"}:
                        raise RequestError("Raw frame data accepts only animation")
                    animation = query_integer(query, "animation")
                    if animation is None:
                        raise RequestError("Raw frame data requires animation")
                    self.send_json(200, store.raw_frame_data(breed_id, animation))
                elif parsed.path.startswith("/api/orientation/"):
                    breed_id = parsed.path.removeprefix("/api/orientation/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    animation = query_integer(query, "animation")
                    ball = query_integer(query, "ball")
                    if animation is None or ball is None:
                        raise RequestError("Raw orientation requires animation and ball")
                    self.send_json(200, store.orientation(breed_id, animation, ball))
                elif parsed.path.startswith(("/api/textures/", "/api/texture/")):
                    prefix = "/api/textures/" if parsed.path.startswith("/api/textures/") else "/api/texture/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    if prefix == "/api/textures/":
                        seed = query_variation_seed(parse_qs(parsed.query, keep_blank_values=True))
                        self.send_json(200, textures.describe(breed_id, variation_seed=seed))
                    else:
                        query = parse_qs(parsed.query, keep_blank_values=True)
                        index = query_integer(query, "index")
                        color = query_integer(query, "color")
                        if index is None:
                            raise RequestError("Texture request requires index")
                        _, png = textures.clip(breed_id, index, color)
                        self.send_data(200, png, "image/png")
                elif parsed.path.startswith(("/api/sounds/", "/api/audio/")):
                    prefix = "/api/sounds/" if parsed.path.startswith("/api/sounds/") else "/api/audio/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    index = query_integer(parse_qs(parsed.query, keep_blank_values=True), "id")
                    if index is None:
                        raise RequestError("Sound request requires id")
                    metadata, pcm = sounds.clip(breed_id, index)
                    if prefix == "/api/sounds/":
                        self.send_json(200, metadata)
                    else:
                        self.send_data(200, pcm, "audio/wav")
                elif parsed.path.startswith(("/api/secondary-action/", "/api/secondary-sequence-action/")):
                    sequence = parsed.path.startswith("/api/secondary-sequence-action/")
                    prefix = "/api/secondary-sequence-action/" if sequence else "/api/secondary-action/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    if set(query) != {"source", "action"}:
                        raise RequestError("Secondary action requires exactly source and action")
                    source = query_value(query, "source")
                    action = query_integer(query, "action")
                    if source is None or action is None:
                        raise RequestError("Secondary action requires source and action")
                    prepare = scripts.secondary_sequence_action if sequence else scripts.secondary_action
                    self.send_json(200, prepare(breed_id, source, action))
                elif parsed.path.startswith(("/api/scripts/", "/api/motion/")):
                    prefix = "/api/scripts/" if parsed.path.startswith("/api/scripts/") else "/api/motion/"
                    breed_id = parsed.path.removeprefix(prefix)
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    source = query_value(query, "source")
                    action = query_integer(query, "action")
                    script = query_integer(query, "script")
                    if (action is not None and source is None) or (script is not None and action is None):
                        raise RequestError("Action requires source; script requires action")
                    if parsed.path.startswith("/api/motion/"):
                        if source is None or action is None:
                            raise RequestError("Motion preview requires source and action")
                        self.send_json(200, scripts.preview(breed_id, source, action, script or 0))
                    else:
                        self.send_json(200, scripts.describe(breed_id, source, action, script or 0))
                elif parsed.path.startswith("/api/breeds/"):
                    breed_id = parsed.path.removeprefix("/api/breeds/")
                    if breed_id not in store.breeds:
                        self.send_json(404, {"error": "Unknown breed"})
                        return
                    query = parse_qs(parsed.query, keep_blank_values=True)
                    raw_animation = query.get("animation", ["0"])
                    if len(raw_animation) != 1 or not raw_animation[0].isascii() or not raw_animation[0].isdigit():
                        self.send_json(400, {"error": "Animation must be a non-negative integer"})
                        return
                    if len(raw_animation[0]) > 4:
                        self.send_json(400, {"error": "Animation index is too large"})
                        return
                    self.send_json(200, store.model(breed_id, int(raw_animation[0]),
                                                   variation_seed=query_variation_seed(query)))
                elif parsed.path.startswith("/api/scenes/"):
                    scene_id = parsed.path.removeprefix("/api/scenes/")
                    if scene_id not in store.scenes:
                        self.send_json(404, {"error": "Unknown scene"})
                        return
                    self.send_data(200, store.scene(scene_id), "image/bmp")
                else:
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
            except RequestError as exc:
                LOG.warning("Invalid request: %s", exc)
                self.send_json(400, {"error": str(exc)})
            except AssetError as exc:
                LOG.warning("Asset request failed: %s", exc)
                self.send_json(422, {"error": str(exc)})
            except OSError:
                LOG.exception("Could not read a required local file")
                self.send_json(500, {"error": "Could not read a required local file; see server log"})

        def log_message(self, format: str, *args: object) -> None:
            LOG.info("%s %s", self.client_address[0], format % args)

    return Handler


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    source = parser.add_mutually_exclusive_group()
    source.add_argument("--game-dir", type=Path, help="Explicit research mode: read an original installation")
    source.add_argument("--assets-dir", type=Path, default=ASSET_ROOT, help="Self-contained project assets (default)")
    parser.add_argument("--port", type=int, default=8000)
    parser.add_argument("--release", action="store_true",
                        help="Serve the release build of web/ (tools/shared/build_release.py) instead of the checked source")
    args = parser.parse_args()
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(message)s")
    web_root = WEB_ROOT
    if args.release:
        # The release build is a generated copy of web/ (tools/shared/build_release.py),
        # rebuilt here whenever web/ or the build tool changed.
        from tools.shared.build_release import BuildError, ensure_built
        try:
            web_root = ensure_built()
        except BuildError as exc:
            LOG.warning("Release build failed, serving the checked source: %s", exc)
    try:
        if not args.game_dir:
            # Made from the named tree (resources/petz/) when the directory has no build yet or one older than the tree.
            # The store reads the game's files from the tree in memory.
            from tools.petz.assets.build import ensure_built
            ensure_built(args.assets_dir, log=LOG.info)
        store = AssetStore(args.game_dir) if args.game_dir else load_project_assets(args.assets_dir)
        audio_root = AUDIO_ROOT if args.game_dir else args.assets_dir / "audio"
        texture_root = TEXTURE_ROOT if args.game_dir else args.assets_dir / "textures"
        font_packet_path = (ASSET_ROOT if args.game_dir else args.assets_dir) / "native-fonts.json"
        server = PetzHTTPServer(("127.0.0.1", args.port), handler_for(store, audio_root, texture_root,
                                                                 font_packet_path=font_packet_path, web_root=web_root))
    except (OSError, AssetError, ValueError) as exc:
        parser.exit(1, f"Cannot start Petz server: {exc}\n")
    LOG.info("Assets: %s (%s)", store.root, "original-install research mode" if args.game_dir else "project-local")
    LOG.info("Modules: %s", "checked source (web/)" if web_root == WEB_ROOT else f"release build ({web_root})")
    warn_crash_report_storage(load_crash_report_config())
    LOG.info("Open http://127.0.0.1:%s in Edge.", args.port)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        LOG.info("Stopping server")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
