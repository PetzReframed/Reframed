"""Discord OAuth and cookie boundaries with the HTTPS transport replaced."""

from base64 import urlsafe_b64encode
from hashlib import sha256
import json
from unittest import TestCase
from unittest.mock import Mock, patch
from urllib.parse import parse_qs, urlencode, urlsplit

from server.online.auth import DiscordAuth, Player, SESSION_SECONDS


ORIGIN = 'https://lobby.example'
ENV = {'PETZ_ONLINE_ORIGIN': ORIGIN, 'DISCORD_CLIENT_ID': '1234', 'DISCORD_CLIENT_SECRET': 'private-secret'}
TOKEN = {'access_token': 'access-token', 'refresh_token': 'refresh-token', 'token_type': 'Bearer', 'scope': 'identify'}
USER = {'id': '987654321012345678', 'global_name': '  ✨\n<Fi\u202et>\x00  ', 'username': 'player'}


def response(data, status=200):
    result = Mock(status=status)
    result.read.return_value = json.dumps(data).encode()
    return result


class DiscordAuthTests(TestCase):
    def setUp(self):
        self.logins = []
        self.auth = DiscordAuth.from_env(self.logins.append, path='', environ=ENV)
        self.clock = self.enterContext(patch('server.online.auth.time', return_value=1000))
        self.https = self.enterContext(patch('server.online.auth.HTTPSConnection'))
        self.connection = self.https.return_value

    def start(self):
        url, (cookie,) = self.auth.begin()
        location = urlsplit(url)
        self.assertEqual((location.scheme, location.netloc, location.path),
                         ('https', 'discord.com', '/oauth2/authorize'))
        fields = parse_qs(location.query)
        query = urlencode({'code': 'auth-code', 'state': fields['state'][0], 'iss': 'https://discord.com'})
        return fields, query, cookie

    def login(self, user=USER, prior=''):
        _, query, pending = self.start()
        self.connection.getresponse.side_effect = [response(TOKEN), response(user)]
        location, (clear, session) = self.auth.finish(query, pending.split(';')[0] + '; ' + prior)
        self.assertEqual(location, '/online/')
        self.assertIn('Max-Age=0', clear)
        return session.split(';')[0]

    def test_configuration_requires_credentials_and_a_single_public_https_origin(self):
        for key in ENV:
            auth = DiscordAuth.from_env(self.fail, path='', environ={**ENV, key: ''})
            self.assertFalse(auth.enabled)
            self.assertEqual(auth.begin(), ('/online/?login=failed', []))
        for origin in ('http://lobby.example', ORIGIN + '/online', ORIGIN + '?x', ORIGIN + ',https://other.example'):
            with self.assertRaises(ValueError):
                DiscordAuth.from_env(self.fail, path='', environ={**ENV, 'PETZ_ONLINE_ORIGIN': origin})
        auth = DiscordAuth.from_env(self.fail, path='', environ={**ENV, 'PETZ_ONLINE_ORIGIN': ORIGIN + ':443/'})
        self.assertTrue(auth.enabled)
        self.assertEqual(auth.origin, ORIGIN)

    def test_identify_only_code_flow_keeps_tokens_and_pkce_verifier_on_the_server(self):
        fields, query, pending = self.start()
        self.assertEqual(fields['scope'], ['identify'])
        self.assertEqual(fields['response_type'], ['code'])
        self.assertEqual(fields['redirect_uri'], [ORIGIN + '/api/online/callback'])
        self.assertEqual(fields['code_challenge_method'], ['S256'])
        self.assertIn('Max-Age=600', pending)
        self.assertNotIn(fields['state'][0], pending)
        self.connection.getresponse.side_effect = [response(TOKEN), response(USER)]
        location, (clear, session) = self.auth.finish(query, pending.split(';')[0])
        self.assertEqual(location, '/online/')
        self.assertIn('Max-Age=604800', session)
        for cookie in (pending, clear, session):
            self.assertTrue(cookie.startswith('__Host-'))
            for flag in ('Path=/', 'HttpOnly', 'Secure', 'SameSite=Lax'):
                self.assertIn(flag, cookie.split('; '))
        post, get = self.connection.request.call_args_list
        self.assertEqual(post.args[:2], ('POST', '/api/oauth2/token'))
        self.assertEqual(post.args[3]['Content-Type'], 'application/x-www-form-urlencoded')
        body = parse_qs(post.args[2])
        self.assertEqual(body['client_secret'], [ENV['DISCORD_CLIENT_SECRET']])
        self.assertEqual(body['redirect_uri'], fields['redirect_uri'])
        self.assertEqual(body['code'], ['auth-code'])
        verifier, = body['code_verifier']
        self.assertEqual(fields['code_challenge'], [urlsafe_b64encode(sha256(verifier.encode()).digest()).decode().rstrip('=')])
        self.assertEqual(get.args[:3], ('GET', '/api/v10/users/@me', None))
        self.assertEqual(get.args[3]['Authorization'], 'Bearer ' + TOKEN['access_token'])
        self.assertEqual([c.args for c in self.https.call_args_list], [('discord.com',)] * 2)
        player, = self.logins
        self.assertIsInstance(player, Player)
        self.assertEqual((player.name, player.login_at), ('✨ Fit', 1000))
        for private in (ENV['DISCORD_CLIENT_SECRET'], USER['id'], TOKEN['access_token'], TOKEN['refresh_token'], verifier):
            self.assertNotIn(private, str((fields, pending, location, session, player)))
        self.assertEqual(self.auth.finish(query, pending.split(';')[0])[0], '/online/?login=failed')
        self.assertEqual(self.https.call_count, 2)

    def test_unbound_expired_denied_or_ambiguous_callbacks_cannot_start_a_session(self):
        for change in ('&error=access_denied', '&code=other', '&state=extra', '&iss=https://other.example'):
            _, query, pending = self.start()
            self.assertEqual(self.auth.finish(query + change, pending.split(';')[0])[0], '/online/?login=failed')
        _, query, pending = self.start()
        _, _, other = self.start()
        for cookie in (None, other.split(';')[0]):
            self.assertEqual(self.auth.finish(query, cookie)[0], '/online/?login=failed')
        self.clock.return_value += 600
        self.assertEqual(self.auth.finish(query, pending.split(';')[0])[0], '/online/?login=failed')
        self.https.assert_not_called()
        self.assertEqual(self.logins, [])

    def test_failed_discord_requests_disclose_no_response_details_and_record_no_login(self):
        for replies in ([response(TOKEN, 302)], [TimeoutError()], [response({**TOKEN, 'scope': 'email'})],
                        [response(TOKEN), response({'id': 'invalid'})], [response(TOKEN), response(USER, 429)]):
            self.connection.getresponse.side_effect = replies
            _, query, pending = self.start()
            location, (clear,) = self.auth.finish(query, pending.split(';')[0])
            self.assertEqual(location, '/online/?login=failed')
            self.assertIn('Max-Age=0', clear)
        self.assertEqual(self.logins, [])

    def test_login_replaces_the_browser_session_and_logout_invalidates_it_immediately(self):
        first = self.login()
        original = self.auth.player(first)
        self.clock.return_value += 50
        second = self.login({**USER, 'global_name': None}, first)
        updated = self.auth.player(second)
        self.assertNotEqual(first, second)
        self.assertIsNone(self.auth.player(first))
        self.assertEqual((updated.key, updated.name, updated.login_at), (original.key, USER['username'], 1050))
        self.assertIn('Max-Age=0', self.auth.logout(second))
        self.assertIsNone(self.auth.player(second))
        self.assertEqual(self.logins, [original, updated])

    def test_session_access_never_extends_the_seven_day_lifetime(self):
        first, second = self.login(), self.login({**USER, 'id': '111111111111111111'})
        self.assertNotEqual(self.auth.player(first).key, self.auth.player(second).key)
        self.clock.return_value += SESSION_SECONDS - 1
        self.assertEqual(self.auth.player(first), self.logins[0])
        self.clock.return_value += 1
        self.assertIsNone(self.auth.player(first))
        self.auth.purge()
        self.assertIsNone(self.auth.player(second))
        self.assertEqual(len(self.logins), 2)
