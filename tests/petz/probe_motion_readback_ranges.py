"""Replay an archived motion census on a real Chromium worker OffscreenCanvas.

python -m tests.petz.probe_motion_readback_ranges after/worker-motion-volume.json --out ranges.json

Uses synthetic opaque and transparent endpoint pixels. Compares one dense Canvas
read with disjoint reads packed into one transferable buffer. Region planning,
transfer, composition and visible uploads are outside these timings.
"""
import argparse
import json
from pathlib import Path

from playwright.sync_api import sync_playwright
if not __package__: import os as _os, sys as _sys; _sys.path.insert(0, _os.path.join(_os.path.dirname(_os.path.abspath(__file__)), '..', 'shared')); import browser_launch_guard  # started as a script: keeps Chromium off the GPU (tests/shared/browser_launch_guard.py)


def intersect(a, b):
    x, y, right, bottom = max(a[0], b[0]), max(a[1], b[1]), min(a[2], b[2]), min(a[3], b[3])
    return (x, y, right, bottom) if x < right and y < bottom else None


def regions(patch, divisions):
    """Within each grid cell, read one rectangle covering all intersecting swept ink."""
    x, y, right, bottom = patch['patch']
    width, height = right - x, bottom - y
    result = []
    sweeps = [layer['inkSweep'] for layer in patch['layers'] if layer['inkSweep']]
    for j in range(divisions):
        for i in range(divisions):
            cell = (x + width*i//divisions, y + height*j//divisions,
                    x + width*(i+1)//divisions, y + height*(j+1)//divisions)
            ink = [r for s in sweeps if (r := intersect(cell, s))]
            if ink:
                result.append([min(r[0] for r in ink), min(r[1] for r in ink),
                               max(r[2] for r in ink), max(r[3] for r in ink)])
    return result


WORKER = """self.onmessage=({data:frames})=>{
 try{
  const modes=['dense','grid4','grid8'];
  const width=frames[0].viewport[2],height=frames[0].viewport[3];
  const contexts=modes.map(()=>new OffscreenCanvas(width,height).getContext('2d'));
  const image=contexts[0].createImageData(width,height),samples=[];
  function paint(seed){
   const d=image.data;
   for(let y=0,i=0;y<height;y++)for(let x=0;x<width;x++,i+=4){
    if((x+3*y+seed)%31===0)d[i]=d[i+1]=d[i+2]=d[i+3]=0;
    else{d[i]=(x+seed)&255;d[i+1]=(7*y+seed)&255;d[i+2]=(x^y^seed)&255;d[i+3]=255;}
   }
  }
  function read(ctx,rects,total){
   if(rects.length===1){const [x,y,X,Y]=rects[0];return ctx.getImageData(x,y,X-x,Y-y).data;}
   const bytes=new Uint8ClampedArray(total);let pos=0;
   for(const [x,y,X,Y] of rects){const part=ctx.getImageData(x,y,X-x,Y-y).data;bytes.set(part,pos);pos+=part.length;}
   return bytes;
  }
  function verify(rects,bytes){
   let at=0;
   for(const [x,y,X,Y] of rects)for(let row=y;row<Y;row++)for(let col=x;col<X;col++){
    const src=(row*width+col)*4,inside=row>=0&&col>=0&&row<height&&col<width;
    for(let k=0;k<4;k++)if(bytes[at++]!==(inside?image.data[src+k]:0))throw Error('Incorrect pixel at '+[col,row,k]);
   }
  }
  // Two warm-up frames. Rotate submission order to balance each mode's place in the round.
  for(let n=-2;n<frames.length;n++){
   const f=frames[Math.max(n,0)],measure=n>=0;
   paint(n+3);
   for(let i=0;i<modes.length;i++){
    const index=(n+3+i)%3,mode=modes[index],ctx=contexts[index],rects=f[mode];
    const size=rects.reduce((sum,[x,y,X,Y])=>sum+4*(X-x)*(Y-y),0);
    ctx.putImageData(image,0,0);
    const start=performance.now(),bytes=read(ctx,rects,size),ms=performance.now()-start;
    if(measure)samples.push({frame:n,mode,reads:rects.length,bytes:size,ms});
    // Byte verification is outside the stopwatch on each mode's independent canvas.
    verify(rects,bytes);
   }
  }
  postMessage({samples});
 }catch(e){postMessage({error:String(e.stack??e)});}
}"""


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('census', type=Path)
    parser.add_argument('--out', required=True, type=Path)
    args = parser.parse_args()
    census = json.loads(args.census.read_text(encoding='utf-8'))
    patches = census['patches']
    if census['error'] or not 1 <= len(patches) <= 24:
        parser.error('Expected one complete bounded census of at most 24 patches.')
    frames = [dict(viewport=p['viewport'], dense=[p['patch']], grid4=regions(p, 4), grid8=regions(p, 8)) for p in patches]
    if any(f['viewport'] != frames[0]['viewport'] for f in frames):
        parser.error('Choose a census with a constant viewport.')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(headless=True)
        try:
            page = browser.new_page()
            result = page.evaluate("""([src,frames])=>new Promise((resolve,reject)=>{
             const url=URL.createObjectURL(new Blob([src],{type:'text/javascript'})),w=new Worker(url);
             function done(error,data){clearTimeout(timer);w.terminate();URL.revokeObjectURL(url);error?reject(Error(error)):resolve(data);}
             const timer=setTimeout(()=>done('Worker readback exceeded 60 seconds'),60000);
             w.onerror=e=>done(e.message);w.onmessage=({data})=>done(data.error,data);w.postMessage(frames);
            })""", [WORKER, frames])
            result.update(chromium=browser.version, runtime=census['runtime'], room=census['room'],
                          source=args.census.name, frames=len(frames), scope='Worker Canvas read and contiguous packing')
        finally:
            browser.close()
    result['totals'] = {}
    for mode in ('dense', 'grid4', 'grid8'):
        rows = [r for r in result['samples'] if r['mode'] == mode]
        result['totals'][mode] = {k: sum(row[k] for row in rows) for k in ('reads', 'bytes', 'ms')}
    args.out.parent.mkdir(parents=True, exist_ok=True)
    args.out.write_text(json.dumps(result, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(result['totals']))


if __name__ == '__main__':
    main()
