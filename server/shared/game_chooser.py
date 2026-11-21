"""The game chooser (PETZ_GAME_CHOOSER), on by default since 2026-11-21.

Petz 5's page is "/" whatever the setting. Off, the site is Petz 5 alone: nothing of the chooser or of Oddballz, the
second game, is served. On, the chooser (web/games/) is at GAMES_PAGE and the Oddballz page at ODDBALLZ_PAGE
(server/shared/server.py), and the game learns of it through /api/runtime-config ("gameChooser": true), for the Games button
of its Welcome page (web/petz/browser-intro-pages.js).
"""
import re

from server.shared.runtime_config import ENV_PATH, load_environment_values

KEYS = ('PETZ_GAME_CHOOSER',)
GAMES_PAGE = '/games/'
ODDBALLZ_PAGE = '/oddballz/'
# The Oddballz bundle (tools/oddballz/assets/bundle.py): its manifest and its content-addressed files, group 1 the file.
ODDBALLZ_BUNDLE = re.compile(r'/api/oddballz/bundle/(manifest\.json|[a-f0-9]{64}\.bin)')


def load_game_chooser(path=ENV_PATH, environ=None):
    value = load_environment_values(KEYS, path, environ).get('PETZ_GAME_CHOOSER', 'true').lower()
    if value not in ('true', 'false'):
        raise ValueError('PETZ_GAME_CHOOSER must be true or false')
    return value == 'true'
