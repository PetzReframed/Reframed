"""The game chooser (PETZ_GAME_CHOOSER), on by default.

Petz 5's page is "/petz/" whatever the setting. Off, the site is Petz 5 alone: nothing of the chooser or of Oddballz, the
second game, is served. On, the chooser (web/games/) is at GAMES_PAGE and the Oddballz page at ODDBALLZ_PAGE
(server/shared/server.py), and the game learns of it through /api/runtime-config ("gameChooser": true), for the Games button
of its Welcome page (web/petz/browser-intro-pages.js).
"""
import re
from urllib.parse import parse_qs

from server.shared.runtime_config import ENV_PATH, load_environment_values

KEYS = ('PETZ_GAME_CHOOSER',)
BABYZ_KEYS = ('BABYZ_ENABLED',)
PETZ_PAGE = '/petz/'
PETZ_REDIRECTS = ('/index.html', '/petz')
GAMES_PAGE = '/games/'
ODDBALLZ_PAGE = '/oddballz/'
BABYZ_PAGE = '/babyz/'


def retired_petz_mode(query):
    options = parse_qs(query)
    return 'prototype' in options.get('runtime', ()) or 'workbench' in options.get('view', ())


# The Oddballz bundle (tools/oddballz/assets/bundle.py): its manifest and its content-addressed files, group 1 the file.
ODDBALLZ_BUNDLE = re.compile(r'/api/oddballz/bundle/(manifest\.json|[a-f0-9]{64}\.bin)')


# The most Oddballz creatures out of their eggs at once (ODDBALLZ_MAX_CREATURES). The Oddballz page reads it from
# /api/runtime-config ("oddballzMaxCreatures"), which names it only with the chooser on. 1 is the original's rule.
ODDBALLZ_MAX_CREATURES_DEFAULT = 10
ODDBALLZ_MAX_CREATURES_RANGE = (1, 80)


def load_oddballz_max_creatures(path=ENV_PATH, environ=None):
    value = load_environment_values(('ODDBALLZ_MAX_CREATURES',), path, environ).get('ODDBALLZ_MAX_CREATURES', str(ODDBALLZ_MAX_CREATURES_DEFAULT)).strip()
    low, high = ODDBALLZ_MAX_CREATURES_RANGE
    if not re.fullmatch(r'[1-9][0-9]{0,3}', value) or not low <= int(value) <= high:
        raise ValueError(f'ODDBALLZ_MAX_CREATURES must be an integer from {low} to {high}')
    return int(value)


def load_game_chooser(path=ENV_PATH, environ=None):
    value = load_environment_values(KEYS, path, environ).get('PETZ_GAME_CHOOSER', 'true').lower()
    if value not in ('true', 'false'):
        raise ValueError('PETZ_GAME_CHOOSER must be true or false')
    return value == 'true'


def raw_babyz_enabled(path=ENV_PATH, environ=None):
    return load_environment_values(BABYZ_KEYS, path, environ).get('BABYZ_ENABLED')


def load_babyz_enabled(path=ENV_PATH, environ=None):
    raw = raw_babyz_enabled(path, environ)
    value = ('true' if raw is None else raw).strip().lower()
    if value not in ('true', 'false'):
        raise ValueError('BABYZ_ENABLED must be true or false')
    return value == 'true'
