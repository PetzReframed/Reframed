"""Read the named Case actor and compare its live rectangle with stable Family Room pixels."""
import base64
import math
import time


ACTOR = """(R,C,G,want)=>{
 const {world:w,heap:h,manager,windows}=R.owners,c=w.global66ab54.execution,area=w.global66a820;
 const txt=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));
 const a=[c.field3d98.fieldc,c.field3da8.fieldc].find(p=>p&&txt(h.bytes(p,0x3696,256))===want.pet);
 const el=windows.clientElement(w.getShlGlobals().field540),v=el.getBoundingClientRect();
 const xy=(x,y)=>[v.left+x*v.width/el.clientWidth,v.top+y*v.height/el.clientHeight];
 const box=s=>[...xy(s.field140,s.field144),...xy(s.field148,s.field14c)];
 const active=manager.actors.slice(0,manager.actorCount);
 const d=active.find(p=>p?.execution?.field0?.address===0x5bad18&&h.token(p.execution.field3b64)===h.token(c.field3430))?.execution;
 const ignore=[box(c)];if(d)ignore.push(box(d));
 let click=null,pick=null;
 const free=[c.field3d98,c.field3da8].findIndex(slot=>!slot.fieldc);
 if(!a&&free>=0){
  const bytes=h.bytes(w.global66ab54,0x3c74+16*free,16),r=new DataView(bytes.buffer,bytes.byteOffset,16);
  pick=xy((r.getInt32(0,true)+r.getInt32(8,true))/2,(r.getInt32(4,true)+r.getInt32(12,true))/2);
 }
 if(a){
  const s=a.execution;
  if(txt(h.bytes(a,0x3694+0x102,256))!==want.name||txt(h.bytes(a,0x3694+0x202,260))!==want.path||
     new DataView(h.bytes(a,0x3692,2).slice().buffer).getInt16(0,true)!==want.number)throw Error('Unexpected named Case breed');
  if(d?.flag3c94&&d.field3c60===0){
   const x=(d.field3c68+d.field3c70)/2,y=(d.field3c6c+d.field3c74)/2;
   const inside=x>=d.field3c78&&x<d.field3c80&&y>=d.field3c7c&&y<d.field3c84;
   if(d.flag3c66)click=xy((d.field3c78+d.field3c80)/2,(d.field3c7c+d.field3c84)/2);
   else if(!inside)click=xy(x,y);
  }
 }
 const p=a?.execution, out=p&&p.field3b58?.fieldc===area&&![13,14,15,16].includes(p.field3d04);
 const palette=w.getNativeBitmapDibPalette(),b=palette instanceof Uint8Array?palette:palette.backing;
 return {area:txt(Uint8Array.from(area.field32a)),out:!!out,rect:p?box(p):null,ignore,click,pick,
  ink:Array.from({length:10},(_,i)=>{const k=(140+i)*4;return b[k+2]<<16|b[k+1]<<8|b[k];}),
  viewport:[v.left,v.top,v.right??v.left+v.width,v.bottom??v.top+v.height]};
}"""

# Sample exact CSS pixels on a two-pixel grid; the hosted viewport has device scale one.
SAMPLE = """async png=>{
 const b=await createImageBitmap(new Blob([Uint8Array.from(atob(png),c=>c.charCodeAt(0))],{type:'image/png'}));
 const c=document.createElement('canvas');c.width=b.width;c.height=b.height;
 const ctx=c.getContext('2d');ctx.drawImage(b,0,0);b.close();
 const d=ctx.getImageData(0,0,c.width,c.height).data;
 const rows=[];for(let y=0;y<c.height;y+=2){let s='';for(let x=0;x<c.width;x+=2){
  const at=4*(y*c.width+x);s+=String.fromCharCode(d[at],d[at+1],d[at+2]);}rows.push(s);}
 return [(c.width+1)>>1,(c.height+1)>>1,btoa(rows.join(''))];
}"""


def inside(x, y, rect):
    return rect and rect[0] <= x < rect[2] and rect[1] <= y < rect[3]


def score(refs, frame, rect, avoid, viewport, ink, outer=None):
    """Compare only stable reference pixels clear of the actor, Door and Case in both samples."""
    width, height, pixels = frame
    x0, y0, x1, y1 = rect
    changed = coloured = ring = quiet = 0
    ink = set(ink)
    for y in range(max(0, math.floor((y0-8)/2)), min(height, math.ceil((y1+8)/2))):
        for x in range(max(0, math.floor((x0-8)/2)), min(width, math.ceil((x1+8)/2))):
            xx, yy = x*2, y*2
            if not inside(xx, yy, viewport) or any(inside(xx, yy, r) for r in avoid):
                continue
            pos = 3*(y*width+x)
            old = refs[0][pos:pos+3]
            if old != refs[1][pos:pos+3]:
                continue
            now = pixels[pos:pos+3]
            if inside(xx, yy, rect):
                if old != now:
                    changed += 1
                    coloured += int.from_bytes(now, 'big') in ink
            elif not inside(xx, yy, outer):
                ring += 1
                quiet += old == now
    return changed, coloured, ring, quiet


def check_named_scene(game, spec):
    from tests.petz.check_browser_custom_breeds import native
    page = game.page
    want = dict(pet=spec.pet, name=spec.name, path=spec.native_path, number=spec.number)
    def state():
        s = native(page, ACTOR, want)
        assert s['area'] == 'Family Room', s['area']
        return s
    def sample():
        a = state()
        width,height,encoded = page.evaluate(SAMPLE,base64.b64encode(page.screenshot(scale='css')).decode())
        return a,state(),(width,height,base64.b64decode(encoded))
    page.mouse.move(3,3)
    first = sample()
    game.ticks(3)
    second = sample()
    avoid = [r for a,b,_ in (first,second) for s in (a,b) for r in [s['rect'],*s['ignore']] if r]
    refs = [first[2][2],second[2][2]]
    best = None
    admissions = 0
    until = time.monotonic()+90
    for i in range(60):
        if time.monotonic() >= until:
            break
        s = state()
        if s['pick'] and admissions < 2:
            admissions += 1
            page.mouse.move(*s['pick']);page.mouse.down();game.ticks(2);page.mouse.up()
            command = page.locator('[data-native-popup=true]').get_by_text(f'{spec.pet} the {spec.name}',exact=True)
            command.wait_for(state='visible',timeout=8000)
            if command.is_enabled():
                command.click()
            else:
                page.keyboard.press('Escape')
            page.mouse.move(3,3)
        elif not s['out'] and s['click'] and i%5==0:
            page.mouse.move(*s['click']);page.mouse.down();game.ticks(2);page.mouse.up();page.mouse.move(3,3)
        game.ticks(6)
        if not state()['out']:
            continue
        a,b,frame = sample()
        if not a['out'] or not b['out']:
            continue
        assert first[2][:2] == second[2][:2] == frame[:2]
        # The screenshot lies between two native reads. Count inside both live
        # rectangles, and exclude both Case and Door at either end.
        rect=[max(a['rect'][0],b['rect'][0]),max(a['rect'][1],b['rect'][1]),
              min(a['rect'][2],b['rect'][2]),min(a['rect'][3],b['rect'][3])]
        if rect[2]<=rect[0] or rect[3]<=rect[1]:
            continue
        outer=[min(a['rect'][0],b['rect'][0]),min(a['rect'][1],b['rect'][1]),
               max(a['rect'][2],b['rect'][2]),max(a['rect'][3],b['rect'][3])]
        result=score(refs,frame,rect,avoid+a['ignore']+b['ignore'],b['viewport'],b['ink'],outer)
        changed,coloured,ring,quiet=result
        if best is None or result>best:
            best=result
        if changed>=48 and (spec.folder!='Catz' or coloured>=24) and ring>=24 and quiet>=0.9*ring:
            return
    raise AssertionError(f'{spec.pet} had no verified room pixels after reopening: {best}')
