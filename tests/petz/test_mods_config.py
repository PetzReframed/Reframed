"""Mods deployment settings: parsing, the runtime configuration block and the Content-Security-Policy."""
import json
import tempfile
import threading
import unittest
from unittest.mock import patch
from pathlib import Path
from urllib.request import urlopen

from server.petz.mods import MAX_DOWNLOAD_BYTES, MAX_EXPANDED_BYTES, MAX_FILES, ModsConfig, load_mods_config
from server.shared.runtime_config import load_runtime_config
from server.shared.server import STATIC, WEB_ROOT, handler_for, PetzHTTPServer
from tests.petz.test_server import TestStore


class ModsConfigTests(unittest.TestCase):
    def test_room_disable_requires_the_specific_room_in_use(self):
        from tests.petz.check_browser_mods import verify_room_disable_error
        verify_room_disable_error('Game is using this mod. (code in-use: fixturegallery)', 'fixturegallery')
        for message in ['Busy. (code in-use-running: test.editor-room@1.0.0)',
                        'Game is using this mod. (code in-use: otherroom)']:
            with self.subTest(message=message), self.assertRaises(AssertionError):
                verify_room_disable_error(message, 'fixturegallery')

    def test_engine_recovery_checker_opens_without_original_game_assets(self):
        with patch('server.petz.import_assets.load_project_assets', side_effect=AssertionError('unexpected retail asset load')):
            from tests.petz.check_browser_mods import checker_store
            store = checker_store(True)
        self.assertIsInstance(store, TestStore)
        self.assertEqual(store.catalog(), {'breeds': [], 'scenes': []})

    def load(self, text='', env=None):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / '.env'
            path.write_text(text, encoding='utf-8')
            return load_mods_config(path, {} if env is None else env)

    def test_off_by_default_with_conservative_ceilings(self):
        config = self.load()
        self.assertEqual(config, ModsConfig())
        self.assertFalse(config.enabled)
        self.assertFalse(config.local_import)
        self.assertFalse(config.allow_breed_packs)
        self.assertEqual((config.catalog_url, config.allowed_origins, config.connect_sources()), (None, (), ()))
        self.assertEqual((config.max_download_bytes, config.max_expanded_bytes, config.max_files), (64 * 1024 * 1024, 64 * 1024 * 1024, 64))

    def test_catalog_on_an_approved_origin_or_the_games_own_path(self):
        config = self.load('PETZ_MODS_ENABLED=true\nPETZ_MODS_CATALOG_URL=https://mods.example/catalog/v1/index.json\n'
                           'PETZ_MODS_ALLOWED_ORIGINS=https://mods.example, https://objects.example:8443 ,https://mods.example\nPETZ_MODS_ALLOW_LOCAL_IMPORT=true\nPETZ_MODS_BREEDS_ENABLED=true')
        self.assertEqual(config.allowed_origins, ('https://mods.example', 'https://objects.example:8443'))
        self.assertEqual(config.connect_sources(), config.allowed_origins)
        self.assertEqual(config.public(), {'enabled': True, 'catalogUrl': 'https://mods.example/catalog/v1/index.json',
            'allowedOrigins': ['https://mods.example', 'https://objects.example:8443'], 'localImport': True, 'allowBreedPacks': True,
            'maxDownloadBytes': 64 * 1024 * 1024, 'maxExpandedBytes': 64 * 1024 * 1024, 'maxFiles': 64})
        own = self.load('PETZ_MODS_ENABLED=true\nPETZ_MODS_CATALOG_URL=/mods/catalog/v1/index.json')
        self.assertEqual((own.catalog_url, own.allowed_origins), ('/mods/catalog/v1/index.json', ()))
        local = self.load('PETZ_MODS_CATALOG_URL=http://127.0.0.1:8123/c/index.json\nPETZ_MODS_ALLOWED_ORIGINS=http://127.0.0.1:8123,http://localhost')
        self.assertEqual(local.catalog_url, 'http://127.0.0.1:8123/c/index.json')
        # Origins are approved for the page only while the feature is on.
        self.assertEqual(local.connect_sources(), ())

    def test_invalid_settings_stop_the_server_at_startup(self):
        for text in ['PETZ_MODS_ENABLED=yes', 'PETZ_MODS_ALLOW_LOCAL_IMPORT=1', 'PETZ_MODS_BREEDS_ENABLED=yes',
                     'PETZ_MODS_ALLOWED_ORIGINS=http://mods.example', 'PETZ_MODS_ALLOWED_ORIGINS=https://mods.example/', 'PETZ_MODS_ALLOWED_ORIGINS=*',
                     'PETZ_MODS_ALLOWED_ORIGINS=https://mods.example/path', "PETZ_MODS_ALLOWED_ORIGINS=https://a.example;script-src", 'PETZ_MODS_ALLOWED_ORIGINS=https://mods.example:99999',
                     'PETZ_MODS_ALLOWED_ORIGINS=' + ','.join(f'https://h{i}.example' for i in range(17)),
                     'PETZ_MODS_CATALOG_URL=https://mods.example/catalog/v1/index.json',
                     'PETZ_MODS_CATALOG_URL=https://other.example/index.json\nPETZ_MODS_ALLOWED_ORIGINS=https://mods.example',
                     'PETZ_MODS_CATALOG_URL=//other.example/index.json', 'PETZ_MODS_CATALOG_URL=/catalog/', 'PETZ_MODS_CATALOG_URL=/index.json?x=1',
                     'PETZ_MODS_CATALOG_URL=https://user@mods.example/index.json\nPETZ_MODS_ALLOWED_ORIGINS=https://mods.example',
                     'PETZ_MODS_CATALOG_URL=javascript:alert(1).json',
                     f'PETZ_MODS_MAX_DOWNLOAD_BYTES={MAX_DOWNLOAD_BYTES + 1}', f'PETZ_MODS_MAX_EXPANDED_BYTES={MAX_EXPANDED_BYTES + 1}',
                     f'PETZ_MODS_MAX_FILES={MAX_FILES + 1}', 'PETZ_MODS_MAX_FILES=0', 'PETZ_MODS_MAX_DOWNLOAD_BYTES=-1', 'PETZ_MODS_MAX_DOWNLOAD_BYTES=1e6']:
            with self.subTest(text=text), self.assertRaises(ValueError):
                self.load(text)

    def test_ceilings_can_only_be_lowered_and_environment_overrides_the_file(self):
        config = self.load('PETZ_MODS_MAX_DOWNLOAD_BYTES=1048576\nPETZ_MODS_MAX_EXPANDED_BYTES=2097152\nPETZ_MODS_MAX_FILES=8', {'PETZ_MODS_MAX_FILES': '4'})
        self.assertEqual((config.max_download_bytes, config.max_expanded_bytes, config.max_files), (1048576, 2097152, 4))
        self.assertEqual(self.load(f'PETZ_MODS_MAX_DOWNLOAD_BYTES={MAX_DOWNLOAD_BYTES}').max_download_bytes, MAX_DOWNLOAD_BYTES)

    def test_the_menu_key_is_a_valid_ui_control(self):
        with tempfile.TemporaryDirectory() as directory:
            path = Path(directory) / '.env'
            path.write_text('PETZ_UI_HIDDEN=menu.options.mods\nPETZ_UI_DISABLED=command.61205', encoding='utf-8')
            config = load_runtime_config(path, {})
        self.assertEqual((config['hidden'], config['disabled']), (['menu.options.mods'], ['command.61205']))

    def fetch(self, mods_config):
        handler = handler_for(TestStore(), runtime_config={'hidden': [], 'disabled': []}, mods_config=mods_config)
        with PetzHTTPServer(('127.0.0.1', 0), handler) as server:
            threading.Thread(target=server.serve_forever, daemon=True).start()
            try:
                with urlopen(f'http://127.0.0.1:{server.server_port}/api/runtime-config', timeout=10) as response:
                    return json.loads(response.read()), response.headers['Content-Security-Policy']
            finally:
                server.shutdown()

    def test_off_leaves_the_runtime_configuration_and_policy_as_they_were(self):
        config, policy = self.fetch(ModsConfig())
        self.assertNotIn('mods', config)
        self.assertEqual(policy, "default-src 'self'; img-src 'self' blob:; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'")
        # Approved origins without the feature change nothing either.
        self.assertEqual(self.fetch(ModsConfig(enabled=False, allowed_origins=('https://mods.example',)))[1], policy)

    def test_on_publishes_the_settings_and_approves_only_the_listed_origins(self):
        mods = ModsConfig(enabled=True, catalog_url='https://mods.example/catalog/v1/index.json', allowed_origins=('https://mods.example', 'https://objects.example'), local_import=True)
        config, policy = self.fetch(mods)
        self.assertEqual(config['mods'], mods.public())
        self.assertIn("connect-src 'self' https://mods.example https://objects.example; ", policy)
        self.assertIn("default-src 'self'", policy)
        self.assertIn("script-src 'self' 'wasm-unsafe-eval'; ", policy)
        config, policy = self.fetch(ModsConfig(enabled=True))
        self.assertEqual(config['mods']['catalogUrl'], None)
        self.assertNotIn('connect-src', policy)

    def test_every_mods_module_is_served(self):
        for name in sorted(p.name for p in WEB_ROOT.glob('petz/browser-mod*.js')):
            with self.subTest(name=name):
                self.assertIn('/petz/' + name, STATIC)


if __name__ == '__main__':
    unittest.main()
