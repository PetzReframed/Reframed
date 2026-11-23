"""Compare a production SPR frame and palette with original bytes and pixels.

The ordinary Salon workflow supplies the live Brush owner. Read-only observation
captures its selected frame; the real native pixel blitter renders that frame
into a separate diagnostic surface. Python independently decodes the original
SPR and checks every output pixel, including transparent runs. No live actor,
palette, RNG or gameplay state is changed.
"""
import argparse
import json
import os
import struct
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from server.petz.assets import PeFile
from server.petz.import_assets import load_project_assets
from server.shared.server import handler_for, PetzHTTPServer
from server.petz.ui_assets import decode_ui_sprite, sprite_png
from tests.petz.native_application_context import native
from tests.petz.check_browser_native_room_inventory import run as run_salon

ROOT = Path(__file__).parents[2]
GAME = Path(os.environ.get('PETZ_GAME_DIR', ''))
CAPTURE = """async R=>{
 const {createNativeTextureSpritePixels}=await import('/petz/native-texture-sprite-pixels.js');
 const w=R.owners.world,m=R.owners.manager;
 const a=m.actors.slice(0,m.actorCount).find(a=>a?.execution.field0?.module?.container==='Toyz/Wood Cat Brush.toy');
 const f=a.execution.field3c24,shared=f.field148,absolute=f.field112;
 const sprites=shared.field84.slice(0,shared.field88),s=sprites.find(s=>absolute>=s.field14&&absolute<s.field14+s.field1c),index=absolute-s.field14;
 const desc=s.field18.slice(index*24,index*24+24),d=new DataView(desc.buffer,desc.byteOffset,24),offset=d.getUint32(12,true),size=new DataView(s.field8.buffer,s.field8.byteOffset+offset,4).getUint32(0,true);
 const width=d.getUint16(10,true),height=d.getUint16(8,true),stride=(width+2)*3,pixels=new Uint8Array(stride*(height+2));
 for(let i=0;i<pixels.length;i+=3)pixels.set([23,17,13],i);
 const surface={},views={lock:p=>{if(p!==surface)throw Error('diagnostic surface identity');return pixels;},stride:()=>stride,origin:(_p,out)=>Object.assign(out,{field0:0,field4:0}),rectangle:(_p,out)=>Object.assign(out,{field0:0,field4:0,field8:width+2,fieldc:height+2}),bitDepth:()=>24,unlock:p=>{if(p!==surface)throw Error('diagnostic surface identity');},palette:()=>w.getNativeBitmapDibPalette()};
 const rendered=createNativeTextureSpritePixels(w,views).blit(s,index,surface,{field0:1,field4:1,field8:width+1,fieldc:height+1},null),rgb=[];
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){const at=(height-y)*stride+(x+1)*3;rgb.push(pixels[at+2],pixels[at+1],pixels[at]);}
 return{tick:R.snapshot().tick,frame:absolute,index,width,height,group:String.fromCharCode(...s.field10.subarray(0,s.field10.indexOf(0))),descriptor:[...desc],encoded:[...s.field8.slice(offset,offset+size)],palette:[...w.getNativeBitmapDibPalette()],systemColors:Array.from({length:20},(_,i)=>w.getSysColor(i)),rendered,rgb,
  paletteIsGlobal:w.getNativeBitmapDibPalette()===w.global662cd8,lookupIsGlobal:w.getNativeBitmapPaletteLookup()===w.global66560c,colorMapIsGlobal:w.getNativeBitmapColorMap()===w.global663388,lookupLength:w.getNativeBitmapPaletteLookup().length};
}"""


def source_frame(spr, name, index):
    count = struct.unpack_from('<I', spr)[0]; base = 4 + count * 4
    for offset in struct.unpack_from(f'<{count}I', spr, 4):
        sequence = spr[base + offset:]; length = sequence[0]
        if sequence[1:1 + length].decode('ascii') != name: continue
        count = struct.unpack_from('<I', sequence, length + 6)[0]
        start = length + 10 + index * 24; descriptor = sequence[start:start + 24]
        start = length + 10 + count * 24 + 4 + struct.unpack_from('<I', descriptor, 12)[0]
        size = struct.unpack_from('<I', sequence, start)[0]
        return descriptor, sequence[start:start + size]
    raise AssertionError(name)


def inspect_palette(page, _state, runtime):
    captured = native(page, CAPTURE)
    (ROOT / f'local/sprite-palette-{runtime}.json').write_text(json.dumps(captured))
    spr = PeFile(GAME / 'Resource/Toyz/Wood Cat Brush.toy').get('SPR', 'BRUS_C1')
    descriptor, encoded = source_frame(spr, captured['group'], captured['index'])
    assert bytes(captured['descriptor']) == descriptor
    assert bytes(captured['encoded']) == encoded
    assert captured['paletteIsGlobal'] and captured['lookupIsGlobal'] and captured['colorMapIsGlobal'], captured
    assert captured['lookupLength'] == 4096 and captured['rendered'], captured
    # Original450320: truecolor keeps the EXE palette except these system colors.
    palette = bytearray(PeFile(GAME / 'Petz 5.exe').get('BMP', 'PALETTE')[54:1078])
    def color(index, value): palette[index*4:index*4+3] = bytes([(value >> 16) & 255, (value >> 8) & 255, value & 255])
    color(0, 0); color(255, 0xffffff)
    for index, value in zip([8,9,229,230,231,232,233,234,235,236,237,238,239,240,241,242,243,246,247,255], captured['systemColors']): color(index, value)
    color(243, captured['systemColors'][13]); color(231, captured['systemColors'][4])
    assert bytes(captured['palette']) == palette, 'live Application palette must match original450320'
    frame = decode_ui_sprite(spr)[captured['group']][captured['index']]
    expected = bytearray()
    for index in frame['indices']:
        expected.extend([13,17,23] if index is None else palette[index*4:index*4+3][::-1])
    assert bytes(captured['rgb']) == expected, 'original SPR + Application palette must match every native blit pixel'
    image = ROOT / f'local/sprite-palette-{runtime}.png'
    image.write_bytes(sprite_png(frame, ['#'+palette[i*4:i*4+3][::-1].hex() for i in range(256)]))
    print(json.dumps({'stage':'original-sprite-palette-accepted','runtime':runtime,'group':captured['group'],'index':captured['index'],'pixels':frame['width']*frame['height'],'encodedBytes':len(encoded),'image':str(image),'paletteIsGlobal':True,'lookupIsGlobal':True,'colorMapIsGlobal':True}), flush=True)


def main():
    if not os.environ.get('PETZ_GAME_DIR'):
        raise SystemExit('Set PETZ_GAME_DIR to the original Petz 5 folder.')
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--runtime', choices=['worker','main'], default='worker'); args = parser.parse_args()
    base = handler_for(load_project_assets(), runtime_config={'hidden':[],'disabled':[],'skipPregame':True})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1',0),Handler)
    threading.Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch(channel='msedge',headless=True)
            try: run_salon(browser,f'http://127.0.0.1:{server.server_port}',args.runtime,inspect=lambda page,state:inspect_palette(page,state,args.runtime))
            finally: browser.close()
    finally: server.shutdown(); server.server_close()


if __name__ == '__main__': main()
