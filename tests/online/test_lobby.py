"""Production HTTP routing with a temporary player database and simulated Discord responses."""

from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import time
from unittest import TestCase
from unittest.mock import patch
from urllib.parse import parse_qs, urlencode, urlsplit

from deploy.server import production_handler
from server.online import pets
from server.online.lobby import Lobby
from server.online.room import RoomError
from tests.online.test_auth import ENV, ORIGIN, TOKEN, USER, response
from tests.petz.test_rehoming import bitmap, build_pet, companion, package


class LobbyTests(TestCase):
    def serve(self, enabled=True):
        root = Path(self.enterContext(TemporaryDirectory()))
        self.data = root / 'online'
        self.clock = self.enterContext(patch('server.online.auth.time', return_value=int(time.time())))
        self.discord = self.enterContext(patch('server.online.auth.HTTPSConnection')).return_value
        self.render = self.enterContext(patch('server.online.lobby._render', return_value=b'public sprite'))
        with patch('server.online.auth.load_environment_values', return_value=ENV if enabled else {}):
            self.lobby = Lobby(root / 'assets', self.data)
        self.addCleanup(self.lobby.close)
        handler = production_handler(BaseHTTPRequestHandler, online=self.lobby)
        server = self.enterContext(HTTPServer(('127.0.0.1', 0), handler))
        self.address = server.server_address
        worker = Thread(target=server.serve_forever, args=(.01,), daemon=True)
        worker.start()
        self.addCleanup(worker.join, 5)
        self.addCleanup(server.shutdown)

    def request(self, action, cookie='', data=None, status=200, origin=ORIGIN):
        headers = {'Cookie': cookie} if cookie else {}
        if data is not None:
            headers['Content-Type'] = 'application/json'
            if origin:
                headers['Origin'] = origin
        connection = HTTPConnection(*self.address, timeout=5)
        try:
            body = None if data is None else json.dumps(data).encode()
            connection.request('GET' if data is None else 'POST', '/api/online/' + action, body, headers)
            reply = connection.getresponse()
            raw = reply.read()
            self.assertEqual(reply.status, status, (action, raw[:200]))
            self.assertEqual(reply.headers['Cache-Control'], 'no-store')
            self.assertEqual(reply.headers['Cross-Origin-Resource-Policy'], 'same-origin')
            return (json.loads(raw) if reply.headers.get_content_type() == 'application/json' else raw), reply.headers
        finally:
            connection.close()

    def login(self, user=USER):
        _, headers = self.request('login', status=303)
        location = urlsplit(headers['Location'])
        self.assertEqual((location.scheme, location.netloc), ('https', 'discord.com'))
        pending, = headers.get_all('Set-Cookie')
        state, = parse_qs(location.query)['state']
        query = urlencode({'code': 'auth-code', 'state': state, 'iss': 'https://discord.com'})
        self.discord.getresponse.side_effect = [response(TOKEN), response(user)]
        _, headers = self.request('callback?' + query, pending.split(';')[0], status=303)
        self.assertEqual(headers['Location'], '/online/')
        cleared, session = headers.get_all('Set-Cookie')
        self.assertIn('Max-Age=0', cleared)
        for value in (pending, session):
            self.assertTrue(value.startswith('__Host-'))
            for flag in ('Secure', 'HttpOnly', 'SameSite=Lax', 'Path=/'):
                self.assertIn(flag, value.split('; '))
        return session.split(';')[0]

    def upload(self, cookie):
        self.request('join', cookie, {})
        original = package(build_pet(), [companion('textures', 'Coat.bmp', bitmap())])
        saved, _ = self.request('upload', cookie, original)
        self.assertEqual(set(saved['saved']), {'name', 'species', 'breed'})
        self.render.assert_called_with(self.lobby.assets, original)
        state, _ = self.request('join', cookie, {})
        own = next(p for p in state['players'] if p['id'] == state['you'])
        return original, 'avatar/' + own['pet']['avatar']

    def test_disabled_lobby_does_not_create_storage_or_start_login(self):
        self.serve(enabled=False)
        session, _ = self.request('session')
        self.assertFalse(session['enabled'])
        self.request('login', status=503)
        self.request('join', data={}, status=503)
        self.assertFalse(self.data.exists())
        self.discord.request.assert_not_called()
        self.render.assert_not_called()

    def test_expiry_keeps_running_if_the_host_disables_discord(self):
        self.serve()
        self.upload(self.login())
        # Simulate a subsequent startup with old login timestamps.
        with self.lobby.db:
            self.lobby.db.execute('UPDATE players SET last_login = 0')
        with patch('server.online.auth.load_environment_values', return_value={}):
            disabled = Lobby(self.lobby.assets, self.data)
        self.addCleanup(disabled.close)
        self.assertFalse(disabled.auth.enabled)
        for table in ('players', 'pets', 'pet_files', 'avatars'):
            self.assertEqual(disabled.db.execute(f'SELECT count(*) FROM {table}').fetchone()[0], 0)

    def test_room_actions_require_a_session_and_the_exact_public_origin(self):
        self.serve()
        self.request('join', data={}, status=401)
        cookie = self.login()
        self.request('join', cookie, {})
        for origin in (None, 'https://elsewhere.example', 'null'):
            with self.subTest(origin=origin):
                self.request('logout', cookie, {}, 403, origin)
                self.request('upload', cookie, {}, 403, origin)
        self.render.assert_not_called()
        self.assertEqual(self.request('session', cookie)[0]['count'], 1)
        _, headers = self.request('logout', cookie, {})
        self.assertIn('Max-Age=0', headers['Set-Cookie'])
        self.request('join', cookie, {}, 401)
        self.assertEqual(self.request('session', cookie)[0]['count'], 0)

    def test_only_seated_players_see_a_present_pets_sprite_and_never_its_files(self):
        self.serve()
        first = self.login()
        original, sprite = self.upload(first)
        second = self.login(dict(USER, id=str(int(USER['id']) + 1)))
        self.request(sprite, status=401)
        self.request(sprite, second, status=409)
        state, _ = self.request('join', second, {})
        self.assertNotIn(original['pet'], json.dumps(state))
        self.assertNotIn(original['files'][0]['data'], json.dumps(state))
        body, headers = self.request(sprite, second)
        self.assertEqual((body, headers.get_content_type()), (self.render.return_value, 'image/png'))
        self.request('put-away', first, {})
        self.request(sprite, second, status=404)
        self.request('bring', first, {})
        self.request(sprite, second)
        self.request('leave', second, {})
        self.request(sprite, second, status=409)

    def test_put_away_and_delete_can_only_target_the_signed_in_players_pet(self):
        self.serve()
        first = self.login()
        original, sprite = self.upload(first)
        second = self.login(dict(USER, id=str(int(USER['id']) + 1)))
        _, other = self.upload(second)
        key = self.lobby.auth.player(first).key
        for action in ('put-away', 'delete'):
            self.request(action, second, {'player_id': key, 'avatar': sprite.split('/')[1]})
            self.request(sprite, second)
            self.request(other, first, status=404)
            self.assertEqual(pets.load(self.lobby.db, key), original)
            if action == 'put-away':
                self.request('bring', second, {})
                self.request(other, first)
        self.assertIsNone(self.request('session', second)[0]['saved'])
        self.request('bring', second, {}, 404)
        self.request('delete', first, {})
        self.request(sprite, second, status=404)
        self.assertIsNone(pets.load(self.lobby.db, key))

    def test_renderer_refusal_preserves_the_existing_upload_companions_and_sprite(self):
        self.serve()
        cookie = self.login()
        original, sprite = self.upload(cookie)
        self.render.side_effect = RoomError(422, 'Unable to render this pet.')
        self.request('upload', cookie, package(build_pet(age=75), []), 422)
        self.assertEqual(self.render.call_count, 2)
        self.assertEqual(pets.load(self.lobby.db, self.lobby.auth.player(cookie).key), original)
        self.request(sprite, cookie)

    def test_login_after_seven_days_expires_the_old_seat_pet_sprite_and_companions(self):
        self.serve()
        cookie = self.login()
        _, sprite = self.upload(cookie)
        self.clock.return_value += 7 * 86400 - 1
        self.assertIsNotNone(self.request('session', cookie)[0]['saved'])
        self.clock.return_value += 1
        fresh = self.login()
        self.request('join', cookie, {}, 401)
        session, _ = self.request('session', fresh)
        self.assertEqual((session['saved'], session['count']), (None, 0))
        self.request('join', fresh, {})
        self.request(sprite, fresh, status=404)
        self.request('bring', fresh, {}, 404)
        for table in ('pets', 'pet_files', 'avatars'):
            self.assertEqual(self.lobby.db.execute(f'SELECT count(*) FROM {table}').fetchone()[0], 0)
