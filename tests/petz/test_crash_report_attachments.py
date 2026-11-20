"""Bounded optional attachment storage; never decodes PNG pixels or ZIP entries."""
import base64
import dataclasses
import io
import json
from pathlib import Path
import struct
import tempfile
import unittest
from unittest.mock import patch
import zipfile
import zlib

from server.shared.crash_reports import CrashReportConfig, CrashReportStore, ReportRejected, load_crash_report_config
from tests.petz.test_crash_report_security import server_fixture, exchange, headers


def png(width=1, height=1):
    def chunk(kind, data):
        return struct.pack('>I',len(data))+kind+data+struct.pack('>I',zlib.crc32(kind+data)&0xffffffff)
    return b'\x89PNG\r\n\x1a\n'+chunk(b'IHDR',struct.pack('>IIBBBBB',width,height,8,6,0,0,0))+chunk(b'IDAT',zlib.compress(b'\0\0\0\0\xff'))+chunk(b'IEND',b'')


def archive(name='manifest.json', data=b'{}'):
    output=io.BytesIO()
    with zipfile.ZipFile(output,'w',zipfile.ZIP_DEFLATED) as z:
        z.writestr(name,data)
    return output.getvalue()


def payload(**attachments):
    return {'code':'RF-1234ABCD','report':'Petz 5 Reframed error report\nCode: RF-1234ABCD\nError: test',
            'attachments':{key:base64.b64encode(value).decode() for key,value in attachments.items()}}


class AttachmentTests(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory();self.addCleanup(self.temp.cleanup)
        self.config=CrashReportConfig(enabled=True,directory=Path(self.temp.name)/'reports')
        self.store=CrashReportStore(self.config)

    def rejected(self, value, status=400, **config):
        with self.assertRaises(ReportRejected) as got:
            CrashReportStore(dataclasses.replace(self.config,**config)).save(value)
        self.assertEqual(got.exception.status,status)

    def test_bundle_exactbytes_atomic_visibility_and_attachment_sensitive_dedup(self):
        text=payload();first=self.store.save(text)
        submitted_zip=archive()
        value=payload(screenshot=png(),savedData=submitted_zip);receipt=self.store.save(value)
        self.assertNotEqual(first,receipt);self.assertEqual(receipt,self.store.save(value))
        bundle=self.config.directory/receipt
        self.assertEqual({p.suffix for p in bundle.iterdir()},{'.log','.png','.zip'})
        self.assertEqual((bundle/(receipt+'.png')).read_bytes(),png())
        self.assertEqual((bundle/(receipt+'.zip')).read_bytes(),submitted_zip)
        self.assertTrue((self.config.directory/(first+'.log')).is_file())
        self.assertFalse(list(self.config.directory.glob('.pending-*')))

    def test_disabled_unknown_encoding_and_raw_limits(self):
        self.rejected(payload(screenshot=png()),screenshot_enabled=False)
        self.rejected(payload(savedData=archive()),saved_data_enabled=False)
        self.rejected({**payload(),'attachments':{'filename':'evil'}})
        self.rejected({**payload(),'attachments':{'screenshot':'data:image/png;base64,AA=='}})
        self.rejected({**payload(),'attachments':{'screenshot':123}})
        self.rejected(payload(screenshot=png()),413,max_screenshot_bytes=16)
        self.rejected(payload(savedData=archive()),413,max_saved_data_bytes=16)
        self.assertFalse(self.config.directory.exists())

    def test_png_metadata_bounds_and_checksums(self):
        for image in [b'bad',png(8193,1),png(8192,8192),png()[:-1],png()+b'trailing',png()[:33]+b'bad']:
            with self.subTest(image=image[:20]):self.rejected(payload(screenshot=image))

    def test_zip_directory_expansion_paths_and_local_bounds_without_inflation(self):
        self.rejected(payload(savedData=archive('../outside')))
        value=bytearray(archive());at=value.index(b'PK\x01\x02');struct.pack_into('<I',value,at+24,67108865)
        self.rejected(payload(savedData=bytes(value)))
        value=bytearray(archive());at=value.index(b'PK\x01\x02');struct.pack_into('<I',value,at+42,999999)
        self.rejected(payload(savedData=bytes(value)))
        value=bytearray(archive());at=value.index(b'PK\x05\x06');struct.pack_into('<H',value,at+10,2049)
        self.rejected(payload(savedData=bytes(value)))
        valid=archive()
        with patch('zipfile.ZipFile.open',side_effect=AssertionError('must never inflate')):
            self.store.save(payload(savedData=valid))

    def test_all_file_and_byte_quota_counts_and_reopen(self):
        value=payload(screenshot=png(),savedData=archive())
        self.rejected(value,507,max_files=2)
        receipt=self.store.save(value)
        total=sum(p.stat().st_size for p in (self.config.directory/receipt).iterdir())
        self.rejected(payload(screenshot=png(2,1)),507,max_total_bytes=total)
        self.rejected(payload(screenshot=png(2,1)),507,max_files=4)

    def test_partial_write_cleanup_and_collision_never_overwrite(self):
        original=CrashReportStore._write;calls=[]
        def write(destination,data):
            calls.append(destination)
            if len(calls)==2:raise OSError('attachment write failed')
            return original(destination,data)
        with patch.object(CrashReportStore,'_write',side_effect=write):
            with self.assertLogs('petz','WARNING'),self.assertRaises(OSError):self.store.save(payload(screenshot=png(),savedData=archive()))
        self.assertEqual([p.name for p in self.config.directory.iterdir()],['.reports.lock'])
        with patch('server.shared.crash_reports.secrets.token_hex',return_value='a'*24),patch('server.shared.crash_reports.datetime') as date:
            date.now.return_value.strftime.return_value='20261107T212154.000000Z'
            receipt=self.store.save(payload(screenshot=png()))
            with self.assertLogs('petz','WARNING'),self.assertRaises(FileExistsError):self.store.save(payload(screenshot=png(2,1)))
            self.assertEqual((self.config.directory/receipt/(receipt+'.png')).read_bytes(),png())

    def test_interrupted_staging_files_count_against_quota(self):
        directory=self.config.directory/('.pending-20261107T212154.000000Z-RF-1234ABCD-'+ 'a'*24+'-stale')
        directory.mkdir(parents=True);(directory/'partial.png').write_bytes(b'x'*100)
        self.rejected(payload(),507,max_total_bytes=100)

    def test_public_config_and_http_attachment_upload(self):
        with server_fixture() as (server,config):
            response=exchange(server,b'GET /api/runtime-config HTTP/1.0\r\n\r\n')
            public=json.loads(response.split(b'\r\n\r\n',1)[1])['crashReports']
            self.assertEqual(public['maxRequestBytes'],config.max_request_bytes)
            self.assertTrue(public['screenshotEnabled']);self.assertTrue(public['savedDataEnabled'])
            data=json.dumps(payload(screenshot=png(),savedData=archive())).encode()
            response=exchange(server,headers(server,length=len(data))+data)
            self.assertIn(b' 201 ',response.split(b'\r\n')[0])
            receipt=json.loads(response.split(b'\r\n\r\n',1)[1])['id']
            self.assertEqual(len(list((config.directory/receipt).iterdir())),3)

    def test_attachment_env_limits(self):
        path=Path(self.temp.name)/'missing.env'
        config=load_crash_report_config(path,{'PETZ_CRASH_REPORTS_ENABLED':'true','PETZ_CRASH_SCREENSHOT_ENABLED':'false','PETZ_CRASH_SAVED_DATA_MAX_BYTES':'4096'})
        self.assertFalse(config.screenshot_enabled);self.assertEqual(config.max_saved_data_bytes,4096)
        for key,value in [('PETZ_CRASH_SCREENSHOT_ENABLED','maybe'),('PETZ_CRASH_SCREENSHOT_MAX_BYTES','999999999'),('PETZ_CRASH_SAVED_DATA_MAX_BYTES','0')]:
            with self.assertRaises(ValueError):load_crash_report_config(path,{key:value})


if __name__=='__main__':unittest.main()
