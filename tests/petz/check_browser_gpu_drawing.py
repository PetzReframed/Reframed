"""General Options > Use GPU drawing (port option) with the software renderer only.

Every browser here is headless with --disable-gpu plus Chromium's software WebGL (SwiftShader); the check
never offers the hardware GPU. Step 1 is a context probe on about:blank: the WebGL2 renderer string and the
browser's GPU feature status must name the software renderer, otherwise the check stops before drawing
anything. Own server on a free port (PETZ_SKIP_PREGAME, PETZ_FPS 60).

Backends (a page of the game's origin that does not run the game; web/petz/browser-frame-gpu.js and
browser-frame-motion.js as served):
- generated frames (tests/petz/browser-frame-gpu-fixture.js) and, in the worker runtime, frames recorded from
  the running game, phase by phase (1/3, 2/3 and 1, or 1/2 and 1): the WebGL context's pixels read back
  after each composition equal composeBrowserFrameMotion / composeBrowserFramePoses byte for byte, and a
  2D canvas presented by the GPU path equals one presented by the canvas path after every phase,
  including frames with fully transparent display pixels. Operation counts of both paths on those frames
  are written to the evidence.
- scaled output: both canvases under CSS scales as the phone zoom applies them, screenshot by screenshot.
- failures: no WebGL2 context, a WebGL error, a failed picture check, a throwing call, a frame beyond the
  context's limits, WEBGL_lose_context loss and restoration, dispose. Each must report its state and
  leave the phase to the canvas path.
- the product's GPU detection (web/petz/browser-gpu-detection.js) as this browser answers it: no GPU.
The game without a GPU (--runtime main or worker; it makes its own pet in the Adoption Center), with the
detection as it is: one probe, nothing left of it, no drawing state and no WebGL context; the check box in
General Options is unticked and disabled; frames are presented by the canvas path and the paused visible
canvas equals the game's backing canvas. A stored "on" changes none of that after a reload and stays stored.
The game with a GPU: only the detection's own context request is answered by a stand-in that reports a
hardware renderer (FAKE_GPU; no hardware is involved, the drawing still runs on the software WebGL). At
the first start, nothing stored: the check box is ticked, rateCounters().drawing reports the GPU backend
and nothing is written. Unticking it and Cancel returns to that state. The overlay names the backend,
compositions run and the backend's own comparisons with the canvas path pass; with the game paused the
visible canvas equals the game's backing canvas. The option is switched off and on again for further
compared compositions. Then the context is lost with WEBGL_lose_context: the overlay reports the fallback,
frames keep being presented and the paused visible canvas still equals the backing; the context is
restored and GPU drawing resumes. A WebGL error is then injected: permanent fallback, same picture. The
stored choice survives a reload; unticked, it stays off after another reload with no context created.
Screenshots and evidence.json are written to --out."""
import argparse, json, re, sys, threading, time, traceback
from pathlib import Path
ROOT = Path(__file__).resolve().parents[2]; sys.path.insert(0, str(ROOT))
from playwright.sync_api import sync_playwright, expect
from server.shared.server import handler_for, PetzHTTPServer
from server.petz.import_assets import load_project_assets
from tests.petz.check_browser_native_salon_towel import activated_start
from tests.petz.check_browser_native_photo_formats import adopt
from tests.petz.built_pets import names
from tests.petz.check_browser_native_options import open_general, control, DIALOG
from tests.petz.native_application_context import native, application_worker

ARGS = ['--disable-gpu', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
SOFTWARE = re.compile('swiftshader', re.I)
EXTENSION = DIALOG + ' [data-port-general-options]'
LABEL = 'Use GPU drawing'
KEY = 'petz-port.gpu-drawing'
PROBE = """()=>{const c=document.createElement('canvas');c.width=c.height=1;const gl=c.getContext('webgl2');if(!gl)return null;
 const info=gl.getExtension('WEBGL_debug_renderer_info'),out={renderer:String(gl.getParameter(info?info.UNMASKED_RENDERER_WEBGL:gl.RENDERER)),loseContext:!!gl.getExtension('WEBGL_lose_context')};
 gl.getExtension('WEBGL_lose_context')?.loseContext();return out;}"""
# Test-side taps, no product code: the WebGL2 contexts the page creates (while gpuInjectError is set, a new
# one reports a WebGL error from the start), the GPU detection's context requests (the only ones made with
# failIfMajorPerformanceCaveat), and (worker runtime) copies of the frames the worker sends while
# gpuRecording is positive. With FAKE_GPU before it, a detection request is answered by a stand-in that
# reports a hardware renderer and counts its release; no context is created for it.
HARDWARE = 'ANGLE (NVIDIA, NVIDIA RTX A5000 (0x000022B1) Direct3D11 vs_5_0 ps_5_0, D3D11)'
FAKE_GPU = 'window.gpuFakeRenderer=' + json.dumps(HARDWARE) + ';'
TAP = """(()=>{const get=HTMLCanvasElement.prototype.getContext;window.gpuTestContexts=[];window.gpuProbes=[];
 HTMLCanvasElement.prototype.getContext=function(kind,...rest){
  if(kind==='webgl2'&&rest[0]?.failIfMajorPerformanceCaveat){
   const probe={fake:!!window.gpuFakeRenderer,size:[this.width,this.height],context:null,released:0};window.gpuProbes.push(probe);
   if(probe.fake)return {RENDERER:0x1f01,getExtension:name=>name==='WEBGL_debug_renderer_info'?{UNMASKED_RENDERER_WEBGL:0x9246}:name==='WEBGL_lose_context'?{loseContext(){probe.released++;}}:null,getParameter:()=>window.gpuFakeRenderer,isContextLost:()=>false};
   return probe.context=get.call(this,kind,...rest);
  }
  const c=get.call(this,kind,...rest);if(kind==='webgl2'&&c&&!window.gpuTestContexts.includes(c)){window.gpuTestContexts.push(c);if(window.gpuInjectError)c.getError=()=>c.INVALID_OPERATION;}return c;};
 const NativeWorker=window.Worker;window.gpuRecorded=[];window.gpuRecording=0;
 window.Worker=class extends NativeWorker{constructor(...a){super(...a);this.addEventListener('message',e=>{const d=e.data;if(!window.gpuRecording||!d)return;
  if(d.k==='frame'&&d.m)window.gpuRecorded.push({frame:d.f,motion:structuredClone(d.m),poses:null});
  else if(d.k==='poses'){const p=structuredClone(d.p),r=window.gpuRecorded.find(r=>r.frame===p.frame);if(r)r.poses=p;else window.gpuRecorded.push({frame:p.frame,motion:null,poses:p});}
  if(window.gpuRecorded.length>=window.gpuRecording)window.gpuRecording=0;});}};})();"""
FIXTURE = (ROOT / 'tests' / 'petz' / 'browser-frame-gpu-fixture.js').read_text(encoding='utf-8').replace('export function', 'function')
# window.gpuCheck: both backends on the same frames. Evaluated through the debugger, so the page's content
# security policy (no eval) is not involved.
LIBRARY = "async()=>{" + FIXTURE + r"""
 const {createBrowserFrameGpu}=await import('/petz/browser-frame-gpu.js'),{composeBrowserFrameMotion,composeBrowserFramePoses}=await import('/petz/browser-frame-motion.js');
 const same=(a,b)=>{if(a.length!==b.length)return false;for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;return true;};
 const surface=(width,height)=>{const c=document.createElement('canvas');c.width=width;c.height=height;return c.getContext('2d',{willReadFrequently:true});};
 const create=options=>{const before=window.gpuTestContexts.length,gpu=createBrowserFrameGpu(window,options);return {gpu,gl:window.gpuTestContexts[before]??null};};
 // The composed rectangle as the context holds it (bottom-left corner, bottom row first), top row first.
 const glPixels=(gl,w,h)=>{const raw=new Uint8Array(w*h*4),out=new Uint8Array(w*h*4);gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,raw);for(let y=0;y<h;y++)out.set(raw.subarray((h-1-y)*w*4,(h-y)*w*4),y*w*4);return out;};
 const picture=(context,f)=>{const w=context.canvas.width,h=context.canvas.height,image=context.createImageData(w,h),d=image.data;for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){d[i]=(x*3+f*17)&255;d[i+1]=(y*5+f*29)&255;d[i+2]=(x+y+f*7)&255;d[i+3]=255;}context.putImageData(image,0,0);};
 const area=layers=>layers.reduce((n,l)=>n+l.width*l.height,0);
 // One phase on both canvases, as the presenter draws it. Returns what differed (null: nothing).
 function phase(report,cpu,shown,gpu,gl,frame,t){
  let wrong=null;
  for(const kind of ['motion','poses']){
   const data=frame[kind];if(!data)continue;
   const box=kind==='motion'?data.patch:data,started=performance.now(),want=kind==='motion'?composeBrowserFrameMotion(data.patch,data.base,t):composeBrowserFramePoses(data,t);
   report.canvas.composeMs+=performance.now()-started;report.canvas.compositions++;report.canvas.putBytes+=want.length;
   if(t<1)report.canvas.layerPixels+=kind==='motion'?2*area(data.patch.layers.filter(l=>l.moving)):data.pets.reduce((n,pet)=>{const p=pet.poses.find(p=>Math.abs(p.t-t)<1e-9);return p?n+pet.erase.width*pet.erase.height+p.width*p.height:n;},0);
   cpu.putImageData(new ImageData(want,box.width,box.height),box.x,box.y);
   if(!gpu[kind](shown,data,t,frame.publication)){wrong??={kind,why:'not drawn',state:gpu.state()};shown.putImageData(new ImageData(want,box.width,box.height),box.x,box.y);continue;}
   report[kind]++;
   if(gl.getError()!==gl.NO_ERROR)wrong??={kind,why:'WebGL error'};
   if(!same(glPixels(gl,box.width,box.height),want.map((v,i)=>i%4===3||want[i|3]===255?v:Math.round(v*want[i|3]/255))))wrong??={kind,why:'context pixels'};
   report.contextReadbacks++;
  }
  if(!same(cpu.getImageData(0,0,cpu.canvas.width,cpu.canvas.height).data,shown.getImageData(0,0,shown.canvas.width,shown.canvas.height).data))wrong??={kind:'canvas',why:'presented canvases differ'};
  report.phases++;return wrong;
 }
 function lateReplies(){
  const cpu=surface(4,1),shown=surface(4,1),{gpu,gl}=create({checks:0});
  const report={renderer:gpu.state().renderer,rows:[],phases:0,poses:0,contextReadbacks:0,canvas:{compositions:0,composeMs:0,putBytes:0,layerPixels:0}};
  const bgr=(...values)=>Uint8Array.from(values.flatMap(v=>[v,v,v]));
  const rgba=(...values)=>Uint8ClampedArray.from(values.flatMap(v=>[v,v,v,255]));
  const pet=(x,ink)=>({erase:{x,y:0,width:1,height:1,native:bgr(ink),under:bgr(10)},poses:[]});
  const rear=pet(0,40),front=pet(2,80),header={x:0,y:0,width:4,height:1,base:rgba(40,10,80,10),pets:[rear,front]};
  const pose=(x,pixels,mask)=>({x,y:0,width:mask.length,height:1,t:1/3,pixels,mask:Uint8Array.from(mask)});
  const frontReply={...front,poses:[pose(2,bgr(66,85),[0,1])]};
  const rearReply={...rear,poses:[pose(1,bgr(45),[1])]};
  function draw(label,publication,data,expected){
   const before=gpu.state().uploads,wrong=phase(report,cpu,shown,gpu,gl,{poses:data,publication},1/3);
   const actual=shown.getImageData(0,0,4,1).data;
   report.rows.push({label,wrong,pixelsMatch:same(actual,rgba(...expected)),uploads:gpu.state().uploads-before});
  }
  try{
   draw('header',header,header,[40,10,80,10]);
   draw('front reply',header,{...header,pets:[rear,frontReply]},[40,10,10,85]);
   const both={...header,pets:[rearReply,frontReply]};
   draw('rear reply moves front atlas slots',header,both,[10,45,10,85]);
   // The producer recycled these exact buffers into a new native frame.
   header.base.set(rgba(50,12,90,12));rear.erase.native.fill(50);front.erase.native.fill(90);
   rear.erase.under.fill(12);front.erase.under.fill(12);
   rearReply.poses[0].pixels.fill(55);frontReply.poses[0].pixels.set(bgr(95,99));frontReply.poses[0].mask.set([1,0]);
   const next={...header,frame:2};
   draw('new publication with recycled bytes',next,{...both,frame:2},[12,55,95,12]);
   report.fallbacks=gpu.state().fallbacks;return report;
  }finally{gpu.dispose();}
 }
 function sequence(frames,width,height){
  const cpu=surface(width,height),shown=surface(width,height),{gpu,gl}=create({checks:0});
  const report={renderer:gpu.state().renderer,backend:gpu.state().backend,display:[width,height],frames:frames.length,phases:0,motion:0,poses:0,contextReadbacks:0,transparentFrames:0,frameBytes:0,mismatches:[],canvas:{compositions:0,composeMs:0,putBytes:0,layerPixels:0}};
  if(report.backend!=='gpu')return {...report,state:gpu.state()};
  for(const [f,frame] of frames.entries()){
   picture(cpu,f);picture(shown,f);report.frameBytes+=gpuFixtureBytes(frame);
   if(frame.transparent)report.transparentFrames++;
   for(const t of frame.phases){const wrong=phase(report,cpu,shown,gpu,gl,frame,t);if(wrong&&report.mismatches.length<8)report.mismatches.push({frame:f,phase:t,...wrong});}
  }
  const {motion,poses,fallbacks,draws,uploads,uploadBytes,copiedPixels}=gpu.state();report.gpu={motion,poses,fallbacks,draws,uploads,uploadBytes,copiedPixels};
  report.canvas.composeMs=Math.round(report.canvas.composeMs*100)/100;gpu.dispose();return report;
 }
 // Generated frames; in every fifth a block of display pixels is fully transparent (an unpainted display).
 function generated(seed,count,width,height){
  const frames=gpuFixtureFrames(seed,count,width,height);
  frames.forEach((frame,f)=>{if(f%5!==3)return;frame.transparent=true;for(const base of [frame.motion?.base,frame.poses?.base])if(base)base.fill(0,0,(base.length>>3)&~3);});
  return frames;
 }
 const recorded=()=>window.gpuRecorded.map(r=>({motion:r.motion,poses:r.poses,phases:[1/3,2/3,1]}));
 // Scaled output: both presented canvases in the page under one CSS scale, at an in-between phase.
 let stage=null;
 function scaled(seed,index,scale){
  const width=480,height=360,frames=gpuFixtureFrames(seed,index+1,width,height),frame=frames[index];
  if(!stage){stage={cpu:surface(width,height),shown:surface(width,height),...create({checks:0})};document.body.replaceChildren();
   for(const [name,context] of [['cpu',stage.cpu],['shown',stage.shown]]){const box=document.createElement('div');box.id='scaled-'+name;Object.assign(box.style,{position:'absolute',left:'0',top:name==='cpu'?'0':'420px',width:'760px',height:'400px',overflow:'hidden',background:'#285b60'});Object.assign(context.canvas.style,{display:'block',transformOrigin:'0 0'});box.append(context.canvas);document.body.append(box);}}
  const report={phases:0,motion:0,poses:0,contextReadbacks:0,canvas:{compositions:0,composeMs:0,putBytes:0,layerPixels:0}};
  picture(stage.cpu,index);picture(stage.shown,index);const wrong=phase(report,stage.cpu,stage.shown,stage.gpu,stage.gl,frame,frame.phases[0]);
  for(const context of [stage.cpu,stage.shown])context.canvas.style.transform=`scale(${scale})`;
  return {wrong,composed:report.motion+report.poses};
 }
 async function faults(){
  const width=320,height=240,frame=gpuFixtureFrames(77,8,width,height).find(f=>f.motion?.patch.layers.some(l=>l.moving)),out={},want=composeBrowserFrameMotion(frame.motion.patch,frame.motion.base,1/3);
  const visible=()=>{const context=surface(width,height);picture(context,1);return context;};
  // The presenter's rule: what the backend did not draw, the canvas path draws.
  const present=(gpu,context)=>{const drawn=gpu.motion(context,frame.motion,1/3);if(!drawn)context.putImageData(new ImageData(want,frame.motion.patch.width,frame.motion.patch.height),frame.motion.patch.x,frame.motion.patch.y);return drawn;};
  const reference=visible();reference.putImageData(new ImageData(want,frame.motion.patch.width,frame.motion.patch.height),frame.motion.patch.x,frame.motion.patch.y);const expected=reference.getImageData(0,0,width,height).data;
  const result=(gpu,context,drawn)=>({drawn,backend:gpu.state().backend,reason:gpu.state().reason,picture:same(context.getImageData(0,0,width,height).data,expected)});
  {const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...rest){return kind==='webgl2'?null:get.call(this,kind,...rest);};
   try{const gpu=createBrowserFrameGpu(window),context=visible();out.unavailable=result(gpu,context,present(gpu,context));}finally{HTMLCanvasElement.prototype.getContext=get;}}
  {const {gpu,gl}=create(),context=visible();const first=result(gpu,context,present(gpu,context));gl.getError=()=>gl.INVALID_OPERATION;const again=visible();out.error={first,...result(gpu,again,present(gpu,again)),contextReleased:gl.isContextLost()};const later=visible();out.error.later=result(gpu,later,present(gpu,later));}
  {const {gpu,gl}=create(),context=visible();gl.readPixels=()=>{};out.check=result(gpu,context,present(gpu,context));}
  {const {gpu,gl}=create(),context=visible();gl.drawArrays=()=>{throw Error('injected');};out.thrown=result(gpu,context,present(gpu,context));}
  {const {gpu,gl}=create({checks:0}),context=visible(),limit=gl.getParameter(gl.MAX_TEXTURE_SIZE),wide={patch:{x:0,y:0,width:limit+1,height:1,owner:new Uint16Array(limit+1),layers:[]},base:new Uint8ClampedArray((limit+1)*4)};
   out.oversize={drawn:gpu.motion(context,wide,1/3),backend:gpu.state().backend,fallbacks:gpu.state().fallbacks,next:present(gpu,context)};gpu.dispose();}
  {const changes=[];let gpu=null;const made=create({onChange:()=>changes.push(gpu?gpu.state().backend+':'+gpu.state().reason:'start')}),gl=made.gl,lose=gl.getExtension('WEBGL_lose_context');gpu=made.gpu;
   const before=visible(),lost=visible(),after=visible();out.lost={before:result(gpu,before,present(gpu,before))};lose.loseContext();out.lost.during=result(gpu,lost,present(gpu,lost));
   await new Promise(resolve=>setTimeout(resolve,200));out.lost.afterEvent=gpu.state().reason;lose.restoreContext();
   for(let i=0;i<100&&gpu.state().backend!=='gpu';i++)await new Promise(resolve=>setTimeout(resolve,50));
   out.lost.restored=result(gpu,after,present(gpu,after));out.lost.checkedAfterRestore=gpu.state().checked;out.lost.changes=changes;
   gpu.dispose();const off=visible();out.disposed={...result(gpu,off,present(gpu,off)),contextReleased:gl.isContextLost()};}
  return out;
 }
 function desktopPhases(){
  const {gpu,gl}=create({}), shown=surface(2,1), results=[];
  const native=Uint8Array.of(38,24,15,3,254,1), under=Uint8Array.of(3,254,1,3,254,1);
  const base=Uint8ClampedArray.of(15,24,38,255,0,0,0,0), expected=Uint8ClampedArray.of(0,0,0,0,15,24,38,255);
  const motion={base,patch:{x:0,y:0,width:2,height:1,owner:Uint16Array.of(1,0),
   layers:[{z:1,left:0,top:0,width:1,height:1,dx:2,dy:0,moving:true,mask:Uint8Array.of(1),color:native.slice(0,3),under:under.slice(0,3)}]}};
  const poses={x:0,y:0,width:2,height:1,base,pets:[{erase:{x:0,y:0,width:2,height:1,native,under},
   poses:[1/3,2/3].map(t=>({t,x:1,y:0,width:1,height:1,pixels:native.slice(0,3),mask:Uint8Array.of(1)}))}]};
  try{
   for(const t of [1/3,2/3]){
    for(const draw of [()=>gpu.motion(shown,motion,t,true),()=>gpu.poses(shown,poses,t,poses,false,true)]){
     const rendered=draw();results.push(rendered&&same(glPixels(gl,2,1),expected)&&same(shown.getImageData(0,0,2,1).data,expected));
    }
   }
   return results;
  }finally{gpu.dispose();}
 }
 window.gpuCheck={sequence,generated,recorded,scaled,faults,lateReplies,desktopPhases};
}"""
# probes: the detection's requests; released is whether nothing of one is left (no context was created, or it is lost).
STATE = """()=>{const r=entryModule.applicationSession.runtime,c=r.rateCounters();return{drawing:c.drawing??null,frames:c.frames,ticks:c.ticks,contexts:window.gpuTestContexts.length,
 probes:window.gpuProbes.map(p=>({fake:p.fake,size:p.size,created:p.fake?null:p.context!==null,released:p.fake?p.released===1:p.context===null||p.context.isContextLost()})),
 stored:localStorage.getItem('""" + KEY + """'),overlay:document.querySelector('[data-rate-overlay]')?.textContent??null};}"""
FNV = "let h=2166136261;for(let i=0;i<d.length;i++){h^=d[i];h=Math.imul(h,16777619);}"
BACKING = "R=>{const {world,windows}=R.owners,c=windows.canvas(world.getShlGlobals().field540),d=c.getContext('2d').getImageData(0,0,c.width,c.height).data;" + FNV + "return [c.width,c.height,h>>>0];}"
# The visible canvas of the main window, read through a copy (the visible canvas itself is never read back).
VISIBLE = """([w,height])=>{const found=[...document.querySelectorAll('canvas')].filter(c=>c.isConnected&&c.width===w&&c.height===height);if(found.length!==1)throw Error('Visible canvases of the backing size: '+found.length);
 const copy=document.createElement('canvas');copy.width=w;copy.height=height;const context=copy.getContext('2d',{willReadFrequently:true});context.drawImage(found[0],0,0);const d=context.getImageData(0,0,w,height).data;""" + FNV + "return [w,height,h>>>0];}"
CLIENT = "R=>{const {world,windows}=R.owners,r=windows.clientElement(world.getShlGlobals().field540).getBoundingClientRect();return {x:r.left,y:r.top,width:r.width,height:r.height};}"


def software_renderer(browser):
    """The context probe: returns the renderer strings or raises before anything else is drawn."""
    page = browser.new_page(); page.goto('about:blank')
    try:
        probe = page.evaluate(PROBE)
        info = browser.new_browser_cdp_session().send('SystemInfo.getInfo').get('gpu', {})
        out = {'args': ARGS, 'browser': browser.version, 'webgl2': probe, 'featureStatus': info.get('featureStatus'), 'devices': [d.get('deviceString') for d in info.get('devices', [])]}
        if not probe or not SOFTWARE.search(probe['renderer']): raise SystemExit('No software WebGL2 context (renderer %r); nothing was drawn.' % (probe and probe['renderer']))
        if out['featureStatus'].get('gpu_compositing') != 'disabled_software' or not all(SOFTWARE.search(d or '') for d in out['devices']):
            raise SystemExit('The browser does not report software rendering only: %r' % out)
        return out
    finally:
        page.close()


def backends(context, origin, out, frames):
    """Both backends on generated frames, scaled output and every failure, without the game."""
    page = context.new_page(); errors = []
    page.on('pageerror', lambda e: errors.append(getattr(e, 'stack', None) or str(e)))
    page.goto(origin + '/petz/browser-frame-gpu.js'); page.evaluate(LIBRARY)
    result = {'generated': page.evaluate('([n])=>gpuCheck.sequence(gpuCheck.generated(20261111,n,640,480),640,480)', [frames])}
    result['desktopPhases'] = page.evaluate('()=>gpuCheck.desktopPhases()')
    assert result['desktopPhases'] == [True] * 4, result['desktopPhases']
    result['lateReplies'] = late = page.evaluate('()=>gpuCheck.lateReplies()')
    g = result['generated']; out.joinpath('evidence-backends.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    assert late['poses'] == late['contextReadbacks'] == 4 and late['fallbacks'] == 0, late
    # Uploads: the header's base and four erase planes; the front reply's pose colour and mask; the rear reply's pose
    # and the front pose it moves on, colour and mask each, while the erase planes keep their slots ahead of the poses
    # (as tests/petz/browser-frame-gpu.test.mjs requires); the new publication's base, erase planes and poses.
    assert [row['uploads'] for row in late['rows']] == [5, 2, 4, 9], late
    assert all(row['wrong'] is None and row['pixelsMatch'] for row in late['rows']), late
    assert g['backend'] == 'gpu' and SOFTWARE.search(g['renderer']), g
    assert not g['mismatches'] and g['gpu']['fallbacks'] == 0, g['mismatches']
    assert g['motion'] > frames and g['poses'] > frames and g['contextReadbacks'] == g['motion'] + g['poses'] and g['transparentFrames'] >= frames // 5, g
    result['scaled'] = []
    for index, scale in [(0, 1.5), (2, 0.62), (3, 2.0), (5, 0.4), (8, 1.25)]:
        row = page.evaluate('([i,s])=>gpuCheck.scaled(4242,i,s)', [index, scale]); assert row['wrong'] is None and row['composed'] > 0, row
        shots = [page.locator('#scaled-' + name).screenshot() for name in ('cpu', 'shown')]
        if index == 0:
            for name, shot in zip(('canvas', 'gpu'), shots): out.joinpath(f'scaled-{name}-backend.png').write_bytes(shot)
        row.update(frame=index, scale=scale, screenshotBytes=len(shots[0]), identical=shots[0] == shots[1]); result['scaled'].append(row)
        assert row['identical'], row
    result['faults'] = f = page.evaluate('()=>gpuCheck.faults()')
    out.joinpath('evidence-backends.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    assert f['unavailable'] == {'drawn': False, 'backend': 'canvas', 'reason': 'unavailable', 'picture': True}, f
    assert f['error']['first'] == {'drawn': True, 'backend': 'gpu', 'reason': None, 'picture': True}, f
    for name, reason in [('error', 'error'), ('check', 'check'), ('thrown', 'error')]:
        row = f[name]; assert (row['drawn'], row['backend'], row['reason'], row['picture']) == (False, 'canvas', reason, True), (name, row)
    assert f['error']['contextReleased'] and f['error']['later'] == {'drawn': False, 'backend': 'canvas', 'reason': 'error', 'picture': True}, f
    assert f['oversize'] == {'drawn': False, 'backend': 'gpu', 'fallbacks': 1, 'next': True}, f
    lost = f['lost']; assert lost['before'] == {'drawn': True, 'backend': 'gpu', 'reason': None, 'picture': True}, lost
    assert lost['during'] == {'drawn': False, 'backend': 'canvas', 'reason': 'lost', 'picture': True} and lost['afterEvent'] == 'lost', lost
    assert lost['restored'] == {'drawn': True, 'backend': 'gpu', 'reason': None, 'picture': True} and lost['checkedAfterRestore'] == 1, lost
    assert lost['changes'] == ['canvas:lost', 'gpu:null'], lost
    assert f['disposed'] == {'drawn': False, 'backend': 'canvas', 'reason': 'unavailable', 'picture': True, 'contextReleased': True}, f
    # The product's detection in this browser, whose only WebGL is the software renderer: no GPU, nothing left behind.
    result['detection'] = d = page.evaluate("""async renderer=>{const {detectBrowserGpu,browserGpuSoftwareRenderer}=await import('/petz/browser-gpu-detection.js'),before=window.gpuProbes.length,started=performance.now(),detected=detectBrowserGpu(window),ms=performance.now()-started;
     const made=window.gpuProbes.slice(before);return {detected,ms:Math.round(ms*100)/100,requests:made.length,size:made[0]?.size,created:made.map(p=>p.context!==null),released:made.every(p=>p.context===null||p.context.isContextLost()),softwareName:browserGpuSoftwareRenderer(renderer)};}""", g['renderer'])
    out.joinpath('evidence-backends.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    assert (d['detected'], d['requests'], d['size'], d['released'], d['softwareName']) == (False, 1, [1, 1], True, True), d
    assert not errors, errors
    page.close(); return result


def game(context, origin, runtime, out, cycles, detected=True):
    """detected: the context answers the GPU detection with FAKE_GPU; else the detection is this browser's own (no GPU)."""
    name = runtime if detected else runtime + '-no-gpu'; result = {'runtime': runtime, 'detected': detected, 'steps': []}
    def record(step, **values):
        result['steps'].append({'step': step, **values}); out.joinpath(f'evidence-{name}.json').write_text(json.dumps(result, indent=1), encoding='utf-8')
    page, errors, poll, tick = activated_start(context, origin, runtime)
    assert ('worker' if application_worker(page) else 'main') == runtime
    state = lambda: page.evaluate(STATE)
    wait = lambda n: poll("t=>entryModule.applicationSession.snapshot().application.tick>=t", tick() + n)
    def until(description, test, timeout=90):
        end = time.monotonic() + timeout
        while time.monotonic() < end:
            s = state()
            if errors: raise RuntimeError('\n'.join(errors))
            if test(s): return s
            page.wait_for_timeout(100)
        raise AssertionError(f'Timed out: {description}: {state()}')
    def option_box(checked, disabled):
        """Opens General Options; the check box must show this state (a worker's DOM writes arrive a little later)."""
        open_general(page); extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        box = extension.get_by_label(LABEL, exact=True); box.wait_for(state='visible')
        (expect(box).to_be_checked if checked else expect(box).not_to_be_checked)(timeout=15000)
        (expect(box).to_be_disabled if disabled else expect(box).to_be_enabled)(timeout=15000)
        return extension, box
    def finish(ok=True):
        # Kept: the caption's X (IDOK; the window has no OK button). Put back: Cancel.
        (page.locator(DIALOG).get_by_label('Close window', exact=True) if ok else control(page, 2)).click(); page.locator(DIALOG).wait_for(state='detached', timeout=60000)
    def set_option(on, overlay=None, shot=None, stored=''):
        """stored: what the key must hold afterwards, when that is not the choice just made (None: no key)."""
        open_general(page); extension = page.locator(EXTENSION); extension.wait_for(state='visible', timeout=60000)
        box = extension.get_by_label(LABEL, exact=True); box.wait_for(state='visible')
        if overlay is not None: extension.get_by_label('Show FPS / TPS overlay', exact=True).set_checked(overlay)
        box.set_checked(on)
        if shot: page.screenshot(path=str(out / shot))
        finish()
        return until('stored choice', lambda s: s['stored'] == (('true' if on else 'false') if stored == '' else stored))
    def stir(seconds):
        """Moves the pointer over the room (the cursor is a game sprite) while the pet goes about."""
        r = native(page, CLIENT); end = time.monotonic() + seconds; i = 0
        while time.monotonic() < end:
            page.mouse.move(r['x'] + r['width'] * (0.25 + 0.5 * (i % 2)), r['y'] + r['height'] * (0.35 + 0.1 * (i % 3)), steps=24); i += 1
    def at_rest(label):
        """Paused, after the last frame's interval: the visible canvas is the game's backing canvas."""
        page.evaluate("()=>entryModule.applicationSession.runtime.debugOptions.pause()")
        try:
            for attempt in range(8):
                page.wait_for_timeout(500); backing = native(page, BACKING); visible = page.evaluate(VISIBLE, backing[:2])
                if visible == backing and native(page, BACKING) == backing: break
            record(label, backing=backing, visible=visible, attempts=attempt + 1); assert visible == backing, (label, backing, visible)
        finally:
            page.evaluate("()=>entryModule.applicationSession.runtime.debugOptions.resume()")
    if not detected:
        # This browser's own answer: no GPU. One probe with nothing left of it, no WebGL context, the canvas path,
        # and an unticked check box that cannot be changed.
        def without(label, stored):
            s = state(); frames, ticks = s['frames'], s['ticks']; stir(4); s = state(); record(label, presentedSince=s['frames'] - frames, updatesSince=s['ticks'] - ticks, **s)
            assert s['drawing'] is None and s['contexts'] == 0 and s['stored'] == stored and s['overlay'] is None, s
            assert s['frames'] - frames > 40 and s['ticks'] - ticks > 20, s
            assert len(s['probes']) == 1 and (s['probes'][0]['fake'], s['probes'][0]['size'], s['probes'][0]['released']) == (False, [1, 1], True), s
            extension, box = option_box(False, True); page.screenshot(path=str(out / f'general-options-{label}-{runtime}.png'))
            # Why it is greyed: said beside the name on its one line inside the Display group, and as the box's description and tooltip.
            why = extension.locator('#' + box.get_attribute('aria-describedby')); expect(why).to_have_text('(no GPU detected)'); assert 'graphics card' in box.get_attribute('title'), box.get_attribute('title')
            group, text, at = extension.locator('[data-options-group=display][role=group]').bounding_box(), why.locator('xpath=..').bounding_box(), why.bounding_box()
            assert at['x'] + at['width'] <= group['x'] + group['width'] - 2 and group['y'] <= at['y'] and at['y'] + at['height'] <= group['y'] + group['height'] and text['height'] < 1.6 * at['height'], ('the reason fits its line in the group', group, text, at)
            box.click(force=True); page.wait_for_timeout(500); expect(box).not_to_be_checked(); finish()
            s = state(); record(label + '-after-ok', **s); assert s['drawing'] is None and s['contexts'] == 0 and s['stored'] == stored and len(s['probes']) == 1, s
            at_rest(label + '-at-rest')
        record('adopted', named=adopt(page, poll, tick, names()['adopted'])); without('no-gpu', None)
        # A stored "on" (from a backup, or from when this machine had a GPU): the same, and it stays stored.
        page.evaluate("key=>localStorage.setItem(key,'true')", KEY); assert not errors, errors
        page.close(); page, errors, poll, tick = activated_start(context, origin, runtime)
        without('no-gpu-stored-on', 'true')
        assert not errors, errors
        page.close(); return result
    # A GPU is detected (FAKE_GPU) and nothing is stored: on from the first start, nothing written.
    record('adopted', named=adopt(page, poll, tick, names()['adopted'])); stir(3)
    s = until('GPU backend by default', lambda s: s['drawing'] and s['drawing']['backend'] == 'gpu'); record('default-on', **s)
    assert s['contexts'] == 1 and s['stored'] is None and s['overlay'] is None and s['probes'] == [{'fake': True, 'size': [1, 1], 'created': None, 'released': True}], s
    at_rest('default-at-rest')
    # The check box is ticked. Unticked it applies at once; Cancel returns to never chosen and GPU drawing.
    extension, box = option_box(True, False); page.screenshot(path=str(out / f'general-options-default-{runtime}.png')); box.set_checked(False)
    s = until('unticked applies at once', lambda s: s['drawing'] is None and s['stored'] == 'false'); record('unticked', **s); finish(ok=False)
    s = until('Cancel returns to the default', lambda s: s['stored'] is None and s['drawing'] and s['drawing']['backend'] == 'gpu'); record('cancelled', **s)
    if runtime == 'worker': page.evaluate("()=>{window.gpuRecorded.length=0;window.gpuRecording=90;}")
    # The overlay, the check box left ticked: still nothing stored. The drawing itself runs on the software WebGL.
    s = set_option(True, overlay=True, shot=f'general-options-{runtime}.png', stored=None)
    s = until('GPU backend', lambda s: s['drawing'] and s['drawing']['backend'] == 'gpu')
    assert s['contexts'] == 2 and s['stored'] is None and SOFTWARE.search(s['drawing']['renderer']) and s['drawing']['software'] is True, s
    compared = 0
    for cycle in range(cycles):
        if cycle: set_option(False); s = state(); assert s['drawing'] is None, s; set_option(True); until('GPU backend', lambda s: s['drawing'] and s['drawing']['backend'] == 'gpu')
        end = time.monotonic() + 120
        while True:
            stir(3); s = state(); d = s['drawing']
            assert d['backend'] == 'gpu' and d['reason'] is None, s
            if d['checked'] >= 32 and d['motion'] > 40: break
            assert time.monotonic() < end, s
        assert re.fullmatch(r'FPS (\d+|–)\s+TPS (\d+|–)  GPU on \(software renderer\)', s['overlay'].strip()), s['overlay']
        compared += d['checked']; record(f'gpu-cycle-{cycle}', **s)
        if not cycle: page.screenshot(path=str(out / f'gpu-on-{runtime}.png'))
        at_rest(f'gpu-at-rest-{cycle}')
    result['comparedLive'] = compared
    # Context loss and restoration.
    gone = page.evaluate("()=>{const gl=window.gpuTestContexts.at(-1);if(gl.isContextLost())throw Error('Context already lost');window.gpuLose=gl.getExtension('WEBGL_lose_context');window.gpuLose.loseContext();return window.gpuTestContexts.length;}")
    s = until('fallback after context loss', lambda s: s['drawing']['backend'] == 'canvas' and s['drawing']['reason'] == 'lost' and (s['overlay'] or '').endswith('GPU off: context lost'))
    frames, ticks = s['frames'], s['ticks']; stir(4); s = state(); record('context-lost', contextsBefore=gone, presentedSince=s['frames'] - frames, updatesSince=s['ticks'] - ticks, **s)
    assert s['drawing']['backend'] == 'canvas' and s['frames'] - frames > 40 and s['ticks'] - ticks > 20, s
    page.screenshot(path=str(out / f'context-lost-{runtime}.png')); at_rest('lost-at-rest')
    page.evaluate("()=>window.gpuLose.restoreContext()")
    s = until('GPU drawing after restoration', lambda s: s['drawing']['backend'] == 'gpu' and (s['overlay'] or '').endswith('GPU on (software renderer)'))
    end = time.monotonic() + 120
    while state()['drawing']['checked'] < 32: stir(3); assert time.monotonic() < end, state()
    s = state(); record('context-restored', **s); assert s['drawing']['backend'] == 'gpu' and s['contexts'] == gone, s
    result['comparedLive'] += s['drawing']['checked']; at_rest('restored-at-rest')
    # A WebGL error: fallback for good, same picture, the game goes on.
    set_option(False); page.evaluate("()=>{window.gpuInjectError=true;}"); set_option(True); page.evaluate("()=>{window.gpuInjectError=false;}")
    s = until('fallback after an error', lambda s: s['drawing']['backend'] == 'canvas' and (s['overlay'] or '').endswith('GPU off: WebGL error')); frames = s['frames']; stir(4); s = state()
    record('webgl-error', presentedSince=s['frames'] - frames, **s); assert s['drawing'] == {**s['drawing'], 'backend': 'canvas', 'reason': 'error'} and s['frames'] - frames > 40, s
    page.screenshot(path=str(out / f'webgl-error-{runtime}.png')); at_rest('error-at-rest')
    # Frames recorded from the worker, through both backends on a page that does not run the game.
    if runtime == 'worker':
        count = page.evaluate("()=>{window.gpuRecording=0;return window.gpuRecorded.length;}"); assert count >= 30, count
        page.evaluate("()=>entryModule.applicationSession.runtime.debugOptions.pause()"); size = native(page, BACKING)[:2]
        page.evaluate(LIBRARY); r = page.evaluate('([w,h])=>gpuCheck.sequence(gpuCheck.recorded(),w,h)', size)
        page.evaluate("()=>entryModule.applicationSession.runtime.debugOptions.resume()")
        result['recorded'] = r; record('recorded', frames=count); assert r['backend'] == 'gpu' and not r['mismatches'] and r['gpu']['fallbacks'] == 0 and r['motion'] + r['poses'] >= 90, r
    # The stored choice comes back after a reload, with a working backend; then it is switched off.
    assert not errors, errors
    page.close(); page, errors, poll, tick = activated_start(context, origin, runtime)
    s = until('GPU backend after reload', lambda s: s['drawing'] and s['drawing']['backend'] == 'gpu'); record('reloaded', **s); assert s['stored'] == 'true', s
    set_option(False, overlay=False); s = state(); record('switched-off', **s); assert s['drawing'] is None and s['stored'] == 'false' and s['overlay'] is None, s
    # Unticked stays unticked after another reload: no context, the canvas path, the check box unticked and free to change.
    assert not errors, errors
    page.close(); page, errors, poll, tick = activated_start(context, origin, runtime)
    s = state(); frames = s['frames']; stir(4); s = state(); record('reloaded-off', presentedSince=s['frames'] - frames, **s)
    assert s['drawing'] is None and s['contexts'] == 0 and s['stored'] == 'false' and s['frames'] - frames > 40, s
    option_box(False, False); page.screenshot(path=str(out / f'general-options-off-{runtime}.png')); finish(ok=False)
    s = state(); assert s['drawing'] is None and s['contexts'] == 0 and s['stored'] == 'false', s
    at_rest('reloaded-off-at-rest')
    assert not errors, errors
    page.close(); return result


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n\n')[0])
    parser.add_argument('--channel', choices=['msedge', 'chromium'], default='msedge')
    parser.add_argument('--runtime', choices=['worker', 'main'], default='worker')
    parser.add_argument('--out', type=Path, required=True)
    parser.add_argument('--frames', type=int, default=120, help='generated frames compared by both backends')
    parser.add_argument('--cycles', type=int, default=3, help='times the option is switched on in the game')
    parser.add_argument('--only', choices=['backends', 'desktop', 'no-gpu', 'game'], help='run one part')
    a = parser.parse_args(); a.out.mkdir(parents=True, exist_ok=False)
    base = handler_for(load_project_assets(), runtime_config={'hidden': [], 'disabled': [], 'skipPregame': True, 'fps': 60})
    class Handler(base):
        def log_message(self, *args): pass
    server = PetzHTTPServer(('127.0.0.1', 0), Handler); threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = f'http://127.0.0.1:{server.server_port}'; summary = {'runtime': a.runtime}
    try:
        with sync_playwright() as pw:
            browser = pw.chromium.launch(channel=None if a.channel == 'chromium' else a.channel, headless=True, args=ARGS)
            try:
                summary['software'] = software_renderer(browser); a.out.joinpath('software-renderer.json').write_text(json.dumps(summary['software'], indent=1), encoding='utf-8')
                def within(script, run):
                    context = browser.new_context(viewport={'width': 1200, 'height': 900}); context.add_init_script(script)
                    try: return run(context)
                    finally: context.close()
                if a.only == 'desktop':
                    def desktop(context):
                        page = context.new_page()
                        page.goto(origin + '/petz/browser-frame-gpu.js')
                        page.evaluate(LIBRARY)
                        phases = page.evaluate('()=>gpuCheck.desktopPhases()')
                        assert phases == [True] * 4, phases
                        return phases
                    summary['desktopPhases'] = within(TAP, desktop)
                if a.only in (None, 'backends'):
                    b = within(TAP, lambda context: backends(context, origin, a.out, a.frames)); summary['backends'] = {'generated': {k: b['generated'][k] for k in ('frames', 'phases', 'motion', 'poses', 'contextReadbacks', 'transparentFrames')}, 'scaledIdentical': len(b['scaled']), 'faults': sorted(b['faults']), 'detection': b['detection']}
                if a.only in (None, 'no-gpu'):
                    n = within(TAP, lambda context: game(context, origin, a.runtime, a.out, a.cycles, detected=False)); summary['noGpu'] = {'steps': [s['step'] for s in n['steps']]}
                if a.only in (None, 'game'):
                    g = within(FAKE_GPU + TAP, lambda context: game(context, origin, a.runtime, a.out, a.cycles)); summary['game'] = {'steps': [s['step'] for s in g['steps']], 'comparedLive': g['comparedLive'], 'recordedFrames': g.get('recorded', {}).get('frames')}
            finally:
                browser.close()
        summary['passed'] = True
    except BaseException:
        summary['passed'] = False; summary['error'] = traceback.format_exc(); raise
    finally:
        a.out.joinpath('summary.json').write_text(json.dumps(summary, indent=1), encoding='utf-8'); server.shutdown(); server.server_close()
    print(json.dumps(summary), flush=True)


if __name__ == '__main__':
    main()
