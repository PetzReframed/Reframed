"""Compare native Canvas2D submissions of the same Oddballz dirty rectangle.

Run python -m tests.oddballz.probe_dirty_rectangle_upload. Uses synthetic opaque
stage pixels in Chromium. No running game, assets or server are required.
Add --moving-crate for two pairs of authored Shelf drags using native playpen
zoom at 1x and 2x. This mode uses the temporary authored bundle server.
"""
import argparse
import json
import os
from pathlib import Path
from statistics import median

from playwright.sync_api import sync_playwright
from tests.shared.browser_launch_guard import guarded


PROBE = r"""() => {
 const modes=['stage','band','packed'],results=[];
 function context(w,h){
  const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
  document.body.replaceChildren(canvas);return canvas.getContext('2d');
 }
 function sender(ctx,image,mode){
  let tile;
  return box=>{
   if(!box)return;
   const [x,y,w,h]=box,stride=image.width*4;
   if(mode==='stage')ctx.putImageData(image,0,0,x,y,w,h);
   else if(mode==='band'){
    const band=new ImageData(image.data.subarray(y*stride,(y+h)*stride),image.width,h);
    ctx.putImageData(band,0,y,x,0,w,h);
   }else{
    if(tile?.width!==w||tile.height!==h)tile=new ImageData(w,h);
    for(let row=0;row<h;row++){
     const from=(y+row)*stride+x*4;
     tile.data.set(image.data.subarray(from,from+w*4),row*w*4);
    }
    ctx.putImageData(tile,x,y);
   }
  };
 }
 const median=values=>{const a=values.slice().sort((x,y)=>x-y),i=a.length>>1;return (a[i-1]+a[i])/2;};
 for(const [width,height] of [[375,300],[1280,757]]){
  const image=new ImageData(width,height),bytes=image.data;
  for(let i=0;i<bytes.length;i+=4){bytes[i]=(i>>>2)&255;bytes[i+1]=(i>>>6)&255;bytes[i+2]=79;bytes[i+3]=255;}
  for(const [name,bw,bh] of [['one creature',90,110],['separated creatures',width-38,height-67],['idle',0,0]]){
   const boxAt=i=>bw?[13+(i%3),17+(i%2),bw+(i%2),bh]:null;
   // Check external edits both within and outside an upload, and after a frame with no damage.
   const box=boxAt(0),reference=bytes.slice(),pixel=(x,y)=>4*(y*width+x);
   const marks=[[2,2],[15,19],[13+(bw>>1),17+(bh>>1)]];
   for(const [x,y] of marks)reference.set([255,0,255,255],pixel(x,y));
   if(box)for(let y=box[1];y<box[1]+box[3];y++){
    const start=pixel(box[0],y),end=start+4*box[2];reference.set(bytes.subarray(start,end),start);
   }
   for(const mode of modes){
    const ctx=context(width,height);ctx.putImageData(image,0,0);ctx.fillStyle='#ff00ff';
    for(const [x,y] of marks)ctx.fillRect(x,y,1,1);
    sender(ctx,image,mode)(box);
    const actual=ctx.getImageData(0,0,width,height).data,mismatch=actual.findIndex((v,i)=>v!==reference[i]);
    if(mismatch!==-1)throw Error(mode+' '+name+' pixel byte '+mismatch);
   }
   if(!box){results.push({width,height,name,externalEditsPreserved:true});continue;}
   const samples=[],iterations=width>1000&&bw>1000?12:48;
   for(let round=0;round<9;round++){
    const sample={};
    for(let k=0;k<modes.length;k++){
     const mode=modes[(round+k)%modes.length],ctx=context(width,height),send=sender(ctx,image,mode);
     ctx.putImageData(image,0,0);send(boxAt(0));
     // This pixel is covered in every submission. No canvas reads inside the timed loop.
     const at=pixel(19,20),start=performance.now();
     for(let i=0;i<iterations;i++){bytes[at]=i;send(boxAt(i));}
     const end=performance.now(),read=ctx.getImageData(19,20,1,1).data;
     const flushed=performance.now();if(read[0]!==iterations-1||read[3]!==255)throw Error('Stale timed upload');
     sample[mode]={submitMs:(end-start)/iterations,throughReadbackMs:(flushed-start)/iterations};
    }
    if(round>=3)samples.push(sample);
   }
   const medians={};
   for(const mode of modes){
    medians[mode]={};
    for(const metric of ['submitMs','throughReadbackMs']){
     medians[mode][metric]=median(samples.map(row=>row[mode][metric]));
    }
   }
   results.push({width,height,name,box,iterations,medians,samples});
  }
 }
 return results;
}"""


def moving_crate(browser):
    from tests.oddballz.authored_playpen_server import authored_playpen_server

    driver = Path(__file__).with_name('moving-crate-probe.mjs').read_text(encoding='utf-8')
    results = []
    reference = None
    with authored_playpen_server() as (origin, _):
        for zoom in (1, 2, 2, 1):
            width, height = 1280*zoom, 960*zoom
            page = browser.new_page(viewport={'width': width, 'height': height}, device_scale_factor=1)
            try:
                page.route('**/crate-probe.mjs', lambda route: route.fulfill(content_type='text/javascript', body=driver))
                page.route('**/crate-probe.html', lambda route: route.fulfill(content_type='text/html',
                           body='<!doctype html><style>*{margin:0}canvas{display:block;image-rendering:pixelated}</style><canvas></canvas>'))
                page.goto(origin+'/crate-probe.html', timeout=10000)
                page.evaluate("""([width,height])=>{
                  (async()=>{
                   const {movingCrate}=await import('/crate-probe.mjs');
                   const assets=await import('/oddballz/bundle.js'),api=await import('/oddballz/playpen.js');
                   const bundle=await assets.openOddballzBundle(),scene=await assets.loadOddballzPlaypen(bundle);
                   Object.assign(scene,await assets.loadOddballzHatching(bundle,scene,1));
                   window.result=await movingCrate({api,scene,width,height,canvas:document.querySelector('canvas'),
                    nextFrame:()=>new Promise(resolve=>requestAnimationFrame(resolve))});
                  })().catch(error=>{window.probeError=String(error.stack||error);});
                }""", [width, height])
                page.wait_for_function('()=>window.result || window.probeError', timeout=30000)
                error = page.evaluate('window.probeError')
                if error:
                    raise RuntimeError(error)
                row = page.evaluate('window.result')
            finally:
                page.close()
            frames = row['frames']
            assert row['zoom'] == zoom and row['css'] == {'width': width, 'height': height}
            assert row['stage'] == {'width': 1280, 'height': 960} and len(frames) == 24
            assert len({tuple(f['shelf']) for f in frames}) == len(frames), 'Shelf stopped moving'
            snapshot = (row['pixelHash'], [(f['shelf'], f['box']) for f in frames])
            if reference is None:
                reference = snapshot
            assert snapshot == reference, 'zoom changed the logical trajectory, dirty bounds or final image'
            row['medianMs'] = {k: median(f[k] for f in frames) for k in (
                'indexedDrawMs', 'diffMs', 'uploadMs', 'rAFIntervalMs', 'afterUploadToRAFMs')}
            results.append(row)
    return results


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--moving-crate', action='store_true')
    args = parser.parse_args()
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(**guarded('chromium', {'headless': True}))
        try:
            if args.moving_crate:
                print(json.dumps({'chromium': browser.version, 'gpuAllowed': os.getenv('PETZ_CHECK_GPU') == '1',
                                  'results': moving_crate(browser)}))
                return
            page = browser.new_page(viewport={'width': 1280, 'height': 800})
            report = {'chromium': browser.version, 'gpuAllowed': os.getenv('PETZ_CHECK_GPU') == '1',
                      'results': page.evaluate(PROBE)}
            print(json.dumps(report))
        finally:
            browser.close()


if __name__ == '__main__':
    main()
