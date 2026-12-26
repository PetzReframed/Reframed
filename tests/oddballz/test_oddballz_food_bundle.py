"""Opt-in food export: real packaging logic, tiny in-memory inputs, no original assets."""
import base64
from contextlib import ExitStack, redirect_stderr, redirect_stdout
from hashlib import sha256
import json
import io
from pathlib import Path
import struct
import unittest
from unittest.mock import patch

from tools.oddballz.assets.bundle import bundle
from tools.oddballz.assets.__main__ import main
from tools.oddballz.assets.tree import TreeError
from tools.petz.assets.kinds.state_names import encode
from server.oddballz.win16 import dialog_bytes, strings_bytes


class FoodBundleTests(unittest.TestCase):
    def fixture(self, *, transforms=False):
        tree, out = Path('food-fixture-tree'), Path('food-fixture-output')
        contents, modules, written = {}, {}, {}

        # A 1×1 monochrome Windows cursor with a black pixel and an opaque mask.
        bitmap = (struct.pack('<IiiHHIIiiII', 40, 1, 2, 1, 1, 0, 0, 0, 0, 2, 0)
                  + bytes.fromhex('00000000 ffffff00 00000000 00000000'))
        contents[tree / 'program/cursors/1000.cur'] = (
            struct.pack('<HHH', 0, 2, 1) + struct.pack('<BBBBHHII', 1, 1, 2, 0, 0, 0, len(bitmap), 22) + bitmap)

        def add(folder, file, data, kind, name, original=None, **extra):
            raw = data if original is None else original
            row = dict(file=file, type=kind, name=name, size=len(raw), padded=(len(raw)+511)//512*512,
                       sha256=sha256(raw).hexdigest(), **extra)
            modules.setdefault(folder, []).append(row)
            contents[tree / folder / file] = data
            return row

        index = {'files': [], 'creatures': [dict(code='WA', name='Walret', egg='eggs/WA', origin='retail', tray=1, slot=1)]}
        index['modules'] = [{'tree': 'eggs/WA/odd', 'install': 'EGGZ/WA/WA.ODD'}]
        for n in range(1, 5):
            path = f'songs/JB_TUNE{n}.WAV'
            data = f'installed song {n}'.encode()
            contents[tree / path] = data
            index['files'].append(dict(tree=path, install=path, source=dict(archive='ODDBALLZ.Z', path=path),
                                       size=len(data), sha256=sha256(data).hexdigest()))
        for stem in ('JB_POP1', 'JB_RSET1', 'POP1'):
            add('sounds/retail', f'sounds/{stem}.wav', stem.encode(), 'WAV', stem)
        add('common/base', 'text/PAL.out', b'palette', 'TXT', 'PAL')
        add('common/base', 'lnz/MASTER.lnz', b'master', 'LNZ', 'MASTER')
        add('common/base', 'animations/ODD.bhd', bytes(1430), 'BHD', 'ODD')
        add('common/base', 'filmstrips/RBUL.flh', b'bullet table', 'FLH', 'RBUL')
        add('common/base', 'filmstrips/RBUL.jxl', b'bullet pixels', 'FLM', 'RBUL',
            picture={'size': 13, 'sha256': sha256(b'bullet pixels').hexdigest()})
        add('common/base', 'filmstrips/QURK.flh', b'quark table', 'FLH', 'QURK')
        add('common/base', 'filmstrips/QURK.jxl', b'quark pixels', 'FLM', 'QURK',
            picture={'size': 12, 'sha256': sha256(b'quark pixels').hexdigest()})
        add('eggs/WA/odd', 'filmstrips/WA.flh', b'table', 'FLH', 'WA')
        add('eggs/WA/odd', 'filmstrips/WA.jxl', b'sheet', 'FLM', 'WA', picture={'size': 5, 'sha256': sha256(b'sheet').hexdigest()})
        add('eggs/WA/odd', 'lnz/WA.lnz', b'[Texture List]\n\\art\\textures\\HAIR10.bmp 1\n\n', 'LNZ', 'WA')
        add('eggs/WA/odd', 'scripts/WA.scp', b'script', 'SCP', 'WA')
        add('eggs/WA/odd', 'text/WA.stb', b'[ODDBALLZ]\r\nstring0=Walret\r\n', 'STB', 'WA')
        sound_rows = (b'Sounds root path=.\r\n'+b'one\r\n'*13+b'SOUNDS\\CAMOFLG1.WAV\r\n'+b'one\r\n'*10+b'SOUNDS\\DY_DROP2.WAV\r\n'
            + b'one\r\n'*151 + b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_EGGG1.WAV\r\n'*2
            + b'one\r\n'*2 + b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_EGOT1.WAV\r\n'*2
            + b'one\r\n'*32 + b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_LAFF1.WAV\r\n'*6
            + b'one\r\n'*24 + b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_ROAR1.WAV\r\n'*2 + b'one\r\n'*8 + b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_SING1.WAV\r\n'*9).splitlines()
        sound_rows.extend([b'one'] * (277 - len(sound_rows)))
        sound_rows[169:173] = [b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_EATG4.WAV'] * 4
        sound_rows[276] = b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_SWAL1.WAV'
        if transforms:
            sound_rows.extend([b'one'] * (297 - len(sound_rows)))
            sound_rows[18] = b'SOUNDS\\COW.WAV'
            sound_rows[296] = b'SOUNDS\\ZZ_XTR1.WAV'
        add('eggs/WA/odd', 'text/WA_SND.txt', b'\r\n'.join(sound_rows)+b'\r\n', 'TXT', 'WA_SND')
        for module, stems in [('sounds/base', ('EATG5','EATG6','EATG7','EATG8','SWAL2')),
                              ('sounds/retail', ('EATS7','EATS8','SWAL3','SWAL4')),
                              ('eggs/WA/odd', ('WA_EATG4','WA_SWAL1'))]:
            for stem in stems:
                add(module, f'sounds/{stem}.wav', stem.encode(), 'WAV', stem)
        add('sounds/retail', 'sounds/CAMOFLG1.wav', b'camouflage', 'WAV', 'CAMOFLG1')
        add('sounds/retail', 'sounds/DY_DROP2.wav', b'drop', 'WAV', 'DY_DROP2')
        add('eggs/WA/odx', 'sounds/WA_ROAR1.wav', b'walret roar', 'WAV', 'WA_ROAR1')
        add('eggs/WA/odd', 'sounds/COW.wav', b'walret cow', 'WAV', 'COW')
        add('eggs/WA/odd', 'sounds/WA_EGOT1.wav', b'walret hatch', 'WAV', 'WA_EGOT1')
        add('eggs/WA/odd', 'sounds/WA_EGGG1.wav', b'walret pickup', 'WAV', 'WA_EGGG1')
        add('eggs/WA/odd', 'sounds/WA_LAFF1.wav', b'walret tray', 'WAV', 'WA_LAFF1')
        add('eggs/WA/odd', 'sounds/WA_SING1.wav', b'walret note', 'WAV', 'WA_SING1')
        for stem, edition in [('THUD1', 'base'), ('STRETCH1', 'retail'), ('STRETCH2', 'retail'), ('GROW2', 'base'), ('MUTATE11', 'base'),
                              ('POP', 'retail'), ('POP1', 'retail'), ('POP2', 'base'), ('ZZ_XTR1', 'retail'), ('ZZ_XTR2', 'retail'), ('LO_TRIP1', 'retail'),
                              ('WHISTLE1', 'base'), ('WHISTLE2', 'retail'), ('PAW1', 'base'), ('PAW2', 'base'),
                              ('SLIDE2', 'retail'), ('SPLAT1', 'retail'), ('BONK', 'retail'), ('BONK8', 'retail'),
                              ('BOING', 'retail'), ('MUTATE13', 'retail')]:
            add('sounds/' + edition, f'sounds/{stem}.wav', stem.encode(), 'WAV', stem)
        for edition, names in [('base', ('EY_IDLE1', 'EY_IDLE2', 'EY_IDLE3', 'GR_IDL10', 'GR_IDL11', 'GR_IDL12')),
                               ('retail', ('EY_IDLE4', 'EY_IDLE5', 'EY_IDLE6', 'GR_IDLE1', 'GR_IDLE2',
                                           'GR_IDLE3', 'GR_IDLE4', 'GR_IDLE5', 'GR_IDLE6', 'GR_FEAR2'))]:
            for name in names:
                add('sounds/' + edition, f'sounds/{name}.wav', name.encode(), 'WAV', name)
        add('sounds/retail', 'sounds/FE_SPRA1.wav', b'fire', 'WAV', 'FE_SPRA1')
        for stem in ('DY_PICK1', 'DY_PUT1', 'SF_PICK1', 'SF_PICK2', 'SF_PUT1', 'SF_PUT2',
                     'BB_FDIN1', 'BB_FDOT1', 'BB_HIT1', 'BB_MOVE2', 'BB_ROLL4', 'BB_THUD2',
                     'MA_CRAK1', 'MA_FDOT1', 'MA_FDOT2', 'MA_HIT3', 'MA_NUET1', 'MA_ON1', 'MA_PICK1', 'MA_STUK1',
                     'MUTATE17', 'MUTATE3', 'MUTATE7', 'MUTATE5',
                     'WU_HOP1', 'WU_HOP2', 'WU_OFF1', 'WU_ON1', 'WU_POKE1', 'WU_SOFT2', 'WU_WIND1'):
            add('sounds/retail', f'sounds/{stem}.wav', stem.encode(), 'WAV', stem)
        add('sounds/base', 'sounds/EXPLODE1.wav', b'impact', 'WAV', 'EXPLODE1')
        for name in ('LS_OFF1', 'LS_ON1'):
            add('sounds/retail', f'sounds/{name}.wav', name.encode(), 'WAV', name)
        for stem in ('EC_BUTA1', 'SS_BUTA1', 'EC_BUTB1', 'SS_BUTB1', 'PULL1', 'PUT2', 'RG_EMPT1', 'RG_FIRE1', 'RG_HIT1', 'MUTATE18',
                     'MO_FDOT1', 'MO_HIGH1', 'MO_LOW1', 'MO_MDHT1', 'MO_MED1'):
            add('sounds/base', 'sounds/' + stem + '.wav', b'shelf', 'WAV', stem)
        for stem in ['HAIR10', 'ANT4', 'PURP']:
            raw = stem.encode()
            index['files'].append({'tree': f'textures/{stem}.jxl', 'install': f'art/textures/{stem}.BMP', 'picture': {'size': len(raw), 'sha256': sha256(raw).hexdigest()}})
            contents[tree / f'textures/{stem}.jxl'] = raw
        header = bytearray(3838)
        for offset, value in [(0,3830),(2,14),(4,11),(6,1),(8,2),(1428,2),(1430,1),(1432,2)]:
            struct.pack_into('<H', header, offset, value)
        add('common/base', 'animations/GRUB.bhd', bytes(header), 'BHD', 'GRUB')
        for stem in ('LOLP', 'SNOW'):
            add('common/retail', f'animations/{stem}.bhd', bytes(header), 'BHD', stem)
            add('common/retail', f'lnz/{stem}.lnz', b'lollipop model', 'LNZ', stem)
            add('common/retail', f'scripts/{stem}.scp', b'lollipop script', 'SCP', stem)
            for n in range(2):
                add('common/retail', f'animations/{stem}{n}.bdt', bytes([n]), 'BDT', f'{stem}{n}')
        for n, raw in enumerate([b'first animation', b'second']):
            add('common/base', f'animations/GRUB{n}.bdt', raw, 'BDT', f'GRUB{n}')
        add('common/base', 'scripts/GRUB.scp', b'grub script', 'SCP', 'GRUB')
        for name in ['GRUB1','GRUB2','GRUB3','EYE']:
            stem = 'ANT4' if name == 'EYE' else 'HAIR10'
            sound = 'ey_snd' if name == 'EYE' else 'gr_snd'
            raw = f'[Texture List]\n\\art\\textures\\{stem}.bmp 1\n\n[Sounds]\n\\ptzfiles\\grub\\{sound}.txt\n'.encode()
            add('common/base', f'lnz/{name}.lnz', raw, 'LNZ', name)
        for name in ['GR_SND','EY_SND']:
            add('common/base', f'text/{name}.txt', name.encode()+b'\r\n', 'TXT', name)
        add('common/base', 'text/ODDSND.txt', b'Sounds root path=Sounds\r\none\r\n\r\n', 'TXT', 'ODDSND')
        for stem in ('EC_OPEN1', 'EC_CLOS1', 'EC_SUCK1', 'EC_IRSO1', 'EC_IRSC1', 'EC_MAX1', 'EC_MIN1', 'EC_ROTA1', 'CAMERA'):
            add('sounds/base', f'sounds/{stem}.wav', stem.encode(), 'WAV', stem)
        for n in (1, 3, 4, 5):
            stem = f'GR_FEAR{n}'
            add('sounds/retail' if n in (1, 4) else 'sounds/base', f'sounds/{stem}.wav', stem.encode(), 'WAV', stem)
        states = {'names': [f'state{i}' for i in range(13)]}
        add('program', 'state names/2000.json', json.dumps(states).encode(), 'STBL', 2000, original=encode(states))
        behavior = {'names': ['€', *[f'behavior{i}' for i in range(1, 7)]]}
        add('program', 'state names/4000.json', json.dumps(behavior).encode(), 'STBL', 4000, original=encode(behavior))
        if transforms:
            for number in (2000, 56):
                dib = f'original DIB {number}'.encode()
                bmp = b'BM' + bytes(12) + dib
                add('program', f'bitmaps/{number}.jxl', bmp, 2, number, original=dib,
                    picture={'size': len(bmp), 'sha256': sha256(bmp).hexdigest()})
            for folder, stem, kinds in [('common/base', 'ODDBALLZ', ('INF','DEF')),
                                        ('common/base', 'HOW2CLCT', ('INF','DEF')),
                                        ('eggs/WA/odd', 'WA', ('TAG','INF','DEF')),
                                        ('common/base', 'JE', ('TAG','INF'))]:
                for kind in kinds:
                    data = {'WA': b'Walret\r\n1 1\r\n', 'JE': b'Jester\r\n1 5\r\n'}[stem] if kind == 'TAG' else (stem+kind).encode()
                    add(folder, f'text/{stem}.{kind.lower()}', data, kind, stem)
            add('common/base', 'lnz/JE.lnz', b'[Default Linez File]\r\n\\ptzfiles\\odd\\master.lnz\r\n\r\n'
                b'[Texture List]\r\n\\art\\textures\\HAIR10.bmp 1\r\n\\art\\textures\\BLUPURP.bmp 1\r\n\r\n', 'LNZ', 'JE')
            add('common/base', 'bitmaps/BLUPURP.jxl', b'blue', 'BMP', 'BLUPURP',
                picture={'size': 4, 'sha256': sha256(b'blue').hexdigest()})
            names = {str(i): rf'\ptzfiles\odd\FORM{i}.lnz' for i in range(9200, 9251)}
            names.update({'9200': r'\ptzfiles\odd\turkey.lnz', '9201': r'\ptzfiles\odd\pig.lnz',
                          '9210': r'\ptzfiles\odd\frog.lnz', '9224': r'\ptzfiles\odd\kangaroo.lnz', '9227': r'\ptzfiles\odd\cow.lnz'})
            for n in range(9, 15):
                names[str(9228 + n)] = rf'\ptzfiles\odd\future{n}.lnz'
            names.update({'1400': 'Oddballz was Created by', '1401': '    ', '1410': '     André Burgoyne'})
            names.update({'9300': 'Transformer', '9312': 'Flavorizer', '9401': 'Help', '9418': 'Funnel'})
            for block in [*range(88,96),441,442,444,445,447,582,583,588,589,*range(564, 571), *range(576, 580)]:
                data = strings_bytes([names.get(str((block-1)*16+i), '') for i in range(16)])
                add('program', 'strings.json', json.dumps(names).encode(), 6, block, original=data)['kind'] = 'strings'
            for folder, name, raw in [('eggs/WA/odd','COW',b'odd cow'),('eggs/WA/odx','COW',b'[Texture List]\n\\art\\textures\\HAIR10.bmp 1\n\n'),
                                      ('common/retail','PIG',b'retail pig'),('eggs/OTHER/odd','TURKEY',b'other turkey')]:
                add(folder, f'lnz/{name}.lnz', raw, 'LNZ', name)
            add('common/base', 'bitmaps/HAIR10.jxl', b'bitmap', 'BMP', 'HAIR10',
                picture={'size': 6, 'sha256': sha256(b'bitmap').hexdigest()})
        contents[tree / 'index.json'] = json.dumps(index).encode()
        for folder, entries in modules.items():
            contents[tree / folder / 'module.json'] = json.dumps({'entries': entries}).encode()
        return tree, out, contents, written, modules

    def export(self, fixture, *, cli_args=None, hatchable=('WA',), sounds=lambda waves: {},
               animations=lambda clips, balls: {}, **options):
        tree, out, contents, written, _ = fixture

        def write(path, data, **_kwargs):
            self.assertEqual(path.parent, out)
            written[path] = contents[path] = data.encode() if isinstance(data, str) else data
            return len(data)

        with ExitStack() as stack:
            for name, fn in {'is_file': lambda p:p in contents, 'read_bytes':lambda p:contents[p],
                'read_text':lambda p,**kw:contents[p].decode(kw.get('encoding','utf-8')),
                'write_bytes':write,'write_text':write,'mkdir':lambda p,**kw:None,
                'glob':lambda p,pattern:(f for f in contents if f.parent == p and f.match(pattern) and p != out)}.items():
                stack.enter_context(patch.object(Path,name,fn))
            for name, value in [('FILMSTRIPS',()),('HATCHABLE',hatchable)]:
                stack.enter_context(patch('tools.oddballz.assets.bundle.'+name,value))
            stack.enter_context(patch('tools.oddballz.assets.bundle.palettes',return_value={}))
            stack.enter_context(patch('tools.oddballz.assets.bundle.expand',side_effect=lambda r,t:r))
            stack.enter_context(patch('tools.oddballz.assets.bundle.package',side_effect=lambda r,d:b'packed:'+d))
            # No Node here: the sound and animation packages are the given stand-ins.
            stack.enter_context(patch('tools.oddballz.assets.bundle.format_packages',
                                      side_effect=lambda waves, clips=None, balls=(): (sounds(waves), animations(clips or {}, balls))))
            if cli_args is not None:
                with patch('sys.argv',['oddballz_assets','bundle','--tree',str(tree),'--out',str(out),*cli_args]), redirect_stdout(io.StringIO()) as said:
                    self.assertEqual(main(),0,said.getvalue())  # what the command printed (its "NOT DONE: ..." line)
                return json.loads(written[out/'manifest.json'])
            return bundle(tree,out,**options)

    def test_authored_order_dialog_exports_verified_win16_controls_only_with_the_retail_stage(self):
        fixture = self.fixture()
        tree, out, contents, written, _ = fixture
        key = 'startup/retail/order'
        folder = tree / 'startup/retail'
        path = 'dialogs/2005 How To Order.json'
        self.assertNotIn(key, self.export(fixture, include_food=True)['files'])

        control = dict(x=7, y=18, width=32, height=10, id=1,
                       style='0x50010001', text='Done', **{'class': 0x80})
        template = dict(caption='How To Order', x=-2, y=3, width=84, height=36, style='0x00000000',
                        menu='', controls=[control], **{'class': ''})
        # Build the Win16 bytes independently of the exporter. The module records
        # the binary template; the web bundle serves the editable JSON.
        native = (struct.pack('<IBhhhh', 0, 1, -2, 3, 84, 36) + b'\0\0How To Order\0'
                  + struct.pack('<hhhhHI', 7, 18, 32, 10, 1, 0x50010001) + b'\x80Done\0\0')
        source = dict(module='startup/retail', type=5, name=2005, path=path,
                      size=len(native), sha256=sha256(native).hexdigest())
        entry = {k: source[k] for k in ('type', 'name', 'size', 'sha256')}
        contents[folder / 'module.json'] = json.dumps({'entries': [dict(entry, file=path, kind='dialogs')]}).encode()
        payload = json.dumps(template, indent=2).encode()
        contents[folder / path] = payload
        self.assertNotIn(key, self.export(fixture)['files'])
        row = self.export(fixture, include_food=True)['files'][key]
        self.assertEqual(row['source'], source)
        self.assertEqual((row['size'], row['sha256']), (len(payload), sha256(payload).hexdigest()))
        self.assertEqual(written[out / row['file']], payload)

        # Same-length edit in just the child control must fail original-byte verification.
        contents[folder / path] = payload.replace(b'Done', b'Undo')
        written.clear()
        with self.assertRaisesRegex(TreeError, 'How To Order dialog differs'):
            self.export(fixture, include_food=True)
        self.assertEqual(written, {})

    def test_retail_hatching_recognizes_the_installed_starter_walret_without_its_retail_companion(self):
        fixture = self.fixture()
        tree, _, contents, _, modules = fixture
        def record(destination, path, resource_type, name, data, original=None, **extra):
            raw = data if original is None else original
            row = dict(file=path, type=resource_type, name=name, size=len(raw), padded=(len(raw)+511)//512*512,
                       sha256=sha256(raw).hexdigest(), **extra)
            modules.setdefault(destination, []).append(row)
            contents[tree / destination / 'module.json'] = json.dumps({'entries': modules[destination]}).encode()
            contents[tree / destination / path] = data
        record('eggs/WA/odd', 'text/WA.sdb', 'SDB', 'WA', b'starter rows')
        record('eggs/WA/odx', 'text/WA.rdb', 'RDB', 'WA', b'retail rows')
        dialog = dict(caption='Demo Egg Only', x=0, y=0, width=80, height=32,
                      style='0x00000000', menu='', **{'class': ''}, controls=[])
        record('program', 'dialogs/618 Demo Egg Only.json', 5, 618, json.dumps(dialog).encode(),
               dialog_bytes(dialog), kind='dialogs')
        full = self.export(fixture, include_food=True)
        self.assertNotIn('demoEggOnly', full['eggs'][0])
        del contents[tree / 'eggs/WA/odx/module.json']
        limited = self.export(fixture, include_food=True)
        self.assertIs(limited['eggs'][0]['demoEggOnly'], True)
        self.assertEqual(set(limited['hatchable'][0]['brainTables']), {'SDB'})
        self.assertEqual(limited['files']['program/dialogs/618']['source']['name'], 618)
        self.assertNotIn('cat-waves/WA/WA_ROAR1', limited['files'])
        index = json.loads(contents[tree / 'index.json'])
        index['modules'].append({'tree': 'eggs/WA/odx', 'install': 'EGGZ/WA/WA.ODX'})
        contents[tree / 'index.json'] = json.dumps(index).encode()
        with self.assertRaisesRegex(TreeError, 'Missing indexed egg module'):
            self.export(fixture, include_food=True)

    def test_bundle_command_can_prepare_food_owner_resources(self):
        ordinary = self.export(self.fixture(),cli_args=[])
        self.assertNotIn('foods',ordinary)
        self.assertNotIn('stageContents',ordinary)
        prepared = self.export(self.fixture(),cli_args=['--include-food'])
        self.assertEqual(prepared['cursors'], [1000])
        self.assertGreater(prepared['files']['cursors']['parts'][0]['size'], 0)
        self.assertEqual([row['type'] for row in prepared['foods']],[9,10,11,12,13])
        self.assertEqual(prepared['stageContents'],1)
        # The command writes the start's items in packets; the function does so when asked.
        self.assertEqual(set(ordinary['packets']), {'eggs/WA', 'start'})
        self.assertEqual(set(prepared['packets']), {'eggs/WA', 'start'})
        self.assertEqual(prepared['files']['cursors']['file'], prepared['files']['cursors']['sha256'] + '.bin')
        self.assertEqual(prepared,self.export(self.fixture(),include_food=True,packets=True))
        self.assertNotIn('packets',self.export(self.fixture(),include_food=True))

    def packet_parts(self, packet, data):
        """A packet's file read apart, by the layout alone (web/shared/browser-packet-form.js): the byte file with
        zeros where a package lies, and {offset: (length, kind, package)} of those places."""
        if 'bytes' not in packet:
            return data, {}
        self.assertEqual((data[:4], data[5:8]), (b'PZJF', bytes(3)))
        version = data[4]
        count, held = struct.unpack_from('<II', data, 8)
        places = [struct.unpack_from('<III', data, 16 + 12 * index) for index in range(count)]
        lengths = struct.unpack_from(f'<{held}I', data, 16 + 12 * count)
        at = 16 + 12 * count + 4 * held
        kinds = data[at:at + held] if version == 2 else bytes(held)
        at += held if version == 2 else 0
        self.assertEqual(version, 2 if any(kinds) else 1)
        literal = packet['bytes'] - sum(length for _, length, _ in places)
        rest, at, packages = data[at:at + literal], at + literal, []
        for length in lengths:
            packages.append(data[at:at + length])
            at += length
        self.assertEqual(at, len(data))
        whole, taken, found = bytearray(), 0, {}
        for offset, length, index in places:
            self.assertGreaterEqual(offset, len(whole))
            step = offset - len(whole)
            whole += rest[taken:taken + step]
            taken += step
            found[offset] = (length, kinds[index], packages[index])
            whole += bytes(length)
        whole += rest[taken:]
        self.assertEqual(len(whole), packet['bytes'])
        return bytes(whole), found

    def test_packets_hold_every_start_item_exactly_and_leave_the_others_whole(self):
        pop = sha256(b'JB_POP1').hexdigest()
        sounds = lambda waves: {pop: b'PZSF pop box package'}
        plain_fixture, packed_fixture = self.fixture(transforms=True), self.fixture(transforms=True)
        plain = self.export(plain_fixture, include_food=True, sounds=sounds)
        packed = self.export(packed_fixture, include_food=True, sounds=sounds, packets=True)
        plain_out, plain_written, out, written = plain_fixture[1], plain_fixture[3], packed_fixture[1], packed_fixture[3]
        self.assertEqual({key: value for key, value in packed.items() if key not in ('files', 'packets')},
                         {key: value for key, value in plain.items() if key != 'files'})
        self.assertEqual(set(packed['files']), set(plain['files']))
        self.assertEqual(set(packed['packets']), {'eggs/WA', 'start'})
        files, byte_files = packed['files'], {}
        for name, packet in packed['packets'].items():
            data = written[out / packet['file']]
            self.assertEqual((packet['file'], packet['size'], packet['sha256']),
                             (sha256(data).hexdigest() + '.bin', len(data), sha256(data).hexdigest()), name)
            byte_files[name] = self.packet_parts(packet, data)
        for name, keys in [('eggs/WA', ('eggs/WA.flh', 'eggs/WA.flm', 'creatures/WA/lnz', 'creatures/WA/scripts', 'cat-sounds/WA',
                                        'egg-tips/WA', 'cat-waves/WA/WA_ROAR1')),
                           ('start', ('palette', 'filmstrips/RBUL.flh', 'filmstrips/RBUL.flm', 'sounds/JB_POP1', 'songs/JB_TUNE1.WAV',
                                      'food/animations', 'food/header', 'food/lnz/EYE', 'lollipop/model', 'common/default_sounds',
                                      'creature/master', 'textures/HAIR10.bmp', 'tips/564', 'transforms/names/576')),
                           (None, ('creature/header', 'creature/animations', 'creature/lnz', 'creature/scripts', 'food/scripts',
                                   'cursors', 'egg-info/strings/582', 'about/strings/88'))]:
            for key in keys:
                self.assertEqual(files[key].get('packet'), name, key)
        for key, before in plain['files'].items():
            row, blob = files[key], plain_written[plain_out / before['file']]
            if 'packet' not in row:
                self.assertEqual(row, before, key)
                self.assertEqual(written[out / row['file']], blob, key)
                continue
            given = before.get('picture') or before.get('sound') or before
            self.assertEqual((row['size'], row['sha256']), (given['size'], given['sha256']), key)
            self.assertEqual({field: value for field, value in row.items() if field not in ('packet', 'offset', 'size', 'sha256')},
                             {field: value for field, value in before.items() if field not in ('file', 'size', 'sha256', 'sound')}, key)
            whole, places = byte_files[row['packet']]
            if given is before:  # travels as it is: the item's bytes lie in the byte file
                self.assertEqual(whole[row['offset']:row['offset'] + row['size']], blob, key)
            else:  # travels as a package: a place of the item's rebuilt size, holding the very package the item had
                self.assertEqual(places[row['offset']], (given['size'], 0 if 'picture' in before else 2, blob), key)
        self.assertEqual(byte_files['start'][1][files['sounds/JB_POP1']['offset']][1:], (2, b'PZSF pop box package'))
        self.assertEqual(files['eggs/WA.flm']['picture'], {field: files['eggs/WA.flm'][field] for field in ('size', 'sha256')})
        self.assertEqual(files['sounds/EC_BUTA1']['offset'], files['sounds/PULL1']['offset'])  # equal bytes, one place
        # Only the files the manifest names are written: no packed item also travels as a file of its own.
        named = {row['file'] for row in (*files.values(), *packed['packets'].values()) if 'file' in row}
        self.assertEqual({path.name for path in written}, named | {'manifest.json'})
        self.assertLess(len(named), len({row['file'] for row in plain['files'].values()}) // 2)

    def test_animation_packages_pack_shared_animations_as_a_form_and_start_and_egg_clips_in_packets(self):
        from server.petz.runtime_assets import oddballz_manifest_records
        fixture = self.fixture()
        tree, out, contents, written, modules = fixture

        def put_entry(folder, file, data, kind, name, **extra):
            row = dict(file=file, type=kind, name=name, size=len(data), padded=(len(data) + 511) // 512 * 512,
                       sha256=sha256(data).hexdigest(), **extra)
            modules[folder] = [r for r in modules.get(folder, ()) if r.get('file') != file] + [row]
            contents[tree / folder / file] = data

        def make_bhd(balls, count):
            header = bytearray(3830 + 4 * count)
            for offset, value in ((0, 3830), (2, 14), (4, 11), (6, balls), (8, count), (1428, count)):
                struct.pack_into('<H', header, offset, value)
            for n in range(count):
                struct.pack_into('<H', header, 1430 + 2 * n, n + 1)
            return bytes(header)

        put_entry('common/base', 'animations/ODD.bhd', make_bhd(67, 340), 'BHD', 'ODD')
        put_entry('common/base', 'animations/ODD0.bdt', b'odd clip 0', 'BDT', 'ODD0')
        for n in range(1, 340):
            put_entry('common/base', f'animations/ODD{n}.bdt', b'odd clip shared', 'BDT', f'ODD{n}')
        put_entry('common/base', 'animations/GRUB.bhd', make_bhd(16, 2), 'BHD', 'GRUB')
        put_entry('common/retail', 'animations/LOLP.bhd', make_bhd(9, 2), 'BHD', 'LOLP')
        put_entry('common/retail', 'animations/SNOW.bhd', make_bhd(14, 2), 'BHD', 'SNOW')
        put_entry('common/retail', 'animations/LOLP0.bdt', b'lolp clip 0', 'BDT', 'LOLP0')
        put_entry('common/retail', 'animations/SNOW1.bdt', b'snow clip 1', 'BDT', 'SNOW1')

        index = json.loads(contents[tree / 'index.json'])
        index['creatures'].append(dict(code='JE', name='Jester', egg='eggs/JESTER', origin='download', tray=1, slot=5))
        index['modules'].append({'tree': 'eggs/JESTER/odd', 'install': 'EGGZ/JESTER/JESTER.ODD'})
        contents[tree / 'index.json'] = json.dumps(index).encode()
        je_folder = 'eggs/JESTER/odd'
        put_entry(je_folder, 'filmstrips/JE.flh', b'je table', 'FLH', 'JE')
        put_entry(je_folder, 'filmstrips/JE.jxl', b'je sheet', 'FLM', 'JE',
                  picture={'size': 8, 'sha256': sha256(b'je sheet').hexdigest()})
        put_entry(je_folder, 'lnz/JE.lnz', b'[Texture List]\n\\art\\textures\\HAIR10.bmp 1\n\n', 'LNZ', 'JE')
        put_entry(je_folder, 'scripts/JE.scp', b'je script', 'SCP', 'JE')
        put_entry(je_folder, 'text/JE.stb', b'[ODDBALLZ]\r\nstring0=Jester\r\n', 'STB', 'JE')
        je_table = contents[tree / 'eggs/WA/odd/text/WA_SND.txt'].replace(b'\\WA\\', b'\\JE\\').replace(b'\\WA_', b'\\JE_')
        put_entry(je_folder, 'text/JE_SND.txt', je_table, 'TXT', 'JE_SND')
        for stem in ('JE_EGGG1', 'JE_EGOT1', 'JE_LAFF1', 'JE_ROAR1', 'JE_SING1', 'JE_EATG4', 'JE_SWAL1'):
            put_entry(je_folder, f'sounds/{stem}.wav', stem.encode(), 'WAV', stem)
        put_entry(je_folder, 'animations/ODD.bhd', make_bhd(67, 341), 'BHD', 'ODD')
        put_entry(je_folder, 'animations/ODD10.bdt', b'jester clip 10', 'BDT', 'ODD10')
        put_entry(je_folder, 'animations/ODD339.bdt', b'jester clip 339', 'BDT', 'ODD339')
        put_entry(je_folder, 'animations/ODD340.bdt', b'jester empty 340', 'BDT', 'ODD340')
        for folder, entries in modules.items():
            contents[tree / folder / 'module.json'] = json.dumps({'entries': entries}).encode()

        chosen = {b'odd clip 0', b'jester clip 10', b'jester clip 339', b'first animation', b'lolp clip 0', b'snow clip 1'}
        seen = []

        def stand_in(clips, balls):
            seen.append((set(clips.values()), list(balls)))
            return {digest: b'PZAN\x02\x00\x00\x00' + raw.ljust(48, b'.') for digest, raw in clips.items() if raw in chosen}

        manifest = self.export(fixture, include_food=True, packets=True, animations=stand_in)
        self.assertEqual(len(seen), 1)
        self.assertEqual(seen[0][1], [67, 16, 14, 9])
        self.assertTrue(chosen <= seen[0][0])

        # creature/animations stays a whole item, written as a PZJF v2 form with row['animations'] naming the raw set.
        anim_row = manifest['files']['creature/animations']
        raw_shared = b'odd clip 0' + b'odd clip shared' * 339
        self.assertNotIn('packet', anim_row)
        self.assertEqual(anim_row['animations'], {'size': len(raw_shared), 'sha256': sha256(raw_shared).hexdigest()})
        self.assertEqual(sum(part['size'] for part in anim_row['parts']), len(raw_shared))
        self.assertNotIn(out / (anim_row['animations']['sha256'] + '.bin'), written)
        whole_shared, places_shared = self.packet_parts({'bytes': anim_row['animations']['size']}, written[out / anim_row['file']])
        self.assertEqual(places_shared, {0: (len(b'odd clip 0'), 3, b'PZAN\x02\x00\x00\x00' + b'odd clip 0'.ljust(48, b'.'))})
        self.assertEqual(whole_shared[len(b'odd clip 0'):], b'odd clip shared' * 339)

        # Jester's packet packs ODD10 and ODD339 as kind 3 PZAN places and leaves unpacked ODD340 literal.
        whole_je, places_je = self.packet_parts(manifest['packets']['eggs/JE'], written[out / manifest['packets']['eggs/JE']['file']])
        for number, raw in ((10, b'jester clip 10'), (339, b'jester clip 339')):
            row = manifest['files'][f'creatures/JE/animations/{number}']
            self.assertEqual(row['packet'], 'eggs/JE')
            self.assertEqual(places_je[row['offset']], (len(raw), 3, b'PZAN\x02\x00\x00\x00' + raw.ljust(48, b'.')))
        row_340 = manifest['files']['creatures/JE/animations/340']
        self.assertEqual(whole_je[row_340['offset']:row_340['offset'] + row_340['size']], b'jester empty 340')

        # The start packet packs LOLP0, SNOW1 and the packed GRUB0 part inside food/animations as kind 3 PZAN places.
        whole_start, places_start = self.packet_parts(manifest['packets']['start'], written[out / manifest['packets']['start']['file']])
        for key, raw in (('lollipop/animation0', b'lolp clip 0'), ('snow/animation1', b'snow clip 1')):
            row = manifest['files'][key]
            self.assertEqual(places_start[row['offset']], (len(raw), 3, b'PZAN\x02\x00\x00\x00' + raw.ljust(48, b'.')))
        food_row = manifest['files']['food/animations']
        self.assertEqual(places_start[food_row['offset']],
                         (len(b'first animation'), 3, b'PZAN\x02\x00\x00\x00' + b'first animation'.ljust(48, b'.')))
        second_at = food_row['offset'] + len(b'first animation')
        self.assertEqual(whole_start[second_at:food_row['offset'] + food_row['size']], b'second')

        # runtime_assets validates every physical .bin blob without extra manifest rules.
        records = oddballz_manifest_records(manifest)
        self.assertEqual(records, {path.name: (len(data), path.stem) for path, data in written.items() if path.suffix == '.bin'})

    def test_help_exports_the_converted_disk_file_only_for_the_prepared_playpen(self):
        # The bundle's Help is the help file converted (server/oddballz/help.py, a stand-in here), each picture the
        # package of the tree's JPEG XL picture of it; the help file itself does not travel.
        path, item, jxl, bitmap = 'help/ODDZHELP.HLP', 'help/oddballz-help.json', b'jxl stream', b'BM help picture'
        fixture = self.fixture(transforms=True)
        tree, out, contents, written, _ = fixture
        data = b'private test help bytes'
        picture = dict(name='bm0', file='help/pictures/bm0.jxl', size=len(bitmap), sha256=sha256(bitmap).hexdigest(), picture={'recipe': 1})
        index = json.loads(contents[tree / 'index.json'])
        index['files'].append(dict(tree=path, install='ODDZHELP.HLP', source={'disk':'ODDZHELP.HLP'},
                                   size=len(data), sha256=sha256(data).hexdigest(), pictures=[picture]))
        contents[tree / 'index.json'] = json.dumps(index).encode()
        contents[tree / path] = data
        contents[tree / picture['file']] = jxl
        shown = {'name': 'bm0', 'width': 1, 'height': 1, 'mime': 'image/bmp'}
        converted = lambda hlp: {'format': 'petz-help-v1', 'source': {'hlp': {'name': 'ODDZHELP.HLP', 'size': len(hlp)}}, 'topics': [],
                                 'bitmaps': [{**shown, 'data': base64.b64encode(bitmap).decode()}]}
        with patch('tools.oddballz.assets.bundle.convert_oddballz_help', side_effect=converted):
            self.assertNotIn(item, self.export(fixture)['files'])
            files = self.export(fixture, include_food=True)['files']
            self.assertNotIn(path, files)
            self.assertEqual(files[item]['source'], {'disk':'ODDZHELP.HLP'})
            sent = json.loads(written[out / files[item]['file']])
            self.assertEqual(sent['bitmaps'], [{**shown, 'jxl': base64.b64encode(b'packed:' + jxl).decode()}])
            # A picture the tree does not hold stops the bundle and names the command that stores it.
            del contents[tree / picture['file']]
            with self.assertRaisesRegex(TreeError, 'tools.oddballz.assets pictures'):
                self.export(fixture, include_food=True)
            contents[tree / picture['file']] = jxl
            contents[tree / path] = data[::-1]
            with self.assertRaisesRegex(TreeError, 'original Oddballz Help file bytes'):
                self.export(fixture, include_food=True)

    def test_popup_help_exports_the_shared_egg_block_and_three_program_blocks_for_both_playpens(self):
        fixture = self.fixture(transforms=True)
        compact = self.export(fixture)['files']
        files = self.export(fixture, include_food=True)['files']
        for block in (582, 583, 588, 589):
            group = 'egg-info' if block == 582 else 'popup'
            row = files[f'{group}/strings/{block}']
            self.assertEqual(compact[f'{group}/strings/{block}']['resource'], row['resource'])
            self.assertEqual(compact[f'{group}/strings/{block}']['source'], row['source'])
            entry, = (e for e in fixture[4]['program'] if e['type'] == 6 and e['name'] == block)
            self.assertEqual(row['source'], dict(module='program', type=6, name=block, path='strings.json'))
            self.assertEqual(row['resource'], {'size': entry['size'], 'sha256': entry['sha256']})
        self.assertNotIn('popup/strings/582', files)

    def test_about_exports_original_program_string_blocks_only_for_the_prepared_playpen(self):
        fixture = self.fixture(transforms=True)
        self.assertFalse(any(k.startswith('about/') for k in self.export(fixture)['files']))
        files = self.export(fixture, include_food=True)['files']
        for block in range(88, 96):
            row = files[f'about/strings/{block}']
            self.assertEqual(row['source'], dict(module='program', type=6, name=block, path='strings.json'))
            entry, = (e for e in fixture[4]['program'] if e['type'] == 6 and e['name'] == block)
            self.assertEqual(row['resource'], {'sha256': entry['sha256'], 'size': entry['size']})

    def test_the_bundle_has_no_choice_of_eggs(self):
        # Every egg of the tree is in the served playpen: the option and the argument that installed one are gone.
        with self.assertRaises(SystemExit), redirect_stderr(io.StringIO()):
            self.export(self.fixture(), cli_args=['--include-food', '--install-egg', 'GZ'])
        with self.assertRaises(TypeError):
            self.export(self.fixture(), include_food=True, install_egg='GZ')
        for options in ({}, {'include_food': True}):
            self.assertNotIn('downloads', self.export(self.fixture(), **options))

    def test_egg_info_uses_retail_modules_and_uncollected_base_tags_only_on_request(self):
        f = self.fixture(transforms=True)
        self.assertNotIn('eggInfo', self.export(f))
        result = self.export(f, include_food=True)
        self.assertEqual(result['eggInfo'], 1)
        for number in (2000, 56):
            row = result['files'][f'egg-info/art/{number}']
            dib = f'original DIB {number}'.encode()
            self.assertEqual(row['source'], dict(module='program', type=2, name=number,
                             path=f'bitmaps/{number}.jxl', size=len(dib), sha256=sha256(dib).hexdigest()))
            self.assertEqual(f[3][f[1] / row['file']], b'packed:BM' + bytes(12) + dib)
        for key, module, kind, name in [
            ('entries/WA/tag','eggs/WA/odd','TAG','WA'), ('entries/WA/inf','eggs/WA/odd','INF','WA'),
            ('entries/WA/def','eggs/WA/odd','DEF','WA'), ('entries/JE/tag','common/base','TAG','JE'),
            ('entries/JE/inf','common/base','INF','JE'), ('common/HOW2CLCT/def','common/base','DEF','HOW2CLCT'),
            ('common/ODDBALLZ/inf','common/base','INF','ODDBALLZ')]:
            row = result['files']['egg-info/'+key]
            self.assertEqual(row['source'],dict(module=module,type=kind,name=name,path=f'text/{name}.{kind.lower()}'))
            self.assertEqual(row['resource'],dict(size=row['size'],sha256=row['sha256']))
        self.assertNotIn('egg-info/entries/JE/def',result['files'])
        for block in [441,442,444,445,447,582]:
            self.assertEqual(result['files'][f'egg-info/strings/{block}']['source']['name'],block)

    def test_advertised_egg_info_portrait_preserves_common_model_and_texture_identity(self):
        tree, out, contents, written, modules = fixture = self.fixture(transforms=True)
        result = self.export(fixture, include_food=True)
        prefix = 'egg-info/portraits/common/'
        files = result['files']
        self.assertEqual({k[len(prefix):] for k in files if k.startswith(prefix)},
                         {'JE/lnz', 'textures/HAIR10', 'textures/BLUPURP'})
        page = files[prefix + 'JE/lnz']
        path = 'lnz/JE.lnz'
        data = contents[tree / 'common/base' / path]
        entry, = (r for r in modules['common/base'] if r['file'] == path)
        self.assertEqual(page['source'], dict(module='common/base', type='LNZ', name='JE', path=path))
        self.assertEqual(page['resource'], dict(size=len(data), sha256=sha256(data).hexdigest()))
        self.assertEqual(written[out / page['file']], data.ljust(entry['padded'], b'\0'))
        for stem in ('HAIR10', 'BLUPURP'):
            bitmap = files[prefix + 'textures/' + stem]
            path = f'bitmaps/{stem}.jxl'
            self.assertEqual(bitmap['source'], dict(module='common/base', type='BMP', name=stem, path=path))
            self.assertEqual(written[out / bitmap['file']], b'packed:' + contents[tree / 'common/base' / path])
        self.assertNotIn('JE', {egg['code'] for egg in result['eggs']})

    def test_opt_in_food_catalog_preserves_sources_padding_parts_and_state_encoding(self):
        f = self.fixture(); tree,out,contents,written,modules = f
        m = self.export(f,include_food=True)
        self.assertEqual(m['paintPatterns'], ['ANT4', 'HAIR10', 'PURP'])
        self.assertIn('textures/PURP.bmp', m['files'])
        self.assertEqual([(r['type'],r['model'],r['sound']) for r in m['foods']],
                         [(9,'GRUB1','GR_SND'),(10,'GRUB2','GR_SND'),(11,'GRUB3','GR_SND'),(12,'EYE','EY_SND'),(13,'EYE','EY_SND')])
        files = m['files']; self.assertEqual(len([k for k in files if k.startswith('food/')]),11)
        self.assertEqual(written[out / files['filmstrips/RBUL.flh']['file']], b'bullet table')
        bullet = files['filmstrips/RBUL.flm']
        self.assertEqual(bullet['frames'], dict(size=13, sha256=sha256(b'bullet pixels').hexdigest()))
        self.assertEqual(written[out / bullet['file']], b'packed:bullet pixels')
        self.assertEqual(written[out / files['filmstrips/QURK.flh']['file']], b'quark table')
        quark = files['filmstrips/QURK.flm']
        self.assertEqual(quark['frames'], dict(size=12, sha256=sha256(b'quark pixels').hexdigest()))
        self.assertEqual(written[out / quark['file']], b'packed:quark pixels')
        for n in range(1, 5):
            path = f'songs/JB_TUNE{n}.WAV'
            self.assertEqual(files[path]['source'], dict(archive='ODDBALLZ.Z', path=path))
            self.assertEqual(written[out / files[path]['file']], contents[tree / path])
        for n in (1, 3, 4, 5):
            stem = f'GR_FEAR{n}'
            row = files[f'sounds/{stem}']
            self.assertEqual(row['source'], dict(module='sounds/retail' if n in (1, 4) else 'sounds/base',
                                                 path=f'sounds/{stem}.wav', type='WAV', name=stem))
            self.assertEqual(written[out/row['file']], stem.encode())
        self.assertEqual({k for k in files if k.startswith('textures/')},
                         {'textures/ANT4.bmp', 'textures/HAIR10.bmp', 'textures/PURP.bmp'})
        for key,folder,path in [('food/lnz/EYE','common/base','lnz/EYE.lnz'),('food/states','program','state names/2000.json'),
                               ('food/behavior_states','program','state names/4000.json')]:
            entry = next(r for r in modules[folder] if r['file']==path)
            raw = contents[tree/folder/path]
            if entry['type']=='STBL': raw=encode(json.loads(raw))
            row=files[key];self.assertEqual(written[out/row['file']],raw+bytes(entry['padded']-len(raw)))
            self.assertEqual(row['resource'],{'size':entry['size'],'sha256':entry['sha256']})
            self.assertEqual(row['source'],{'module':folder,'type':entry['type'],'name':entry['name'],'path':path})
        parts=files['food/animations']['parts']
        self.assertEqual([p['source']['name'] for p in parts],['GRUB0','GRUB1'])
        self.assertEqual(written[out/files['food/animations']['file']],b'first animationsecond')

    def test_compact_bundle_exports_the_installed_pop_box_songs_and_sounds(self):
        fixture = self.fixture()
        tree, out, contents, written, _ = fixture
        manifest = self.export(fixture)
        self.assertNotIn('stageContents', manifest)
        files = manifest['files']
        for n in range(1, 5):
            path = f'songs/JB_TUNE{n}.WAV'
            self.assertEqual(files[path]['source'], {'archive': 'ODDBALLZ.Z', 'path': path})
            self.assertEqual(written[out / files[path]['file']], contents[tree / path])
        for stem in ('JB_POP1', 'JB_RSET1'):
            row = files[f'sounds/{stem}']
            self.assertEqual(row['source']['module'], 'sounds/retail')
            self.assertEqual(written[out / row['file']], contents[tree / 'sounds/retail' / row['source']['path']])

    def test_compact_incubator_exports_its_refusal_wave_without_the_magnet_group(self):
        fixture = self.fixture()
        tree, out, contents, written, modules = fixture
        entries = [row for row in modules['sounds/retail'] if row['name'] != 'MA_ON1']
        contents[tree / 'sounds/retail/module.json'] = json.dumps({'entries': entries}).encode()
        files = self.export(fixture)['files']
        self.assertNotIn('sounds/MA_PICK1', files)
        row = files['sounds/MUTATE18']
        self.assertEqual(row['source'], dict(module='sounds/base', path='sounds/MUTATE18.wav', type='WAV', name='MUTATE18'))
        self.assertEqual(written[out / row['file']], contents[tree / 'sounds/base/sounds/MUTATE18.wav'])

    def test_compact_and_full_stages_export_shelf_cover_and_tray_control_waves(self):
        fixture = self.fixture()
        tree, out, contents, written, _ = fixture
        ordinary = self.export(fixture)
        modern = self.export(fixture, include_food=True)
        for name in ('CAMERA', 'EC_IRSO1', 'EC_IRSC1'):
            self.assertEqual(ordinary['files']['sounds/'+name], modern['files']['sounds/'+name])
        for name in ('EC_MAX1', 'EC_MIN1', 'EC_ROTA1', 'EC_BUTA1', 'SS_BUTA1', 'EC_BUTB1', 'SS_BUTB1'):
            key = f'sounds/{name}'
            row = modern['files'][key]
            self.assertEqual(ordinary['files'][key], row)
            path = key + '.wav'
            raw = contents[tree / 'sounds/base' / path]
            self.assertEqual(row['source'], dict(module='sounds/base', type='WAV', name=name, path=path))
            self.assertEqual(row['resource'], dict(size=len(raw), sha256=sha256(raw).hexdigest()))
            self.assertEqual(written[out / row['file']], raw)

    def test_stage_contents_exports_grub_jar_action_21_waves(self):
        fixture = self.fixture()
        _, out, _, written, _ = fixture
        ordinary = self.export(fixture)['files']
        modern = self.export(fixture, include_food=True)['files']
        for stem in ['EY_IDLE1', 'EY_IDLE2', 'EY_IDLE3', 'EY_IDLE4', 'EY_IDLE5', 'EY_IDLE6',
                     'GR_IDL10', 'GR_IDL11', 'GR_IDL12']:
            key = 'sounds/' + stem
            self.assertNotIn(key, ordinary)
            row = modern[key]
            module = 'sounds/retail' if stem in ('EY_IDLE4', 'EY_IDLE5', 'EY_IDLE6') else 'sounds/base'
            self.assertEqual(row['source'], dict(module=module, name=stem, type='WAV', path=key + '.wav'))
            raw = stem.encode()
            self.assertEqual(row['resource'], dict(size=len(raw), sha256=sha256(raw).hexdigest()))
            self.assertEqual(written[out / row['file']], raw)

    def test_stage_contents_exports_existing_eye_action_21_waves(self):
        fixture = self.fixture()
        _, out, _, written, _ = fixture
        files = self.export(fixture, include_food=True)['files']
        for stem in ['GR_IDLE1', 'GR_IDLE2', 'GR_IDLE3', 'GR_IDLE4', 'GR_IDLE5', 'GR_IDLE6', 'GR_FEAR2', 'EY_IDLE3']:
            row = files['sounds/' + stem]
            module = 'sounds/base' if stem == 'EY_IDLE3' else 'sounds/retail'
            self.assertEqual(row['source'], dict(module=module, name=stem, type='WAV', path='sounds/' + stem + '.wav'))
            self.assertEqual(written[out / row['file']], stem.encode())
        self.assertNotIn('sounds/EY_FEAR2', files)

    def test_a_packed_sound_replaces_its_wav_file_and_names_the_wav_it_rebuilds(self):
        fixture = self.fixture()
        tree, out, contents, written, _ = fixture
        plain = self.export(fixture, include_food=True)['files']
        self.assertFalse(any('sound' in row for row in plain.values()))
        packed, asked = (b'JB_POP1', b'installed song 2', b'walret hatch'), []

        def stand_in(waves):
            asked.append(dict(waves))
            return {digest: b'PZSF' + data[:3] for digest, data in waves.items() if data in packed}

        for path in [path for path in contents if path.parent == out]:
            del contents[path]
        written.clear()
        files = self.export(fixture, include_food=True, sounds=stand_in)['files']
        # Every WAV resource and Pop Box song is offered once, by the SHA-256 of its bytes; nothing else is.
        offered = {key for key, row in plain.items() if row.get('source', {}).get('type') == 'WAV' or key.startswith('songs/')}
        self.assertEqual(asked, [{plain[key]['sha256']: contents[tree / plain[key]['source']['module'] / plain[key]['source']['path']]
                                  if 'module' in plain[key]['source'] else contents[tree / key] for key in offered}])
        self.assertTrue({'sounds/JB_POP1', 'songs/JB_TUNE2.WAV', 'cat-waves/WA/WA_EGOT1', 'sounds/CAMOFLG1'} <= offered)
        changed = {key for key in files if files[key] != plain[key]}
        self.assertEqual(changed, {'sounds/JB_POP1', 'songs/JB_TUNE2.WAV', 'cat-waves/WA/WA_EGOT1'})
        for key in changed:
            row, before = files[key], plain[key]
            data = written[out / row['file']]
            self.assertEqual(data[:4], b'PZSF')
            self.assertEqual((row['size'], row['sha256'], row['file']), (len(data), sha256(data).hexdigest(), sha256(data).hexdigest() + '.bin'))
            self.assertEqual(row['sound'], {'size': before['size'], 'sha256': before['sha256']})
            self.assertEqual({k: v for k, v in row.items() if k not in ('file', 'size', 'sha256', 'sound')},
                             {k: v for k, v in before.items() if k not in ('file', 'size', 'sha256')})
            self.assertNotIn(out / before['file'], written)  # the WAV file is not shipped beside its package
        self.assertEqual(files['sounds/JB_POP1']['resource'], files['sounds/JB_POP1']['sound'])
        self.assertNotIn('resource', files['songs/JB_TUNE2.WAV'])
        self.assertNotIn('sound', files['sounds/CAMOFLG1'])
        self.assertEqual(written[out / files['sounds/CAMOFLG1']['file']], b'camouflage')

    def test_the_rest_of_a_listed_voice_is_one_item_an_egg_and_one_common_item(self):
        fixture = self.fixture()
        tree, out, contents, written, modules = fixture

        def wave(folder, stem, data, held=True):
            row = dict(file=f'sounds/{stem}.wav', type='WAV', name=stem, size=len(data), padded=(len(data)+511)//512*512,
                       sha256=sha256(data).hexdigest())
            modules.setdefault(folder, []).append(row)
            contents[tree / folder / 'module.json'] = json.dumps({'entries': modules[folder]}).encode()
            if held:
                contents[tree / folder / row['file']] = data
            return {'size': row['size'], 'sha256': row['sha256']}

        # Nine of the list's free rows (ids 0 to 8): an own sound, one that both of the egg's modules hold (in small
        # letters), one whose file the tree lacks, one no module has, a shared-library sound under the egg's folder,
        # one with no folder, one the bundle already has as sounds/BOING, the first again by another folder, and one
        # the bundle already has as the single item cat-waves/WA/COW.
        table = tree / 'eggs/WA/odd/text/WA_SND.txt'
        rows = contents[table].split(b'\r\n')
        self.assertEqual(rows[1:10], [b'one'] * 9)
        rows[1:10] = [b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_CURI1.WAV', b'ptzfiles\\odd\\wa\\sounds\\wa_huhh1.wav',
                      b'PTZFILES\\ODD\\WA\\SOUNDS\\WA_GONE1.WAV', b'PTZFILES\\ODD\\WA\\SOUNDS\\ZZ_NONE1.WAV',
                      b'PTZFILES\\ODD\\WA\\SOUNDS\\DOING.WAV', b'PIG1.WAV', b'SOUNDS\\BOING.WAV', b'SOUNDS\\WA_CURI1.WAV',
                      b'SOUNDS\\COW.WAV']
        contents[table] = b'\r\n'.join(rows)
        record = next(row for row in modules['eggs/WA/odd'] if row['file'] == 'text/WA_SND.txt')
        record.update(size=len(contents[table]), padded=(len(contents[table])+511)//512*512, sha256=sha256(contents[table]).hexdigest())
        curious = wave('eggs/WA/odd', 'WA_CURI1', b'walret curious')
        wave('eggs/WA/odd', 'WA_HUHH1', b'starter huh')
        huh = wave('eggs/WA/odx', 'WA_HUHH1', b'retail huh')
        wave('eggs/WA/odd', 'WA_GONE1', b'not in the tree', held=False)
        doing = wave('sounds/retail', 'DOING', b'doing')
        pig = wave('common/retail', 'PIG1', b'pig')
        asked = []

        def stand_in(waves):
            asked.append(dict(waves))
            return {digest: b'PZSF' + data[:3] for digest, data in waves.items() if data == b'walret curious'}

        files = self.export(fixture, include_food=True, sounds=stand_in)['files']

        def voice(key):
            row = files[key]
            data = written[out / row['file']]
            self.assertEqual((row['size'], row['sha256']), (len(data), sha256(data).hexdigest()))
            self.assertFalse({'sound', 'resource', 'source', 'parts'} & set(row))
            head = struct.unpack_from('<I', data)[0]
            return row['voice'], json.loads(data[4:4 + head])['waves'], data[4 + head:]

        self.assertEqual(voice('cat-waves/WA/voice'), (
            {'waves': 2, 'size': len(b'walret curious') + len(b'retail huh')},
            [dict(name='WA_CURI1', module='eggs/WA/odd', size=7, packed=True, wave=curious),
             dict(name='WA_HUHH1', module='eggs/WA/odx', size=10, packed=False, wave=huh)],
            b'PZSFwal' + b'retail huh'))
        self.assertEqual(voice('cat-waves/common'), (
            {'waves': 2, 'size': len(b'doing') + len(b'pig')},
            [dict(name='DOING', module='sounds/retail', size=5, packed=False, wave=doing),
             dict(name='PIG1', module='common/retail', size=3, packed=False, wave=pig)], b'doingpig'))
        # A voice's sounds are offered to the packer with the single items, and are written only inside the voice.
        self.assertTrue({curious['sha256'], huh['sha256'], doing['sha256'], pig['sha256']} <= set(asked[0]))
        self.assertEqual(len(asked), 1)
        for data in (b'walret curious', b'PZSFwal', b'retail huh', b'doing', b'pig'):
            self.assertNotIn(out / (sha256(data).hexdigest() + '.bin'), written)
        self.assertEqual({key for key in files if key.startswith('cat-waves/') and not key.startswith('cat-waves/WA/WA_')},
                         {'cat-waves/WA/COW', 'cat-waves/WA/voice', 'cat-waves/common'})
        # An egg that does not hatch from this bundle has no voice in it; the common voice is the same, so that
        # installing the egg changes no item of the bundle it is installed into.
        for path in [path for path in contents if path.parent == out]:
            del contents[path]
        unhatched = self.export(fixture, include_food=True, hatchable=(), sounds=stand_in)['files']
        self.assertNotIn('cat-waves/WA/voice', unhatched)
        self.assertEqual(unhatched['cat-waves/common'], files['cat-waves/common'])

    def test_default_export_does_not_request_food_resources(self):
        f=self.fixture();m=self.export(f)
        self.assertNotIn('foods',m);self.assertFalse(any(k.startswith('food/') for k in m['files']))
        self.assertIn('filmstrips/RBUL.flh', m['files'])
        self.assertIn('filmstrips/RBUL.flm', m['files'])
        for key in ('filmstrips/QURK.flh', 'filmstrips/QURK.flm', 'sounds/MO_MDHT1'):
            self.assertIn(key, m['files'])
        self.assertFalse(any(k.startswith('sounds/GR_FEAR') for k in m['files']))

    def test_compact_and_modern_stages_export_the_eggs_original_tip_table(self):
        fixture = self.fixture()
        tree, out, contents, written, _ = fixture
        compact = self.export(fixture)['files']['egg-tips/WA']
        row = self.export(fixture, include_food=True)['files']['egg-tips/WA']
        path = 'text/WA.stb'
        self.assertEqual(row['source'], dict(module='eggs/WA/odd', type='STB', name='WA', path=path))
        self.assertEqual(compact['source'], row['source'])
        self.assertEqual(written[out / row['file']], contents[tree / 'eggs/WA/odd' / path])
        contents[tree / 'eggs/WA/odd' / path] += b'!'
        with self.assertRaises(TreeError):
            self.export(fixture, include_food=True)

    def test_compact_and_full_bundles_export_robo_pogo_and_shared_hand_sounds(self):
        fixture = self.fixture()
        tree, out, contents, written, _ = fixture
        for include_food in (False, True):
            files = self.export(fixture, include_food=include_food)['files']
            for module, names in (('base', ('PULL1', 'PUT2')),
                                  ('base', ('RG_EMPT1', 'RG_FIRE1', 'RG_HIT1')),
                                  ('retail', ('FE_SPRA1',)),
                                  ('retail', ('POP',)),
                                  ('retail', ('LS_OFF1', 'LS_ON1')),
                                  ('base', ('EXPLODE1',)),
                                  ('base', ('POP2',)),
                                  ('retail', ('DY_DROP2', 'DY_PICK1', 'DY_PUT1')),
                                  ('retail', ('BB_FDIN1', 'BB_FDOT1', 'BB_HIT1', 'BB_MOVE2', 'BB_ROLL4', 'BB_THUD2')),
                                  ('base', ('MUTATE18',)),
                                  ('retail', ('MA_CRAK1', 'MA_FDOT1', 'MA_FDOT2', 'MA_HIT3', 'MA_NUET1', 'MA_ON1',
                                              'MA_PICK1', 'MA_STUK1', 'MUTATE17', 'MUTATE3', 'MUTATE7', 'MUTATE5')),
                                  ('retail', ('SF_PICK1', 'SF_PICK2', 'SF_PUT1', 'SF_PUT2')),
                                  ('retail', ('WU_HOP1', 'WU_HOP2', 'WU_OFF1', 'WU_ON1', 'WU_POKE1', 'WU_SOFT2', 'WU_WIND1'))):
                for name in names:
                    row = files[f'sounds/{name}']
                    path = f'sounds/{name}.wav'
                    self.assertEqual(row['source'], dict(module='sounds/'+module, path=path, type='WAV', name=name))
                    self.assertEqual(written[out / row['file']], contents[tree / 'sounds' / module / path])

    def test_modern_cat_sound_uses_each_hatchable_egg_table_and_shared_waves(self):
        fixture = self.fixture()
        ordinary = self.export(fixture)['files']
        modern = self.export(fixture, include_food=True)['files']
        for key, module, path, kind, name in (
                ('cat-sounds/WA', 'eggs/WA/odd', 'text/WA_SND.txt', 'TXT', 'WA_SND'),
                ('sounds/CAMOFLG1', 'sounds/retail', 'sounds/CAMOFLG1.wav', 'WAV', 'CAMOFLG1'),
                ('sounds/LO_TRIP1', 'sounds/retail', 'sounds/LO_TRIP1.wav', 'WAV', 'LO_TRIP1'),
                ('sounds/WHISTLE1', 'sounds/base', 'sounds/WHISTLE1.wav', 'WAV', 'WHISTLE1'),
                ('sounds/PAW1', 'sounds/base', 'sounds/PAW1.wav', 'WAV', 'PAW1'),
                ('sounds/PAW2', 'sounds/base', 'sounds/PAW2.wav', 'WAV', 'PAW2'),
                *((f'sounds/{stem}', 'sounds/retail', f'sounds/{stem}.wav', 'WAV', stem)
                  for stem in ('SLIDE2', 'SPLAT1', 'BONK', 'BONK8', 'BOING', 'MUTATE13')),
                ('sounds/WHISTLE2', 'sounds/retail', 'sounds/WHISTLE2.wav', 'WAV', 'WHISTLE2'),
                ('cat-waves/WA/COW', 'eggs/WA/odd', 'sounds/COW.wav', 'WAV', 'COW'),
                *((f'cat-waves/WA/{stem}', 'eggs/WA/odd', f'sounds/{stem}.wav', 'WAV', stem)
                  for stem in ('WA_EATG4', 'WA_SWAL1')),
                *((f'sounds/{stem}', 'sounds/'+edition, f'sounds/{stem}.wav', 'WAV', stem)
                  for edition, stems in [('base', ('EATG5','EATG6','EATG7','EATG8','SWAL2')),
                                         ('retail', ('EATS7','EATS8','SWAL3','SWAL4'))] for stem in stems),
                ('cat-waves/WA/WA_EGOT1', 'eggs/WA/odd', 'sounds/WA_EGOT1.wav', 'WAV', 'WA_EGOT1'),
                ('cat-waves/WA/WA_EGGG1', 'eggs/WA/odd', 'sounds/WA_EGGG1.wav', 'WAV', 'WA_EGGG1'),
                ('cat-waves/WA/WA_LAFF1', 'eggs/WA/odd', 'sounds/WA_LAFF1.wav', 'WAV', 'WA_LAFF1'),
                ('cat-waves/WA/WA_SING1', 'eggs/WA/odd', 'sounds/WA_SING1.wav', 'WAV', 'WA_SING1'),
                ('sounds/THUD1', 'sounds/base', 'sounds/THUD1.wav', 'WAV', 'THUD1'),
                ('sounds/GROW2', 'sounds/base', 'sounds/GROW2.wav', 'WAV', 'GROW2'),
                ('sounds/MUTATE11', 'sounds/base', 'sounds/MUTATE11.wav', 'WAV', 'MUTATE11'),
                ('sounds/ZZ_XTR1', 'sounds/retail', 'sounds/ZZ_XTR1.wav', 'WAV', 'ZZ_XTR1'),
                ('sounds/ZZ_XTR2', 'sounds/retail', 'sounds/ZZ_XTR2.wav', 'WAV', 'ZZ_XTR2'),
                ('sounds/STRETCH1', 'sounds/retail', 'sounds/STRETCH1.wav', 'WAV', 'STRETCH1'),
                ('sounds/STRETCH2', 'sounds/retail', 'sounds/STRETCH2.wav', 'WAV', 'STRETCH2')):
            self.assertNotIn(key, ordinary)
            self.assertEqual(modern[key]['source'], dict(module=module, path=path, type=kind, name=name))
            tree, out, contents, written, _ = fixture
            self.assertEqual(written[out / modern[key]['file']], contents[tree / module / path])

    def test_transform_catalog_authenticates_names_and_uses_current_egg_then_common_resources(self):
        f = self.fixture(transforms=True)
        ordinary = self.export(f)['files']
        modern = self.export(f, include_food=True)['files']
        compact_forms = {key: row for key, row in ordinary.items() if key.startswith('transforms/')}
        self.assertEqual(compact_forms, {key: row for key, row in modern.items() if key.startswith('transforms/')})
        self.assertEqual(ordinary['cat-sounds/WA'], modern['cat-sounds/WA'])
        _, out, _, written, _ = f
        for item, stem, module, expected in [('WA/voice','COW','eggs/WA/odd',b'walret cow'),
                                              ('common','ZZ_XTR1','sounds/retail',b'ZZ_XTR1')]:
            voice = written[out / ordinary['cat-waves/' + item]['file']]
            start = 4 + int.from_bytes(voice[:4], 'little')
            self.assertEqual(json.loads(voice[4:start])['waves'], [{
                'name': stem, 'module': module, 'size': len(expected), 'packed': False,
                'wave': {'size': len(expected), 'sha256': sha256(expected).hexdigest()}
            }])
            self.assertEqual(voice[start:], expected)
        for key, folder in [('names/576','program'), ('names/579','program'), ('WA/odx/COW','eggs/WA/odx'),
                            ('retail/PIG','common/retail'), ('textures/base/HAIR10','common/base')]:
            self.assertEqual(modern['transforms/' + key]['source']['module'], folder)
        self.assertNotIn('transforms/WA/odd/COW', modern)
        self.assertFalse(any(k.endswith('/TURKEY') for k in modern))
        tree, _, contents, _, _ = f
        values = json.loads(contents[tree / 'program/strings.json'])
        values['9227'] = values['9200']
        contents[tree / 'program/strings.json'] = json.dumps(values).encode()
        with self.assertRaisesRegex(TreeError, 'RT_STRING'):
            self.export(f, include_food=True)

    def test_food_default_sound_exports_exact_original_record_and_padding(self):
        f=self.fixture();tree,out,contents,written,modules=f
        row=self.export(f)['files']['common/default_sounds']
        with_food=self.export(f,include_food=True)
        self.assertEqual(with_food['files']['common/default_sounds'],row)
        self.assertNotIn('food/default_sounds',with_food['files'])
        entry=next(r for r in modules['common/base'] if r['name']=='ODDSND')
        raw=contents[tree/'common/base/text/ODDSND.txt']
        self.assertEqual(row['source'],{'module':'common/base','type':'TXT','name':'ODDSND','path':'text/ODDSND.txt'})
        self.assertEqual(row['resource'],{'size':len(raw),'sha256':sha256(raw).hexdigest()})
        self.assertEqual(written[out/row['file']],raw+bytes(entry['padded']-len(raw)))
        self.assertEqual(row['size'],512)

    def test_food_default_sound_rejects_missing_identity_and_changed_bytes_before_writes(self):
        for change in ['missing','type','name','bytes']:
            with self.subTest(change=change):
                f=self.fixture();tree,out,contents,written,modules=f
                rows=modules['common/base'];entry=next(r for r in rows if r['name']=='ODDSND')
                if change=='missing':rows.remove(entry)
                elif change=='type':entry['type']='LNZ'
                elif change=='name':entry['name']='GR_SND'
                else:contents[tree/'common/base/text/ODDSND.txt']+=b'changed'
                contents[tree/'common/base/module.json']=json.dumps({'entries':rows}).encode()
                with self.assertRaises(TreeError):self.export(f,include_food=True)
                self.assertEqual(written,{})

    def test_food_export_refuses_changed_input_hash_before_writing(self):
        f=self.fixture();tree,out,contents,written,_=f
        contents[tree/'common/base/lnz/EYE.lnz']+=b'changed'
        with self.assertRaisesRegex(TreeError,'not the file'):self.export(f,include_food=True)
        self.assertEqual(written,{})

    def test_food_export_refuses_wrong_resource_identity_and_state_json_changes(self):
        for change in ['type','state','behavior','behavior-identity','behavior-missing']:
            f=self.fixture();tree,out,contents,written,modules=f
            if change=='type':
                next(r for r in modules['common/base'] if r['file']=='scripts/GRUB.scp')['type']='TXT'
                contents[tree/'common/base/module.json']=json.dumps({'entries':modules['common/base']}).encode()
            elif change.startswith('behavior-'):
                entries=modules['program']
                entry=next(r for r in entries if r['name']==4000)
                if change=='behavior-identity': entry['name']=2000
                else: entries.remove(entry)
                contents[tree/'program/module.json']=json.dumps({'entries':entries}).encode()
            else:
                number=4000 if change=='behavior' else 2000
                contents[tree/f'program/state names/{number}.json']=b'{"names":["changed"]}'
            with self.assertRaises(TreeError):self.export(f,include_food=True)
            self.assertEqual(written,{})
