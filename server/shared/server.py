"""Local-only development server. Not a public production HTTP server."""

from __future__ import annotations

import argparse
from base64 import b64encode
from functools import lru_cache
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import re
import logging
import os
import socket
import threading
from pathlib import Path
from urllib.parse import parse_qs, quote, urlsplit

from server.shared.runtime_config import load_runtime_config
from server.shared.browser_i18n import browser_i18n_module
from server.shared.crash_reports import CrashReportStore, ReportRejected, load_crash_report_config, report_build_id, validate_crash_report_json, warn_crash_report_storage
from server.petz.rehoming import RehomingRejected, RehomingStore, load_breeds, load_rehoming_config
from server.petz.mods import load_mods_config
from server.shared.public_url import load_public_url, with_public_url
from server.shared.game_chooser import PETZ_PAGE, PETZ_REDIRECTS, retired_petz_mode, GAMES_PAGE, ODDBALLZ_BUNDLE, ODDBALLZ_PAGE, load_game_chooser, load_oddballz_max_creatures
from server.shared.changelog import GAME_ROUTES
from server.petz.assets import MAX_FRAME_TRACE, AssetError, AssetStore
from server.petz.audio import AUDIO_ROOT, SoundLibrary
from server.petz.import_assets import ASSET_ROOT, load_project_assets
from server.petz.scp import ScriptLibrary
from server.petz.textures import TEXTURE_ROOT, TextureLibrary
from server.petz.ui_assets import ToolboxAssets
from server.petz.cursor import CursorAssets
from server.petz.native_palette_resources import native_palette_sources
from server.petz.native_state_name_resources import native_state_name_sources
from server.petz.native_shell_media_resources import native_shell_media_sources
from server.petz.native_application_icon_resources import native_application_icon_sources
from server.petz.native_application_splash_resources import native_application_splash_sources
from server.petz.native_help_resources import HELP_PACKET
from server.petz.native_application_ui_resources import native_application_ui_sources
from server.petz.native_texture_resources import native_startup_resource_packet
from server.petz.native_adoption_resources import native_adoption_resource_packet
from server.petz.native_family_room_resources import native_family_room_resource_packet
from server.petz.native_nursery_resources import native_nursery_resource_packet
from server.petz.native_enchanted_box_resources import native_enchanted_box_resource_packet
from server.petz.native_family_room_toy_resources import native_family_room_toy_resource_packet
from server.petz.native_case_resources import native_case_resource_packet
from server.petz.native_mouse_resources import native_mouse_resource_packet
from server.petz.native_intro_resources import native_intro_resource_packet
from server.petz.native_editor_resources import native_editor_resource_packet
from server.petz.native_case_toy_resources import native_case_toy_resource_packet
from server.petz.native_sound_resources import native_sound_resource_packet
from server.petz.native_font_transport import load_native_font_packet
from server.petz.native_toy_resources import native_toy_resource_packet
from server.petz.native_clothing_resources import native_clothing_catalog, native_clothing_resource_packet
from server.petz.native_voice_resources import native_voice_resources
from server.petz.voice_engine import KEPT_ROUTES, VOICE_ROOT, kept_voice_file, load_voice_engine_dir, voice_engine_file, voice_engines

# Worker scripts of the voice commands option (see send_data).
VOICE_WORKER_SCRIPTS = frozenset({"/shared/browser-voice-recognizer-worker.js", "/voice/engine/moonshine.mjs"})

WEB_ROOT = Path(__file__).resolve().parents[2] / "web"
PET_SAMPLE_ROOT = WEB_ROOT.parent / "local" / "pet-samples"
# The development checks' sample pets in the git-ignored folder above, a dog and a cat: tests/petz/built_pets.py
# sample_pets() builds them through the port's adoption.
PET_SAMPLES = {"dog": "Dog.pet", "cat": "Cat.pet"}
STATIC = {"/shared/ui-availability.js": ("shared/ui-availability.js", "text/javascript; charset=utf-8"),
          PETZ_PAGE: ("petz/index.html", "text/html; charset=utf-8"),
          # The site icon: the paw in a frame, drawn by tools/petz/make_site_icons.py. The other files in web/icons
          # (larger sizes and the logo on a background) are kept for the project and are not served.
          "/favicon.ico": ("icons/favicon.ico", "image/x-icon"),
          "/icons/favicon-16.png": ("icons/favicon-16.png", "image/png"),
          "/icons/favicon-32.png": ("icons/favicon-32.png", "image/png"),
          "/icons/icon-192.png": ("icons/icon-192.png", "image/png"),
          "/icons/icon-512.png": ("icons/icon-512.png", "image/png"),
          "/icons/icon-96.png": ("icons/icon-96.png", "image/png"),
          "/petz/native-application-page.js": ("petz/native-application-page.js", "text/javascript; charset=utf-8"),
          "/shared/browser-i18n.js": ("shared/browser-i18n.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-resource-labels.js": ("petz/browser-native-resource-labels.js", "text/javascript; charset=utf-8"),
          "/shared/browser-pet-limit-setting.js": ("shared/browser-pet-limit-setting.js", "text/javascript; charset=utf-8"),
          "/content/ui-en.json": ("content/ui-en.json", "application/json; charset=utf-8"),
          "/petz/browser-pet-names.js": ("petz/browser-pet-names.js", "text/javascript; charset=utf-8"),
          "/petz/browser-audio-unlock.js": ("petz/browser-audio-unlock.js", "text/javascript; charset=utf-8"),
          "/petz/browser-capabilities.js": ("petz/browser-capabilities.js", "text/javascript; charset=utf-8"),
          "/petz/browser-saved-data.js": ("petz/browser-saved-data.js", "text/javascript; charset=utf-8"),
          "/petz/diagnostics.html": ("petz/diagnostics.html", "text/html; charset=utf-8"),
          "/petz/diagnostics.js": ("petz/diagnostics.js", "text/javascript; charset=utf-8"),
          "/petz/diagnostics-syntax.js": ("petz/diagnostics-syntax.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mobile-controls.js": ("petz/browser-mobile-controls.js", "text/javascript; charset=utf-8"),
          "/shared/browser-mobile-layout.js": ("shared/browser-mobile-layout.js", "text/javascript; charset=utf-8"),
          "/petz/browser-player-transfer-panel.js": ("petz/browser-player-transfer-panel.js", "text/javascript; charset=utf-8"),
          "/shared/browser-back-up-now.js": ("shared/browser-back-up-now.js", "text/javascript; charset=utf-8"),
          "/shared/browser-player-transfer-panel.js": ("shared/browser-player-transfer-panel.js", "text/javascript; charset=utf-8"),
          "/shared/browser-backup-reminder.js": ("shared/browser-backup-reminder.js", "text/javascript; charset=utf-8"),
          "/shared/browser-backup-core.js": ("shared/browser-backup-core.js", "text/javascript; charset=utf-8"),
          "/shared/browser-refusal.js": ("shared/browser-refusal.js", "text/javascript; charset=utf-8"),
          "/petz/browser-export-target.js": ("petz/browser-export-target.js", "text/javascript; charset=utf-8"),
          "/shared/browser-game-files.js": ("shared/browser-game-files.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-rooms.js": ("petz/browser-cheat-rooms.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-room-context.js": ("petz/browser-cheat-room-context.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-room-time.js": ("petz/browser-cheat-room-time.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-room-weather.js": ("petz/browser-cheat-room-weather.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-hosts.js": ("petz/browser-cheat-hosts.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-hosts-panel.js": ("petz/browser-cheat-hosts-panel.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-room-items.js": ("petz/browser-cheat-room-items.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-room-items-panel.js": ("petz/browser-cheat-room-items-panel.js", "text/javascript; charset=utf-8"),
          "/petz/browser-host-about.js": ("petz/browser-host-about.js", "text/javascript; charset=utf-8"),
          "/petz/browser-host-options.js": ("petz/browser-host-options.js", "text/javascript; charset=utf-8"),
          "/petz/native-behavior-options.js": ("petz/native-behavior-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-behavior-options.js": ("petz/browser-behavior-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-behavior-panel.js": ("petz/browser-behavior-panel.js", "text/javascript; charset=utf-8"),
          "/petz/native-affinity-rules.js": ("petz/native-affinity-rules.js", "text/javascript; charset=utf-8"),
          "/petz/native-affinity-goals.js": ("petz/native-affinity-goals.js", "text/javascript; charset=utf-8"),
          "/petz/native-affinity-looks.js": ("petz/native-affinity-looks.js", "text/javascript; charset=utf-8"),
          "/petz/native-room-hosts.js": ("petz/native-room-hosts.js", "text/javascript; charset=utf-8"),
          "/petz/native-room-host-reconciliation.js": ("petz/native-room-host-reconciliation.js", "text/javascript; charset=utf-8"),
          "/petz/native-room-host-list.js": ("petz/native-room-host-list.js", "text/javascript; charset=utf-8"),
          "/petz/native-room-host-policy.js": ("petz/native-room-host-policy.js", "text/javascript; charset=utf-8"),
          "/petz/browser-adoption-name.js": ("petz/browser-adoption-name.js", "text/javascript; charset=utf-8"),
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
          "/content/pet-names/kids-en.json": ("content/pet-names/kids-en.json", "application/json; charset=utf-8"),
          "/shared/browser-help-viewer.js": ("shared/browser-help-viewer.js", "text/javascript; charset=utf-8"),
          "/shared/browser-help-pages.js": ("shared/browser-help-pages.js", "text/javascript; charset=utf-8"),
          "/petz/browser-help-content.js": ("petz/browser-help-content.js", "text/javascript; charset=utf-8"),
          "/shared/browser-help-find.js": ("shared/browser-help-find.js", "text/javascript; charset=utf-8"),
          "/content/help-menu.json": ("content/help-menu.json", "application/json; charset=utf-8"),
          "/content/help/contents.json": ("content/help/contents.json", "application/json; charset=utf-8"),
          "/content/about.md": ("content/about.md", "text/markdown; charset=utf-8"),
          "/content/voice-aliases.json": ("content/voice-aliases.json", "application/json; charset=utf-8"),
          "/petz/browser-sound-routing.js": ("petz/browser-sound-routing.js", "text/javascript; charset=utf-8"),
          "/petz/browser-sound-options.js": ("petz/browser-sound-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-music-box-song-transport.js": ("petz/browser-music-box-song-transport.js", "text/javascript; charset=utf-8"),
          "/petz/browser-music-box-controller.js": ("petz/browser-music-box-controller.js", "text/javascript; charset=utf-8"),
          "/petz/browser-music-box-jukebox.js": ("petz/browser-music-box-jukebox.js", "text/javascript; charset=utf-8"),
          "/petz/browser-game-speed-control.js": ("petz/browser-game-speed-control.js", "text/javascript; charset=utf-8"),
          "/petz/browser-debug-options.js": ("petz/browser-debug-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-debug-geometry.js": ("petz/browser-debug-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/browser-debug-region-outlines.js": ("petz/browser-debug-region-outlines.js", "text/javascript; charset=utf-8"),
          "/petz/browser-debug-geometry-frames.js": ("petz/browser-debug-geometry-frames.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-options.js": ("petz/browser-cheat-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-inventory.js": ("petz/browser-cheat-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-pets.js": ("petz/browser-cheat-pets.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-panel.js": ("petz/browser-cheat-panel.js", "text/javascript; charset=utf-8"),
          "/petz/browser-breed-options.js": ("petz/browser-breed-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-breed-tool.js": ("petz/browser-breed-tool.js", "text/javascript; charset=utf-8"),
          "/petz/browser-breed-panel.js": ("petz/browser-breed-panel.js", "text/javascript; charset=utf-8"),
          # Tools > Editor: the chooser, the game's template maker, the page's swap, and the editor window (petz/editor/).
          "/petz/browser-pet-editor-options.js": ("petz/browser-pet-editor-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-editor-tool.js": ("petz/browser-pet-editor-tool.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-editor-panel.js": ("petz/browser-pet-editor-panel.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-editor-session.js": ("petz/browser-pet-editor-session.js", "text/javascript; charset=utf-8"),
          "/petz/editor/pet-editor.js": ("petz/editor/pet-editor.js", "text/javascript; charset=utf-8"),
          "/petz/editor/pet-editor-markup.js": ("petz/editor/pet-editor-markup.js", "text/javascript; charset=utf-8"),
          "/petz/editor/pet-editor-style.js": ("petz/editor/pet-editor-style.js", "text/javascript; charset=utf-8"),
          "/petz/editor/visual-editor.js": ("petz/editor/visual-editor.js", "text/javascript; charset=utf-8"),
          "/petz/editor/ball-editor.js": ("petz/editor/ball-editor.js", "text/javascript; charset=utf-8"),
          "/petz/editor/lnz-fields.js": ("petz/editor/lnz-fields.js", "text/javascript; charset=utf-8"),
          "/petz/editor/lnz-text.js": ("petz/editor/lnz-text.js", "text/javascript; charset=utf-8"),
          "/petz/editor/pet-editor-refusal.js": ("petz/editor/pet-editor-refusal.js", "text/javascript; charset=utf-8"),
          "/petz/editor/view-basis.js": ("petz/editor/view-basis.js", "text/javascript; charset=utf-8"),
          "/petz/editor/preview-model.js": ("petz/editor/preview-model.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-confirm.js": ("petz/browser-cheat-confirm.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cheat-neglect.js": ("petz/browser-cheat-neglect.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-removal.js": ("petz/native-pet-removal.js", "text/javascript; charset=utf-8"),
          "/petz/browser-game-reset.js": ("petz/browser-game-reset.js", "text/javascript; charset=utf-8"),
          "/petz/browser-options-panels.js": ("petz/browser-options-panels.js", "text/javascript; charset=utf-8"),
          "/petz/browser-port-window-stacking.js": ("petz/browser-port-window-stacking.js", "text/javascript; charset=utf-8"),
          "/petz/browser-trackbar-wheel.js": ("petz/browser-trackbar-wheel.js", "text/javascript; charset=utf-8"),
          "/petz/app.js": ("petz/app.js", "text/javascript; charset=utf-8"),
          "/petz/browser-file-library.js": ("petz/browser-file-library.js", "text/javascript; charset=utf-8"),
          "/shared/browser-file-backup.js": ("shared/browser-file-backup.js", "text/javascript; charset=utf-8"),
          "/tests/petz/browser-file-backup.test.js": (WEB_ROOT.parent / "tests" / "petz" / "browser-file-backup.test.js", "text/javascript; charset=utf-8"),
          "/vendor/fflate.js": ("vendor/fflate.js", "text/javascript; charset=utf-8"),
          "/vendor/fflate.LICENSE": ("vendor/fflate.LICENSE", "text/plain; charset=utf-8"),
          "/shared/browser-picture-jxl.js": ("shared/browser-picture-jxl.js", "text/javascript; charset=utf-8"),
          "/shared/browser-picture-keep.js": ("shared/browser-picture-keep.js", "text/javascript; charset=utf-8"),
          "/shared/browser-picture-codec-slots.js": ("shared/browser-picture-codec-slots.js", "text/javascript; charset=utf-8"),
          "/shared/browser-sprite-package.js": ("shared/browser-sprite-package.js", "text/javascript; charset=utf-8"),
          "/shared/browser-sound-flac.js": ("shared/browser-sound-flac.js", "text/javascript; charset=utf-8"),
          "/shared/browser-animation-package.js": ("shared/browser-animation-package.js", "text/javascript; charset=utf-8"),
          "/shared/browser-picture-keep-worker.js": ("shared/browser-picture-keep-worker.js", "text/javascript; charset=utf-8"),
          "/shared/browser-picture-gallery.js": ("shared/browser-picture-gallery.js", "text/javascript; charset=utf-8"),
          "/shared/browser-picture-gallery-panel.js": ("shared/browser-picture-gallery-panel.js", "text/javascript; charset=utf-8"),
          "/shared/browser-photo-library.js": ("shared/browser-photo-library.js", "text/javascript; charset=utf-8"),
          "/shared/browser-game-photo-gallery.js": ("shared/browser-game-photo-gallery.js", "text/javascript; charset=utf-8"),
          "/petz/browser-picture-gallery-runtime.js": ("petz/browser-picture-gallery-runtime.js", "text/javascript; charset=utf-8"),
          "/vendor/jxl_dec.js": ("vendor/jxl_dec.js", "text/javascript; charset=utf-8"),
          "/vendor/jxl_dec.wasm": ("vendor/jxl_dec.wasm", "application/wasm"),
          "/vendor/jxl_enc.js": ("vendor/jxl_enc.js", "text/javascript; charset=utf-8"),
          "/vendor/jxl_enc.wasm": ("vendor/jxl_enc.wasm", "application/wasm"),
          "/vendor/jxl.LICENSE": ("vendor/jxl.LICENSE", "text/plain; charset=utf-8"),
          "/vendor/jxl-third-party.LICENSE": ("vendor/jxl-third-party.LICENSE", "text/plain; charset=utf-8"),
          "/tests/petz/browser-file-library.test.js": (WEB_ROOT.parent / "tests" / "petz" / "browser-file-library.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/test-pets.js": (WEB_ROOT.parent / "tests" / "petz" / "test-pets.js", "text/javascript; charset=utf-8"),
          "/petz/simulation-clock.js": ("petz/simulation-clock.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-pose.js": ("petz/native-frame-pose.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-pose.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-pose.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-cat-leg-extensions.js": ("petz/native-cat-leg-extensions.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cat-leg-extensions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cat-leg-extensions.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-dog-leg-extensions.js": ("petz/native-dog-leg-extensions.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-dog-leg-extensions.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-dog-leg-extensions.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-species-pose-mods.js": ("petz/native-species-pose-mods.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-species-pose-mods.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-species-pose-mods.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-composition.js": ("petz/native-raw-frame-composition.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-composition.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-composition.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-cartesian-pose-cache.js": ("petz/native-cartesian-pose-cache.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cartesian-pose-cache.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cartesian-pose-cache.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-execution-cartesian-state.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-execution-cartesian-state.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-retained-vector.js": ("petz/native-retained-vector.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-retained-vector.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-retained-vector.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-retained-destruction.js": ("petz/native-retained-destruction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-retained-destruction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-retained-destruction.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-reference-link.js": ("petz/native-reference-link.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-reference-link.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-reference-link.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-cartesian-buffers.js": ("petz/native-cartesian-buffers.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cartesian-buffers.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cartesian-buffers.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-cartesian-invalidation.js": ("petz/native-cartesian-invalidation.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-cartesian-invalidation.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-cartesian-invalidation.test.js", "text/javascript; charset=utf-8"),
          "/petz/cartesian-lifecycle-host.js": ("petz/cartesian-lifecycle-host.js", "text/javascript; charset=utf-8"),
          "/tests/petz/cartesian-lifecycle-host.test.js": (WEB_ROOT.parent / "tests" / "petz" / "cartesian-lifecycle-host.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-actor-cache-host.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-actor-cache-host.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-bounds.js": ("petz/native-frame-bounds.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-frame-bounds.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-frame-bounds.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-pose.js": ("petz/native-live-pose.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-pose.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-pose.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-frame-host.js": ("petz/native-live-frame-host.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-frame-host.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-frame-host.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-anatomy.js": ("petz/native-live-anatomy.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-anatomy.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-anatomy.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-head.js": ("petz/native-live-head.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-head.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-head.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-move-project.js": ("petz/native-live-move-project.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-move-project.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-move-project.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-coordinate-transform.js": ("petz/native-live-coordinate-transform.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-coordinate-transform.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-coordinate-transform.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-head-rotation.js": ("petz/native-live-head-rotation.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-head-rotation.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-head-rotation.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-feet.js": ("petz/native-live-feet.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-feet.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-feet.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-sizing.js": ("petz/native-live-sizing.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-sizing.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-sizing.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-added-pose.js": ("petz/native-live-added-pose.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-added-pose.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-added-pose.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-ball-state-construction.js": ("petz/native-ball-state-construction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ball-state-construction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ball-state-construction.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-cartesian-cache.js": ("petz/native-live-cartesian-cache.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-cartesian-cache.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-cartesian-cache.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-storage.js": ("petz/native-raw-frame-storage.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-frame-storage.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-frame-storage.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-raw-resources.js": ("petz/native-live-raw-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-individual-resources.js": ("petz/native-individual-resources.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-individual-resources.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-individual-resources.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-individual-rendering.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-individual-rendering.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-live-raw-resources.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-live-raw-resources.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-memory.js": ("petz/native-raw-memory.js", "text/javascript; charset=utf-8"),
          "/shared/native-runtime-memory.js": ("shared/native-runtime-memory.js", "text/javascript; charset=utf-8"),
          "/petz/native-memory-storage.js": ("petz/native-memory-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-storage.js": ("petz/native-stack-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-destruction.js": ("petz/native-stack-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-construction.js": ("petz/native-shell-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-mixer.js": ("petz/native-sound-mixer.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-startup-info.js": ("petz/native-pet-startup-info.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-registry.js": ("petz/native-pet-registry.js", "text/javascript; charset=utf-8"),
          "/petz/native-resource-data-module-platform.js": ("petz/native-resource-data-module-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-startup-world-references.js": ("petz/native-pet-startup-world-references.js", "text/javascript; charset=utf-8"),
          "/petz/native-cursor-construction.js": ("petz/native-cursor-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-owned-destruction.js": ("petz/native-petz-info-owned-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-action-storage.js": ("petz/native-script-action-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-draw-point.js": ("petz/native-alpo-draw-point.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-destruction.js": ("petz/native-lnz-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-manager-storage.js": ("petz/native-pet-manager-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-history.js": ("petz/native-goal-history.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-dispatch.js": ("petz/native-pet-goal-dispatch.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-dispatch.js": ("petz/native-pet-state-dispatch.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-virtuals.js": ("petz/native-pet-state-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-gaze.js": ("petz/native-pet-state-gaze.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-update-virtuals.js": ("petz/native-frame-update-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-point-virtuals.js": ("petz/native-frame-point-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-sprite-tables.js": ("petz/native-alpo-sprite-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-ball-group-master.js": ("petz/native-ball-group-master.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-alignment.js": ("petz/native-ballz-alignment.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-groups.js": ("petz/native-raw-frame-groups.js", "text/javascript; charset=utf-8"),
          "/petz/native-heap-frame-geometry.js": ("petz/native-heap-frame-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-constraints.js": ("petz/native-frame-constraints.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-morphology.js": ("petz/native-ballz-morphology.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-timer.js": ("petz/native-shell-timer.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-update.js": ("petz/native-application-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-construction.js": ("petz/native-application-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-pickup.js": ("petz/native-toy-pickup.js", "text/javascript; charset=utf-8"),
          "/petz/native-edible-toy-clicks.js": ("petz/native-edible-toy-clicks.js", "text/javascript; charset=utf-8"),
          "/petz/native-auto-rolling-ball.js": ("petz/native-auto-rolling-ball.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-use.js": ("petz/native-toy-use.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-spawn.js": ("petz/native-toy-spawn.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-case-placement.js": ("petz/native-toy-case-placement.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-module-event-sound.js": ("petz/native-toy-module-event-sound.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-class-overrides.js": ("petz/native-toy-class-overrides.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-ragdoll.js": ("petz/native-toy-ragdoll.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-plush.js": ("petz/native-toy-plush.js", "text/javascript; charset=utf-8"),
          "/petz/native-plush-behavior.js": ("petz/native-plush-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-music-box.js": ("petz/native-music-box.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-box.js": ("petz/native-haunted-box.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-box-ghost.js": ("petz/native-haunted-box-ghost.js", "text/javascript; charset=utf-8"),
          "/petz/native-music-box-behavior.js": ("petz/native-music-box-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-music-action.js": ("petz/native-enchanted-box-music-action.js", "text/javascript; charset=utf-8"),
          "/petz/native-downloaded-scripts.js": ("petz/native-downloaded-scripts.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-carry-baby.js": ("petz/native-pet-carry-baby.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-controller-construction.js": ("petz/native-world-controller-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-runtime-initialization.js": ("petz/native-runtime-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-runtime-catalog-scan.js": ("petz/native-runtime-catalog-scan.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-notice.js": ("petz/native-application-notice.js", "text/javascript; charset=utf-8"),
          "/petz/native-runtime-catalog-storage.js": ("petz/native-runtime-catalog-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-event-sound.js": ("petz/native-alpo-event-sound.js", "text/javascript; charset=utf-8"),
          "/petz/native-runtime-area-file-filter.js": ("petz/native-runtime-area-file-filter.js", "text/javascript; charset=utf-8"),
          "/petz/browser-runtime-filesystem.js": ("petz/browser-runtime-filesystem.js", "text/javascript; charset=utf-8"),
          "/petz/browser-process-platform.js": ("petz/browser-process-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-media-resources.js": ("petz/native-shell-media-resources.js", "text/javascript; charset=utf-8"),
          "/petz/browser-shell-bitmap-platform.js": ("petz/browser-shell-bitmap-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-module-platform.js": ("petz/native-area-module-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-runtime-module-platform.js": ("petz/native-runtime-module-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-pet-popup.js": ("petz/native-case-pet-popup.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-icon-cache.js": ("petz/native-case-icon-cache.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-drop-target.js": ("petz/native-case-drop-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-watch-fire-filter.js": ("petz/native-family-room-watch-fire-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-mark-territory.js": ("petz/native-plan-mark-territory.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-pick-up-sprite.js": ("petz/native-plan-pick-up-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-swat-sprite.js": ("petz/native-plan-swat-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-follow-sprite.js": ("petz/native-plan-follow-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-enter-pet-door.js": ("petz/native-plan-enter-pet-door.js", "text/javascript; charset=utf-8"),
          "/petz/native-door-selection.js": ("petz/native-door-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state13.js": ("petz/native-pet-state13.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-basket-helpers.js": ("petz/native-pet-basket-helpers.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-in-basket.js": ("petz/native-pet-state-in-basket.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-enter-basket.js": ("petz/native-pet-state-enter-basket.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-in-basket.js": ("petz/native-plan-in-basket.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-swatting-selection.js": ("petz/native-pet-swatting-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state62.js": ("petz/native-pet-state62.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-cat-stalking.js": ("petz/native-pet-state-cat-stalking.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-drop-sprite.js": ("petz/native-pet-state-drop-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state63.js": ("petz/native-pet-state63.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state71.js": ("petz/native-pet-state71.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state65.js": ("petz/native-pet-state65.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state36.js": ("petz/native-pet-state36.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state57.js": ("petz/native-pet-state57.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state50.js": ("petz/native-pet-state50.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-eat-food.js": ("petz/native-pet-eat-food.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state61.js": ("petz/native-pet-state61.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-omission.js": ("petz/native-ballz-omission.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state37.js": ("petz/native-pet-state37.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-toss.js": ("petz/native-pet-state-toss.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state20.js": ("petz/native-pet-state20.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state26.js": ("petz/native-pet-state26.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state59.js": ("petz/native-pet-state59.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state9.js": ("petz/native-pet-state9.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state10.js": ("petz/native-pet-state10.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-dropped-states.js": ("petz/native-pet-dropped-states.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-lean-on-ledge.js": ("petz/native-pet-state-lean-on-ledge.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-tug-ends.js": ("petz/native-pet-state-tug-ends.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state46.js": ("petz/native-pet-state46.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state69.js": ("petz/native-pet-state69.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-nip.js": ("petz/native-pet-state-nip.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state5.js": ("petz/native-pet-state5.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state22.js": ("petz/native-pet-state22.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state64.js": ("petz/native-pet-state64.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state66.js": ("petz/native-pet-state66.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state67.js": ("petz/native-pet-state67.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state28.js": ("petz/native-pet-state28.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state45.js": ("petz/native-pet-state45.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-cat-nap.js": ("petz/native-plan-cat-nap.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-groom-other.js": ("petz/native-goal-groom-other.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-pair-writing.js": ("petz/native-personality-pair-writing.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-social-pair.js": ("petz/native-pet-social-pair.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-malto-script.js": ("petz/native-plan-malto-script.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-giving-gifts.js": ("petz/native-plan-giving-gifts.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-give-gift-solo.js": ("petz/native-goal-give-gift-solo.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-snag-hang-from-sprite.js": ("petz/native-plan-snag-hang-from-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-bring-sprite-to-sprite.js": ("petz/native-plan-bring-sprite-to-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-push-with-nose.js": ("petz/native-plan-push-with-nose.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-snag-pouncing.js": ("petz/native-pet-state-snag-pouncing.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-snag-hanging.js": ("petz/native-pet-state-snag-hanging.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-end-floor-play.js": ("petz/native-pet-end-floor-play.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-adoption-kit-faceoff.js": ("petz/native-goal-adoption-kit-faceoff.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-peer-combat.js": ("petz/native-goal-peer-combat.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-circle-together.js": ("petz/native-goal-circle-together.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-circle-together.js": ("petz/native-plan-circle-together.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-sleepwalk.js": ("petz/native-goal-sleepwalk.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-mate.js": ("petz/native-pet-state-mate.js", "text/javascript; charset=utf-8"),
          "/petz/native-hart-mating.js": ("petz/native-hart-mating.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-mate.js": ("petz/native-plan-mate.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-mate.js": ("petz/native-goal-mate.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-mate-point.js": ("petz/native-pet-mate-point.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lifecycle-services.js": ("petz/native-pet-lifecycle-services.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-drop-zone.js": ("petz/native-plan-drop-zone.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-child-restoration.js": ("petz/native-pet-child-restoration.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-pre-stalking.js": ("petz/native-pet-state-pre-stalking.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-appearance-inheritance.js": ("petz/native-lnz-appearance-inheritance.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-appearance-selection.js": ("petz/native-lnz-appearance-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-appearance-loading.js": ("petz/native-lnz-appearance-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-appearance-descriptor.js": ("petz/native-lnz-appearance-descriptor.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-offspring-appearance.js": ("petz/native-lnz-offspring-appearance.js", "text/javascript; charset=utf-8"),
          "/petz/native-eye-pair-inheritance.js": ("petz/native-eye-pair-inheritance.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-kitten.js": ("petz/native-phenotype-kitten.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-mate.js": ("petz/native-lnz-mate.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-helpers.js": ("petz/native-phenotype-mix-helpers.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-reset.js": ("petz/native-phenotype-mix-reset.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-tongue.js": ("petz/native-phenotype-mix-tongue.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-base-offset.js": ("petz/native-phenotype-base-offset.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-extra-offset.js": ("petz/native-phenotype-extra-offset.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-clothing-adjustment.js": ("petz/native-phenotype-clothing-adjustment.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-ball-appearance.js": ("petz/native-phenotype-ball-appearance.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-copy-linez.js": ("petz/native-phenotype-copy-linez.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-fur-trait.js": ("petz/native-phenotype-fur-trait.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-texture-lookup.js": ("petz/native-phenotype-texture-lookup.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-copy-ball.js": ("petz/native-phenotype-copy-ball.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-geometry.js": ("petz/native-phenotype-mix-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-whiskers.js": ("petz/native-phenotype-mix-whiskers.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-fur.js": ("petz/native-phenotype-mix-fur.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-paint.js": ("petz/native-phenotype-mix-paint.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-traits.js": ("petz/native-phenotype-mix-traits.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-mix-spot.js": ("petz/native-phenotype-mix-spot.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-color-area.js": ("petz/native-phenotype-color-area.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-spot-operations.js": ("petz/native-phenotype-spot-operations.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-pointer-view.js": ("petz/native-lnz-pointer-view.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-quick.js": ("petz/native-ballz-quick.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-construction.js": ("petz/native-phenotype-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-object-construction.js": ("petz/native-lnz-object-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-ancestry-parent-adoption.js": ("petz/native-ancestry-parent-adoption.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-mating.js": ("petz/native-pet-mating.js", "text/javascript; charset=utf-8"),
          "/petz/native-phenotype-ancestors.js": ("petz/native-phenotype-ancestors.js", "text/javascript; charset=utf-8"),
          "/petz/native-genome-reproduction.js": ("petz/native-genome-reproduction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-relationship-predicates.js": ("petz/native-pet-relationship-predicates.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-peer-relationship-update.js": ("petz/native-pet-peer-relationship-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-child-factory.js": ("petz/native-pet-child-factory.js", "text/javascript; charset=utf-8"),
          "/petz/native-genome-copy.js": ("petz/native-genome-copy.js", "text/javascript; charset=utf-8"),
          "/petz/native-ancestry-copy.js": ("petz/native-ancestry-copy.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-object-copy.js": ("petz/native-lnz-object-copy.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-sleep.js": ("petz/native-goal-sleep.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-catnap.js": ("petz/native-goal-catnap.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-batch-3.js": ("petz/native-goal-batch-3.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-nesting.js": ("petz/native-goal-nesting.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-sleep-on-sprite.js": ("petz/native-plan-sleep-on-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-turning-to-angle.js": ("petz/native-pet-state-turning-to-angle.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-sleep-together.js": ("petz/native-plan-sleep-together.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-sleep-together-geometry.js": ("petz/native-pet-sleep-together-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-look-at-lover.js": ("petz/native-plan-look-at-lover.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-look-at-lover.js": ("petz/native-goal-look-at-lover.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-chase-flirt.js": ("petz/native-goal-chase-flirt.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-chase-flirt.js": ("petz/native-plan-chase-flirt.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-runaway-flirt.js": ("petz/native-plan-runaway-flirt.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-viewport-return.js": ("petz/native-pet-viewport-return.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-runaway-flirt.js": ("petz/native-goal-runaway-flirt.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-play-with-captured-sprite.js": ("petz/native-plan-play-with-captured-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-peer-combat.js": ("petz/native-plan-peer-combat.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-ambush-pet.js": ("petz/native-plan-ambush-pet.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state21.js": ("petz/native-pet-state21.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-wrestling.js": ("petz/native-pet-state-wrestling.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-wrestle-helpers.js": ("petz/native-pet-wrestle-helpers.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-wrestle-transitions.js": ("petz/native-pet-wrestle-transitions.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-cat-fight-helpers.js": ("petz/native-pet-cat-fight-helpers.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-cat-fight-initiator.js": ("petz/native-pet-state-cat-fight-initiator.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-cat-fight-end.js": ("petz/native-pet-state-cat-fight-end.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-cat-fight-response.js": ("petz/native-pet-state-cat-fight-response.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-adoption-kit-faceoff.js": ("petz/native-plan-adoption-kit-faceoff.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-nudged.js": ("petz/native-plan-nudged.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-capture-sprite.js": ("petz/native-plan-capture-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-clothing-slots.js": ("petz/native-clothing-slots.js", "text/javascript; charset=utf-8"),
          "/petz/native-garment-sprite.js": ("petz/native-garment-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-utility-sprite-tables.js": ("petz/native-utility-sprite-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-cabinet.js": ("petz/native-kitchen-cabinet.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-resource-inventory.js": ("petz/native-kitchen-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-resources.js": ("petz/native-kitchen-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-scene-area-virtuals.js": ("petz/native-scene-area-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-lifecycle.js": ("petz/native-kitchen-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-initialization.js": ("petz/native-kitchen-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-prop-tables.js": ("petz/native-kitchen-prop-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-construction.js": ("petz/native-kitchen-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-scene-area-tables.js": ("petz/native-scene-area-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-arabia-resource-inventory.js": ("petz/native-arabia-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-arabia-resources.js": ("petz/native-arabia-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-arabia-construction.js": ("petz/native-arabia-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-arabia-initialization.js": ("petz/native-arabia-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-arabia-vase-lid.js": ("petz/native-arabia-vase-lid.js", "text/javascript; charset=utf-8"),
          "/petz/native-arabia-lifecycle.js": ("petz/native-arabia-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-back-yard-resource-inventory.js": ("petz/native-back-yard-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-back-yard-resources.js": ("petz/native-back-yard-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-back-yard-construction.js": ("petz/native-back-yard-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-back-yard-initialization.js": ("petz/native-back-yard-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-back-yard-behavior.js": ("petz/native-back-yard-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-back-yard-props.js": ("petz/native-back-yard-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-back-yard-lifecycle.js": ("petz/native-back-yard-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-backyard-ants.js": ("petz/native-backyard-ants.js", "text/javascript; charset=utf-8"),
          "/petz/native-scene-options.js": ("petz/native-scene-options.js", "text/javascript; charset=utf-8"),
          "/petz/native-scene-lairs.js": ("petz/native-scene-lairs.js", "text/javascript; charset=utf-8"),
          "/petz/native-sandstorm.js": ("petz/native-sandstorm.js", "text/javascript; charset=utf-8"),
          "/petz/native-sandstorm-tumbleweeds.js": ("petz/native-sandstorm-tumbleweeds.js", "text/javascript; charset=utf-8"),
          "/petz/native-stock-cat-appearance.js": ("petz/native-stock-cat-appearance.js", "text/javascript; charset=utf-8"),
          "/petz/native-backyard-ant-food.js": ("petz/native-backyard-ant-food.js", "text/javascript; charset=utf-8"),
          "/petz/backyard-ant-group.js": ("petz/backyard-ant-group.js", "text/javascript; charset=utf-8"),
          "/shared/backyard-ant-model.js": ("shared/backyard-ant-model.js", "text/javascript; charset=utf-8"),
          "/oddballz/art.js": ("oddballz/art.js", "text/javascript; charset=utf-8"),
          "/oddballz/ballz.js": ("oddballz/ballz.js", "text/javascript; charset=utf-8"),
          "/oddballz/draw.js": ("oddballz/draw.js", "text/javascript; charset=utf-8"),
          "/oddballz/lnz.js": ("oddballz/lnz.js", "text/javascript; charset=utf-8"),
          "/oddballz/raster.js": ("oddballz/raster.js", "text/javascript; charset=utf-8"),
          "/oddballz/shape.js": ("oddballz/shape.js", "text/javascript; charset=utf-8"),
          "/oddballz/texture.js": ("oddballz/texture.js", "text/javascript; charset=utf-8"),
          "/petz/native-asian-temple-resource-inventory.js": ("petz/native-asian-temple-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-asian-temple-resources.js": ("petz/native-asian-temple-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-asian-temple-construction.js": ("petz/native-asian-temple-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-asian-temple-props.js": ("petz/native-asian-temple-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-asian-temple-initialization.js": ("petz/native-asian-temple-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-asian-temple-lifecycle.js": ("petz/native-asian-temple-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-fantasy-castle-resource-inventory.js": ("petz/native-fantasy-castle-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-fantasy-castle-resources.js": ("petz/native-fantasy-castle-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-fantasy-castle-construction.js": ("petz/native-fantasy-castle-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-fantasy-castle-props.js": ("petz/native-fantasy-castle-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-fantasy-castle-initialization.js": ("petz/native-fantasy-castle-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-fantasy-castle-lifecycle.js": ("petz/native-fantasy-castle-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-salon-resource-inventory.js": ("petz/native-salon-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-salon-resources.js": ("petz/native-salon-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-salon-construction.js": ("petz/native-salon-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-salon-props.js": ("petz/native-salon-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-clothes-closet.js": ("petz/native-clothes-closet.js", "text/javascript; charset=utf-8"),
          "/petz/native-garment-resource-inventory.js": ("petz/native-garment-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-garment-resources.js": ("petz/native-garment-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-garment-factory.js": ("petz/native-garment-factory.js", "text/javascript; charset=utf-8"),
          "/petz/native-salon-initialization.js": ("petz/native-salon-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-salon-lifecycle.js": ("petz/native-salon-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-host-character.js": ("petz/native-host-character.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-snake-basket.js": ("petz/native-toy-snake-basket.js", "text/javascript; charset=utf-8"),
          "/petz/native-flute.js": ("petz/native-flute.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-genie-lamp.js": ("petz/native-toy-genie-lamp.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-boomerang.js": ("petz/native-toy-boomerang.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-flying-bug.js": ("petz/native-sprite-flying-bug.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-crab.js": ("petz/native-sprite-crab.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-bttl.js": ("petz/native-sprite-bttl.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-night-light.js": ("petz/native-toy-night-light.js", "text/javascript; charset=utf-8"),
          "/petz/native-beach-construction.js": ("petz/native-beach-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-beach-initialization.js": ("petz/native-beach-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-beach-props.js": ("petz/native-beach-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-beach-lifecycle.js": ("petz/native-beach-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-beach-resources.js": ("petz/native-beach-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-beach-resource-inventory.js": ("petz/native-beach-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-initialization.js": ("petz/native-snow-scene-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-behavior-registration.js": ("petz/native-snow-scene-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-lifecycle.js": ("petz/native-snow-scene-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-snowball.js": ("petz/native-snowball.js", "text/javascript; charset=utf-8"),
          "/petz/native-snowball-goal.js": ("petz/native-snowball-goal.js", "text/javascript; charset=utf-8"),
          "/petz/native-sled.js": ("petz/native-sled.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-dogbed.js": ("petz/native-legacy-dogbed.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-dogbed-registration.js": ("petz/native-legacy-dogbed-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-dogbed-tables.js": ("petz/native-legacy-dogbed-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-dogbed-behavior.js": ("petz/native-legacy-dogbed-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-skateboard.js": ("petz/native-legacy-skateboard.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-skateboard-tables.js": ("petz/native-legacy-skateboard-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-skateboard-registration.js": ("petz/native-legacy-skateboard-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-skateboard-behavior.js": ("petz/native-legacy-skateboard-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-xmas-tree.js": ("petz/native-xmas-tree.js", "text/javascript; charset=utf-8"),
          "/petz/native-tree-host-payload.js": ("petz/native-tree-host-payload.js", "text/javascript; charset=utf-8"),
          "/petz/native-tree-host-options.js": ("petz/native-tree-host-options.js", "text/javascript; charset=utf-8"),
          "/petz/native-xmas-decoration.js": ("petz/native-xmas-decoration.js", "text/javascript; charset=utf-8"),
          "/petz/native-xmas-box.js": ("petz/native-xmas-box.js", "text/javascript; charset=utf-8"),
          "/petz/native-medicine-bottle.js": ("petz/native-medicine-bottle.js", "text/javascript; charset=utf-8"),
          "/petz/native-catnip-plant.js": ("petz/native-catnip-plant.js", "text/javascript; charset=utf-8"),
          "/petz/native-marble-vase.js": ("petz/native-marble-vase.js", "text/javascript; charset=utf-8"),
          "/petz/native-flea-circus.js": ("petz/native-flea-circus.js", "text/javascript; charset=utf-8"),
          "/petz/native-jack-o-lantern.js": ("petz/native-jack-o-lantern.js", "text/javascript; charset=utf-8"),
          "/petz/native-jack-o-lantern-reactions.js": ("petz/native-jack-o-lantern-reactions.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-vacuum.js": ("petz/native-legacy-vacuum.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-snow-globe.js": ("petz/native-legacy-snow-globe.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-snowflake.js": ("petz/native-legacy-snowflake.js", "text/javascript; charset=utf-8"),
          "/petz/native-paint-module.js": ("petz/native-paint-module.js", "text/javascript; charset=utf-8"),
          "/petz/native-paint-contact.js": ("petz/native-paint-contact.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-color.js": ("petz/native-ballz-color.js", "text/javascript; charset=utf-8"),
          "/petz/native-filmstrip-color-remap.js": ("petz/native-filmstrip-color-remap.js", "text/javascript; charset=utf-8"),
          "/petz/native-paint-can.js": ("petz/native-paint-can.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-color-menu.js": ("petz/native-toy-color-menu.js", "text/javascript; charset=utf-8"),
          "/petz/native-paint-brush.js": ("petz/native-paint-brush.js", "text/javascript; charset=utf-8"),
          "/petz/native-paint-lifecycle.js": ("petz/native-paint-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-feeder.js": ("petz/native-legacy-feeder.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-exotic-seeds.js": ("petz/native-legacy-exotic-seeds.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-sunflower-seeds.js": ("petz/native-legacy-sunflower-seeds.js", "text/javascript; charset=utf-8"),
          "/petz/native-fish-food.js": ("petz/native-fish-food.js", "text/javascript; charset=utf-8"),
          "/petz/native-goldfish-interface.js": ("petz/native-goldfish-interface.js", "text/javascript; charset=utf-8"),
          "/petz/native-goldfish-bowl.js": ("petz/native-goldfish-bowl.js", "text/javascript; charset=utf-8"),
          "/petz/native-goldfish.js": ("petz/native-goldfish.js", "text/javascript; charset=utf-8"),
          "/petz/native-bug-barn.js": ("petz/native-bug-barn.js", "text/javascript; charset=utf-8"),
          "/petz/native-carpet-scene-query.js": ("petz/native-carpet-scene-query.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-carpet.js": ("petz/native-sprite-carpet.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-stool.js": ("petz/native-sprite-stool.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-ledge-registration.js": ("petz/native-area-ledge-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-props.js": ("petz/native-circus-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-area-construction.js": ("petz/native-circus-area-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-area-initialization.js": ("petz/native-circus-area-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-area-destruction.js": ("petz/native-circus-area-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-area-lifecycle.js": ("petz/native-circus-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-host.js": ("petz/native-circus-host.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-room-contents.js": ("petz/native-circus-room-contents.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-wagon-shelves.js": ("petz/native-circus-wagon-shelves.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-pump.js": ("petz/native-circus-pump.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-cannon.js": ("petz/native-circus-cannon.js", "text/javascript; charset=utf-8"),
          "/petz/native-confetti-ball.js": ("petz/native-confetti-ball.js", "text/javascript; charset=utf-8"),
          "/petz/native-balloon.js": ("petz/native-balloon.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-resources.js": ("petz/native-circus-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-resources.js": ("petz/native-mini-game-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-resource-inventory.js": ("petz/native-mini-game-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-scarab-crunch-resources.js": ("petz/native-scarab-crunch-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-scarab-crunch-resource-inventory.js": ("petz/native-scarab-crunch-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-mr-bonez-resources.js": ("petz/native-mr-bonez-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-mr-bonez-resource-inventory.js": ("petz/native-mr-bonez-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-mr-knight-resources.js": ("petz/native-mr-knight-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-mr-knight-resource-inventory.js": ("petz/native-mr-knight-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-obstacle-course-resources.js": ("petz/native-obstacle-course-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-obstacle-course-resource-inventory.js": ("petz/native-obstacle-course-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-controller.js": ("petz/native-mini-game-controller.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-smoke.js": ("petz/native-mini-game-smoke.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-initialization.js": ("petz/native-mini-game-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prize-data.js": ("petz/native-mini-game-prize-data.js", "text/javascript; charset=utf-8"),
          "/petz/native-picture-frame-interactions.js": ("petz/native-picture-frame-interactions.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prize.js": ("petz/native-mini-game-prize.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prairie-dog-initialization.js": ("petz/native-mini-game-prairie-dog-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prairie-dog-construction.js": ("petz/native-mini-game-prairie-dog-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prairie-dog-children.js": ("petz/native-mini-game-prairie-dog-children.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prairie-dog-children-storage.js": ("petz/native-mini-game-prairie-dog-children-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prairie-dog-child-data.js": ("petz/native-mini-game-prairie-dog-child-data.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prairie-dog-child-behavior.js": ("petz/native-mini-game-prairie-dog-child-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-prairie-dog-storage.js": ("petz/native-mini-game-prairie-dog-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-prairie-dog-rules.js": ("petz/native-prairie-dog-rules.js", "text/javascript; charset=utf-8"),
          "/petz/native-prairie-dog-gameplay.js": ("petz/native-prairie-dog-gameplay.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-scarab-crunch.js": ("petz/native-mini-game-scarab-crunch.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-scarab-crunch-children.js": ("petz/native-mini-game-scarab-crunch-children.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-scarab-crunch-children-storage.js": ("petz/native-mini-game-scarab-crunch-children-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-mr-bonez.js": ("petz/native-mini-game-mr-bonez.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-mr-bonez-children.js": ("petz/native-mini-game-mr-bonez-children.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-mr-knight.js": ("petz/native-mini-game-mr-knight.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-mr-knight-children.js": ("petz/native-mini-game-mr-knight-children.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-obstacle-course.js": ("petz/native-mini-game-obstacle-course.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-obstacle-course-children.js": ("petz/native-mini-game-obstacle-course-children.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-base.js": ("petz/native-mini-game-base.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-tables.js": ("petz/native-mini-game-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-mini-game-sound.js": ("petz/native-mini-game-sound.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-resources.js": ("petz/native-wild-west-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-resource-inventory.js": ("petz/native-wild-west-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-props.js": ("petz/native-wild-west-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-poster.js": ("petz/native-wild-west-poster.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-hummingbird.js": ("petz/native-wild-west-hummingbird.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-gopher.js": ("petz/native-wild-west-gopher.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-pump.js": ("petz/native-wild-west-pump.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-room-contents.js": ("petz/native-wild-west-room-contents.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-area-construction.js": ("petz/native-wild-west-area-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-area-destruction.js": ("petz/native-wild-west-area-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-area-initialization.js": ("petz/native-wild-west-area-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-area-lifecycle.js": ("petz/native-wild-west-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-host.js": ("petz/native-wild-west-host.js", "text/javascript; charset=utf-8"),
          "/petz/native-picture-selection-command.js": ("petz/native-picture-selection-command.js", "text/javascript; charset=utf-8"),
          "/petz/browser-picture-storage.js": ("petz/browser-picture-storage.js", "text/javascript; charset=utf-8"),
          "/petz/browser-picture-picker.js": ("petz/browser-picture-picker.js", "text/javascript; charset=utf-8"),
          "/shared/browser-picture-png.js": ("shared/browser-picture-png.js", "text/javascript; charset=utf-8"),
          "/petz/browser-camera-options.js": ("petz/browser-camera-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-touch-long-press.js": ("petz/browser-touch-long-press.js", "text/javascript; charset=utf-8"),
          "/petz/native-wild-west-finds.js": ("petz/native-wild-west-finds.js", "text/javascript; charset=utf-8"),
          "/petz/native-tumbleweed.js": ("petz/native-tumbleweed.js", "text/javascript; charset=utf-8"),
          "/petz/native-desert-tortoise.js": ("petz/native-desert-tortoise.js", "text/javascript; charset=utf-8"),
          "/petz/native-bird-feeder.js": ("petz/native-bird-feeder.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-easter-tables.js": ("petz/native-legacy-easter-tables.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-easter-basket.js": ("petz/native-legacy-easter-basket.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-easter-egg.js": ("petz/native-legacy-easter-egg.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-menorah.js": ("petz/native-legacy-menorah.js", "text/javascript; charset=utf-8"),
          "/petz/native-menorah-calendar.js": ("petz/native-menorah-calendar.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-toy-load-info.js": ("petz/native-legacy-toy-load-info.js", "text/javascript; charset=utf-8"),
          "/petz/native-propeller-plane.js": ("petz/native-propeller-plane.js", "text/javascript; charset=utf-8"),
          "/petz/native-propeller-plane-motion.js": ("petz/native-propeller-plane-motion.js", "text/javascript; charset=utf-8"),
          "/petz/native-red-toy-car.js": ("petz/native-red-toy-car.js", "text/javascript; charset=utf-8"),
          "/petz/native-red-toy-car-goals.js": ("petz/native-red-toy-car-goals.js", "text/javascript; charset=utf-8"),
          "/petz/native-red-toy-car-update.js": ("petz/native-red-toy-car-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-yellow-cat-dancer.js": ("petz/native-yellow-cat-dancer.js", "text/javascript; charset=utf-8"),
          "/petz/native-surprise.js": ("petz/native-surprise.js", "text/javascript; charset=utf-8"),
          "/petz/native-simple-clock.js": ("petz/native-simple-clock.js", "text/javascript; charset=utf-8"),
          "/petz/native-circus-resource-inventory.js": ("petz/native-circus-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-sled-behavior.js": ("petz/native-sled-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-case-kick.js": ("petz/native-pet-case-kick.js", "text/javascript; charset=utf-8"),
          "/petz/native-sled-behavior-registration.js": ("petz/native-sled-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-coal.js": ("petz/native-coal.js", "text/javascript; charset=utf-8"),
          "/petz/native-coal-bag.js": ("petz/native-coal-bag.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-run-and-slide.js": ("petz/native-snow-scene-run-and-slide.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-watch-snowman.js": ("petz/native-snow-scene-watch-snowman.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-act-cold.js": ("petz/native-snow-scene-act-cold.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-sprite.js": ("petz/native-snow-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-carrot-seed.js": ("petz/native-carrot-seed.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-construction.js": ("petz/native-snow-scene-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-props.js": ("petz/native-snow-scene-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-resources.js": ("petz/native-snow-scene-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-snow-scene-resource-inventory.js": ("petz/native-snow-scene-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-south-seas-construction.js": ("petz/native-south-seas-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-south-seas-initialization.js": ("petz/native-south-seas-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-south-seas-props.js": ("petz/native-south-seas-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-south-seas-lifecycle.js": ("petz/native-south-seas-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-south-seas-resources.js": ("petz/native-south-seas-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-south-seas-resource-inventory.js": ("petz/native-south-seas-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-mansion-construction.js": ("petz/native-haunted-mansion-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-mansion-initialization.js": ("petz/native-haunted-mansion-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-mansion-props.js": ("petz/native-haunted-mansion-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-mansion-lifecycle.js": ("petz/native-haunted-mansion-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-mansion-hourly-reference.js": ("petz/native-haunted-mansion-hourly-reference.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-mansion-resources.js": ("petz/native-haunted-mansion-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-haunted-mansion-resource-inventory.js": ("petz/native-haunted-mansion-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-bask.js": ("petz/native-sprite-bask.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-shel.js": ("petz/native-sprite-shel.js", "text/javascript; charset=utf-8"),
          "/petz/native-general-options.js": ("petz/native-general-options.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-counterpart-text.js": ("petz/native-restored-counterpart-text.js", "text/javascript; charset=utf-8"),
          "/petz/native-about-dialogs.js": ("petz/native-about-dialogs.js", "text/javascript; charset=utf-8"),
          "/petz/native-birth-dialog.js": ("petz/native-birth-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-birth-command.js": ("petz/native-birth-command.js", "text/javascript; charset=utf-8"),
          "/petz/native-happy-pet-certificate.js": ("petz/native-happy-pet-certificate.js", "text/javascript; charset=utf-8"),
          "/petz/native-independence-command.js": ("petz/native-independence-command.js", "text/javascript; charset=utf-8"),
          "/petz/native-independence-dialog.js": ("petz/native-independence-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-profile.js": ("petz/native-petz-profile.js", "text/javascript; charset=utf-8"),
          "/petz/native-photo-dialog.js": ("petz/native-photo-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-postcard-dialog.js": ("petz/native-postcard-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-open-dib.js": ("petz/native-open-dib.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-family-tree.js": ("petz/native-petz-family-tree.js", "text/javascript; charset=utf-8"),
          "/petz/native-screen-saver-options.js": ("petz/native-screen-saver-options.js", "text/javascript; charset=utf-8"),
          "/petz/browser-windows-shell-platform.js": ("petz/browser-windows-shell-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-peer-departure.js": ("petz/native-personality-peer-departure.js", "text/javascript; charset=utf-8"),
          "/petz/native-relationship-identity-rows.js": ("petz/native-relationship-identity-rows.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-hairball.js": ("petz/native-plan-hairball.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-naughty-execution.js": ("petz/native-goal-naughty-execution.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-gravity-execution.js": ("petz/native-goal-gravity-execution.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-idle-with-pet.js": ("petz/native-goal-idle-with-pet.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-giving-gifts-together.js": ("petz/native-goal-giving-gifts-together.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-hairball.js": ("petz/native-goal-hairball.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-paired-actions.js": ("petz/native-goal-paired-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-deal-with-enemy.js": ("petz/native-goal-deal-with-enemy.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-adult-and-child-together.js": ("petz/native-goal-adult-and-child-together.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-malto-script.js": ("petz/native-pet-state-malto-script.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-naughty-metascript.js": ("petz/native-plan-naughty-metascript.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-naughty-make-a-mess.js": ("petz/native-plan-naughty-make-a-mess.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state8.js": ("petz/native-pet-state8.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-trip-and-skid.js": ("petz/native-pet-state-trip-and-skid.js", "text/javascript; charset=utf-8"),
          "/petz/native-cursor-move.js": ("petz/native-cursor-move.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-cursor-affection.js": ("petz/native-plan-cursor-affection.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-want-attention.js": ("petz/native-plan-want-attention.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-sleep-after-petting.js": ("petz/native-pet-sleep-after-petting.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-i-love-you-mom.js": ("petz/native-pet-i-love-you-mom.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-bat-eyes.js": ("petz/native-plan-bat-eyes.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-emotional.js": ("petz/native-plan-emotional.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-lonely.js": ("petz/native-plan-lonely.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-investigate-sprite.js": ("petz/native-plan-investigate-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-go-to-sprite.js": ("petz/native-plan-go-to-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-stalk-attack-sprite.js": ("petz/native-plan-stalk-attack-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-locomote-to-sprite.js": ("petz/native-pet-locomote-to-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-territory.js": ("petz/native-pet-territory.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-translation.js": ("petz/native-shell-translation.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-command-line.js": ("petz/native-application-command-line.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-interface-construction.js": ("petz/native-application-interface-construction.js", "text/javascript; charset=utf-8"),
          "/petz/browser-application-ui-bitmap-platform.js": ("petz/browser-application-ui-bitmap-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-bounce-dock.js": ("petz/native-pet-state-bounce-dock.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-look-around-at-toys.js": ("petz/native-pet-state-look-around-at-toys.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-splash.js": ("petz/native-application-splash.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-splash-bitmap.js": ("petz/native-application-splash-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-splash-resources.js": ("petz/native-application-splash-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-splash-dialog.js": ("petz/native-application-splash-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-look-random.js": ("petz/native-pet-look-random.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-sprite-clone.js": ("petz/native-script-sprite-clone.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-scalar-options.js": ("petz/native-application-scalar-options.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-splash-crt.js": ("petz/native-application-splash-crt.js", "text/javascript; charset=utf-8"),
          "/petz/browser-application-splash-dialog-platform.js": ("petz/browser-application-splash-dialog-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-physics.js": ("petz/native-alpo-physics.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-physics-motion.js": ("petz/native-alpo-physics-motion.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-physics-area.js": ("petz/native-alpo-physics-area.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-world-boundary.js": ("petz/native-area-world-boundary.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-sharpen-claws.js": ("petz/native-plan-sharpen-claws.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-locomote-point-query.js": ("petz/native-pet-locomote-point-query.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-pickup-attachment.js": ("petz/native-pet-pickup-attachment.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-be-on-ledge.js": ("petz/native-plan-be-on-ledge.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-sprite-construction.js": ("petz/native-mouse-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-world-initialization.js": ("petz/native-application-world-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-ledge-actions.js": ("petz/native-pet-ledge-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-attachment-core.js": ("petz/native-script-attachment-core.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-turn.js": ("petz/native-pet-state-turn.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-sprite-traits.js": ("petz/native-mouse-sprite-traits.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-ledge-entry.js": ("petz/native-pet-state-ledge-entry.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-state-machine.js": ("petz/native-mouse-state-machine.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-sprite-initialization.js": ("petz/native-mouse-sprite-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-ledge-jump.js": ("petz/native-pet-state-ledge-jump.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-wall-jump.js": ("petz/native-pet-state-wall-jump.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-resources.js": ("petz/native-mouse-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-resource-inventory.js": ("petz/native-mouse-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-state-name-inventory.js": ("petz/native-mouse-state-name-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-on-ledge.js": ("petz/native-pet-state-on-ledge.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-ledge-fall-point.js": ("petz/native-pet-ledge-fall-point.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-resource-platform.js": ("petz/native-application-resource-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-application-client-input.js": ("petz/browser-application-client-input.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-area-messages.js": ("petz/native-application-area-messages.js", "text/javascript; charset=utf-8"),
          "/petz/native-goto-icon-resources.js": ("petz/native-goto-icon-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-goto-icon-resource-inventory.js": ("petz/native-goto-icon-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/browser-device-platform.js": ("petz/browser-device-platform.js", "text/javascript; charset=utf-8"),
          "/shared/browser-storage-filename.js": ("shared/browser-storage-filename.js", "text/javascript; charset=utf-8"),
          "/petz/desktop-native-save-store.js": ("petz/desktop-native-save-store.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-pet-storage.js": ("petz/browser-native-pet-storage.js", "text/javascript; charset=utf-8"),
          "/petz/desktop-screen-saver.js": ("petz/desktop-screen-saver.js", "text/javascript; charset=utf-8"),
          "/petz/browser-desktop-input-region.js": ("petz/browser-desktop-input-region.js", "text/javascript; charset=utf-8"),
          "/petz/browser-desktop-pixels.js": ("petz/browser-desktop-pixels.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-room-recovery.js": ("petz/native-wide-room-recovery.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-room-regions.js": ("petz/native-wide-room-regions.js", "text/javascript; charset=utf-8"),
          "/petz/native-young-pet-rooms.js": ("petz/native-young-pet-rooms.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-room-surface-map.js": ("petz/native-wide-room-surface-map.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-room-lairs.js": ("petz/native-wide-room-lairs.js", "text/javascript; charset=utf-8"),
          "/petz/wide-room-geometry.js": ("petz/wide-room-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/wide-room-art.js": ("petz/wide-room-art.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-room.js": ("petz/native-wide-room.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-weather.js": ("petz/native-wide-weather.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-kitchen-door.js": ("petz/native-wide-kitchen-door.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-beach-wave-drawing.js": ("petz/native-wide-beach-wave-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-beach-wave.js": ("petz/native-wide-beach-wave.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-south-seas-water.js": ("petz/native-wide-south-seas-water.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-south-seas-wave-contact.js": ("petz/native-wide-south-seas-wave-contact.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-yard-lighting.js": ("petz/native-wide-yard-lighting.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-beach-lighting.js": ("petz/native-wide-beach-lighting.js", "text/javascript; charset=utf-8"),
          "/petz/native-wide-snow-fixtures.js": ("petz/native-wide-snow-fixtures.js", "text/javascript; charset=utf-8"),
          "/petz/browser-wide-room.js": ("petz/browser-wide-room.js", "text/javascript; charset=utf-8"),
          "/petz/browser-desktop-scene.js": ("petz/browser-desktop-scene.js", "text/javascript; charset=utf-8"),
          "/petz/desktop-screen-saver-host.js": ("petz/desktop-screen-saver-host.js", "text/javascript; charset=utf-8"),
          "/petz/desktop-screen-saver-page.js": ("petz/desktop-screen-saver-page.js", "text/javascript; charset=utf-8"),
          "/shared/desktop-local-files.js": ("shared/desktop-local-files.js", "text/javascript; charset=utf-8"),
          "/petz/desktop-showcase-storage.js": ("petz/desktop-showcase-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-desktop-area.js": ("petz/native-desktop-area.js", "text/javascript; charset=utf-8"),
          "/petz/native-screen-saver-area.js": ("petz/native-screen-saver-area.js", "text/javascript; charset=utf-8"),
          "/petz/native-playpen-area.js": ("petz/native-playpen-area.js", "text/javascript; charset=utf-8"),
          "/petz/native-playpen-area-tables.js": ("petz/native-playpen-area-tables.js", "text/javascript; charset=utf-8"),
          "/shared/browser-classic-scroll-bar.js": ("shared/browser-classic-scroll-bar.js", "text/javascript; charset=utf-8"),
          "/shared/browser-stage-layout.js": ("shared/browser-stage-layout.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-stage.js": ("petz/browser-native-stage.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-pet-persistence.js": ("petz/browser-native-pet-persistence.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-save-pets.js": ("petz/browser-native-save-pets.js", "text/javascript; charset=utf-8"),
          "/petz/browser-active-pet-save.js": ("petz/browser-active-pet-save.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-autosave.js": ("petz/browser-pet-autosave.js", "text/javascript; charset=utf-8"),
          "/petz/browser-language-settings.js": ("petz/browser-language-settings.js", "text/javascript; charset=utf-8"),
          "/petz/browser-keybind-settings.js": ("petz/browser-keybind-settings.js", "text/javascript; charset=utf-8"),
          "/petz/browser-photo-format-settings.js": ("petz/browser-photo-format-settings.js", "text/javascript; charset=utf-8"),
          "/shared/browser-photo-options.js": ("shared/browser-photo-options.js", "text/javascript; charset=utf-8"),
          "/shared/browser-postcards.js": ("shared/browser-postcards.js", "text/javascript; charset=utf-8"),
          "/shared/browser-name-tags.js": ("shared/browser-name-tags.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-name-tags.js": ("petz/browser-pet-name-tags.js", "text/javascript; charset=utf-8"),
          "/petz/browser-name-tag-frames.js": ("petz/browser-name-tag-frames.js", "text/javascript; charset=utf-8"),
          "/shared/browser-photo-encoding.js": ("shared/browser-photo-encoding.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-autosave-settings.js": ("petz/browser-pet-autosave-settings.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-playscene-storage.js": ("petz/browser-native-playscene-storage.js", "text/javascript; charset=utf-8"),
          "/shared/browser-native-photo-storage.js": ("shared/browser-native-photo-storage.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-upload-storage.js": ("petz/browser-native-upload-storage.js", "text/javascript; charset=utf-8"),
          "/petz/browser-player-backup.js": ("petz/browser-player-backup.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-save-boundary.js": ("petz/browser-native-save-boundary.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-application.js": ("petz/browser-native-application.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-loader.js": ("petz/native-application-loader.js", "text/javascript; charset=utf-8"),
          "/shared/browser-packet-form.js": ("shared/browser-packet-form.js", "text/javascript; charset=utf-8"),
          "/petz/browser-container-form.js": ("petz/browser-container-form.js", "text/javascript; charset=utf-8"),
          "/petz/native-asset-store.js": ("petz/native-asset-store.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-activation.js": ("petz/native-application-activation.js", "text/javascript; charset=utf-8"),
          "/petz/browser-application-input-platform.js": ("petz/browser-application-input-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-progress.js": ("petz/native-shell-progress.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-frame-count.js": ("petz/native-script-frame-count.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-math-initialization.js": ("petz/native-application-math-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-graphics-initialization.js": ("petz/native-application-graphics-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-codec-check.js": ("petz/native-application-codec-check.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-pickup.js": ("petz/native-pet-state-pickup.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-startup-options.js": ("petz/native-application-startup-options.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-initialization.js": ("petz/native-application-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-main-window.js": ("petz/native-application-main-window.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-ui-resources.js": ("petz/native-application-ui-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-import-any-petz.js": ("petz/native-import-any-petz.js", "text/javascript; charset=utf-8"),
          "/petz/native-import-legacy-petz.js": ("petz/native-import-legacy-petz.js", "text/javascript; charset=utf-8"),
          "/petz/native-import-skin.js": ("petz/native-import-skin.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-launch-commands.js": ("petz/native-shell-launch-commands.js", "text/javascript; charset=utf-8"),
          "/petz/browser-open-file-picker.js": ("petz/browser-open-file-picker.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-backup-lock.js": ("petz/browser-mod-backup-lock.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-boot.js": ("petz/browser-mod-boot.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-catalog.js": ("petz/browser-mod-catalog.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-content-types.js": ("petz/browser-mod-content-types.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-manifest-schema.js": ("petz/browser-mod-manifest-schema.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-music-profile.js": ("petz/browser-mod-music-profile.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-music-storage.js": ("petz/browser-mod-music-storage.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-saved-references.js": ("petz/browser-mod-saved-references.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-archive-client.js": ("petz/browser-mod-archive-client.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-archive-worker.js": ("petz/browser-mod-archive-worker.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-engine.js": ("petz/browser-mod-engine.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-pack.js": ("petz/browser-mod-pack.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-resolver.js": ("petz/browser-mod-resolver.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-runtime.js": ("petz/browser-mod-runtime.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-service.js": ("petz/browser-mod-service.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mod-store.js": ("petz/browser-mod-store.js", "text/javascript; charset=utf-8"),
          "/petz/browser-mods-panel.js": ("petz/browser-mods-panel.js", "text/javascript; charset=utf-8"),
          "/shared/browser-local-files-core.js": ("shared/browser-local-files-core.js", "text/javascript; charset=utf-8"),
          "/shared/browser-local-files-store-core.js": ("shared/browser-local-files-store-core.js", "text/javascript; charset=utf-8"),
          "/shared/browser-local-files-window.js": ("shared/browser-local-files-window.js", "text/javascript; charset=utf-8"),
          "/petz/browser-local-files-types.js": ("petz/browser-local-files-types.js", "text/javascript; charset=utf-8"),
          "/petz/browser-local-files-store.js": ("petz/browser-local-files-store.js", "text/javascript; charset=utf-8"),
          "/petz/browser-local-files-runtime.js": ("petz/browser-local-files-runtime.js", "text/javascript; charset=utf-8"),
          "/petz/browser-local-files-panel.js": ("petz/browser-local-files-panel.js", "text/javascript; charset=utf-8"),
          "/petz/browser-local-pet-files.js": ("petz/browser-local-pet-files.js", "text/javascript; charset=utf-8"),
          "/petz/browser-local-pet-upload.js": ("petz/browser-local-pet-upload.js", "text/javascript; charset=utf-8"),
          "/petz/browser-local-files-pets.js": ("petz/browser-local-files-pets.js", "text/javascript; charset=utf-8"),
          "/petz/native-content-switch.js": ("petz/native-content-switch.js", "text/javascript; charset=utf-8"),
          "/petz/browser-playscene-file.js": ("petz/browser-playscene-file.js", "text/javascript; charset=utf-8"),
          "/petz/native-playscene-files.js": ("petz/native-playscene-files.js", "text/javascript; charset=utf-8"),
          "/petz/custom-breed-file.js": ("petz/custom-breed-file.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-code-evidence.js": ("petz/native-breed-code-evidence.js", "text/javascript; charset=utf-8"),
          "/petz/browser-custom-breed-store.js": ("petz/browser-custom-breed-store.js", "text/javascript; charset=utf-8"),
          "/petz/native-custom-breeds.js": ("petz/native-custom-breeds.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-palettes.js": ("petz/native-pet-palettes.js", "text/javascript; charset=utf-8"),
          "/shared/browser-palette-file.js": ("shared/browser-palette-file.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-hidden-window.js": ("petz/native-application-hidden-window.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-icon-resources.js": ("petz/native-application-icon-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-window-procedure.js": ("petz/native-application-window-procedure.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-messages.js": ("petz/native-application-messages.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-pickup-approach.js": ("petz/native-pet-pickup-approach.js", "text/javascript; charset=utf-8"),
          "/shared/browser-application-menu-platform.js": ("shared/browser-application-menu-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-application-window-platform.js": ("petz/browser-application-window-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-grabbed.js": ("petz/native-alpo-grabbed.js", "text/javascript; charset=utf-8"),
          "/petz/native-error-message.js": ("petz/native-error-message.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-error-dialog.js": ("petz/browser-native-error-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-footprint.js": ("petz/native-footprint.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-hole.js": ("petz/native-sprite-hole.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-bowl.js": ("petz/native-sprite-bowl.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-treat-box.js": ("petz/native-sprite-treat-box.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-food.js": ("petz/native-sprite-food.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-spray.js": ("petz/native-sprite-spray.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-seed.js": ("petz/native-sprite-seed.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-watering-can.js": ("petz/native-sprite-watering-can.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-flowers.js": ("petz/native-sprite-flowers.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-hotc.js": ("petz/native-sprite-hotc.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-dirt.js": ("petz/native-sprite-dirt.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-area-footstep.js": ("petz/native-download-area-footstep.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-case-messages.js": ("petz/native-application-case-messages.js", "text/javascript; charset=utf-8"),
          "/petz/native-runaway-pet-command.js": ("petz/native-runaway-pet-command.js", "text/javascript; charset=utf-8"),
          "/petz/native-adopted-file-move.js": ("petz/native-adopted-file-move.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-pause.js": ("petz/native-sound-pause.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cursor-platform.js": ("petz/browser-cursor-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-cursor-pull.js": ("petz/browser-cursor-pull.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-drop-targets.js": ("petz/native-alpo-drop-targets.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-commands.js": ("petz/native-application-commands.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-popup.js": ("petz/native-application-popup.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-close.js": ("petz/native-application-close.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-pet-insertion.js": ("petz/native-adoption-pet-insertion.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-pet-menu.js": ("petz/native-adoption-pet-menu.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-adopt-now.js": ("petz/native-adoption-adopt-now.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-dialogs.js": ("petz/native-adoption-dialogs.js", "text/javascript; charset=utf-8"),
          "/petz/native-warning-message.js": ("petz/native-warning-message.js", "text/javascript; charset=utf-8"),
          "/petz/browser-adoption-dialog-gdi.js": ("petz/browser-adoption-dialog-gdi.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-portrait.js": ("petz/browser-pet-portrait.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-portrait-coverage.js": ("petz/native-pet-portrait-coverage.js", "text/javascript; charset=utf-8"),
          "/petz/browser-pet-portrait-store.js": ("petz/browser-pet-portrait-store.js", "text/javascript; charset=utf-8"),
          "/petz/native-adopted-pets-directory-update.js": ("petz/native-adopted-pets-directory-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-saved-pets.js": ("petz/native-adoption-saved-pets.js", "text/javascript; charset=utf-8"),
          "/petz/native-clothing-module-platform.js": ("petz/native-clothing-module-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-background-destruction.js": ("petz/native-adoption-background-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-destruction.js": ("petz/native-case-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-sprite-destruction.js": ("petz/native-mouse-sprite-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-area-destruction.js": ("petz/native-editor-area-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-sprite-destruction.js": ("petz/native-adoption-sprite-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-deletion.js": ("petz/native-breed-deletion.js", "text/javascript; charset=utf-8"),
          "/petz/native-ledge-destruction.js": ("petz/native-ledge-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-toy-destruction.js": ("petz/native-adoption-toy-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-toy-destruction.js": ("petz/native-family-room-toy-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-actor-deletion.js": ("petz/native-actor-deletion.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-cleanup.js": ("petz/native-application-cleanup.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-vector-retirement.js": ("petz/native-area-vector-retirement.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-head-deletion.js": ("petz/native-area-head-deletion.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-controller-destruction.js": ("petz/native-world-controller-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-media-retirement.js": ("petz/native-shell-media-retirement.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-scene-retirement.js": ("petz/native-application-scene-retirement.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-settings-save.js": ("petz/native-application-settings-save.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-graphics-destruction.js": ("petz/native-application-graphics-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-history-snapshot.js": ("petz/native-pet-history-snapshot.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-preparation.js": ("petz/native-pet-save-preparation.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-all.js": ("petz/native-pet-save-all.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-application-persistence-fixture.js": ("../tests/petz/native-application-persistence-fixture.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-two-pet-persistence-fixture.js": ("../tests/petz/native-two-pet-persistence-fixture.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-save-pets-case-fixture.js": ("../tests/petz/native-save-pets-case-fixture.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-peer-relationship-diff.js": ("../tests/petz/native-peer-relationship-diff.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-two-pet-relationships.js": ("../tests/petz/native-two-pet-relationships.js", "text/javascript; charset=utf-8"),
          "/tests/petz/browser-interaction-persistence-fixture.js": ("../tests/petz/browser-interaction-persistence-fixture.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-popup-platform.js": ("petz/browser-native-popup-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-popup-look.js": ("petz/browser-native-popup-look.js", "text/javascript; charset=utf-8"),
          "/petz/browser-case-search.js": ("petz/browser-case-search.js", "text/javascript; charset=utf-8"),
          "/petz/browser-case-controls.js": ("petz/browser-case-controls.js", "text/javascript; charset=utf-8"),
          "/petz/browser-clothes-closet-filter.js": ("petz/browser-clothes-closet-filter.js", "text/javascript; charset=utf-8"),
          "/petz/browser-rehoming.js": ("petz/browser-rehoming.js", "text/javascript; charset=utf-8"),
          "/shared/browser-rehome-network-worker.js": ("shared/browser-rehome-network-worker.js", "text/javascript; charset=utf-8"),
          "/shared/browser-rehome-transport.js": ("shared/browser-rehome-transport.js", "text/javascript; charset=utf-8"),
          "/petz/browser-rehoming-pet-file.js": ("petz/browser-rehoming-pet-file.js", "text/javascript; charset=utf-8"),
          "/petz/browser-rehoming-name-filter.js": ("petz/browser-rehoming-name-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-rehome.js": ("petz/native-adoption-rehome.js", "text/javascript; charset=utf-8"),
          "/petz/browser-vase-send.js": ("petz/browser-vase-send.js", "text/javascript; charset=utf-8"),
          "/petz/native-vase-send.js": ("petz/native-vase-send.js", "text/javascript; charset=utf-8"),
          "/petz/browser-uuid-platform.js": ("petz/browser-uuid-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-cursor.js": ("petz/native-world-cursor.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-scene-changes.js": ("petz/native-world-scene-changes.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-scene-order.js": ("petz/native-world-scene-order.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-media-state.js": ("petz/native-area-media-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-frame-output.js": ("petz/native-world-frame-output.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-brightness.js": ("petz/native-surface-brightness.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-frame-publication.js": ("petz/native-world-frame-publication.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-frame-drawing.js": ("petz/native-world-frame-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-frame-actor-drawing.js": ("petz/native-world-frame-actor-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-bitmap-rendering.js": ("petz/native-ballz-bitmap-rendering.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-picture.js": ("petz/native-pet-picture.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-dib-export.js": ("petz/native-surface-dib-export.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-blit.js": ("petz/native-surface-blit.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-platform.js": ("petz/native-surface-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-virtuals.js": ("petz/native-surface-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-fill.js": ("petz/native-surface-fill.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-circle.js": ("petz/native-surface-circle.js", "text/javascript; charset=utf-8"),
          "/petz/native-filled-circle.js": ("petz/native-filled-circle.js", "text/javascript; charset=utf-8"),
          "/petz/native-circle-texture.js": ("petz/native-circle-texture.js", "text/javascript; charset=utf-8"),
          "/petz/native-highlight-circle.js": ("petz/native-highlight-circle.js", "text/javascript; charset=utf-8"),
          "/petz/native-thin-circle.js": ("petz/native-thin-circle.js", "text/javascript; charset=utf-8"),
          "/petz/native-thick-circle.js": ("petz/native-thick-circle.js", "text/javascript; charset=utf-8"),
          "/petz/native-clipped-circle.js": ("petz/native-clipped-circle.js", "text/javascript; charset=utf-8"),
          "/petz/native-rotated-circle.js": ("petz/native-rotated-circle.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-iris.js": ("petz/native-ballz-iris.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-whiskers.js": ("petz/native-ballz-whiskers.js", "text/javascript; charset=utf-8"),
          "/petz/browser-message-platform.js": ("petz/browser-message-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-runtime-loop.js": ("petz/browser-native-runtime-loop.js", "text/javascript; charset=utf-8"),
          "/petz/native-social-candidate-query.js": ("petz/native-social-candidate-query.js", "text/javascript; charset=utf-8"),
          "/shared/browser-palette-platform.js": ("shared/browser-palette-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-area-lifecycle.js": ("petz/native-adoption-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-area-sprites.js": ("petz/native-adoption-area-sprites.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-background-construction.js": ("petz/native-adoption-background-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-background-initialization.js": ("petz/native-adoption-background-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-thumbnail-bitmap.js": ("petz/native-adoption-thumbnail-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-thumbnails.js": ("petz/native-adoption-thumbnails.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-destruction.js": ("petz/native-alpo-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-admission.js": ("petz/native-world-admission.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-admission-realization.js": ("petz/native-world-admission-realization.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-sprite-selection.js": ("petz/native-script-sprite-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-backdrop.js": ("petz/native-world-backdrop.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-destruction.js": ("petz/native-surface-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-area-exit.js": ("petz/native-pet-area-exit.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-animation.js": ("petz/native-area-animation.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-locomotion-virtuals.js": ("petz/native-pet-locomotion-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-locomotion.js": ("petz/native-pet-state-locomotion.js", "text/javascript; charset=utf-8"),
          "/petz/native-scene-graphics-removal.js": ("petz/native-scene-graphics-removal.js", "text/javascript; charset=utf-8"),
          "/shared/browser-system-time.js": ("shared/browser-system-time.js", "text/javascript; charset=utf-8"),
          "/petz/native-option-storage.js": ("petz/native-option-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-weather.js": ("petz/native-area-weather.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-destruction.js": ("petz/native-weather-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-cursor-affection-execution.js": ("petz/native-goal-cursor-affection-execution.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-emotional-execution.js": ("petz/native-goal-emotional-execution.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-bat-eyes-execution.js": ("petz/native-goal-bat-eyes-execution.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-opposite-corner.js": ("petz/native-pet-opposite-corner.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-play-sprite-execution.js": ("petz/native-goal-play-sprite-execution.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-tug-execution.js": ("petz/native-goal-tug-execution.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-social-approach.js": ("petz/native-plan-social-approach.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-bounce-off-shelf.js": ("petz/native-plan-bounce-off-shelf.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-snub-sprite.js": ("petz/native-plan-snub-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-lure-mouse.js": ("petz/native-plan-lure-mouse.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lure-mouse.js": ("petz/native-pet-lure-mouse.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-put-to-bed.js": ("petz/native-plan-put-to-bed.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-tug-on-sprite.js": ("petz/native-plan-tug-on-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-run-away-from-sprite.js": ("petz/native-plan-run-away-from-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-sprayed.js": ("petz/native-plan-sprayed.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-watch-clouds.js": ("petz/native-plan-watch-clouds.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-suckle-sprite.js": ("petz/native-plan-suckle-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-roll-on-ground.js": ("petz/native-plan-roll-on-ground.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-fierce-infant.js": ("petz/native-plan-fierce-infant.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-chew-on-sprite.js": ("petz/native-plan-chew-on-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-batch-j.js": ("petz/native-plan-batch-j.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-hoard-target.js": ("petz/native-pet-hoard-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-go-to-open-fullscreen-area.js": ("petz/native-plan-go-to-open-fullscreen-area.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-defend-toy.js": ("petz/native-plan-defend-toy.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-scare-pet.js": ("petz/native-plan-scare-pet.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-mount-sprite.js": ("petz/native-plan-mount-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-play-fetch.js": ("petz/native-plan-play-fetch.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-trick-pre-wait.js": ("petz/native-plan-trick-pre-wait.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-trick-perform.js": ("petz/native-plan-trick-perform.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-trick-sprite.js": ("petz/native-plan-trick-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-tricks.js": ("petz/native-pet-tricks.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state38.js": ("petz/native-pet-state38.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-nurse.js": ("petz/native-plan-nurse.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-ride-on-sprite.js": ("petz/native-plan-ride-on-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-act-neglected.js": ("petz/native-plan-act-neglected.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-bring-toy-in-shame.js": ("petz/native-plan-bring-toy-in-shame.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-comfort-pet.js": ("petz/native-plan-comfort-pet.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-jump-through-hoop.js": ("petz/native-plan-jump-through-hoop.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-mothering.js": ("petz/native-plan-mothering.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-carry-pet.js": ("petz/native-plan-carry-pet.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-dig.js": ("petz/native-plan-dig.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-newborn-crawl.js": ("petz/native-plan-newborn-crawl.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-nip-at-pet.js": ("petz/native-plan-nip-at-pet.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-spray-sprite.js": ("petz/native-plan-spray-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-switch-sprite.js": ("petz/native-plan-switch-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-dig-target.js": ("petz/native-pet-dig-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-chase-sprite.js": ("petz/native-plan-chase-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-eat-drink-from-bowl.js": ("petz/native-plan-eat-drink-from-bowl.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-insanity.js": ("petz/native-plan-insanity.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-toss-sprite-with-pet.js": ("petz/native-plan-toss-sprite-with-pet.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-painted.js": ("petz/native-plan-painted.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-sniff-sprite.js": ("petz/native-plan-sniff-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-sun-yourself.js": ("petz/native-plan-sun-yourself.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-climb-wall.js": ("petz/native-plan-climb-wall.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-run-around.js": ("petz/native-plan-run-around.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state11-actions.js": ("petz/native-pet-state11-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state11.js": ("petz/native-pet-state11.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-update.js": ("petz/native-mouse-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-input.js": ("petz/native-mouse-input.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-area-exit.js": ("petz/native-mouse-area-exit.js", "text/javascript; charset=utf-8"),
          "/petz/native-cat-mouse-food.js": ("petz/native-cat-mouse-food.js", "text/javascript; charset=utf-8"),
          "/petz/native-cat-fish-food.js": ("petz/native-cat-fish-food.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-emotion-behavior.js": ("petz/native-pet-emotion-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-pet-admission.js": ("petz/native-case-pet-admission.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-enter-door.js": ("petz/native-pet-state-enter-door.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-exit-door.js": ("petz/native-pet-state-exit-door.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-inactive.js": ("petz/native-pet-state-inactive.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-sprite-construction.js": ("petz/native-weather-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-sprite-initialization.js": ("petz/native-weather-sprite-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-particles.js": ("petz/native-weather-particles.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-locomotion-adjustment.js": ("petz/native-pet-locomotion-adjustment.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-action-mapping.js": ("petz/native-pet-action-mapping.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-vocal-actions.js": ("petz/native-breed-vocal-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-friendly-expression.js": ("petz/native-breed-friendly-expression.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-pixel-encoding.js": ("petz/native-sprite-pixel-encoding.js", "text/javascript; charset=utf-8"),
          "/petz/browser-readonly-file-platform.js": ("petz/browser-readonly-file-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-window-platform.js": ("petz/browser-window-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-locomotion-case.js": ("petz/native-pet-locomotion-case.js", "text/javascript; charset=utf-8"),
          "/petz/native-host-children-query.js": ("petz/native-host-children-query.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-candidate-query.js": ("petz/native-pet-candidate-query.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-social-objects.js": ("petz/native-pet-social-objects.js", "text/javascript; charset=utf-8"),
          "/petz/native-hart-construction.js": ("petz/native-hart-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-hart-drawing.js": ("petz/native-hart-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-hart-update.js": ("petz/native-hart-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-lookup.js": ("petz/native-area-lookup.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-saved-pets.js": ("petz/native-area-saved-pets.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-saved-pets.js": ("petz/native-case-saved-pets.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-pool-lifetime.js": ("petz/native-sound-pool-lifetime.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-saved-state.js": ("petz/native-area-saved-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-restored-pets.js": ("petz/native-area-restored-pets.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-background-update.js": ("petz/native-adoption-background-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-background-drawing.js": ("petz/native-adoption-background-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-drawing.js": ("petz/native-toy-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-yarn-drawing.js": ("petz/native-yarn-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-labels.js": ("petz/native-shell-labels.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-startup-media.js": ("petz/native-shell-startup-media.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-menu-bitmap.js": ("petz/native-shell-menu-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-sprite-drawing.js": ("petz/native-adoption-sprite-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-pet-icons.js": ("petz/native-adoption-pet-icons.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-particle-drawing.js": ("petz/native-weather-particle-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-cursor-drawing.js": ("petz/native-cursor-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-manager-request.js": ("petz/native-goal-manager-request.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-manager-selection.js": ("petz/native-goal-manager-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-manager-candidates.js": ("petz/native-goal-manager-candidates.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-area-sound.js": ("petz/native-download-area-sound.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-willingness.js": ("petz/native-personality-willingness.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-candidate-filters.js": ("petz/native-goal-candidate-filters.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-social-filter.js": ("petz/native-pet-goal-social-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-cursor-affection-filter.js": ("petz/native-goal-cursor-affection-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-ledge-filter.js": ("petz/native-goal-ledge-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-bury-filter.js": ("petz/native-goal-bury-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-catnap-filter.js": ("petz/native-goal-catnap-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-chase-filter.js": ("petz/native-goal-chase-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-chew-filter.js": ("petz/native-goal-chew-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-climb-filter.js": ("petz/native-goal-climb-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-defend-toy-filter.js": ("petz/native-goal-defend-toy-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-dig-up-filter.js": ("petz/native-goal-dig-up-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-readiness.js": ("petz/native-pet-goal-readiness.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-target-readiness.js": ("petz/native-pet-goal-target-readiness.js", "text/javascript; charset=utf-8"),
          "/petz/native-drama-target-value.js": ("petz/native-drama-target-value.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-affinity.js": ("petz/native-personality-affinity.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-target-info.js": ("petz/native-pet-goal-target-info.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-pairing.js": ("petz/native-pet-goal-pairing.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-target-config.js": ("petz/native-pet-goal-target-config.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-food-selection.js": ("petz/native-pet-food-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-food-prop.js": ("petz/native-pet-food-prop.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-eat-filter.js": ("petz/native-goal-eat-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-candidate-selection.js": ("petz/native-pet-candidate-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-social-gate.js": ("petz/native-pet-goal-social-gate.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-target-predicate.js": ("petz/native-pet-goal-target-predicate.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-fierce-infant-filter.js": ("petz/native-goal-fierce-infant-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-follow-filter.js": ("petz/native-goal-follow-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-gift-filter.js": ("petz/native-goal-gift-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-trait-descriptor.js": ("petz/native-personality-trait-descriptor.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-history-query.js": ("petz/native-goal-history-query.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-gravity-filter.js": ("petz/native-goal-gravity-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-groom-filter.js": ("petz/native-goal-groom-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-groom-captured-filter.js": ("petz/native-goal-groom-captured-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-hoard-filter.js": ("petz/native-goal-hoard-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-target-types.js": ("petz/native-goal-target-types.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-hairball-filter.js": ("petz/native-goal-hairball-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-idle-filter.js": ("petz/native-goal-idle-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-basket-filter.js": ("petz/native-goal-basket-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-lure-mouse-filter.js": ("petz/native-goal-lure-mouse-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-hoop-filter.js": ("petz/native-goal-hoop-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-mark-territory-filter.js": ("petz/native-goal-mark-territory-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-mothering-filter.js": ("petz/native-goal-mothering-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-naughty-filter.js": ("petz/native-goal-naughty-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-nesting-filter.js": ("petz/native-goal-nesting-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-newborn-filter.js": ("petz/native-goal-newborn-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-nurse-filter.js": ("petz/native-goal-nurse-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-nesting-target.js": ("petz/native-pet-nesting-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-holder-query.js": ("petz/native-sprite-holder-query.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-target-gate.js": ("petz/native-pet-target-gate.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-case-open.js": ("petz/native-pet-case-open.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-play-selection.js": ("petz/native-pet-play-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-reference-candidate-filter.js": ("petz/native-reference-candidate-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-load-info-reading.js": ("petz/native-load-info-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-play-fetch-filter.js": ("petz/native-goal-play-fetch-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-play-sprite-filter.js": ("petz/native-goal-play-sprite-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-prop-used-filter.js": ("petz/native-goal-prop-used-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-run-around-filter.js": ("petz/native-goal-run-around-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-object-selection.js": ("petz/native-pet-object-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-genome-reading.js": ("petz/native-genome-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-nose-target.js": ("petz/native-pet-nose-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-runaway-filter.js": ("petz/native-goal-runaway-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-permissions.js": ("petz/native-area-permissions.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-ride-target.js": ("petz/native-pet-ride-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-sharpen-filter.js": ("petz/native-goal-sharpen-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-gift-targets.js": ("petz/native-pet-gift-targets.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-sink-drink-filter.js": ("petz/native-goal-sink-drink-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-sleep-filter.js": ("petz/native-goal-sleep-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-sharpen-target.js": ("petz/native-pet-sharpen-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-attitude-reading.js": ("petz/native-attitude-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-sniff-filter.js": ("petz/native-goal-sniff-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-snub-filter.js": ("petz/native-goal-snub-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-fetch-target.js": ("petz/native-pet-fetch-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-relationship-reading.js": ("petz/native-relationship-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-identity-reading.js": ("petz/native-pet-identity-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-spray-filter.js": ("petz/native-goal-spray-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-steal-filter.js": ("petz/native-goal-steal-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-suckle-filter.js": ("petz/native-goal-suckle-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-sun-filter.js": ("petz/native-goal-sun-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-switch-filter.js": ("petz/native-goal-switch-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-alert-actions.js": ("petz/native-pet-alert-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-nearby-target.js": ("petz/native-pet-nearby-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-container-selection.js": ("petz/native-pet-container-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-output.js": ("petz/native-pet-save-output.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-writing.js": ("petz/native-pet-save-writing.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-writing.js": ("petz/native-petz-info-writing.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-save-writing.js": ("petz/native-lnz-save-writing.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-materialized-writing.js": ("petz/native-lnz-materialized-writing.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-materialized-sections.js": ("petz/native-lnz-materialized-sections.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-text-output.js": ("petz/native-lnz-text-output.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-writing.js": ("petz/native-lnz-clothing-writing.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-fur-writing.js": ("petz/native-lnz-fur-writing.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-manager-queries.js": ("petz/native-goal-manager-queries.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-toss-filter.js": ("petz/native-goal-toss-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-tug-filter.js": ("petz/native-goal-tug-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-watch-clouds-filter.js": ("petz/native-goal-watch-clouds-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-deserialization.js": ("petz/native-pet-save-deserialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-synchronization.js": ("petz/native-pet-save-synchronization.js", "text/javascript; charset=utf-8"),
          "/petz/native-door-opening.js": ("petz/native-door-opening.js", "text/javascript; charset=utf-8"),
          "/shared/browser-menubar.js": ("shared/browser-menubar.js", "text/javascript; charset=utf-8"),
          "/shared/browser-menu-bar-gear.js": ("shared/browser-menu-bar-gear.js", "text/javascript; charset=utf-8"),
          "/petz/browser-menu-platform.js": ("petz/browser-menu-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-framing.js": ("petz/native-pet-save-framing.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-coordinator.js": ("petz/native-pet-save-coordinator.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-bitmap.js": ("petz/native-pet-save-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-path.js": ("petz/native-pet-save-path.js", "text/javascript; charset=utf-8"),
          "/petz/native-saved-dib-bitmap.js": ("petz/native-saved-dib-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-watch-filter.js": ("petz/native-goal-watch-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-toss-tug-targets.js": ("petz/native-pet-toss-tug-targets.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-target-class-queries.js": ("petz/native-goal-target-class-queries.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-file-loading.js": ("petz/native-pet-save-file-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-cat-moment.js": ("petz/native-plan-cat-moment.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-biorhythm-goals.js": ("petz/native-pet-biorhythm-goals.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-registry-identity.js": ("petz/native-pet-registry-identity.js", "text/javascript; charset=utf-8"),
          "/petz/native-saved-guid.js": ("petz/native-saved-guid.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-proximity-biorhythm.js": ("petz/native-pet-proximity-biorhythm.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-biorhythm-position.js": ("petz/native-pet-biorhythm-position.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-cat-moment.js": ("petz/native-pet-state-cat-moment.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-file-list.js": ("petz/native-pet-save-file-list.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-registry-normalization.js": ("petz/native-pet-registry-normalization.js", "text/javascript; charset=utf-8"),
          "/petz/native-neglect-protection.js": ("petz/native-neglect-protection.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-registry-loading.js": ("petz/native-pet-registry-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-registry-offspring.js": ("petz/native-pet-registry-offspring.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-destruction.js": ("petz/native-petz-info-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-manager-plan-control.js": ("petz/native-goal-manager-plan-control.js", "text/javascript; charset=utf-8"),
          "/petz/native-plan-ss-bring-prop.js": ("petz/native-plan-ss-bring-prop.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-locomotion-choice.js": ("petz/native-pet-locomotion-choice.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-sprite-screensaver.js": ("petz/native-script-sprite-screensaver.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-module-platform.js": ("petz/native-breed-module-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-restored-admission.js": ("petz/native-pet-restored-admission.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-spawning.js": ("petz/native-weather-spawning.js", "text/javascript; charset=utf-8"),
          "/petz/native-actor-removal.js": ("petz/native-actor-removal.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-event-insertion.js": ("petz/native-pet-event-insertion.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-event-dispatch.js": ("petz/native-pet-event-dispatch.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-target-removal.js": ("petz/native-pet-target-removal.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-cursor-interaction.js": ("petz/native-pet-cursor-interaction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-vocalization-selection.js": ("petz/native-pet-vocalization-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-interaction-history.js": ("petz/native-pet-interaction-history.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-chew-selection.js": ("petz/native-pet-chew-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-construction.js": ("petz/native-family-room-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-lair.js": ("petz/native-family-room-lair.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-initialization.js": ("petz/native-family-room-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-behavior-registration.js": ("petz/native-family-room-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-background.js": ("petz/native-family-room-background.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-background-destruction.js": ("petz/native-family-room-background-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-background-phases.js": ("petz/native-family-room-background-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-toy-phases.js": ("petz/native-family-room-toy-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-case-movement.js": ("petz/native-area-case-movement.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-restored-objects.js": ("petz/native-case-restored-objects.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-phases.js": ("petz/native-case-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-drawing.js": ("petz/native-case-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-lair-phases.js": ("petz/native-lair-phases.js", "text/javascript; charset=utf-8"),
          "/petz/browser-option-checkpoint.js": ("petz/browser-option-checkpoint.js", "text/javascript; charset=utf-8"),
          "/petz/browser-world-checkpoint.js": ("petz/browser-world-checkpoint.js", "text/javascript; charset=utf-8"),
          "/petz/browser-option-file-platform.js": ("petz/browser-option-file-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-lifecycle.js": ("petz/native-family-room-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/browser-restored-room-set.js": ("petz/browser-restored-room-set.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-room-inventory.js": ("petz/native-restored-room-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-room-outlets.js": ("petz/native-restored-room-outlets.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-area-tables.js": ("petz/native-restored-area-tables.js", "text/javascript; charset=utf-8"),
          "/petz/browser-live-room-set.js": ("petz/browser-live-room-set.js", "text/javascript; charset=utf-8"),
          "/petz/native-room-set-switch.js": ("petz/native-room-set-switch.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-areas.js": ("petz/native-restored-areas.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-closets.js": ("petz/native-restored-closets.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-area-lifecycle.js": ("petz/native-restored-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-room-set.js": ("petz/native-restored-room-set.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-family-room-art.js": ("petz/native-restored-family-room-art.js", "text/javascript; charset=utf-8"),
          "/petz/browser-restored-family-room-art.js": ("petz/browser-restored-family-room-art.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-resources.js": ("petz/native-family-room-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-resources.js": ("petz/native-nursery-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-drawing.js": ("petz/native-enchanted-box-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-phases.js": ("petz/native-enchanted-box-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-input.js": ("petz/native-enchanted-box-input.js", "text/javascript; charset=utf-8"),
          "/petz/native-wave-file-loading.js": ("petz/native-wave-file-loading.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-read-file-platform.js": ("petz/browser-native-read-file-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-named-playback.js": ("petz/native-sound-named-playback.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-file-playback.js": ("petz/native-sound-file-playback.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-properties.js": ("petz/native-enchanted-box-properties.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-willingness.js": ("petz/native-enchanted-box-willingness.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-behavior-registration.js": ("petz/native-enchanted-box-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-goal-filter.js": ("petz/native-enchanted-box-goal-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-construction.js": ("petz/native-enchanted-box-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-factory.js": ("petz/native-enchanted-box-factory.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-initialization.js": ("petz/native-enchanted-box-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-destruction.js": ("petz/native-enchanted-box-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-prop-phases.js": ("petz/native-nursery-prop-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-resources.js": ("petz/native-enchanted-box-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-enchanted-box-resource-inventory.js": ("petz/native-enchanted-box-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-construction.js": ("petz/native-nursery-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-initialization.js": ("petz/native-nursery-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-lifecycle.js": ("petz/native-nursery-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-pet-transfer.js": ("petz/native-nursery-pet-transfer.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-destruction.js": ("petz/native-nursery-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-props.js": ("petz/native-nursery-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-props.js": ("petz/native-kitchen-props.js", "text/javascript; charset=utf-8"),
          "/petz/native-kitchen-prop-phases.js": ("petz/native-kitchen-prop-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-prop-construction.js": ("petz/native-nursery-prop-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-nursery-resource-inventory.js": ("petz/native-nursery-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-toy-resources.js": ("petz/native-family-room-toy-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-toy-construction.js": ("petz/native-family-room-toy-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-picture-frame.js": ("petz/native-family-room-picture-frame.js", "text/javascript; charset=utf-8"),
          "/petz/native-picture-frame-bitmap.js": ("petz/native-picture-frame-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-toy-initialization.js": ("petz/native-family-room-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-toy-factory.js": ("petz/native-family-room-toy-factory.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-resource-initialization.js": ("petz/native-toy-resource-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-filmstrip.js": ("petz/native-download-filmstrip.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-toy-resource-inventory.js": ("petz/native-family-room-toy-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-family-room-resource-inventory.js": ("petz/native-family-room-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-construction.js": ("petz/native-case-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-skin-loading.js": ("petz/native-case-skin-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-skin-frames.js": ("petz/native-case-skin-frames.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-size.js": ("petz/native-case-size.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-slots.js": ("petz/native-case-slots.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-button-frames.js": ("petz/native-case-button-frames.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-geometry.js": ("petz/native-case-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-options.js": ("petz/native-case-options.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-host-add.js": ("petz/native-case-host-add.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-cleanup.js": ("petz/native-case-cleanup.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-initialization.js": ("petz/native-case-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-startup.js": ("petz/native-case-startup.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-toy-resource-inventory.js": ("petz/native-case-toy-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-toy-resources.js": ("petz/native-case-toy-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-toy-factory.js": ("petz/native-case-toy-factory.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-boundary.js": ("petz/native-sprite-boundary.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-resources.js": ("petz/native-case-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-resource-inventory.js": ("petz/native-case-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-stalk-filter.js": ("petz/native-goal-stalk-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-target-motion.js": ("petz/native-pet-target-motion.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-tail-reading.js": ("petz/native-petz-info-tail-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-social-target-selection.js": ("petz/native-pet-social-target-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-roll-filter.js": ("petz/native-goal-roll-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-ride-filter.js": ("petz/native-goal-ride-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-history-reading.js": ("petz/native-pet-history-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-put-to-bed-filter.js": ("petz/native-goal-put-to-bed-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-fetch-partner.js": ("petz/native-pet-fetch-partner.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-reading.js": ("petz/native-petz-info-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-push-with-nose-filter.js": ("petz/native-goal-push-with-nose-filter.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-preferred-play-target.js": ("petz/native-pet-preferred-play-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-preferred-target.js": ("petz/native-personality-preferred-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-aggregate-reading.js": ("petz/native-lnz-aggregate-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-play-targets.js": ("petz/native-pet-play-targets.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-save-reading.js": ("petz/native-lnz-save-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-save-stream-platform.js": ("petz/native-lnz-save-stream-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-base-reading.js": ("petz/native-petz-info-base-reading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-save-input.js": ("petz/native-pet-save-input.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-food-preference.js": ("petz/native-pet-food-preference.js", "text/javascript; charset=utf-8"),
          "/petz/native-data-value-comparison.js": ("petz/native-data-value-comparison.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-trait-scoring.js": ("petz/native-personality-trait-scoring.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-goal-scoring.js": ("petz/native-personality-goal-scoring.js", "text/javascript; charset=utf-8"),
          "/petz/browser-font-platform.js": ("petz/browser-font-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-update-phases.js": ("petz/native-alpo-update-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-action-request.js": ("petz/native-pet-action-request.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-lost-pets.js": ("petz/native-adoption-lost-pets.js", "text/javascript; charset=utf-8"),
          "/petz/native-lost-pet-readoption.js": ("petz/native-lost-pet-readoption.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-ball-update.js": ("petz/native-adoption-ball-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-update-virtuals.js": ("petz/native-toy-update-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-milk-update.js": ("petz/native-milk-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-sprite-update.js": ("petz/native-adoption-sprite-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-cursor-update.js": ("petz/native-cursor-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-door-update.js": ("petz/native-door-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-update.js": ("petz/native-weather-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-weather-dormancy.js": ("petz/native-weather-dormancy.js", "text/javascript; charset=utf-8"),
          "/petz/native-pigs-bunnies.js": ("petz/native-pigs-bunnies.js", "text/javascript; charset=utf-8"),
          "/petz/species.js": ("petz/species.js", "text/javascript; charset=utf-8"),
          "/petz/native-pig-bunny-sounds.js": ("petz/native-pig-bunny-sounds.js", "text/javascript; charset=utf-8"),
          "/petz/native-pig-bunny-icons.js": ("petz/native-pig-bunny-icons.js", "text/javascript; charset=utf-8"),
          "/petz/native-bunny-looks.js": ("petz/native-bunny-looks.js", "text/javascript; charset=utf-8"),
          "/petz/native-bunny-coats.js": ("petz/native-bunny-coats.js", "text/javascript; charset=utf-8"),
          "/petz/native-special-breed-behavior.js": ("petz/native-special-breed-behavior.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-area-update.js": ("petz/native-adoption-area-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-post-rebuild.js": ("petz/native-adoption-post-rebuild.js", "text/javascript; charset=utf-8"),
          "/petz/native-filmstrip-build-dib.js": ("petz/native-filmstrip-build-dib.js", "text/javascript; charset=utf-8"),
          "/petz/native-dib-from-bitmap.js": ("petz/native-dib-from-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-adult-sound.js": ("petz/native-pet-adult-sound.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-cache-storage.js": ("petz/native-sound-cache-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-wave-playback.js": ("petz/native-sound-wave-playback.js", "text/javascript; charset=utf-8"),
          "/petz/native-wave-conversion.js": ("petz/native-wave-conversion.js", "text/javascript; charset=utf-8"),
          "/petz/browser-acm-platform.js": ("petz/browser-acm-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-audio-platform.js": ("petz/browser-audio-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-wave-mixer.js": ("petz/native-wave-mixer.js", "text/javascript; charset=utf-8"),
          "/petz/native-wave-buffer.js": ("petz/native-wave-buffer.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-resources.js": ("petz/native-sound-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-resource-inventory.js": ("petz/native-sound-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-action-viewport.js": ("petz/native-pet-action-viewport.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-action.js": ("petz/native-pet-state-action.js", "text/javascript; charset=utf-8"),
          "/petz/native-adjective-predicate.js": ("petz/native-adjective-predicate.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-activation.js": ("petz/native-area-activation.js", "text/javascript; charset=utf-8"),
          "/petz/native-display-surface.js": ("petz/native-display-surface.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-pen.js": ("petz/native-ballz-pen.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-paint.js": ("petz/native-ballz-paint.js", "text/javascript; charset=utf-8"),
          "/petz/native-filmstrip-playback.js": ("petz/native-filmstrip-playback.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-surface-virtuals.js": ("petz/native-texture-surface-virtuals.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-line.js": ("petz/native-surface-line.js", "text/javascript; charset=utf-8"),
          "/petz/native-line-scanlines.js": ("petz/native-line-scanlines.js", "text/javascript; charset=utf-8"),
          "/petz/native-screen-surface.js": ("petz/native-screen-surface.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-sprite-construction.js": ("petz/native-adoption-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-door.js": ("petz/native-adoption-door.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-resources.js": ("petz/native-adoption-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-fixed-resources.js": ("petz/native-fixed-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-base64.js": ("petz/native-base64.js", "text/javascript; charset=utf-8"),
          "/petz/native-ansi-text.js": ("petz/native-ansi-text.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-resources.js": ("petz/native-toy-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-resource-inventory.js": ("petz/native-toy-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-resource-inventory.js": ("petz/native-adoption-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-filmstrip-frames.js": ("petz/native-filmstrip-frames.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-sprite-initialization.js": ("petz/native-adoption-sprite-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-geometry.js": ("petz/native-adoption-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/browser-surface-platform.js": ("petz/browser-surface-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-frame-presenter.js": ("petz/browser-frame-presenter.js", "text/javascript; charset=utf-8"),
          "/petz/browser-frame-display.js": ("petz/browser-frame-display.js", "text/javascript; charset=utf-8"),
          "/petz/browser-frame-overlays.js": ("petz/browser-frame-overlays.js", "text/javascript; charset=utf-8"),
          "/petz/browser-frame-gpu.js": ("petz/browser-frame-gpu.js", "text/javascript; charset=utf-8"),
          "/petz/browser-gpu-detection.js": ("petz/browser-gpu-detection.js", "text/javascript; charset=utf-8"),
          "/petz/browser-frame-producer.js": ("petz/browser-frame-producer.js", "text/javascript; charset=utf-8"),
          "/petz/browser-frame-rate-setting.js": ("petz/browser-frame-rate-setting.js", "text/javascript; charset=utf-8"),
          "/shared/browser-game-speed.js": ("shared/browser-game-speed.js", "text/javascript; charset=utf-8"),
          "/shared/browser-game-speed-slider.js": ("shared/browser-game-speed-slider.js", "text/javascript; charset=utf-8"),
          "/shared/browser-rate-overlay.js": ("shared/browser-rate-overlay.js", "text/javascript; charset=utf-8"),
          "/petz/browser-general-options-extension.js": ("petz/browser-general-options-extension.js", "text/javascript; charset=utf-8"),
          "/petz/native-palette-spans.js": ("petz/native-palette-spans.js", "text/javascript; charset=utf-8"),
          "/petz/native-wasm-kernels.js": ("petz/native-wasm-kernels.js", "text/javascript; charset=utf-8"),
          "/petz/native-wasm-kernels.wasm": ("petz/native-wasm-kernels.wasm", "application/wasm"),
          "/petz/native-wasm-kernels-scalar.wasm": ("petz/native-wasm-kernels-scalar.wasm", "application/wasm"),
          "/petz/native-draw-spans.js": ("petz/native-draw-spans.js", "text/javascript; charset=utf-8"),
          "/petz/browser-remote-channel.js": ("petz/browser-remote-channel.js", "text/javascript; charset=utf-8"),
          "/petz/browser-bitmap-description.js": ("petz/browser-bitmap-description.js", "text/javascript; charset=utf-8"),
          "/petz/browser-frame-motion.js": ("petz/browser-frame-motion.js", "text/javascript; charset=utf-8"),
          "/petz/browser-ballz-pose-frames.js": ("petz/browser-ballz-pose-frames.js", "text/javascript; charset=utf-8"),
          "/petz/browser-ballz-pose-source.js": ("petz/browser-ballz-pose-source.js", "text/javascript; charset=utf-8"),
          "/petz/browser-ballz-pose-replica.js": ("petz/browser-ballz-pose-replica.js", "text/javascript; charset=utf-8"),
          "/petz/browser-ballz-pose-drawer.js": ("petz/browser-ballz-pose-drawer.js", "text/javascript; charset=utf-8"),
          "/petz/browser-ballz-pose-worker.js": ("petz/browser-ballz-pose-worker.js", "text/javascript; charset=utf-8"),
          "/petz/browser-ballz-pose-link.js": ("petz/browser-ballz-pose-link.js", "text/javascript; charset=utf-8"),
          "/petz/browser-remote-objects.js": ("petz/browser-remote-objects.js", "text/javascript; charset=utf-8"),
          "/petz/browser-worker-canvas.js": ("petz/browser-worker-canvas.js", "text/javascript; charset=utf-8"),
          "/petz/browser-remote-audio.js": ("petz/browser-remote-audio.js", "text/javascript; charset=utf-8"),
          "/petz/browser-worker-bridge.js": ("petz/browser-worker-bridge.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-application-worker.js": ("petz/browser-native-application-worker.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-application-host.js": ("petz/browser-native-application-host.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-area-construction.js": ("petz/native-download-area-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-surface-map.js": ("petz/native-area-surface-map.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-area-initialization.js": ("petz/native-download-area-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-relative-point.js": ("petz/native-pet-relative-point.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-case-position.js": ("petz/native-pet-case-position.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-drawing.js": ("petz/native-pet-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-draw-order.js": ("petz/native-ballz-draw-order.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-draw-kernel.js": ("petz/native-ballz-draw-kernel.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-drawing.js": ("petz/native-ballz-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-line-drawing.js": ("petz/native-ballz-line-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-area-initialization.js": ("petz/native-adoption-area-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-download-objects.js": ("petz/native-adoption-download-objects.js", "text/javascript; charset=utf-8"),
          "/petz/native-host-toy-initialization.js": ("petz/native-host-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-scene-membership.js": ("petz/native-toy-scene-membership.js", "text/javascript; charset=utf-8"),
          "/petz/native-edible-toy-scene-membership.js": ("petz/native-edible-toy-scene-membership.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-starter-toy-construction.js": ("petz/native-adoption-starter-toy-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-starter-toy-initialization.js": ("petz/native-adoption-starter-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-ball-construction.js": ("petz/native-adoption-ball-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-ball-initialization.js": ("petz/native-adoption-ball-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-starter-toy-factory.js": ("petz/native-starter-toy-factory.js", "text/javascript; charset=utf-8"),
          "/petz/native-starter-toy-module-platform.js": ("petz/native-starter-toy-module-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-edible-toy-initialization.js": ("petz/native-edible-toy-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-initialization.js": ("petz/native-area-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-area-loading.js": ("petz/native-download-area-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-registry.js": ("petz/native-download-registry.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-loading.js": ("petz/native-download-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-renderer-construction.js": ("petz/native-world-renderer-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-renderer-surfaces.js": ("petz/native-world-renderer-surfaces.js", "text/javascript; charset=utf-8"),
          "/petz/native-region-add.js": ("petz/native-region-add.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-update.js": ("petz/native-area-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-media-transition.js": ("petz/native-area-media-transition.js", "text/javascript; charset=utf-8"),
          "/petz/native-host-saved-objects.js": ("petz/native-host-saved-objects.js", "text/javascript; charset=utf-8"),
          "/petz/native-saved-toy-read-identity.js": ("petz/native-saved-toy-read-identity.js", "text/javascript; charset=utf-8"),
          "/petz/native-persistent-retirement.js": ("petz/native-persistent-retirement.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-update-environment.js": ("petz/native-pet-update-environment.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-social-awareness.js": ("petz/native-pet-social-awareness.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-user-tugging.js": ("petz/native-pet-user-tugging.js", "text/javascript; charset=utf-8"),
          "/petz/native-scene-candidate-query.js": ("petz/native-scene-candidate-query.js", "text/javascript; charset=utf-8"),
          "/petz/native-shift-sprite-update.js": ("petz/native-shift-sprite-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-biorhythm-update.js": ("petz/native-pet-biorhythm-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-case-z-sort.js": ("petz/native-pet-case-z-sort.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-loading.js": ("petz/native-banner-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-parser.js": ("petz/native-banner-parser.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-crt.js": ("petz/native-banner-crt.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-loading.js": ("petz/native-sprite-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-filmstrip-loading.js": ("petz/native-filmstrip-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-frame-loading.js": ("petz/native-breed-frame-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-load-info.js": ("petz/native-breed-load-info.js", "text/javascript; charset=utf-8"),
          "/petz/native-load-string.js": ("petz/native-load-string.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-string-inventory.js": ("petz/native-application-string-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-initialization.js": ("petz/native-breed-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-initialization-evidence.js": ("petz/native-breed-initialization-evidence.js", "text/javascript; charset=utf-8"),
          "/petz/native-special-breed-initialization.js": ("petz/native-special-breed-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-behavior-registration.js": ("petz/native-behavior-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-shared-world-routing.js": ("petz/native-shared-world-routing.js", "text/javascript; charset=utf-8"),
          "/petz/native-behavior-registry.js": ("petz/native-behavior-registry.js", "text/javascript; charset=utf-8"),
          "/petz/native-behavior-registry-data.js": ("petz/native-behavior-registry-data.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-new-info.js": ("petz/native-pet-new-info.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-trick-selection.js": ("petz/native-pet-trick-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-trait-mapping.js": ("petz/native-trait-mapping.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-biorhythms.js": ("petz/native-pet-biorhythms.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-identity-info.js": ("petz/native-pet-identity-info.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-drama-startup.js": ("petz/native-pet-drama-startup.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-dispatch.js": ("petz/native-breed-dispatch.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-matchmaker.js": ("petz/native-pet-matchmaker.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-startup.js": ("petz/native-personality-startup.js", "text/javascript; charset=utf-8"),
          "/petz/native-genome-phenotypes.js": ("petz/native-genome-phenotypes.js", "text/javascript; charset=utf-8"),
          "/petz/native-genome-startup.js": ("petz/native-genome-startup.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-genome.js": ("petz/native-breed-genome.js", "text/javascript; charset=utf-8"),
          "/petz/native-genome-lnz.js": ("petz/native-genome-lnz.js", "text/javascript; charset=utf-8"),
          "/petz/native-relationship-manager.js": ("petz/native-relationship-manager.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-startup-values.js": ("petz/native-breed-startup-values.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-script-loading.js": ("petz/native-pet-script-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-construction.js": ("petz/native-area-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-registration.js": ("petz/native-area-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-storage.js": ("petz/native-petz-info-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-storage.js": ("petz/native-lnz-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-storage.js": ("petz/native-ballz-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-oberon-construction.js": ("petz/native-oberon-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-oberon-initialization.js": ("petz/native-oberon-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-sprite-construction.js": ("petz/native-banner-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-globals.js": ("petz/native-banner-globals.js", "text/javascript; charset=utf-8"),
          "/petz/native-oberon-area-loading.js": ("petz/native-oberon-area-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-goto-menu.js": ("petz/native-goto-menu.js", "text/javascript; charset=utf-8"),
          "/petz/native-oberon-pick-area.js": ("petz/native-oberon-pick-area.js", "text/javascript; charset=utf-8"),
          "/petz/native-goto-scene-list.js": ("petz/native-goto-scene-list.js", "text/javascript; charset=utf-8"),
          "/petz/browser-goto-scene-list-policy.js": ("petz/browser-goto-scene-list-policy.js", "text/javascript; charset=utf-8"),
          "/petz/native-winmenu-events.js": ("petz/native-winmenu-events.js", "text/javascript; charset=utf-8"),
          "/petz/native-menu-strings.js": ("petz/native-menu-strings.js", "text/javascript; charset=utf-8"),
          "/petz/native-oberon-menu-bitmap.js": ("petz/native-oberon-menu-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-menu-icon.js": ("petz/native-editor-menu-icon.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-resources.js": ("petz/native-editor-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-area-initialization.js": ("petz/native-editor-area-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-area-lifecycle.js": ("petz/native-editor-area-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-area-exit.js": ("petz/native-editor-area-exit.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-area-state.js": ("petz/native-editor-area-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-page.js": ("petz/native-editor-page.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-dialog.js": ("petz/native-editor-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-delete.js": ("petz/native-editor-delete.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-save.js": ("petz/native-editor-save.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-scene-name.js": ("petz/native-editor-scene-name.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-objects.js": ("petz/native-editor-objects.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-media.js": ("petz/native-editor-media.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-sounds.js": ("petz/native-editor-sounds.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-path-sprite.js": ("petz/native-editor-path-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-x87-math.js": ("petz/native-x87-math.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-sliders.js": ("petz/native-editor-sliders.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-browse-hook.js": ("petz/native-editor-browse-hook.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-property-pages.js": ("petz/native-editor-property-pages.js", "text/javascript; charset=utf-8"),
          "/petz/native-draw-port-line.js": ("petz/native-draw-port-line.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-open.js": ("petz/native-editor-open.js", "text/javascript; charset=utf-8"),
          "/petz/native-smart-message-box.js": ("petz/native-smart-message-box.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-backdrop.js": ("petz/native-editor-backdrop.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-update.js": ("petz/native-editor-update.js", "text/javascript; charset=utf-8"),
          "/shared/browser-error-report.js": ("shared/browser-error-report.js", "text/javascript; charset=utf-8"),
          "/shared/browser-crash-dialog.js": ("shared/browser-crash-dialog.js", "text/javascript; charset=utf-8"),
          "/shared/browser-recovered-errors.js": ("shared/browser-recovered-errors.js", "text/javascript; charset=utf-8"),
          "/shared/browser-recovered-error-report.js": ("shared/browser-recovered-error-report.js", "text/javascript; charset=utf-8"),
          "/shared/browser-report-attachments.js": ("shared/browser-report-attachments.js", "text/javascript; charset=utf-8"),
          "/petz/browser-crash-attachments.js": ("petz/browser-crash-attachments.js", "text/javascript; charset=utf-8"),
          "/shared/browser-bug-report-dialog.js": ("shared/browser-bug-report-dialog.js", "text/javascript; charset=utf-8"),
          "/shared/browser-report-server.js": ("shared/browser-report-server.js", "text/javascript; charset=utf-8"),
          "/petz/native-case-null-watch.js":("petz/native-case-null-watch.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-timer.js": ("petz/native-editor-timer.js", "text/javascript; charset=utf-8"),
          "/petz/native-pirate-flag.js": ("petz/native-pirate-flag.js", "text/javascript; charset=utf-8"),
          "/petz/native-treasure-chest.js": ("petz/native-treasure-chest.js", "text/javascript; charset=utf-8"),
          "/petz/native-salon-toys.js": ("petz/native-salon-toys.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-color-restore.js": ("petz/native-pet-color-restore.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-bitmap.js": ("petz/native-editor-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-outline.js": ("petz/native-editor-outline.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-object-state.js": ("petz/native-editor-object-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-area-construction.js": ("petz/native-editor-area-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-globals.js": ("petz/native-editor-globals.js", "text/javascript; charset=utf-8"),
          "/petz/native-directory-watchers.js": ("petz/native-directory-watchers.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-cache-globals.js": ("petz/native-texture-cache-globals.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-help.js": ("petz/native-application-help.js", "text/javascript; charset=utf-8"),
          "/petz/native-intro-dialog.js": ("petz/native-intro-dialog.js", "text/javascript; charset=utf-8"),
          "/petz/native-intro-bitmap.js": ("petz/native-intro-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-intro-dib-bitmap.js": ("petz/native-intro-dib-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/browser-intro-dialog-platform.js": ("petz/browser-intro-dialog-platform.js", "text/javascript; charset=utf-8"),
          "/petz/browser-intro-pages.js": ("petz/browser-intro-pages.js", "text/javascript; charset=utf-8"),
          "/shared/browser-classic-dialog-style.js": ("shared/browser-classic-dialog-style.js", "text/javascript; charset=utf-8"),
          "/shared/browser-classic-dialog-layout.js": ("shared/browser-classic-dialog-layout.js", "text/javascript; charset=utf-8"),
          "/shared/browser-caption-drag.js": ("shared/browser-caption-drag.js", "text/javascript; charset=utf-8"),
          "/shared/browser-window-resize.js": ("shared/browser-window-resize.js", "text/javascript; charset=utf-8"),
          "/shared/browser-game-area.js": ("shared/browser-game-area.js", "text/javascript; charset=utf-8"),
          "/shared/browser-game-page.js": ("shared/browser-game-page.js", "text/javascript; charset=utf-8"),
          "/shared/browser-desktop-update.js": ("shared/browser-desktop-update.js", "text/javascript; charset=utf-8"),
          "/shared/browser-intro-welcome.js": ("shared/browser-intro-welcome.js", "text/javascript; charset=utf-8"),
          "/shared/browser-online-options.js": ("shared/browser-online-options.js", "text/javascript; charset=utf-8"),
          "/shared/browser-options-panels.js": ("shared/browser-options-panels.js", "text/javascript; charset=utf-8"),
          "/shared/browser-sound-output.js": ("shared/browser-sound-output.js", "text/javascript; charset=utf-8"),
          "/shared/browser-trackbar-wheel.js": ("shared/browser-trackbar-wheel.js", "text/javascript; charset=utf-8"),
          "/shared/browser-music-box-controller.js": ("shared/browser-music-box-controller.js", "text/javascript; charset=utf-8"),
          "/shared/browser-music-box-jukebox.js": ("shared/browser-music-box-jukebox.js", "text/javascript; charset=utf-8"),
          "/petz/native-dialog-template.js": ("petz/native-dialog-template.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-intro-sequence.js": ("petz/native-application-intro-sequence.js", "text/javascript; charset=utf-8"),
          "/petz/native-catalog-directory-refresh.js": ("petz/native-catalog-directory-refresh.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-directory-refresh.js": ("petz/native-area-directory-refresh.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-custom-scene.js": ("petz/native-editor-custom-scene.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-map-allocation.js": ("petz/native-surface-map-allocation.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-scene-window.js": ("petz/native-application-scene-window.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-registration.js": ("petz/native-application-registration.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-registry-refresh.js": ("petz/native-pet-registry-refresh.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-v2-validation.js": ("petz/native-pet-v2-validation.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-v2-conversion.js": ("petz/native-pet-v2-conversion.js", "text/javascript; charset=utf-8"),
          "/petz/native-legacy-breed-name.js": ("petz/native-legacy-breed-name.js", "text/javascript; charset=utf-8"),
          "/petz/native-directory-change-messages.js": ("petz/native-directory-change-messages.js", "text/javascript; charset=utf-8"),
          "/petz/browser-directory-watch-platform.js": ("petz/browser-directory-watch-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-state-activation.js": ("petz/native-mouse-state-activation.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-idle-state.js": ("petz/native-mouse-idle-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-proximity.js": ("petz/native-mouse-proximity.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-state-active.js": ("petz/native-mouse-state-active.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-state-navigation.js": ("petz/native-mouse-state-navigation.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-state-interaction.js": ("petz/native-mouse-state-interaction.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-state-contact.js": ("petz/native-mouse-state-contact.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-close-confirmation.js": ("petz/browser-native-close-confirmation.js", "text/javascript; charset=utf-8"),
          "/petz/native-runtime-continuation.js": ("petz/native-runtime-continuation.js", "text/javascript; charset=utf-8"),
          "/petz/browser-native-task-driver.js": ("petz/browser-native-task-driver.js", "text/javascript; charset=utf-8"),
          "/petz/native-live-pet-save.js": ("petz/native-live-pet-save.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-label-lifetime.js": ("petz/native-shell-label-lifetime.js", "text/javascript; charset=utf-8"),
          "/petz/native-filmstrip-cache-destruction.js": ("petz/native-filmstrip-cache-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-area-backdrop-ownership.js": ("petz/native-area-backdrop-ownership.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-menu-command.js": ("petz/native-application-menu-command.js", "text/javascript; charset=utf-8"),
          "/petz/native-application-menu-preparation.js": ("petz/native-application-menu-preparation.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-activity.js": ("petz/native-mouse-activity.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-pet-proximity.js": ("petz/native-mouse-pet-proximity.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-object-collision.js": ("petz/native-mouse-object-collision.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-target-selection.js": ("petz/native-mouse-target-selection.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-navigation-geometry.js": ("petz/native-mouse-navigation-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-trait-mapping.js": ("petz/native-mouse-trait-mapping.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-target.js": ("petz/native-mouse-target.js", "text/javascript; charset=utf-8"),
          "/petz/native-mouse-object-deletion.js": ("petz/native-mouse-object-deletion.js", "text/javascript; charset=utf-8"),
          "/petz/native-download-area-destruction.js": ("petz/native-download-area-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-editor-resource-inventory.js": ("petz/native-editor-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-special-area-construction.js": ("petz/native-special-area-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-renderer-margin-initialization.js": ("petz/native-renderer-margin-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-intro-resources.js": ("petz/native-intro-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-intro-resource-inventory.js": ("petz/native-intro-resource-inventory.js", "text/javascript; charset=utf-8"),
          "/petz/native-intro-module-platform.js": ("petz/native-intro-module-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-actor-storage.js": ("petz/native-actor-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-scene-membership.js": ("petz/native-scene-membership.js", "text/javascript; charset=utf-8"),
          "/petz/native-update-interface-construction.js": ("petz/native-update-interface-construction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-raw-memory.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-raw-memory.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-memory-destruction.js": ("petz/native-memory-destruction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-memory-destruction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-memory-destruction.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-geometry-rebuild.js": ("petz/native-geometry-rebuild.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-geometry-rebuild.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-geometry-rebuild.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-added-ball-initialization.js": ("petz/native-added-ball-initialization.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-added-ball-initialization.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-added-ball-initialization.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-ball-frame-construction.js": ("petz/native-ball-frame-construction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ball-frame-construction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ball-frame-construction.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-ball-frame-destruction.js": ("petz/native-ball-frame-destruction.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ball-frame-destruction.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ball-frame-destruction.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-frame-allocation.js": ("petz/native-ballz-frame-allocation.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-ballz-frame-allocation.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-ballz-frame-allocation.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/simulation-clock.test.js": (WEB_ROOT.parent / "tests" / "petz" / "simulation-clock.test.js", "text/javascript; charset=utf-8"),
          "/petz/renderer.js": ("petz/renderer.js", "text/javascript; charset=utf-8"),
          "/petz/motion.js": ("petz/motion.js", "text/javascript; charset=utf-8"),
          "/petz/eyelids.js": ("petz/eyelids.js", "text/javascript; charset=utf-8"),
          "/petz/audio.js": ("petz/audio.js", "text/javascript; charset=utf-8"),
          "/scripts": ("petz/scripts.html", "text/html; charset=utf-8"),
          "/petz/scripts.js": ("petz/scripts.js", "text/javascript; charset=utf-8"),
          "/textures": ("petz/textures.html", "text/html; charset=utf-8"),
          "/petz/textures.js": ("petz/textures.js", "text/javascript; charset=utf-8"),
          "/petz/texture-placement.js": ("petz/texture-placement.js", "text/javascript; charset=utf-8"),
          "/petz/texture-orientation.js": ("petz/texture-orientation.js", "text/javascript; charset=utf-8"),
          "/petz/texture-body.js": ("petz/texture-body.js", "text/javascript; charset=utf-8"),
          "/petz/ball-surface.js": ("petz/ball-surface.js", "text/javascript; charset=utf-8"),
          "/petz/color-state.js": ("petz/color-state.js", "text/javascript; charset=utf-8"),
          "/petz/line-surface.js": ("petz/line-surface.js", "text/javascript; charset=utf-8"),
          "/petz/paintball-geometry.js": ("petz/paintball-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/paintball-surface.js": ("petz/paintball-surface.js", "text/javascript; charset=utf-8"),
          "/pets": ("petz/pets.html", "text/html; charset=utf-8"),
          "/petz/pets.js": ("petz/pets.js", "text/javascript; charset=utf-8"),
          "/petz/pet-save.js": ("petz/pet-save.js", "text/javascript; charset=utf-8"),
          "/petz/pet-document.js": ("petz/pet-document.js", "text/javascript; charset=utf-8"),
          "/petz/byte-patches.js": ("petz/byte-patches.js", "text/javascript; charset=utf-8"),
          "/petz/breed-file.js": ("petz/breed-file.js", "text/javascript; charset=utf-8"),
          "/petz/pet-preview.js": ("petz/pet-preview.js", "text/javascript; charset=utf-8"),
          "/petz/individual-model.js": ("petz/individual-model.js", "text/javascript; charset=utf-8"),
          "/petz/script-trace.js": ("petz/script-trace.js", "text/javascript; charset=utf-8"),
          "/petz/goal-selection.js": ("petz/goal-selection.js", "text/javascript; charset=utf-8"),
          "/petz/tug-goal.js": ("petz/tug-goal.js", "text/javascript; charset=utf-8"),
          "/petz/food-acceptance.js": ("petz/food-acceptance.js", "text/javascript; charset=utf-8"),
          "/petz/sprite-scene.js": ("petz/sprite-scene.js", "text/javascript; charset=utf-8"),
          "/petz/toy-search.js": ("petz/toy-search.js", "text/javascript; charset=utf-8"),
          "/petz/sprite-context.js": ("petz/sprite-context.js", "text/javascript; charset=utf-8"),
          "/petz/favorite-toy.js": ("petz/favorite-toy.js", "text/javascript; charset=utf-8"),
          "/petz/toy-probe.js": ("petz/toy-probe.js", "text/javascript; charset=utf-8"),
          "/petz/tug-execution.js": ("petz/tug-execution.js", "text/javascript; charset=utf-8"),
          "/petz/tug-execution-probe.js": ("petz/tug-execution-probe.js", "text/javascript; charset=utf-8"),
          "/petz/tug-reward.js": ("petz/tug-reward.js", "text/javascript; charset=utf-8"),
          "/petz/native-action-resets.js": ("petz/native-action-resets.js", "text/javascript; charset=utf-8"),
          "/petz/native-docking-actions.js": ("petz/native-docking-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-pickup-action.js": ("petz/native-pickup-action.js", "text/javascript; charset=utf-8"),
          "/petz/native-play-actions.js": ("petz/native-play-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-locomotion-action.js": ("petz/native-locomotion-action.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state.js": ("petz/native-pet-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-petting.js": ("petz/native-petting.js", "text/javascript; charset=utf-8"),
          "/petz/native-petting-contact.js": ("petz/native-petting-contact.js", "text/javascript; charset=utf-8"),
          "/petz/native-petting-cleanup.js": ("petz/native-petting-cleanup.js", "text/javascript; charset=utf-8"),
          "/petz/native-petting-cursor.js": ("petz/native-petting-cursor.js", "text/javascript; charset=utf-8"),
          "/petz/native-cursor-frame.js": ("petz/native-cursor-frame.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-notices.js": ("petz/native-pet-notices.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-update.js": ("petz/native-pet-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-voice-vocabulary.js": ("petz/native-voice-vocabulary.js", "text/javascript; charset=utf-8"),
          "/shared/native-voice-dictionary.js": ("shared/native-voice-dictionary.js", "text/javascript; charset=utf-8"),
          "/petz/native-voice-recognition.js": ("petz/native-voice-recognition.js", "text/javascript; charset=utf-8"),
          "/petz/browser-voice-game.js": ("petz/browser-voice-game.js", "text/javascript; charset=utf-8"),
          "/shared/browser-voice-matcher.js": ("shared/browser-voice-matcher.js", "text/javascript; charset=utf-8"),
          "/shared/browser-voice-capture.js": ("shared/browser-voice-capture.js", "text/javascript; charset=utf-8"),
          "/shared/browser-voice-capture-worklet.js": ("shared/browser-voice-capture-worklet.js", "text/javascript; charset=utf-8"),
          "/shared/browser-voice-recognizer-worker.js": ("shared/browser-voice-recognizer-worker.js", "text/javascript; charset=utf-8"),
          "/shared/browser-voice-panel.js": ("shared/browser-voice-panel.js", "text/javascript; charset=utf-8"),
          "/petz/browser-voice-feedback.js": ("petz/browser-voice-feedback.js", "text/javascript; charset=utf-8"),
          "/shared/browser-voice-vosk.js": ("shared/browser-voice-vosk.js", "text/javascript; charset=utf-8"),
          "/shared/browser-voice-engine-store.js": ("shared/browser-voice-engine-store.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-initialization.js": ("petz/native-pet-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-startup.js": ("petz/native-pet-startup.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lnz-loading.js": ("petz/native-pet-lnz-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lnz-libraries.js": ("petz/native-pet-lnz-libraries.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lnz-cleanup.js": ("petz/native-pet-lnz-cleanup.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-construction.js": ("petz/native-breed-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-breed-construction-evidence.js": ("petz/native-breed-construction-evidence.js", "text/javascript; charset=utf-8"),
          "/petz/native-state-name-resources.js": ("petz/native-state-name-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-names.js": ("petz/native-pet-state-names.js", "text/javascript; charset=utf-8"),
          "/petz/native-state-machine-destruction.js": ("petz/native-state-machine-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-manager-destruction.js": ("petz/native-pet-manager-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-character-destruction.js": ("petz/native-character-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-internals-destruction.js": ("petz/native-pet-internals-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-destruction.js": ("petz/native-pet-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-host-object-saving.js": ("petz/native-host-object-saving.js", "text/javascript; charset=utf-8"),
          "/petz/native-restored-host-rows.js": ("petz/native-restored-host-rows.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-destruction.js": ("petz/native-ballz-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-device-control.js": ("petz/native-device-control.js", "text/javascript; charset=utf-8"),
          "/petz/native-reference-head-destruction.js": ("petz/native-reference-head-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-memory-resource-loading.js": ("petz/native-memory-resource-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-added-balls.js": ("petz/native-lnz-added-balls.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-add-ball-sections.js": ("petz/native-lnz-add-ball-sections.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-ball-info.js": ("petz/native-lnz-ball-info.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-lines-paint.js": ("petz/native-lnz-lines-paint.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-float-stream.js": ("petz/native-lnz-float-stream.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-loading.js": ("petz/native-lnz-clothing-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-fur-finish.js": ("petz/native-lnz-fur-finish.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-fur-storage.js": ("petz/native-lnz-fur-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-fur-lifecycle.js": ("petz/native-lnz-fur-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-fur-parser.js": ("petz/native-lnz-fur-parser.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-construction.js": ("petz/native-lnz-clothing-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-resources.js": ("petz/native-lnz-clothing-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-flat.js": ("petz/native-lnz-clothing-flat.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-added.js": ("petz/native-lnz-clothing-added.js", "text/javascript; charset=utf-8"),
          "/petz/native-module-loading.js": ("petz/native-module-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-construction.js": ("petz/native-pet-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-emotions.js": ("petz/native-pet-emotions.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-managers.js": ("petz/native-pet-managers.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-bootstrap.js": ("petz/native-pet-bootstrap.js", "text/javascript; charset=utf-8"),
          "/petz/native-host-initialization.js": ("petz/native-host-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-construction.js": ("petz/native-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-initialization.js": ("petz/native-alpo-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-id-allocation.js": ("petz/native-alpo-id-allocation.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-initialization.js": ("petz/native-ballz-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-header.js": ("petz/native-ballz-header.js", "text/javascript; charset=utf-8"),
          "/petz/native-memory-loading.js": ("petz/native-memory-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-ownership.js": ("petz/native-texture-ownership.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-images.js": ("petz/native-texture-images.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-sources.js": ("petz/native-texture-sources.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-bitmap.js": ("petz/native-texture-bitmap.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-bitmap-storage.js": ("petz/native-texture-bitmap-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-dib.js": ("petz/native-texture-dib.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-loading.js": ("petz/native-texture-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-drawing.js": ("petz/native-texture-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-dib-drawing.js": ("petz/native-texture-dib-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-codec.js": ("petz/native-texture-codec.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-conversion.js": ("petz/native-texture-conversion.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-sprite.js": ("petz/native-texture-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-sprite-pixels.js": ("petz/native-texture-sprite-pixels.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-sprite-pixels-kernel.js": ("petz/native-texture-sprite-pixels-kernel.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-textures.js": ("petz/native-lnz-textures.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-texture-row.js": ("petz/native-lnz-texture-row.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-sections.js": ("petz/native-lnz-sections.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-loading.js": ("petz/native-lnz-loading.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-ball-groups.js": ("petz/native-lnz-ball-groups.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-movement.js": ("petz/native-lnz-movement.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-whiskers.js": ("petz/native-lnz-whiskers.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-scalar-overrides.js": ("petz/native-lnz-scalar-overrides.js", "text/javascript; charset=utf-8"),
          "/petz/native-palette-state.js": ("petz/native-palette-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-palette-resources.js": ("petz/native-palette-resources.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-palette-browser.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-palette-browser.test.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-lnz-resource-browser.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-lnz-resource-browser.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-parser.js": ("petz/native-lnz-parser.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-resource.js": ("petz/native-lnz-resource.js", "text/javascript; charset=utf-8"),
          "/petz/native-resource-library.js": ("petz/native-resource-library.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-section-ordering.js": ("petz/native-lnz-section-ordering.js", "text/javascript; charset=utf-8"),
          "/petz/native-bitmap-surface.js": ("petz/native-bitmap-surface.js", "text/javascript; charset=utf-8"),
          "/petz/native-texture-resources.js": ("petz/native-texture-resources.js", "text/javascript; charset=utf-8"),
          "/petz/native-resource-inspection.js": ("petz/native-resource-inspection.js", "text/javascript; charset=utf-8"),
          "/petz/native-clothing-resources.js": ("petz/native-clothing-resources.js", "text/javascript; charset=utf-8"),
          "/petz/clothing-definition.js": ("petz/clothing-definition.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-copy.js": ("petz/native-lnz-copy.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-average.js": ("petz/native-lnz-average.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lnz-geometry.js": ("petz/native-pet-lnz-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-module-unloading.js": ("petz/native-module-unloading.js", "text/javascript; charset=utf-8"),
          "/tests/petz/native-texture-loading.test.js": (WEB_ROOT.parent / "tests" / "petz" / "native-texture-loading.test.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-textures.js": ("petz/native-ballz-textures.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-header-data.js": ("petz/native-ballz-header-data.js", "text/javascript; charset=utf-8"),
          "/petz/native-ballz-appearance.js": ("petz/native-ballz-appearance.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-added-storage.js": ("petz/native-lnz-added-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-attachment.js": ("petz/native-lnz-clothing-attachment.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-flat-attachment.js": ("petz/native-lnz-clothing-flat-attachment.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-added-attachment.js": ("petz/native-lnz-clothing-added-attachment.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-added-geometry.js": ("petz/native-lnz-clothing-added-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-goal-insertion.js": ("petz/native-goal-insertion.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-sprite-construction.js": ("petz/native-script-sprite-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-construction.js": ("petz/native-lnz-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-alpo-construction.js": ("petz/native-alpo-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-petz-info-construction.js": ("petz/native-petz-info-construction.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lifecycle.js": ("petz/native-pet-lifecycle.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-update-phases.js": ("petz/native-pet-update-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-admission-prelude.js": ("petz/native-world-admission-prelude.js", "text/javascript; charset=utf-8"),
          "/petz/native-world-update.js": ("petz/native-world-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-petting-states.js": ("petz/native-petting-states.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-reset.js": ("petz/native-stack-reset.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-kinematics.js": ("petz/native-sprite-kinematics.js", "text/javascript; charset=utf-8"),
          "/petz/native-locomotion-reached.js": ("petz/native-locomotion-reached.js", "text/javascript; charset=utf-8"),
          "/petz/native-toy-mouth-distance.js": ("petz/native-toy-mouth-distance.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-rand.js": ("petz/native-stack-rand.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-operands.js": ("petz/native-stack-operands.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-compress.js": ("petz/native-stack-compress.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-queue.js": ("petz/native-script-queue.js", "text/javascript; charset=utf-8"),
          "/petz/native-fudger-setup.js": ("petz/native-fudger-setup.js", "text/javascript; charset=utf-8"),
          "/petz/native-fudger-step.js": ("petz/native-fudger-step.js", "text/javascript; charset=utf-8"),
          "/petz/native-fudger-controls.js": ("petz/native-fudger-controls.js", "text/javascript; charset=utf-8"),
          "/petz/native-fudger-pass.js": ("petz/native-fudger-pass.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-state.js": ("petz/native-stack-state.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-playback.js": ("petz/native-stack-playback.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-reference.js": ("petz/native-frame-reference.js", "text/javascript; charset=utf-8"),
          "/petz/native-playback-context.js": ("petz/native-playback-context.js", "text/javascript; charset=utf-8"),
          "/petz/native-light-frame-update.js": ("petz/native-light-frame-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-light-frame-host.js": ("petz/native-light-frame-host.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-resource-initialization.js": ("petz/native-shell-resource-initialization.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-startup.js": ("petz/native-shell-startup.js", "text/javascript; charset=utf-8"),
          "/petz/native-shell-version.js": ("petz/native-shell-version.js", "text/javascript; charset=utf-8"),
          "/petz/native-option-writing.js": ("petz/native-option-writing.js", "text/javascript; charset=utf-8"),
          "/petz/browser-option-platform.js": ("petz/browser-option-platform.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-phases.js": ("petz/native-banner-phases.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-drawing.js": ("petz/native-banner-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-banner-update.js": ("petz/native-banner-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-pouncing.js": ("petz/native-pet-state-pouncing.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-state-pickup-sprite.js": ("petz/native-pet-state-pickup-sprite.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-reinforcement.js": ("petz/native-pet-reinforcement.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-discipline.js": ("petz/native-pet-discipline.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-handle-catnipped.js": ("petz/native-pet-handle-catnipped.js", "text/javascript; charset=utf-8"),
          "/petz/native-personality-reinforcement.js": ("petz/native-personality-reinforcement.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-notification.js": ("petz/native-pet-goal-notification.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-goal-pause.js": ("petz/native-pet-goal-pause.js", "text/javascript; charset=utf-8"),
          "/petz/native-surface-text.js": ("petz/native-surface-text.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-sprite-attachment.js": ("petz/native-script-sprite-attachment.js", "text/javascript; charset=utf-8"),
          "/petz/native-adoption-door-drawing.js": ("petz/native-adoption-door-drawing.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-update.js": ("petz/native-frame-update.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-geometry.js": ("petz/native-frame-geometry.js", "text/javascript; charset=utf-8"),
          "/petz/native-secondary-playback.js": ("petz/native-secondary-playback.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-controller-commands.js": ("petz/native-stack-controller-commands.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-effects.js": ("petz/native-stack-effects.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-requests.js": ("petz/native-frame-requests.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-blocks.js": ("petz/native-stack-blocks.js", "text/javascript; charset=utf-8"),
          "/petz/native-layered-actions.js": ("petz/native-layered-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-stack-scheduling.js": ("petz/native-stack-scheduling.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-callbacks.js": ("petz/native-script-callbacks.js", "text/javascript; charset=utf-8"),
          "/petz/native-stored-actions.js": ("petz/native-stored-actions.js", "text/javascript; charset=utf-8"),
          "/petz/native-primary-action-commands.js": ("petz/native-primary-action-commands.js", "text/javascript; charset=utf-8"),
          "/petz/native-action-transitions.js": ("petz/native-action-transitions.js", "text/javascript; charset=utf-8"),
          "/petz/native-gaze-targets.js": ("petz/native-gaze-targets.js", "text/javascript; charset=utf-8"),
          "/petz/native-gaze-commands.js": ("petz/native-gaze-commands.js", "text/javascript; charset=utf-8"),
          "/petz/native-dialog-coordination.js": ("petz/native-dialog-coordination.js", "text/javascript; charset=utf-8"),
          "/petz/native-spatial-commands.js": ("petz/native-spatial-commands.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-offsets.js": ("petz/native-raw-frame-offsets.js", "text/javascript; charset=utf-8"),
          "/petz/native-sprite-selectors.js": ("petz/native-sprite-selectors.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-playback.js": ("petz/native-sound-playback.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-names.js": ("petz/native-sound-names.js", "text/javascript; charset=utf-8"),
          "/petz/native-memory-lines.js": ("petz/native-memory-lines.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-list.js": ("petz/native-sound-list.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-startup.js": ("petz/native-sound-startup.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-lnz-clothing.js": ("petz/native-pet-lnz-clothing.js", "text/javascript; charset=utf-8"),
          "/petz/native-lnz-clothing-descriptors.js": ("petz/native-lnz-clothing-descriptors.js", "text/javascript; charset=utf-8"),
          "/petz/native-pet-utility-sprites.js": ("petz/native-pet-utility-sprites.js", "text/javascript; charset=utf-8"),
          "/petz/native-sound-cache.js": ("petz/native-sound-cache.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-data.js": ("petz/native-frame-data.js", "text/javascript; charset=utf-8"),
          "/petz/native-script-storage.js": ("petz/native-script-storage.js", "text/javascript; charset=utf-8"),
          "/petz/native-action-residency.js": ("petz/native-action-residency.js", "text/javascript; charset=utf-8"),
          "/petz/native-frame-data-destruction.js": ("petz/native-frame-data-destruction.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-cache.js": ("petz/native-raw-frame-cache.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-release.js": ("petz/native-raw-frame-release.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-modification.js": ("petz/native-raw-frame-modification.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-ball-modifiers.js": ("petz/native-raw-ball-modifiers.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-frame-alignment.js": ("petz/native-raw-frame-alignment.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-body-legs.js": ("petz/native-raw-body-legs.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-face-head.js": ("petz/native-raw-face-head.js", "text/javascript; charset=utf-8"),
          "/petz/native-raw-ears-feet.js": ("petz/native-raw-ears-feet.js", "text/javascript; charset=utf-8"),
          "/petz/raw-frame-data.js": ("petz/raw-frame-data.js", "text/javascript; charset=utf-8"),
          "/petz/native-base-ball-sizes.js": ("petz/native-base-ball-sizes.js", "text/javascript; charset=utf-8"),
          "/petz/native-fatness-offsets.js": ("petz/native-fatness-offsets.js", "text/javascript; charset=utf-8"),
          "/petz/native-initial-frame-sizing.js": ("petz/native-initial-frame-sizing.js", "text/javascript; charset=utf-8"),
          "/petz/native-dynamic-ball-sizes.js": ("petz/native-dynamic-ball-sizes.js", "text/javascript; charset=utf-8"),
          "/petz/raw-frame-directory.js": ("petz/raw-frame-directory.js", "text/javascript; charset=utf-8"),
          "/petz/raw-frame-size-data.js": ("petz/raw-frame-size-data.js", "text/javascript; charset=utf-8"),
          "/petz/pet-willingness.js": ("petz/pet-willingness.js", "text/javascript; charset=utf-8"),
          "/petz/sprite-relationships.js": ("petz/sprite-relationships.js", "text/javascript; charset=utf-8"),
          "/petz/native-goals.js": ("petz/native-goals.js", "text/javascript; charset=utf-8"),
          "/tests/pet-save": (WEB_ROOT.parent / "tests" / "petz" / "pet-save.html", "text/html; charset=utf-8"),
          "/tests/petz/pet-save.test.js": (WEB_ROOT.parent / "tests" / "petz" / "pet-save.test.js", "text/javascript; charset=utf-8"),
          "/tests/breed-file": (WEB_ROOT.parent / "tests" / "petz" / "breed-file.html", "text/html; charset=utf-8"),
          "/tests/petz/breed-file.test.js": (WEB_ROOT.parent / "tests" / "petz" / "breed-file.test.js", "text/javascript; charset=utf-8"),
          "/petz/script-vm.js": ("petz/script-vm.js", "text/javascript; charset=utf-8"),
          "/petz/transitions.js": ("petz/transitions.js", "text/javascript; charset=utf-8"),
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
          "/petz/style.css": ("petz/style.css", "text/css; charset=utf-8")}
# The game chooser (PETZ_GAME_CHOOSER, server/shared/game_chooser.py; on by default): its page (web/games/) and the page of
# Oddballz, the second game (web/oddballz/). These routes are answered only when the chooser is on (do_GET); "/petz/" is
# Petz 5's page either way.
CHOOSER_STATIC = {GAMES_PAGE: ("games/index.html", "text/html; charset=utf-8"),
                  "/games/chooser.css": ("games/chooser.css", "text/css; charset=utf-8"),
                  "/games/chooser.js": ("games/chooser.js", "text/javascript; charset=utf-8"),
                  ODDBALLZ_PAGE: ("oddballz/index.html", "text/html; charset=utf-8"),
                  "/oddballz/app.js": ("oddballz/app.js", "text/javascript; charset=utf-8"),
                  "/oddballz/background-ticker-worker.js": ("oddballz/background-ticker-worker.js", "text/javascript; charset=utf-8"),
                  "/oddballz/bundle.js": ("oddballz/bundle.js", "text/javascript; charset=utf-8"),
                  "/oddballz/help.js": ("oddballz/help.js", "text/javascript; charset=utf-8"),
                  "/oddballz/creature.js": ("oddballz/creature.js", "text/javascript; charset=utf-8"),
                  "/oddballz/cursor.js": ("oddballz/cursor.js", "text/javascript; charset=utf-8"),
                  "/oddballz/desktop-profiles.js": ("oddballz/desktop-profiles.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg.js": ("oddballz/egg.js", "text/javascript; charset=utf-8"),
                  "/oddballz/fudger.js": ("oddballz/fudger.js", "text/javascript; charset=utf-8"),
                  "/oddballz/input.js": ("oddballz/input.js", "text/javascript; charset=utf-8"),
                  "/oddballz/background-options.js": ("oddballz/background-options.js", "text/javascript; charset=utf-8"),
                  "/oddballz/classic-dialogs.js": ("oddballz/classic-dialogs.js", "text/javascript; charset=utf-8"),
                  "/oddballz/dialog-templates.js": ("oddballz/dialog-templates.js", "text/javascript; charset=utf-8"),
                  "/oddballz/playpen.js": ("oddballz/playpen.js", "text/javascript; charset=utf-8"),
                  "/oddballz/pointer.js": ("oddballz/pointer.js", "text/javascript; charset=utf-8"),
                  "/oddballz/script.js": ("oddballz/script.js", "text/javascript; charset=utf-8"),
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
                  "/oddballz/pop-box-jukebox.js": ("oddballz/pop-box-jukebox.js", "text/javascript; charset=utf-8"),
                  "/oddballz/local-files-types.js": ("oddballz/local-files-types.js", "text/javascript; charset=utf-8"),
                  "/oddballz/local-files-runtime.js": ("oddballz/local-files-runtime.js", "text/javascript; charset=utf-8"),
                  "/oddballz/local-files-page.js": ("oddballz/local-files-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/backup-page.js": ("oddballz/backup-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/backup.js": ("oddballz/backup.js", "text/javascript; charset=utf-8"),
                  "/oddballz/original-files.js": ("oddballz/original-files.js", "text/javascript; charset=utf-8"),
                  "/oddballz/reports-page.js": ("oddballz/reports-page.js", "text/javascript; charset=utf-8"),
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
                  "/oddballz/shelf-gear.js": ("oddballz/shelf-gear.js", "text/javascript; charset=utf-8"),
                  "/oddballz/shelf-popup.js": ("oddballz/shelf-popup.js", "text/javascript; charset=utf-8"),
                  "/oddballz/stage-contents.js": ("oddballz/stage-contents.js", "text/javascript; charset=utf-8"),
                  "/oddballz/text-tips.js": ("oddballz/text-tips.js", "text/javascript; charset=utf-8"),
                  "/oddballz/text-tips-canvas.js": ("oddballz/text-tips-canvas.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-queue.js": ("oddballz/sound-queue.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-wave.js": ("oddballz/sound-wave.js", "text/javascript; charset=utf-8"),
                  "/oddballz/shelf-sound.js": ("oddballz/shelf-sound.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-admission.js": ("oddballz/sound-admission.js", "text/javascript; charset=utf-8"),
                  "/oddballz/response-sound.js": ("oddballz/response-sound.js", "text/javascript; charset=utf-8"),
                  "/oddballz/brain.js": ("oddballz/brain.js", "text/javascript; charset=utf-8"),
                  "/oddballz/model.js": ("oddballz/model.js", "text/javascript; charset=utf-8"),
                  "/oddballz/sound-table.js": ("oddballz/sound-table.js", "text/javascript; charset=utf-8"),
                  "/oddballz/states.js": ("oddballz/states.js", "text/javascript; charset=utf-8"),
                  "/oddballz/storage.js": ("oddballz/storage.js", "text/javascript; charset=utf-8"),
                  "/oddballz/game-speed.js": ("oddballz/game-speed.js", "text/javascript; charset=utf-8"),
                  "/oddballz/name-tags.js": ("oddballz/name-tags.js", "text/javascript; charset=utf-8"),
                  "/oddballz/kept-playpen.js": ("oddballz/kept-playpen.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-info.js": ("oddballz/egg-info.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-profile-page.js": ("oddballz/egg-profile-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-profile-import.js": ("oddballz/egg-profile-import.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-info-page.js": ("oddballz/egg-info-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/welcome-page.js": ("oddballz/welcome-page.js", "text/javascript; charset=utf-8"),
                  "/oddballz/world.js": ("oddballz/world.js", "text/javascript; charset=utf-8"),
                  "/oddballz/units.js": ("oddballz/units.js", "text/javascript; charset=utf-8"),
                  "/oddballz/notice.js": ("oddballz/notice.js", "text/javascript; charset=utf-8"),
                  "/oddballz/egg-copies.js": ("oddballz/egg-copies.js", "text/javascript; charset=utf-8"),
                  "/oddballz/toy-copies.js": ("oddballz/toy-copies.js", "text/javascript; charset=utf-8"),
                  "/oddballz/style.css": ("oddballz/style.css", "text/css; charset=utf-8"),
                  "/oddballz/content/status.json": ("oddballz/content/status.json", "application/json; charset=utf-8"),
                  "/oddballz/content/help/contents.json": ("oddballz/content/help/contents.json", "application/json; charset=utf-8"),
                  "/oddballz/icons/favicon.ico": ("oddballz/icons/favicon.ico", "image/x-icon"),
                  "/oddballz/icons/icon-32.png": ("oddballz/icons/icon-32.png", "image/png"),
                  "/oddballz/icons/icon-192.png": ("oddballz/icons/icon-192.png", "image/png"),
                  "/oddballz/icons/icon-512.png": ("oddballz/icons/icon-512.png", "image/png")}
STATIC.update(CHOOSER_STATIC)
# Each game's combined changelog (its dated files, read on request): Petz 5's wherever the site runs, Oddballz's only
# with the chooser on, as its page.
CHANGELOG_GAMES = {route: game for game, route in GAME_ROUTES.items()}
ODDBALLZ_CHANGELOG = GAME_ROUTES['oddballz']
# A page of Oddballz's own book of the Help (web/oddballz/content/help, listed by its contents.json above), read from the
# source as Petz 5's pages are (/content/help/<name>.md), only with the chooser on.
ODDBALLZ_HELP_PAGE = re.compile(r"/oddballz/content/help/([a-z0-9]+(?:-[a-z0-9]+)*\.md)")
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


def redirect_location(target: str, query: str) -> str | None:
    single_line = query.replace('\r', '').replace('\n', '')
    if single_line != query or re.search(r'[\x00-\x1f\x7f]', single_line):
        return None
    return target + ('?' + quote(single_line, safe="!$&'()*+,-./:;=?@%[]") if single_line else '')


@lru_cache(maxsize=8)
def _directory_entries(directory: Path, modified_ns: int) -> dict[str, Path]:
    # Reindex when files are added or removed, including a live development bundle rebuild.
    return {os.path.normcase(entry.name): entry for entry in directory.iterdir()}


def listed_file(directory: Path | None, name: str, *, outside_error: str | None = None) -> Path | None:
    if directory is None:
        return None
    try:
        root = Path(directory).resolve(strict=True)
        entry = _directory_entries(root, root.stat().st_mtime_ns).get(os.path.normcase(name))
        if entry is not None:
            target = entry.resolve(strict=True)
            if not target.is_relative_to(root):
                if outside_error:
                    raise RequestError(outside_error)
                return None
            if target.is_file():
                return target
    except (FileNotFoundError, NotADirectoryError, RuntimeError):
        pass
    return None


RESTORED_ROOM_PREFIX = "/petz/restored-rooms/"
RESTORED_ROOM_ROOT = WEB_ROOT.parent / "resources" / "restored-rooms"


@lru_cache(maxsize=1)
def restored_room_files(directory: Path) -> dict:
    """Public paths are restricted to the shipped inventory, including its named films."""
    manifest = directory / "rooms.json"
    if not manifest.is_file():
        return {}
    from server.petz.restored_room_files import restored_room_inventory
    routes = {}
    types = {".jxl": "image/jxl", ".json": "application/json", ".wav": "audio/wav", ".txt": "text/plain"}
    for path in restored_room_inventory(directory) - {"rooms.json"}:
        name, filename = path.split("/")
        routes[RESTORED_ROOM_PREFIX + quote(path)] = (name, filename, types.get(Path(filename).suffix, "application/octet-stream"))
    return routes


def restored_family_room_art(directory: Path) -> dict:
    root = directory.resolve()
    room = (root / "Family Room").resolve()
    if not room.is_relative_to(root):
        raise AssetError("Restored Family Room directory is outside its export")

    def resource(filename: str) -> Path:
        path = listed_file(room, filename)
        if path is None:
            raise AssetError(f"Restored Family Room export is missing {filename}")
        return path

    def encoded(filename: str) -> str:
        return b64encode(resource(filename).read_bytes()).decode("ascii")

    try:
        recipe = json.loads(resource("FAMILYROOM.json").read_text(encoding="utf-8"))
    except (UnicodeError, ValueError) as exc:
        raise AssetError("Invalid restored Family Room bitmap recipe") from exc
    films = []
    for prop in ("FIRE", "LAIR_A", "LAIR_B", "SEAT", "WINDOWA"):
        name = "FAMILYROOM_" + prop
        for kind in ("SPR", "FLH"):
            films.append({"name": name, "type": kind, "encoded": encoded(f"{name}.{kind.lower()}")})
    return {"backdrop": {"image": encoded("FAMILYROOM.jxl"), "recipe": recipe}, "films": films}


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
                game_chooser: bool | None = None, oddballz_bundle_root: Path | None = None,
                oddballz_max_creatures: int | None = None) -> type[BaseHTTPRequestHandler]:
    # web_root serves the STATIC game modules: web/ (checked source, the default
    # here and in tests) or the release build of tools/shared/build_release.py.
    # kept_voice_root: the folder of the voice files a browser keeps (server/petz/voice_engine.py); without one it is
    # PETZ_VOICE_ENGINE_DIR, else voice_root, and none at all for a prepared runtime, which does not contain them.
    from server.petz.runtime_assets import (RuntimeAssets, OPTIONAL_WIDESCREEN_FILES, WIDESCREEN_FILES, WIDESCREEN_SOURCE,
                                          BACKYARD_ANT_SOURCE, read_backyard_ant_model)
    if (store is None) == (prepared_runtime is None):
        raise ValueError('Supply either imported source assets or a prepared runtime')
    widescreen_art = WIDESCREEN_SOURCE
    ant_model = BACKYARD_ANT_SOURCE
    if prepared_runtime is not None:
        if not isinstance(prepared_runtime, RuntimeAssets):
            raise TypeError('Expected validated RuntimeAssets')
        if application_bundle_root is not None:
            raise ValueError('Prepared runtime owns its application bundle path')
        widescreen_art = prepared_runtime.root / 'widescreen'
        ant_model = prepared_runtime.backyard_ant_model
        application_bundle_root = prepared_runtime.application_bundle_root
        help_packet = prepared_runtime.help_packet
        voice_root = prepared_runtime.voice_root
        kept_voice_root = kept_voice_root or load_voice_engine_dir()
    else:
        kept_voice_root = kept_voice_root or load_voice_engine_dir() or voice_root
        application_bundle_root = application_bundle_root or font_packet_path.parent / "native-application"
        help_packet = font_packet_path.parent / HELP_PACKET
    restored_root = prepared_runtime.restored_rooms_root if prepared_runtime is not None else RESTORED_ROOM_ROOT
    runtime_config = dict(load_runtime_config() if runtime_config is None else runtime_config)
    runtime_config.setdefault('roomSet', 'restored' if restored_root and (restored_root / 'rooms.json').is_file() else 'classic')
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
    # Rehoming (port addition, off by default): pets given up for other players, server/petz/rehoming.py.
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
    # Mods (port addition, off by default): the page's installer settings and the origins it may fetch from, server/petz/mods.py.
    mods_config = mods_config or load_mods_config()
    if mods_config.enabled:
        runtime_config['mods'] = mods_config.public()
    else:
        runtime_config.pop('mods', None)
    mods_connect = "connect-src 'self' " + ' '.join(mods_config.connect_sources()) + '; ' if mods_config.connect_sources() else ''
    # The site's public address for the entry page's link-preview tags (PETZ_PUBLIC_URL, server/shared/public_url.py); '' is none.
    public_url = load_public_url() if public_url is None else public_url
    # The game chooser (off by default): on, its pages are served and the game is told (its Welcome page's Games button).
    chooser = load_game_chooser() if game_chooser is None else game_chooser
    # The most Oddballz creatures out at once (ODDBALLZ_MAX_CREATURES): read and checked at every start, and told
    # to the Oddballz page with the chooser's key, since without the chooser there is no such page.
    creatures = load_oddballz_max_creatures() if oddballz_max_creatures is None else oddballz_max_creatures
    if chooser:
        runtime_config['gameChooser'] = True
        runtime_config['oddballzMaxCreatures'] = creatures
    else:
        runtime_config.pop('gameChooser', None)
        runtime_config.pop('oddballzMaxCreatures', None)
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
        # For the production handler (deploy/server.py), which answers Oddballz's page and files from a compiled release.
        game_chooser = chooser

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
            # index.html (and the chooser's page and Oddballz's) as it is sent: with PETZ_PUBLIC_URL its link-preview tags carry full addresses.
            return with_public_url(raw, public_url, urlsplit(self.path).path)

        def send_file(self, path: Path, content_type: str) -> None:
            body = path.read_bytes()
            self.send_data(200, self.entry_page(body) if urlsplit(self.path).path in (PETZ_PAGE, GAMES_PAGE, ODDBALLZ_PAGE) else body, content_type)

        def send_backyard_ant_model(self, path: Path, body: bytes) -> None:
            self.send_data(200, body, 'application/json')

        def send_page_redirect(self, status: int, target: str) -> None:
            # urlsplit discards literal CR, LF and TAB before returning its query.
            query = self.path.partition('#')[0].partition('?')[2]
            location = redirect_location(target, query)
            if location is None:
                self.send_json(400, {'error': 'Invalid redirect query'})
                return
            self.send_response(status)
            if status == 307:
                self.send_header('Cache-Control', 'no-store')
            self.send_header('Location', location)
            self.send_header('Content-Length', '0')
            self.end_headers()

        def send_data(self, status: int, body: bytes, content_type: str, *, content_encoding=None, vary=None,
                      content_range=None) -> None:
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
            cors = self.cors_answer()
            if cors is not None:
                route, origin = cors
                vary = ', '.join(filter(None, (vary, 'Origin')))
                if self.command == 'OPTIONS':
                    vary += ', Access-Control-Request-Method, Access-Control-Request-Headers'
                if origin and (self.command != 'OPTIONS' or status == 204):
                    self.send_header('Access-Control-Allow-Origin', origin)
                    if self.command == 'OPTIONS':
                        self.send_header('Access-Control-Allow-Methods', 'GET' if route == 'GET' else 'POST')
                        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
            if content_encoding is not None:
                self.send_header("Content-Encoding", content_encoding)
            if vary is not None:
                self.send_header("Vary", vary)
            if status not in (204, 304):
                self.send_header("Content-Length", str(len(body)))
            if content_range is not None:
                self.send_header("Content-Range", content_range)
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
                             "default-src 'self'; img-src 'self' blob:; " + ("connect-src 'self' http: https:; "
                             if status in (200, 304) and self.is_rehome_network_worker_response() else mods_connect)
                             + ("script-src 'self' 'wasm-unsafe-eval' 'unsafe-eval'; " if voice_worker else "script-src 'self' 'wasm-unsafe-eval'; ")
                             + "style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
            # Only this origin may ask for the microphone (voice commands, off by default).
            self.send_header("Permissions-Policy", "microphone=(self)")
            try:
                self.end_headers()
                if status not in (204, 304):
                    self.wfile.write(body)
            except (BrokenPipeError, ConnectionResetError, ConnectionAbortedError):
                # A room change can cancel a background download while it is being sent.
                self.close_connection = True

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
                # This server's own page, or a game page of an origin it lists (PETZ_CRASH_REPORTS_ALLOWED_ORIGINS). The
                # desktop game's forwarder (desktop/src/reports.rs) names this server's origin, as its Rehome one does.
                # A report keeps the build it was made by: another deployment or a desktop release has its own, and the
                # stored file adds this server's (Server build).
                if not self.report_cors_origin() and (
                        origin.scheme not in ('http', 'https') or origin.netloc.lower() != hosts[0].lower()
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

        def is_rehome_network_worker_response(self):
            return self.path == '/shared/browser-rehome-network-worker.js'

        def rehome_cors_route(self):
            method = self.headers.get('Access-Control-Request-Method') if self.command == 'OPTIONS' else self.command
            if method == 'GET':
                return 'GET' if re.fullmatch(r'/api/rehoming/(?:pets|name-rules|pets/[0-9a-f]{24}/preview)', self.path) else None
            if method == 'POST':
                return 'POST' if re.fullmatch(r'/api/rehoming/pets(?:/[0-9a-f]{24}/(?:claim|renew|adopted|release|withdraw))?', self.path) else None
            return None

        def rehome_cors_origin(self):
            origins = self.headers.get_all('Origin', [])
            if (len(origins) == 1 and self.rehome_cors_route()
                    and 'Authorization' not in self.headers and 'Cookie' not in self.headers):
                return next((origin for origin in rehoming.config.allowed_origins if origin == origins[0]), None)

        def report_cors_route(self):
            # Reports from a page of another origin: their server's settings (GET) and Send (POST), on one address.
            # The method is answered as a literal, as Rehome's route does, never as the request's own text.
            method = self.headers.get('Access-Control-Request-Method') if self.command == 'OPTIONS' else self.command
            if self.path != '/api/crash-reports':
                return None
            return 'GET' if method == 'GET' else 'POST' if method == 'POST' else None

        def report_cors_origin(self):
            origins = self.headers.get_all('Origin', [])
            if (len(origins) == 1 and self.report_cors_route()
                    and 'Authorization' not in self.headers and 'Cookie' not in self.headers):
                return next((origin for origin in reports.config.allowed_origins if origin == origins[0]), None)

        def cors_answer(self):
            """(method, origin) of a request a page of another origin may make here, Rehome's or a report's, with origin
            None when that page's origin is not listed; None for every other request."""
            if rehoming.config.enabled and rehoming.config.allowed_origins and self.rehome_cors_route():
                return self.rehome_cors_route(), self.rehome_cors_origin()
            if reports.config.enabled and reports.config.allowed_origins and self.report_cors_route():
                return self.report_cors_route(), self.report_cors_origin()
            return None

        def do_OPTIONS(self):
            if rehoming.config.enabled and self.rehome_cors_route():
                allowed = self.rehome_cors_origin
            elif reports.config.enabled and self.report_cors_route():
                allowed = self.report_cors_origin
            else:
                return self.send_json(404, {'error': 'Not found'})
            requested = ','.join(self.headers.get_all('Access-Control-Request-Headers', [])).strip()
            if (not allowed() or len(self.headers.get_all('Access-Control-Request-Method', [])) != 1
                    or requested and requested.lower() != 'content-type'):
                return self.send_json(403, {'error': 'Use the game page'})
            self.send_data(204, b'', 'text/plain')

        def rehoming_post(self, parsed):
            try:
                if parsed.query:
                    raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                if not rehoming.config.enabled:
                    raise RehomingRejected(404, 'Rehoming is disabled')
                origins, hosts = self.headers.get_all('Origin', []), self.headers.get_all('Host', [])
                try:
                    origin = urlsplit(origins[0]) if len(origins) == 1 else None
                except ValueError:
                    origin = None
                same_origin = (origin is not None and len(hosts) == 1 and origin.scheme in ('http', 'https')
                               and origin.netloc.lower() == hosts[0].lower() and origin.username is None
                               and origin.password is None and not (origin.path or origin.query or origin.fragment)
                               and self.headers.get('Sec-Fetch-Site') in (None, 'same-origin'))
                if len(hosts) != 1 or not (same_origin or self.rehome_cors_origin()):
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
            oddballz_file, oddballz_help = ODDBALLZ_BUNDLE.fullmatch(parsed.path), ODDBALLZ_HELP_PAGE.fullmatch(parsed.path)
            if parsed.path == '/' or parsed.path in PETZ_REDIRECTS or (chooser and parsed.path + '/' in (GAMES_PAGE, ODDBALLZ_PAGE)):
                # A page's address typed without its last slash: its files are named relative to the folder, so go there.
                if parsed.path == '/':
                    self.send_page_redirect(307, GAMES_PAGE if chooser else PETZ_PAGE)
                else:
                    target = {GAMES_PAGE[:-1]: GAMES_PAGE, ODDBALLZ_PAGE[:-1]: ODDBALLZ_PAGE}.get(parsed.path, PETZ_PAGE)
                    self.send_page_redirect(308, target)
                return
            if (parsed.path in CHOOSER_STATIC or oddballz_file or oddballz_help or parsed.path == ODDBALLZ_CHANGELOG) and not chooser:
                # The game chooser is off: its pages and Oddballz are answered as an address that does not exist.
                self.send_json(404, {"error": "Not found"})
                return
            if prepared_runtime is not None:
                # The prepared package contains gameplay data only. Even when
                # used without the deployment wrapper, never enter research
                # handlers that require an imported source AssetStore.
                public_api = parsed.path in {'/api/runtime-config', '/api/health', '/api/native-help', '/api/rehoming/pets', '/api/rehoming/name-rules',
                    '/api/voice-engine', '/api/voice-vocabulary', '/api/crash-reports', '/api/restored-family-room-art',
                    '/api/petz/backyard-ants/model.json'} or re.fullmatch(
                    r'/api/native-application/(?:manifest|[a-f0-9]{64})\.json|/api/native-application/[a-f0-9]{64}\.bin'
                    r'|/api/rehoming/pets/[0-9a-f]{24}/preview', parsed.path)
                static = STATIC.get(parsed.path)
                filename = str(static[0]).replace('\\', '/') if static else ''
                if (parsed.path.startswith('/api/') and not (public_api or oddballz_file) or parsed.path.startswith('/tests/')
                        or filename.startswith('../') or filename.endswith('.html') and parsed.path not in (PETZ_PAGE, '/petz/diagnostics.html', GAMES_PAGE, ODDBALLZ_PAGE)):
                    self.send_json(404, {'error': 'Not found'})
                    return
            try:
                if parsed.path.startswith(RESTORED_ROOM_PREFIX):
                    route = restored_room_files(restored_root).get(parsed.path) if restored_root else None
                    if route and not parsed.query:
                        name, filename, kind = route
                        directory = (restored_root / name).resolve()
                        target = listed_file(directory, filename) if directory.is_relative_to(restored_root.resolve()) else None
                        if target is not None:
                            self.send_file(target, kind)
                            return
                    self.send_json(404, {"error": "Not found"})
                elif parsed.path == "/api/runtime-config":
                    self.send_json(200, runtime_config)
                elif parsed.path == '/api/petz/backyard-ants/model.json':
                    if parsed.query:
                        raise RequestError('Back Yard ant model does not accept query parameters')
                    if ant_model is None or not ant_model.is_file():
                        self.send_json(404, {'error': 'Back Yard ant model is missing'})
                        return
                    try:
                        body = read_backyard_ant_model(ant_model)
                    except ValueError as error:
                        raise AssetError('Back Yard ant model packet is invalid') from error
                    self.send_backyard_ant_model(ant_model, body)
                elif parsed.path == PETZ_PAGE and retired_petz_mode(parsed.query):
                    # The game page has no prototype or workbench mode.
                    self.send_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                elif oddballz_file:
                    path = listed_file(oddballz_bundle_root, oddballz_file.group(1))
                    if path is None:
                        self.send_json(404, {"error": "Not found"})
                        return
                    self.send_file(path, "application/json" if path.suffix == ".json" else "application/octet-stream")
                elif oddballz_help:
                    # Oddballz's own help pages, as Petz 5's below (web/oddballz/content/help).
                    pages = (WEB_ROOT / "oddballz" / "content" / "help").resolve()
                    path = (pages / oddballz_help.group(1)).resolve()
                    if not path.is_relative_to(pages) or not path.is_file():
                        self.send_json(404, {"error": "Help page not found"})
                        return
                    self.send_data(200, path.read_bytes(), "text/markdown; charset=utf-8")
                elif image := re.fullmatch(r"/content/images/([A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]+)*\.(png|jpe?g|gif|jxl))", parsed.path, re.I):
                    filename = image.group(1)
                    wide = filename in WIDESCREEN_FILES or filename in OPTIONAL_WIDESCREEN_FILES
                    path = listed_file(widescreen_art if wide else content_images, filename)
                    if path is None:
                        self.send_json(404, {"error": "Image not found"})
                        return
                    self.send_data(200, path.read_bytes(), {"png": "image/png", "gif": "image/gif", "jxl": "image/jxl"}.get(image.group(2).lower(), "image/jpeg"))
                elif page := re.fullmatch(r"/content/((?:help/)?[a-z0-9]+(?:-[a-z0-9]+)*\.md)", parsed.path):
                    # A page of web/content, or one of the Help window's own pages (web/content/help).
                    content_root = (WEB_ROOT / "content").resolve()
                    path = (content_root / page.group(1)).resolve()
                    if not path.is_relative_to(content_root) or not path.is_file():
                        self.send_json(404, {"error": "Help page not found"})
                        return
                    self.send_data(200, path.read_bytes(), "text/markdown; charset=utf-8")
                elif parsed.path == "/shared/browser-i18n.js":
                    try:
                        body = browser_i18n_module(web_root)
                    except ValueError:
                        LOG.exception("Could not materialize browser English catalog")
                        self.send_json(500, {"error": "Could not load browser English catalog; see server log"})
                        return
                    self.send_data(200, body, "text/javascript; charset=utf-8")
                elif parsed.path in CHANGELOG_GAMES:
                    # Each game's own dated files, combined for its own Welcome page (server/shared/changelog.py).
                    from server.shared.changelog import ChangelogError, game_root, read_changelog
                    try:
                        entries = read_changelog(game_root(CHANGELOG_GAMES[parsed.path], web_root))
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
                    # Rehoming: the rules of the name check, for the page's own check before an upload (server/petz/name_filter.py).
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, rehoming.name_rules())
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                elif listed := re.fullmatch(r'/api/rehoming/pets/([0-9a-f]{24})/preview', parsed.path):
                    # Rehoming: the facts and picture of one listed pet (server/petz/rehoming.py preview).
                    try:
                        if parsed.query:
                            raise RehomingRejected(400, 'Rehoming requests do not accept query parameters')
                        self.send_json(200, rehoming.preview(listed[1]))
                    except RehomingRejected as error:
                        self.send_json(error.status, {'error': str(error)})
                    except OSError:
                        self.send_json(503, {'error': 'Rehomed pet storage is unavailable'})
                elif parsed.path == "/api/crash-reports":
                    # What this server takes in a report, as its runtime configuration's crashReports says it, for a game
                    # that sends its reports here from elsewhere: either desktop game, a page of another origin
                    # (web/shared/browser-report-server.js). 404 while reporting is off.
                    if parsed.query:
                        self.send_json(400, {'error': 'Crash reports do not accept query parameters'})
                    elif 'crashReports' in runtime_config:
                        self.send_json(200, runtime_config['crashReports'])
                    else:
                        self.send_json(404, {'error': 'Crash reporting is disabled'})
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
                    path = listed_file(application_bundle_root, name, outside_error="Native application resource escaped its bundle")
                    if path is None:
                        raise AssetError("Native application resources are missing; run python -m server.petz.native_application_bundle")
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
                elif parsed.path == "/api/restored-family-room-art":
                    directory = os.environ.get("PETZ_RESTORED_ROOM_ART")
                    if not directory:
                        self.send_json(404, {"error": "Not found"})
                    elif parsed.query:
                        raise RequestError("Restored Family Room art does not accept query parameters")
                    else:
                        self.send_json(200, restored_family_room_art(Path(directory)))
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
