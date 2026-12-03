"""Sample stock Oddballz frame delivery and native canvas uploads with 1, 2 and 5 creatures.

Run python -m tests.oddballz.probe_browser_multi_creature_upload --origin URL
--bundle-dir DIR against a prepared food-enabled playpen allowing at least five
creatures. DIR is its exported bundle containing manifest.json. No assets are rebuilt.
"""
import argparse
import hashlib
import json
import math
import time
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright
from tests.oddballz.check_browser_oddballz_playpen import DATA, SIZES, UPDATES, enter, shelf_frame_middle


OBSERVE = r"""(()=>{
 const nativePut=CanvasRenderingContext2D.prototype.putImageData;
 const nativeFrame=window.requestAnimationFrame.bind(window);
 let mode=null,canvas=null,last=null,frames=[],uploads=[],coverage=[],previous=null;
 CanvasRenderingContext2D.prototype.putImageData=function(image,...args){
  if(!mode||this.canvas!==canvas)return nativePut.call(this,image,...args);
  const started=performance.now(),result=nativePut.call(this,image,...args),duration=performance.now()-started;
  const [x,y,w,h]=args.length===6?args.slice(2):[args[0],args[1],image.width,image.height];
  if(mode==='timing')uploads.push({ms:duration,pixels:w*h});
  else if(image.width===canvas.width&&image.height===canvas.height&&args[0]===0&&args[1]===0){
   // Compare only in a separate sampling window. The full-stage ImageData
   // belongs to the game, so snapshot the previous one before its next edit.
   const now=new Uint32Array(image.data.buffer,image.data.byteOffset,image.data.length/4);
   if(previous){
    let changed=0,outside=0;
    for(let i=0;i<now.length;i++)if(previous[i]!==now[i]){
     changed++;
     const px=i%canvas.width,py=Math.floor(i/canvas.width);
     if(px<x||px>=x+w||py<y||py>=y+h)outside++;
    }
    coverage.push({submitted:w*h,changed,outside});
   }
   if(!previous)previous=now.slice();else previous.set(now);
   if(coverage.length>=12)mode=null;
  }
  return result;
 };
 window.requestAnimationFrame=cb=>nativeFrame(t=>{
  if(mode!=='timing')return cb(t);
  const before=canvas.dataset.updates,start=performance.now(),result=cb(t),end=performance.now();
  if(before!==canvas.dataset.updates){
   frames.push({update:Number(canvas.dataset.updates),creatures:canvas.dataset.creatures,ms:end-start,
    gapMs:last===null?null:start-last});
   last=start;if(frames.length>=80)mode=null;
  }
  return result;
 });
 window.uploadProbe={
  start(which){canvas=document.querySelector('#oddballz-playpen');mode=which;previous=null;last=null;frames=[];uploads=[];coverage=[];},
  done(){return mode===null;},
  take(){mode=null;previous=null;return {stage:[canvas.width,canvas.height],frames,uploads,coverage};}
 };
})();"""


def percentile(values, fraction):
    return sorted(values)[max(0, math.ceil(len(values) * fraction) - 1)]


def measure(page, codes):
    samples = {}
    for phase in ('timing', 'coverage'):
        page.evaluate('phase=>uploadProbe.start(phase)', phase)
        page.wait_for_function('()=>uploadProbe.done()', timeout=15000)
        samples[phase] = page.evaluate('()=>uploadProbe.take()')
    frames = samples['timing']['frames']
    calls = samples['timing']['uploads']
    coverage = samples['coverage']['coverage']
    gaps = [frame['gapMs'] for frame in frames if frame['gapMs'] is not None]
    visible = [set(entry.split(':')[0] for entry in f['creatures'].split()) for f in frames]
    if not all(set(codes) <= current for current in visible) or not calls:
        raise RuntimeError('Expected active creatures and canvas uploads throughout the timing window')
    if any(row['outside'] for row in coverage):
        raise RuntimeError('The stage image changed outside its submitted dirty rectangle')
    bounds = [dict(entry.split(':', 1) for entry in frame['creatures'].split()) for frame in frames]
    motion = [{code for code in codes if before[code] != after[code]} for before, after in zip(bounds, bounds[1:])]
    changed = sum(row['changed'] for row in coverage)
    area = sum(row['submitted'] for row in coverage)
    return dict(codes=list(codes), stage=samples['timing']['stage'], frameSamples=frames,
                uploads=calls, coverage=coverage, callbackP95Ms=percentile([f['ms'] for f in frames], .95),
                intervalP95Ms=percentile(gaps, .95), uploadMsPerPresentedUpdate=sum(c['ms'] for c in calls)/len(frames),
                codesWithBoundsChanges=sorted(set().union(*motion)),
                maxSimultaneousBoundsChanges=max(map(len, motion)),
                changedFractionOfSubmitted=changed/area if area else None)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--origin', required=True)
    parser.add_argument('--bundle-dir', type=Path, required=True)
    parser.add_argument('--out', type=Path)
    args = parser.parse_args()
    if urlparse(args.origin).hostname not in {'127.0.0.1', 'localhost', '::1'}:
        parser.error('--origin must be the prepared local server')
    manifest_bytes = (args.bundle_dir/'manifest.json').read_bytes()
    manifest = json.loads(manifest_bytes)
    eggs = {row['code']: row for row in manifest['eggs']}
    started = time.monotonic()
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        try:
            page = browser.new_page(**SIZES['desktop'])
            served = page.request.get(args.origin.rstrip('/')+'/api/oddballz/bundle/manifest.json', timeout=20000)
            if not served.ok or served.json() != manifest:
                raise RuntimeError('The supplied bundle differs from the served manifest')
            page.add_init_script(OBSERVE)
            errors = []
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.goto(args.origin.rstrip('/')+'/oddballz/', timeout=40000)
            enter(page)
            page.wait_for_function("()=>Number(document.querySelector('#oddballz-playpen')?.dataset.updates)>0", timeout=60000)
            results, codes = [], []
            for code, drop in zip(['HK','QP','AN','WA','DI'], [(500,360),(240,360),(370,220),(620,220),(120,220)]):
                if errors or time.monotonic()-started>180:
                    raise RuntimeError(f'Stock hatch setup exceeded its budget or raised a page error: {errors}')
                egg = eggs[code]
                assert egg['tray']==1
                dx,dy = shelf_frame_middle(args.bundle_dir, 'Egg'+'ABCDEFGHIJKL'[egg['slot']-1])
                sx,sy,*_ = map(int,page.evaluate(DATA)['shelf'].split(','))
                def move(x,y):
                    left,top,w,h,sw,sh = page.evaluate("""()=>{const c=document.querySelector('#oddballz-playpen'),
                      r=c.getBoundingClientRect();return [r.left,r.top,r.width,r.height,c.width,c.height]}""")
                    page.mouse.move(left+(x+.5)*w/sw,top+(y+.5)*h/sh)
                def tick():
                    n = page.evaluate(UPDATES)
                    page.wait_for_function("n=>Number(document.querySelector('#oddballz-playpen').dataset.updates)>n",arg=n,timeout=3000)
                move(sx+dx,sy+dy);tick()
                page.mouse.down();tick()
                move(*drop);tick();tick()
                page.mouse.up();tick()
                codes.append(code)
                page.wait_for_function("""expected=>{const d=document.querySelector('#oddballz-playpen').dataset;
                  const out=(d.creatures||'').split(' ').map(x=>x.split(':')[0]);return expected.every(code=>out.includes(code))}""",
                                       arg=codes,timeout=35000)
                if len(codes) in (1,2,5):
                    page.mouse.move(1,1)
                    results.append(measure(page,codes))
            if errors:
                raise RuntimeError(str(errors))
            report = dict(chromium=browser.version,manifestSha256=hashlib.sha256(manifest_bytes).hexdigest(),
                          elapsedSeconds=time.monotonic()-started,results=results)
        finally:
            browser.close()
    data = json.dumps(report,indent=2)
    if args.out:
        args.out.parent.mkdir(parents=True,exist_ok=True)
        args.out.write_text(data+'\n',encoding='utf-8')
    print(data)


if __name__ == '__main__':
    main()
