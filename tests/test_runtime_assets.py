import base64
import hashlib
import json
import os
from pathlib import Path
import stat
import subprocess
import tempfile
from types import SimpleNamespace
import unittest
from unittest.mock import patch

from petz import runtime_assets as runtime


class RuntimeAssetsTests(unittest.TestCase):
    def fixture(self, root):
        (root/'native-application').mkdir(parents=True)
        (root/'help').mkdir()
        (root/runtime.HELP).write_bytes(b'{"help":"fixture"}')
        def entry(data, extension='json'):
            digest = hashlib.sha256(data).hexdigest(); name = digest+'.'+extension
            (root/'native-application'/name).write_bytes(data)
            return {'file': name, 'size': len(data), 'sha256': digest}
        strings, packet, blob = entry(b'{"strings":true}'), entry(b'{"packet":true}'), entry(b'\x00native bytes\xff', 'bin')
        deferred = entry(b'{"deferred":true}')
        manifest = {'format': 'petz-native-application-v1', 'strings': strings, 'entries': [packet], 'bytes': {'parts': [blob], 'size': blob['size']}, 'scenes': [{'packet': deferred, 'bytes': blob}]}
        (root/'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
        (root/'source').mkdir(); (root/'source/private.pet').write_bytes(b'MUST NOT EXPORT')
        (root/'native-application/unreferenced.bin').write_bytes(b'MUST NOT EXPORT')
        (root/'audio').mkdir(); (root/'audio/research.wav').write_bytes(b'MUST NOT EXPORT')
        return manifest

    def export(self, source, output):
        vocab = [{'module': 'Petz 5 Rez.dll', 'resource': 'VOICEREC_GLOBAL', 'bytes': base64.b64encode(b'actual fixture vocabulary').decode()}]
        with patch('petz.import_assets.load_project_assets', return_value=SimpleNamespace(resource_root=source/'source/Resource')) as approved, patch('petz.native_voice_resources.native_voice_resources', return_value=vocab):
            result = runtime.export_runtime_assets(source, output)
            approved.assert_called_once_with(source)
            return result

    def test_export_is_exact_runtime_only_and_deterministic(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source)
            first=self.export(source,root/'one'); second=self.export(source,root/'two')
            self.assertEqual(first.manifest,second.manifest)
            self.assertEqual((first.root/runtime.DESCRIPTOR).read_bytes(),(second.root/runtime.DESCRIPTOR).read_bytes())
            self.assertFalse((first.root/'source').exists()); self.assertFalse((first.root/'audio').exists())
            self.assertFalse((first.application_bundle_root/'unreferenced.bin').exists())
            self.assertFalse(hasattr(first,'resource_root'))
            for row in first.manifest['files']:
                if row['path'] != runtime.VOCABULARY:self.assertEqual((first.root/row['path']).read_bytes(),(source/row['path']).read_bytes())
            self.assertEqual(first.voice_vocabulary[0]['resource'],'VOICEREC_GLOBAL')

    def test_v2_native_manifest_exports_every_named_byte_file(self):
        with tempfile.TemporaryDirectory() as temp:
            source = Path(temp)/'imported'; self.fixture(source)
            bundle = source/'native-application'; manifest = json.loads((bundle/'manifest.json').read_bytes())
            def blob(data):
                digest = hashlib.sha256(data).hexdigest(); (bundle/(digest+'.bin')).write_bytes(data)
                return {'file': digest+'.bin', 'size': len(data), 'sha256': digest}
            room, toy = blob(b'room bytes'), blob(b'toy bytes!')
            manifest.update(format='petz-native-application-v2', bytes={'size': 20, 'files': [{'name': 'Area/Room.env', **room}, {'name': 'Toyz/Ball.toy', **toy}]})
            (bundle/'manifest.json').write_bytes(runtime.canonical(manifest))
            names = runtime.native_inventory(source)
            self.assertLessEqual({'native-application/'+room['file'], 'native-application/'+toy['file']}, names)
            (bundle/toy['file']).write_bytes(b'toy bytes?')
            with self.assertRaisesRegex(ValueError, 'integrity'): runtime.native_inventory(source)
            (bundle/toy['file']).write_bytes(b'toy bytes!'); manifest['bytes']['size'] = 21
            (bundle/'manifest.json').write_bytes(runtime.canonical(manifest))
            with self.assertRaisesRegex(ValueError, 'size mismatch'): runtime.native_inventory(source)

    def test_corruption_extra_files_and_traversal_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source); exported=self.export(source,root/'out')
            (exported.root/'private.pet').write_bytes(b'not permitted')
            with self.assertRaisesRegex(ValueError,'unlisted'):runtime.load_runtime_assets(exported.root)
            (exported.root/'private.pet').unlink()
            target=exported.help_packet; original=target.read_bytes();target.write_bytes(b'x'*len(original))
            with self.assertRaisesRegex(ValueError,'integrity'):runtime.load_runtime_assets(exported.root)
            target.write_bytes(original)
            descriptor=exported.manifest; descriptor['files'][0]['path']='../outside'
            (exported.root/runtime.DESCRIPTOR).write_bytes(runtime.canonical(descriptor))
            with self.assertRaisesRegex(ValueError,'path'):runtime.load_runtime_assets(exported.root)

    def test_unapproved_native_manifest_cannot_escape_or_copy_unknown_payload(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; manifest=self.fixture(source)
            manifest['entries'][0]['file']='../private.pet'
            (source/'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
            with self.assertRaisesRegex(ValueError,'descriptor'):self.export(source,root/'out')
            self.assertFalse((root/'out').exists())

    def test_complete_dictionary_keeps_licence_but_not_download_source(self):
        from petz.voice_engine import DICTIONARY_TABLE
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source)
            dictionary=source/'voice/dictionary';dictionary.mkdir(parents=True)
            (dictionary/DICTIONARY_TABLE).write_bytes(b'compressed fixture');(dictionary/'LICENSE').write_bytes(b'licence')
            (dictionary/'cmudict.dict').write_bytes(b'download source not served')
            exported=self.export(source,root/'out')
            self.assertEqual(exported.manifest['voice'],{'engines':[],'dictionary':True})
            self.assertTrue((exported.voice_root/'dictionary/LICENSE').is_file())
            self.assertFalse((exported.voice_root/'dictionary/cmudict.dict').exists())

    def test_symlink_rejected_if_platform_permits_creation(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp); source=root/'input'; self.fixture(source); exported=self.export(source,root/'out')
            original=exported.help_packet; original.unlink(); outside=root/'outside';outside.write_bytes(b'unsafe')
            try:original.symlink_to(outside)
            except OSError:self.skipTest('Host does not permit creating symlinks')
            with self.assertRaisesRegex(ValueError,'symlink'):runtime.load_runtime_assets(exported.root)

    def test_windows_reparse_attributes_rejected_without_symlink_privilege(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp)
            with patch.object(Path,'is_symlink',return_value=False), patch.object(Path,'is_junction',return_value=False,create=True), patch.object(Path,'lstat',return_value=SimpleNamespace(st_file_attributes=stat.FILE_ATTRIBUTE_REPARSE_POINT)):
                with self.assertRaisesRegex(ValueError,'symlink'):runtime.checked_path(root,'native-application/manifest.json')
            with patch.object(Path,'is_symlink',return_value=False), patch.object(Path,'is_junction',return_value=True,create=True):
                with self.assertRaisesRegex(ValueError,'symlink'):runtime.checked_path(root,'native-application/manifest.json')

    @unittest.skipUnless(os.name=='nt','Windows junction test')
    def test_real_windows_directory_junction_is_rejected_and_target_preserved(self):
        pwsh=Path('C:/Program Files/PowerShell/7/pwsh.exe')
        if not pwsh.is_file():self.skipTest('PowerShell 7 unavailable')
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/'input';self.fixture(source);exported=self.export(source,root/'out')
            target=root/'target';target.mkdir();marker=target/'keep.txt';marker.write_bytes(b'preserve me')
            link=exported.root/'unexpected-junction'
            result=subprocess.run([str(pwsh),'-NoProfile','-NonInteractive','-Command',"$ErrorActionPreference='Stop'; New-Item -ItemType Junction -Path $env:PETZ_TEST_JUNCTION -Target $env:PETZ_TEST_TARGET | Out-Null"],env={**os.environ,'PETZ_TEST_JUNCTION':str(link),'PETZ_TEST_TARGET':str(target)},capture_output=True,text=True,timeout=15,creationflags=subprocess.CREATE_NO_WINDOW)
            if result.returncode:self.skipTest('Host junction creation unavailable: '+result.stderr)
            try:
                self.assertTrue(runtime.is_link(link))
                with self.assertRaisesRegex(ValueError,'symlink|reparse'):runtime.load_runtime_assets(exported.root)
            finally:
                self.assertEqual(link.parent,exported.root)
                os.rmdir(link)  # Remove only the junction itself, never recurse into its target.
            self.assertEqual(marker.read_bytes(),b'preserve me')

    def test_bunny_notice_follows_embedded_packet_without_copying_wav_sources(self):
        with tempfile.TemporaryDirectory() as tmp:
            root=Path(tmp);source=root/'input';manifest=self.fixture(source)
            packet=runtime.canonical({'source':'port: CC0 rabbit recording (assets/source/bunny-sounds/LICENSE.md)'})
            digest=hashlib.sha256(packet).hexdigest();filename=digest+'.json'
            (source/'native-application'/filename).write_bytes(packet)
            manifest['entries']=[{'key':'breeds','file':filename,'size':len(packet),'sha256':digest}]
            (source/'native-application/manifest.json').write_bytes(runtime.canonical(manifest))
            folder=source/'source/bunny-sounds';folder.mkdir();(folder/'LICENSE.md').write_bytes(b'CC0 provenance');(folder/'original.wav').write_bytes(b'no raw source')
            exported=self.export(source,root/'out')
            self.assertEqual((exported.root/runtime.BUNNY_NOTICE).read_bytes(),b'CC0 provenance')
            self.assertFalse((exported.root/'source').exists())


if __name__=='__main__':unittest.main()
