"""Measure Chromium Canvas2D uploads from converted DIB bytes in WebAssembly memory.

Run with python -m tests.petz.probe_canvas_dib_upload [--out result.json].
Requires Playwright Chromium and the tracked SIMD kernel. No running game is needed.
"""
import argparse
import base64
import hashlib
import json
import os
import platform
from pathlib import Path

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


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, help='write the JSON report to this file')
    args = parser.parse_args()
    kernel = (Path(__file__).resolve().parents[2] / 'web/petz/native-wasm-kernels.wasm').read_bytes()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**guarded('chromium', {'headless': True}))
        try:
            page = browser.new_page(viewport={'width': 1100, 'height': 800})
            result = page.evaluate(PROBE, base64.b64encode(kernel).decode('ascii'))
            result.update(chromium=browser.version, platform=platform.platform(),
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
