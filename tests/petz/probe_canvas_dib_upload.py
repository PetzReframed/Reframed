"""Verify Canvas2D uploads from converted DIB bytes in WebAssembly memory.

Run with python -m tests.petz.probe_canvas_dib_upload [--out result.json].
Chromium runs the paired timing probe by default. With the Playwright engine installed,
PETZ_CHECK_WEBKIT=1 and --engine firefox or webkit --production-only verify
page and dedicated-worker canvas uploads. No running game is needed.
"""
import argparse
import base64
import hashlib
import json
import os
import platform
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright

from tests.shared.browser_launch_guard import guarded


PROBE = r"""async wasmBase64 => {
 const bytes=Uint8Array.from(atob(wasmBase64),c=>c.charCodeAt(0));
 const {instance}=await WebAssembly.instantiate(bytes),kernel=instance.exports;
 const memory=kernel.memory,base=kernel.scratchBase(),pageBytes=65536;
 function target(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  document.body.replaceChildren(canvas);
  return canvas.getContext('2d');
 }
 function pattern(i,seed,c){return (Math.imul(i,17+2*c)+Math.imul(i>>>5,13)+seed*(c+1))&255;}
 function prepare(w,h,seed){
  const n=w*h,at=(n*3+19)&~3,end=base+at+n*4;
  if(end>memory.buffer.byteLength)memory.grow(Math.ceil((end-memory.buffer.byteLength)/pageBytes));
  const bgr=new Uint8Array(memory.buffer,base,n*3);
  for(let i=0;i<n;i++)for(let c=0;c<3;c++)bgr[3*i+c]=pattern(i,seed,2-c);
  kernel.bgrToRgba(base,base+at,n);
  return {bytes:new Uint8ClampedArray(memory.buffer,base),at};
 }
 function source(s,n){return s.bytes.subarray(s.at,s.at+n*4);}
 function upload(ctx,mode,pool,s,w,h){
  const rgba=source(s,w*h);
  let image;
  if(mode==='copy'){pool.data.set(rgba);image=pool;}
  else image=new ImageData(rgba,w,h);
  ctx.putImageData(image,0,0);
  return image;
 }
 // Full pixel readbacks also test Canvas2D premultiplication. Translucent
 // probes use component extrema, which round-trip exactly at these alphas.
 function transparentProbe(rgba){rgba.set([0,0,0,0,255,0,255,85,0,255,0,170]);}
 function verify(ctx,w,h,seed,label){
  const actual=ctx.getImageData(0,0,w,h).data,probe=[0,0,0,0,255,0,255,85,0,255,0,170];
  for(let p=0;p<w*h;p++)for(let c=0;c<4;c++){
   const i=4*p+c,expected=i<probe.length?probe[i]:c===3?255:pattern(p,seed,c);
   if(actual[i]!==expected)throw Error(label+' byte '+i+' expected '+expected+' got '+actual[i]);
  }
 }
 function check(w,h,mode){
  const ctx=target(w,h),pool=ctx.createImageData(w,h),seed=53;
  let s=prepare(w,h,seed);transparentProbe(source(s,w*h));
  upload(ctx,mode,pool,s,w,h);verify(ctx,w,h,seed,mode+' initial upload');
  // Separate submits ensure that no readback flushes the canvas between the
  // upload being tested and the overwrite or detachment that follows it.
  upload(ctx,mode,pool,s,w,h);s=prepare(w,h,99);
  verify(ctx,w,h,seed,mode+' after scratch reuse');
  transparentProbe(source(s,w*h));
  const image=upload(ctx,mode,pool,s,w,h);
  memory.grow(1);
  if(s.bytes.byteLength!==0)throw Error('Expected the old WASM view to detach');
  const detachedAfterGrow=image.data.byteLength===0;
  verify(ctx,w,h,99,mode+' after memory grow');
  s=prepare(w,h,121);transparentProbe(source(s,w*h));
  upload(ctx,mode,pool,s,w,h);verify(ctx,w,h,121,mode+' fresh view after grow');
  return {pixelsCheckedPerRead:w*h,readbacks:4,imageDataDetachedAfterGrow:detachedAfterGrow};
 }
 const median=xs=>{const a=xs.slice().sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2;};
 const results=[];
 for(const [width,height,iterations] of [[96,96,160],[320,180,64],[1024,720,12]]){
  const checks={copy:check(width,height,'copy'),direct:check(width,height,'direct')};
  const s=prepare(width,height,17),samples=[];
  let contextAttributes;
  for(let round=0;round<12;round++){
   const pair={};
   for(const mode of round%2?['direct','copy']:['copy','direct']){
    // Fresh identically configured context per batch. Only the final read
    // forces readback, so Chromium's repeated-read heuristic cannot change
    // the backing of either timed canvas during the batch.
    const ctx=target(width,height),pool=ctx.createImageData(width,height);
    contextAttributes=ctx.getContextAttributes();
    upload(ctx,mode,pool,s,width,height);
    const start=performance.now();
    for(let i=0;i<iterations;i++){
     s.bytes[s.at]=i&255;
     upload(ctx,mode,pool,s,width,height);
    }
    const submit=performance.now();
    const pixel=ctx.getImageData(0,0,1,1).data;
    const finish=performance.now();
    if(pixel[0]!==((iterations-1)&255)||pixel[3]!==255)throw Error('Final timed pixel mismatch');
    pair[mode]={uploadMs:(submit-start)/iterations,throughReadbackMs:(finish-start)/iterations};
   }
   if(round>=2)samples.push(pair);
  }
  const medians={};
  for(const metric of ['uploadMs','throughReadbackMs']){
   medians[metric]={copy:median(samples.map(p=>p.copy[metric])),direct:median(samples.map(p=>p.direct[metric])),
    pairedRatio:median(samples.map(p=>p.direct[metric]/p.copy[metric]))};
  }
  results.push({width,height,iterations,contextAttributes,checks,medians,samples});
 }
 return {userAgent:navigator.userAgent,results};
}"""


# Exercise production GDI-to-canvas uploads, optionally rejecting the native borrowed path.
PRODUCTION = r"""async ({worker,requireDirect,rejectAt}) => {
 let rejections=0;
 if(rejectAt){
  // In a fresh page, emulate a host that advertises the overload but
  // rejects externally backed ImageData at construction or publication.
  const wrapped=new WeakSet();
  globalThis.ImageData=new Proxy(ImageData,{construct(target,args){
   if(rejectAt==='construct'){rejections++;throw new TypeError('Unsupported external pixels');}
   const image=Reflect.construct(target,args);wrapped.add(image);return image;
  }});
  if(rejectAt==='put'){
   const prototype=CanvasRenderingContext2D.prototype;
   prototype.putImageData=new Proxy(prototype.putImageData,{apply(target,receiver,args){
    if(wrapped.has(args[0])){rejections++;throw new DOMException('Unsupported external pixels','NotSupportedError');}
    return Reflect.apply(target,receiver,args);
   }});
  }
 }
 const {createBrowserSurfacePlatform}=await import('/web/petz/browser-surface-platform.js');
 const {createNativeWasmKernels}=await import('/web/petz/native-wasm-kernels.js');
 const {createNativeRuntimeMemory}=await import('/web/shared/native-runtime-memory.js');
 const {createBrowserWorkerCanvases}=await import('/web/petz/browser-worker-canvas.js');
  const w=320,h=180,wasm=await createNativeWasmKernels(),width=w*2;
  if(!wasm)throw Error('The production WASM converters did not load.');
  const canvas=worker?createBrowserWorkerCanvases({send:()=>{}}).wrap({}):document.createElement('canvas');
  canvas.width=width;canvas.height=h;
  const ctx=canvas.getContext('2d',{colorSpace:'display-p3'}),hwnd={};
  const memory=createNativeRuntimeMemory({allocateBytes:n=>new Uint8Array(n)});
  const api=createBrowserSurfacePlatform(memory,{wasm}),g=api.hostServices;
  api.bindWindow(hwnd,ctx);api.setDesktopWindow(hwnd);api.setDesktopTransparency(true,hwnd);
  const dc=g.getDC(hwnd),src=g.createCompatibleDC(dc),bitmap=g.createCompatibleBitmap(dc,w,h);
  g.selectObject(src,bitmap);const bgr=api.bitmapPixels(bitmap);
  const paint=(x=0)=>g.bitBlt(dc,x,0,w,h,src,0,0,0xcc0020);
  const seed=(color)=>{
   for(let at=0;at<bgr.length;at+=3)bgr.set(color,at);
   // The color-key sample is at x=0 on every row so either pitch direction tests alpha.
   for(let y=0;y<h;y++)bgr.set([3,254,1],3*w*y);
  };
  // The converted DIB is opaque in WASM. Desktop keying clears alpha in
  // the actual ImageData, so its scratch bytes distinguish both paths without
  // overriding any canvas or typed-array method.
  const rgbaAt=(w*h*3+19)&~3;
  const keyedOnScratch=()=>wasm.reserve(0).u8[rgbaAt+3]===0;
  {
   seed([33,80,140]);paint();
   const direct=keyedOnScratch()&&!rejections;
   if(requireDirect&&!direct)throw Error('Production upload copied WASM RGBA on '+(worker?'worker':'main'));
   const sourceSpace=ctx.createImageData(1,1).colorSpace;
   const read=(x)=>Array.from(ctx.getImageData(x,0,1,1,{colorSpace:sourceSpace}).data);
   const refCanvas=worker?new OffscreenCanvas(1,1):document.createElement('canvas');
   const ref=refCanvas.getContext('2d',{colorSpace:'display-p3'});
   const reference=(r,g,b)=>{const i=ref.createImageData(1,1);i.data.set([r,g,b,255]);ref.putImageData(i,0,0);
    return Array.from(ref.getImageData(0,0,1,1,{colorSpace:sourceSpace}).data).join();};
   const pixel=read(1),transparent=read(0);
   if(pixel.join()!==reference(140,80,33)||transparent.join()!=='0,0,0,0')throw Error('Incorrect upload color or transparency: '+[pixel,transparent]);
   wasm.reserve(wasm.reserve(0).u8.length+65536);seed([10,35,128]);paint(w);
   if(read(1).join()!==pixel.join()||read(w+1).join()!==reference(128,35,10))throw Error('WASM reuse or growth changed canvas pixels');
   // A delegated converter can replace a writer during conversion. On the
   // main context it can retain both images or reenter before reading one.
   if(rejectAt&&(rejections!==1||keyedOnScratch()))throw Error('Rejected upload did not switch to independent pixels.');
   if(!worker&&!rejectAt){
    const saved=wasm.bgrToRgba,held=[];let nested=false;
    wasm.bgrToRgba=(...args)=>{
     saved(...args);
     ctx.putImageData=function(image){
      held.push(image);
      if(!nested){nested=true;seed([77,4,33]);paint(w);}
     };
    };
    seed([11,22,33]);paint();
    delete ctx.putImageData;wasm.bgrToRgba=saved;
    if(held.length!==2||held[0]===held[1]||held.some(img=>img.data.buffer===wasm.reserve(0).u8.buffer)||
       held[0].data.slice(4,8).join()!=='33,22,11,255'||held[1].data.slice(4,8).join()!=='33,4,77,255')
     throw Error('A delegated writer did not receive independent converted pixels');
   }
   if(worker&&keyedOnScratch()!==direct)throw Error('Worker upload changed its path after memory growth');
   return {worker,sourceSpace:sourceSpace??null,pixel,transparent,direct,rejectAt,rejections};
  }
}"""


def production_probe(page, root, engine):
    # Serve over loopback so a dedicated worker loads the exact modules independently of the page.
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            route = urlparse(self.path).path
            if route == '/':
                kind, data = 'text/html', b'<title>Canvas upload</title>'
            elif route == '/web/content/ui-en.json':
                # The worker canvas imports the browser refusal messages through pet paint storage.
                kind, data = 'application/json', (root / 'web/content/ui-en.json').read_bytes()
            elif route == '/probe-worker.js':
                kind = 'text/javascript'
                data = ('const run=' + PRODUCTION + ';self.onmessage=({data})=>run(data).then('
                        'result=>postMessage({result}),error=>postMessage({error:String(error.stack??error)}));').encode()
            else:
                path = (root / route.lstrip('/')).resolve()
                if not path.is_relative_to(root / 'web') or path.suffix not in ('.wasm', '.js') or not path.is_file():
                    self.send_error(404)
                    return
                kind = 'application/wasm' if path.suffix == '.wasm' else 'text/javascript'
                data = path.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)

    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            origin = f'http://127.0.0.1:{server.server_port}/'
            page.goto(origin)
            options = dict(worker=False, requireDirect=engine == 'chromium', rejectAt=None)
            rows = [page.evaluate(PRODUCTION, options)]
            rows.append(page.evaluate("""options=>new Promise((resolve,reject)=>{
              const thread=new Worker('/probe-worker.js',{type:'module'});
              const timeout=setTimeout(()=>{thread.terminate();reject(Error('Worker upload timed out.'));},30000);
              thread.onmessage=({data})=>{clearTimeout(timeout);thread.terminate();data.error?reject(Error(data.error)):resolve(data.result);};
              thread.onerror=e=>{clearTimeout(timeout);thread.terminate();reject(Error(e.message));};
              thread.postMessage({...options,worker:true});
            })""", options))
            if engine == 'chromium':
                for kind in ('construct', 'put'):
                    page.reload()
                    rows.append(page.evaluate(PRODUCTION, {**options, 'requireDirect': False, 'rejectAt': kind}))
            return rows
        finally:
            server.shutdown()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--engine', choices=('chromium', 'firefox', 'webkit'), default='chromium')
    parser.add_argument('--production-only', action='store_true', help='only the GDI upload, readback and fallback checks')
    parser.add_argument('--out', type=Path, help='write the JSON report to this file')
    args = parser.parse_args()
    if args.engine != 'chromium' and not args.production_only:
        parser.error('Use --production-only to check production compatibility on Firefox or WebKit.')
    root = Path(__file__).resolve().parents[2]
    kernel = (root / 'web/petz/native-wasm-kernels.wasm').read_bytes()
    with sync_playwright() as playwright:
        browser = getattr(playwright, args.engine).launch(**guarded(args.engine, {'headless': True}))
        try:
            page = browser.new_page(viewport={'width': 1100, 'height': 800})
            result = ({'userAgent': page.evaluate('navigator.userAgent')} if args.production_only else
                      page.evaluate(PROBE, base64.b64encode(kernel).decode('ascii')))
            result['production'] = production_probe(page, root, args.engine)
            result[args.engine] = browser.version
            result.update(engine=args.engine, platform=platform.platform(),
                          gpuAllowed=os.environ.get('PETZ_CHECK_GPU') == '1',
                          wasmSha256=hashlib.sha256(kernel).hexdigest())
        finally:
            browser.close()
    report = json.dumps(result, indent=2)
    if args.out:
        args.out.parent.mkdir(parents=True, exist_ok=True)
        args.out.write_text(report + '\n', encoding='utf-8')
    print(report)


if __name__ == '__main__':
    main()
