"""Real Canvas2D readback for the bounded browser surface adapter; no application startup."""
from pathlib import Path
import re
from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)

ROOT=Path(__file__).parents[2]
ORIGIN='http://127.0.0.1:49318'

def main():
 def route(request):
  path=request.request.url.removeprefix(ORIGIN).split('?',1)[0]
  if path=='/':request.fulfill(content_type='text/html',body='<canvas id="output" width="2" height="2"></canvas>')
  elif re.fullmatch(r'/(?:vendor|petz|shared)/[a-z0-9-]+\.js',path) and (ROOT/'web'/path[1:]).is_file():
   request.fulfill(content_type='text/javascript',body=(ROOT/'web'/path[1:]).read_text('utf-8'))
  else:request.fulfill(status=404,body='No test resource')
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='msedge',headless=True)
  page=browser.new_page();page.route(ORIGIN+'/**',route);page.goto(ORIGIN)
  result=page.evaluate("""async()=>{
   const {createBrowserSurfacePlatform}=await import('/petz/browser-surface-platform.js');
   const {createNativeRuntimeMemory}=await import('/shared/native-runtime-memory.js');
   const {createNativeSurfaceFill}=await import('/petz/native-surface-fill.js');
   const {createNativeSurfaceBlit}=await import('/petz/native-surface-blit.js');
   const {createNativeSurfaceCircle}=await import('/petz/native-surface-circle.js');
   const {createNativeScreenSurface}=await import('/petz/native-screen-surface.js');
   const {createNativeWorldRendererSurfaces}=await import('/petz/native-world-renderer-surfaces.js');
   const {createNativeHeapRecordViews}=await import('/petz/native-actor-storage.js');
   const m=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)}),a=createBrowserSurfacePlatform(m),alloc=n=>m.hostServices.allocateNativePetConstruction(n);
   const info=alloc(1064),d=new DataView(info.buffer),out=alloc(4),surface=alloc(0xac);
   d.setUint32(0,40,true);d.setInt32(4,2,true);d.setInt32(8,2,true);d.setUint16(12,1,true);d.setUint16(14,24,true);
   const h=a.hostServices.createDIBSection(null,info,0,out,null,0);m.writePointer(surface,0x9c,h);
   a.bitmapPixels(h).set([255,0,0,255,255,255,99,99,0,0,255,0,255,0,99,99]);
   const canvas=document.getElementById('output');a.present(surface,canvas);
   const rgb=[...canvas.getContext('2d').getImageData(0,0,2,2).data];
   a.hostServices.deleteObject(h);
   d.setInt32(8,-2,true);d.setUint16(14,8,true);d.setUint32(32,2,true);info.set([0,0,255,0,0,255,0,0],40);
   const indexed=a.hostServices.createDIBSection(null,info,0,out,null,0);m.writePointer(surface,0x9c,indexed);a.bitmapPixels(indexed).set([0,1,99,99,1,0,99,99]);
   a.present(surface,canvas.getContext('2d'));const palette=[...canvas.getContext('2d').getImageData(0,0,2,2).data];
   const world={...m.hostServices,...a.hostServices,global662cb0:info,global6626b8:a.createMemoryContext(),getShell:()=>({field298:24}),getNativeSurfaceFillStackBytes:n=>new Uint8Array(n)};
   createNativeSurfaceFill(world).fill(surface,{field0:0,field4:0,field8:1,fieldc:2},1);
   a.present(surface,canvas);const filled=[...canvas.getContext('2d').getImageData(0,0,2,2).data];
   d.setInt32(8,2,true);d.setUint16(14,24,true);const destination=alloc(0xac),destinationBitmap=a.hostServices.createDIBSection(null,info,0,out,null,0);m.writePointer(destination,0x9c,destinationBitmap);
   for(const s of [surface,destination]){const data=new DataView(s.buffer,s.byteOffset,s.length);data.setInt32(0x14,2,true);data.setInt32(0x18,2,true);}
   world.global6626b4=a.createMemoryContext();world.getNativeSurfaceBlitStackBytes=n=>new Uint8Array(n);
   createNativeSurfaceBlit(world).blit(surface,destination,{field0:0,field4:0,field8:2,fieldc:2},{field0:0,field4:0,field8:2,fieldc:2},0);
   a.present(destination,canvas);const copied=[...canvas.getContext('2d').getImageData(0,0,2,2).data];a.hostServices.deleteObject(indexed);a.hostServices.deleteObject(destinationBitmap);
   world.global6626b4=a.createDisplayContext();world.global663328=alloc(96);world.global663530=alloc(8385);world.global66561c=0;
   let randomCalls=0;world.nextRandom=()=>{randomCalls++;return 0;};world.getNativeFilledCircleStackBytes=n=>new Uint8Array(n);
   world.global663388=Uint8Array.from({length:256},(_,i)=>i);world.global662cd8=new Uint8Array(1024);world.global662cd8.set([7,11,23,0],8);
   const surfaces=createNativeWorldRendererSurfaces(world),circleSurface=surfaces.constructSurface(alloc(0xac));
   surfaces.initializeSurface(circleSurface,{field0:0,field4:0,field8:8,fieldc:8},24,0,1,1);
   const screen=createNativeScreenSurface(world);screen.constructGlobals(world.global663328);screen.initializeNativeScreenSurface464790(circleSurface);
   const pen=createNativeHeapRecordViews(m,alloc(96)).record(16,64);Object.assign(pen,{field1c:-1,field4:2,field20:2,field24:2,field28:6,field2c:6});
   if(!createNativeSurfaceCircle(world).draw(circleSurface,pen))throw new Error('Circle admission failed');
   canvas.width=8;canvas.height=8;a.present(circleSurface,canvas);const circle=[...canvas.getContext('2d').getImageData(0,0,8,8).data];
   const hwnd={};a.bindWindow(hwnd,canvas);world.global6626b0=a.hostServices.getDC(hwnd);
   world.global6626b4=a.hostServices.createCompatibleDC(world.global6626b0);
   const display=surfaces.constructSurface(alloc(0xac));display.flag4=1;display.field14=8;display.field18=8;
   canvas.getContext('2d').clearRect(0,0,8,8);
   createNativeSurfaceBlit(world).blit(circleSurface,display,{field0:0,field4:0,field8:8,fieldc:8},{field0:0,field4:0,field8:8,fieldc:8},0);
   const published=[...canvas.getContext('2d').getImageData(0,0,8,8).data];
   a.hostServices.deleteDC(world.global6626b4);a.hostServices.releaseDC(hwnd,world.global6626b0);a.unbindWindow(hwnd);
   a.hostServices.deleteObject(circleSurface.field9c);
   return {rgb,palette,filled,copied,circle,published,randomCalls,display:a.displayDiagnostics(),owned:a.diagnostics(),frames:m.stackDiagnostics().frames};
  }""")
  assert result['rgb']==[255,0,0,255,0,255,0,255,0,0,255,255,255,255,255,255],result
  assert result['palette']==[255,0,0,255,0,255,0,255,0,255,0,255,255,0,0,255],result
  assert result['filled']==[0,255,0,255,0,255,0,255,0,255,0,255,255,0,0,255],result
  assert result['copied']==result['filled'],result
  expected=[0,0,0,255]*64
  for y in range(2,5):
   for x in range(2,5):expected[(y*8+x)*4:(y*8+x)*4+4]=[23,11,7,255]
  assert result['circle']==expected,result
  assert result['published']==expected,result
  assert result['display']=={'windows':0,'leases':0},result
  assert result['randomCalls']==58695,result
  assert result['frames']==0,result
  assert result['owned']=={'ownedBitmaps':0,'ownedBytes':0},result
  browser.close();print('Browser surface: real Canvas2D 24-bit, indexed8-bit, native fill, blit, circle and display publication passed; pixel storage and display leases released.')
if __name__=='__main__':main()
