"""Verify each Kitchen's open fridge extends into the displayed left wing."""

import base64
import os
import time
from pathlib import Path

from tests.petz.native_application_context import native

FRIDGE = """R=>{
  const {world}=R.owners,cabinet=world.global66a820.fieldc6c.execution;
  const open=cabinet.field353c===2;
  const rect=open?[cabinet.field3c70,cabinet.field3c74,cabinet.field3c78,cabinet.field3c7c]:
                  [cabinet.field3c60,cabinet.field3c64,cabinet.field3c68,cabinet.field3c6c];
  const shell=world.getShlGlobals();
  return [open,Math.floor((rect[0]+rect[2])/2)+shell.field2bc,Math.floor((rect[1]+rect[3])/2)+shell.field2c0];
}"""

# Each edition's name, its lighting keys with the open fridge picture each one shows, the picture
# size and how many columns the door reaches left of x448. The stock door serves both lighting states.
EDITIONS = {
    False: ('Petz 5 Kitchen', {'kitchen': 'kitchen-fridge-door', 'kitchenn': 'kitchen-fridge-door'}, 261, 366, 25),
    True: ('Restored Kitchen', {'p4-kitchen': 'p4-kitchen-fridge-door', 'p4-kitchenn': 'p4-kitchenn-fridge-door'}, 236, 397, 14),
}

# Independent golden pixels come from the actual shipped backdrops and RGBA DoorA pictures.
# Only opaque exterior pixels that differ visibly from the closed wing can prove the change.
SAMPLES = """async ([doors,width,height,left,stock])=>{
  const {decodeIntroPicture}=await import('/petz/browser-intro-pages.js');
  async function picture(name){
    const url='/content/images/wide-'+name+'.jxl',res=await fetch(url);
    if(!res.ok)throw Error(url+' '+res.status);
    return decodeIntroPicture(await res.blob(),url);
  }
  const keys=Object.keys(doors),[day,night,dayDoor,nightDoor]=await Promise.all([...keys,...Object.values(doors)].map(picture));
  if([dayDoor,nightDoor].some(door=>door.width!==width||door.height!==height))throw Error('Unexpected fridge artwork dimensions');
  function samples(bg,door){
    if(bg.width!==1920||bg.height!==1080)throw Error('Unexpected Kitchen artwork dimensions');
    const rows=[],rgb=(a,k)=>a[k]<<16|a[k+1]<<8|a[k+2];
    // The restored rounded door has only a narrow opaque edge in the wing.
    // Sample its full height at native resolution rather than only its top.
    for(let y=12;y<(stock?153:height-12);y+=stock?7:1)for(let x=448-left;x<448;x+=stock?2:1){
      const i=(y*bg.width+x)*4,j=(y*door.width+x-448+left)*4;
      if(door.rgba[j+3]!==255)continue;
      if(Math.max(...[0,1,2].map(c=>Math.abs(bg.rgba[i+c]-door.rgba[j+c])))<30)continue;
      rows.push([x-448+left,y,rgb(bg.rgba,i),rgb(door.rgba,j)]);
    }
    return rows;
  }
  // In the original stock DoorA these x=0 pixels are all the clip outline RGB (54,50,7).
  const edge=[];
  for(let y=12;stock&&y<153;y+=7){
    const j=(y*dayDoor.width+25)*4,r=dayDoor.rgba[j],g=dayDoor.rgba[j+1],b=dayDoor.rgba[j+2];
    if(dayDoor.rgba[j+3]===255&&Math.max(Math.abs(r-54),Math.abs(g-50),Math.abs(b-7))>=30)
      edge.push([y,r<<16|g<<8|b]);
  }
  function rangeFace(bg){
    const points=[];
    // Read pixels on the original side of the cut, inside the burner and first knob.
    for(let y=134;y<191;y+=3)for(let x=1436;x<1472;x+=3){
      const i=(y*1920+x)*4;
      if(bg.rgba[i+3]===255)points.push([x,y,bg.rgba[i]<<16|bg.rgba[i+1]<<8|bg.rgba[i+2]]);
    }
    return points;
  }
  // Only the stock pictures paint half of the stove over the classic room.
  return {left,height,wings:{[keys[0]]:samples(day,dayDoor),[keys[1]]:samples(night,nightDoor)},edge,
    range:stock?{[keys[0]]:rangeFace(day),[keys[1]]:rangeFace(night)}:{}};
}"""

# Stock backdrop JXLs omit the classic center. Read its true native color from the
# installed bottom-up backdrop before the cabinet actor is drawn.
CLOSED_EDGE = """(R,C,G,points)=>{
  const {world,heap}=R.owners,s=world.wideRoomBackground();
  if(!s||s.field14!==1920||s.field18!==1080)return null;
  const data=heap.bytes(s.field94);
  return points.map(([y])=>{const i=(1079-y)*s.field1c+448*3;return data[i+2]<<16|data[i+1]<<8|data[i];});
}"""

# A pet can perch on the dishwasher across the narrow strip being checked.
# Translate its native sprite bounds to the same canvas as the golden samples.
PET_BOUNDS = """async R=>{
  const {isNativeBreedVtable}=await import('/petz/native-breed-startup-values.js');
  const {world,manager}=R.owners,{field2bc:x,field2c0:y}=world.getShlGlobals();
  const bounds=[];
  for(const actor of manager.actors.slice(0,manager.actorCount)){
    const e=actor?.execution;
    if(e?.field3b64===world.global66a820&&isNativeBreedVtable(e.field0))
      bounds.push([x+e.field140,y+e.field144,x+e.field148,y+e.field14c]);
  }
  return bounds;
}"""

DISPLAYED = """([samples,open,capture,closedEdge,pets,diagnostic=false])=>{
  const workspace=document.querySelector('[data-wide-room-presented-key]:not([data-wide-room-loading])');
  const rows=samples.wings[workspace?.dataset.wideRoomPresentedKey];
  if(!rows)return diagnostic?{presented:workspace?.dataset.wideRoomPresentedKey??null}:false;
  const canvas=workspace?.querySelector('[data-petz-main-window] [data-desktop-client] canvas');
  if(!canvas||canvas.width!==1920||canvas.height!==1080)return diagnostic?{canvas:canvas?[canvas.width,canvas.height]:null}:false;
  const w=samples.left+1,h=samples.height,sample=new OffscreenCanvas(w,h),ctx=sample.getContext('2d');
  ctx.drawImage(canvas,448-samples.left,0,w,h,0,0,w,h);
  const data=ctx.getImageData(0,0,w,h).data;
  const visible=rows.filter(([x,y])=>!pets.some(([l,t,r,b])=>
    x+448-samples.left>=l&&x+448-samples.left<r&&y>=t&&y<b));
  const matching=visible.filter(([x,y,closed,opened])=>{
    const i=(y*w+x)*4;
    return (data[i]<<16|data[i+1]<<8|data[i+2])===(open?opened:closed);
  }).length;
  if(visible.length<Math.max(30,rows.length*.5)||matching<visible.length*.9)
    return diagnostic?{part:'wing',matching,visible:visible.length,total:rows.length,pets,key:workspace.dataset.wideRoomPresentedKey}:false;
  const edgeMatches=samples.edge.filter(([y,opened],k)=>{
    const i=(y*w+samples.left)*4;
    return (data[i]<<16|data[i+1]<<8|data[i+2])===(open?opened:closedEdge[k]);
  }).length;
  if(edgeMatches<samples.edge.length*.9)return diagnostic?{part:'edge',matching:edgeMatches,total:samples.edge.length}:false;
  const range=samples.range[workspace.dataset.wideRoomPresentedKey]??[];
  const patch=new OffscreenCanvas(36,57),rangeCtx=patch.getContext('2d');
  rangeCtx.drawImage(canvas,1436,134,36,57,0,0,36,57);
  const pixels=rangeCtx.getImageData(0,0,36,57).data;
  if(range.filter(([x,y,rgb])=>{
    const i=((y-134)*36+x-1436)*4;
    return (pixels[i]<<16|pixels[i+1]<<8|pixels[i+2])===rgb;
  }).length<range.length*.9)return false;
  if(!capture)return true;
  // Capture this same published frame, including the fridge, dishwasher and stove, pixel for pixel.
  const image=document.createElement('canvas');image.width=1560;image.height=410;
  image.getContext('2d').drawImage(canvas,180,0,1560,410,0,0,1560,410);
  return image.toDataURL('image/png').split(',')[1];
}"""


def check_wide_kitchen_fridge(page, wait_ticks, restored=False):
    name, doors, width, height, left = EDITIONS[restored]
    workspace = page.locator(','.join(f'[data-wide-room-presented-key="{key}"]' for key in doors))
    workspace.wait_for(timeout=60000)
    client = workspace.locator('[data-petz-main-window] [data-desktop-client]')
    samples = page.evaluate(SAMPLES, [doors, width, height, left, not restored])
    if not restored:
        assert len(samples['edge']) >= 12, 'Missing repaired DoorA clip-outline samples at x448'
    for key, rows in samples['wings'].items():
        assert len(rows) >= 30, f'{key} fridge has only {len(rows)} distinguishable opaque samples west of x448'
        if not restored:
            assert len(samples['range'][key]) >= 100, f'{key} is missing the painted half of the stove'

    screenshots = os.environ.get('PETZ_ROOM_SCREENSHOTS')

    def set_open(desired, proof=None):
        opened, x, y = native(page, FRIDGE)
        if opened != desired:
            px, py = client.evaluate("""(element,[x,y])=>{
              const r=element.getBoundingClientRect();
              return [r.left+x*r.width/element.clientWidth,r.top+y*r.height/element.clientHeight];
            }""", [x, y])
            page.mouse.move(px, py)
            page.mouse.down()
            try:
                wait_ticks(3)
            finally:
                page.mouse.up()
            wait_ticks(2)
        assert native(page, FRIDGE)[0] == desired, {'fridgeOpen': desired}
        capture = bool(screenshots and proof)
        deadline = time.monotonic() + 20
        while True:
            closed_edge = [] if desired else native(page, CLOSED_EDGE, samples['edge'])
            pets = native(page, PET_BOUNDS)
            result = page.evaluate(DISPLAYED, [samples, desired, capture, closed_edge, pets]) if closed_edge is not None else False
            if result:
                break
            if time.monotonic() >= deadline:
                if screenshots:
                    out = Path(screenshots)
                    out.mkdir(parents=True, exist_ok=True)
                    page.screenshot(path=out / f'{name} fridge failed.png')
                raise AssertionError({'publishedFridgePixels': 'open' if desired else 'closed',
                                      'details': page.evaluate(DISPLAYED, [samples, desired, False, closed_edge, pets, True])})
            page.wait_for_timeout(100)
        if capture:
            out = Path(screenshots)
            out.mkdir(parents=True, exist_ok=True)
            (out / f'{name} fridge {proof}.png').write_bytes(base64.b64decode(result))
    initially_open = native(page, FRIDGE)[0]
    set_open(False)
    set_open(True, 'open')
    set_open(False, 'reclosed')
    if initially_open:
        set_open(True)
