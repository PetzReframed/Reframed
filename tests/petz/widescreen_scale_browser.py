"""Measure painted object sizes in physical screenshots of a DPR-1 production page."""
import base64
from tests.petz.native_application_context import native

SCENE = """(R,C,G,id)=>{
 const {world:w,heap:h,manager:m}=R.owners,s=w.getShlGlobals(),area=w.global66a820;
 const rect=(a,o)=>{const b=h.bytes(a,o,16),d=new DataView(b.buffer,b.byteOffset,16);return [0,4,8,12].map(i=>d.getInt32(i,true));};
 const actors=m.actors.slice(0,m.actorCount).filter(Boolean),pillow=actors.find(a=>a.execution.field0?.module?.container==='Toyz/Blue Pillow.toy'&&a.execution.field3b64===area);
 const pet=id&&actors.find(a=>(a.execution.field3694&65535)===id&&!(a.execution.field39a8&512));
 const row=a=>a?{token:h.token(a),rect:rect(a,0x140),held:a.execution.field3c38===w.global66a338}:null;
 const fire=area.fieldc6c;
 return {case:row(w.global66ab54),pillow:row(pillow),pet:pet&&{...row(pet),pose:pet.execution.field31b8,depth:pet.execution.field31f4},
  camera:[s.field2bc,s.field2c0],switch:rect(fire,0x3c60),burn:h.bytes(fire,0x3c70,1)[0],
  window:rect(area.fieldc70,0x140),open:h.bytes(area.fieldc70,0x3c60,1)[0]};
}"""
# The native Ballz call paints the same unscaled cat that Classic displays. In widescreen this
# call runs before foreground resampling. Measure the live call's changed pixels on that tick.
WATCH_PET = """async (R,C,G,id)=>{
 const w=R.owners.world,h=R.owners.heap;
 const {createNativeBallzDrawing}=await import('/petz/native-ballz-drawing.js');
 const saved=w.drawNativeBallz459140,draw=saved??createNativeBallzDrawing(w).draw;
 G.scalePetFrame=null;
 G.stopScalePetWatch=()=>{if(saved===undefined)delete w.drawNativeBallz459140;else w.drawNativeBallz459140=saved;};
 w.drawNativeBallz459140=function(actor,balls,dst,bounds,state){
  if((actor.execution.field3694&65535)!==id)return draw.call(this,actor,balls,dst,bounds,state);
  const raw=h.bytes(dst),d=new DataView(raw.buffer,raw.byteOffset,raw.byteLength),i=n=>d.getInt32(n,true);
  const ox=i(12),oy=i(16),height=i(24),stride=i(28),pixels=h.bytes(h.readPointer(dst,0x94));
  const l=Math.max(0,bounds.field0+ox),t=Math.max(0,bounds.field4+oy);
  const r=Math.min(i(20),bounds.field8+ox),b=Math.min(height,bounds.fieldc+oy);
  const width=r-l,row=y=>(height-1-y)*stride+l*3,copy=new Uint8Array(width*(b-t)*3);
  for(let y=t;y<b;y++)copy.set(pixels.subarray(row(y),row(y)+width*3),(y-t)*width*3);
  const pose=actor.execution.field31b8,depth=actor.execution.field31f4;
  const result=draw.call(this,actor,balls,dst,bounds,state);
  let x0=r,x1=l-1,y0=b,y1=t-1;
  const colors=[];
  for(let y=t;y<b;y++)for(let x=l;x<r;x++){
   const j=row(y)+(x-l)*3,k=((y-t)*width+x-l)*3;
   if(Math.max(Math.abs(copy[k]-pixels[j]),Math.abs(copy[k+1]-pixels[j+1]),Math.abs(copy[k+2]-pixels[j+2]))<=38)continue;
   if((x-l)%5===0&&(y-t)%5===0)colors.push([x-ox,y-oy,pixels[j+2],pixels[j+1],pixels[j]]);
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);
  }
  G.scalePetFrame={size:[x1-x0+1,y1-y0+1],pose,depth,colors,tick:w.getShlGlobals().field368};
  return result;
 };
 return true;
}"""
SCREEN = """async ([screen,boxes,background,samples])=>{
 async function decode(data){
  const blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}),img=await createImageBitmap(blob);
  const c=new OffscreenCanvas(img.width,img.height),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0);img.close();return ctx.getImageData(0,0,c.width,c.height);
 }
 const img=await decode(screen),before=background&&await decode(background),out={};
 if(samples){
  let mismatch=0,first=null;
  for(const [x,y,r,g,b] of samples){
   const i=(y*img.width+x)*4,actual=Array.from(img.data.subarray(i,i+3));
   if(r!==actual[0]||g!==actual[1]||b!==actual[2]){
    mismatch++;first??={x,y,expected:[r,g,b],actual};
   }
  }
  out.colors={samples:samples.length,mismatch,first};
 }

 for(const [key,[l,t,r,b]] of Object.entries(boxes)){
  if(key.startsWith('pixels')){
   const bytes=[],colors=new Set();
   for(let y=Math.round(t);y<Math.round(b);y++)for(let x=Math.round(l);x<Math.round(r);x++){
    const i=(y*img.width+x)*4;
    bytes.push(img.data[i],img.data[i+1],img.data[i+2]);colors.add((img.data[i]<<16)|(img.data[i+1]<<8)|img.data[i+2]);
   }
   const hash=await crypto.subtle.digest('SHA-256',Uint8Array.from(bytes));
   out[key]={sha256:Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join(''),colors:colors.size};
   continue;
  }
  let loX=img.width,loY=img.height,hiX=-1,hiY=-1,longest=0,inside=null;
  for(let y=Math.max(0,Math.floor(t));y<Math.min(img.height,Math.ceil(b));y++){
   let run=0;
   for(let x=Math.max(0,Math.floor(l));x<Math.min(img.width,Math.ceil(r));x++){
    const i=(img.width*y+x)*4,R=img.data[i],G=img.data[i+1],B=img.data[i+2];
    const match=key==='case'?R>=238&&R<=249&&G>=210&&G<=226&&B>=105&&B<=128:
     key==='pillow'?R<65&&G>42&&G<86&&B>100&&B>G*1.45:
     key==='handle'?R>=74&&R<=92&&G>=41&&G<=60&&B<=17:
     key==='fileText'?Math.max(R,G,B)<110:
     key==='fireplace'?R>105&&R>2.0*G&&G>B&&B<90:
     Math.max(Math.abs(R-before.data[i]),Math.abs(G-before.data[i+1]),Math.abs(B-before.data[i+2]))>38;
    if(!match){run=0;continue;}
    loX=Math.min(loX,x);loY=Math.min(loY,y);hiX=Math.max(hiX,x);hiY=Math.max(hiY,y);
    if(++run>longest){longest=run;inside=[x-Math.floor(run/2),y];}
   }
  }
  if(hiX<loX)throw Error('No painted pixels for '+key+' in '+JSON.stringify([l,t,r,b]));
  out[key]={box:[loX,loY,hiX+1,hiY+1],size:[hiX-loX+1,hiY-loY+1],inside};
 }
 return out;
}"""


def encoded(png):
    return base64.b64encode(png).decode('ascii')


def compare_scale(page, runtime, out, ticks, toggle, grab_pet, pet, result):
    pet_id = pet['petId'] if pet else None
    client = page.locator('[data-petz-main-window] [data-desktop-client]')
    modes = {}
    result['scale'] = modes

    def geometry():
        box = client.evaluate("""e=>{const r=e.getBoundingClientRect();return [r.left,r.top,r.width/e.clientWidth,r.height/e.clientHeight]}""")
        return box, native(page, SCENE, pet_id)

    def coordinates(box, camera, x, y):
        return [box[0]+(x+camera[0])*box[2], box[1]+(y+camera[1])*box[3]]

    for mode in ('classic','wide'):
        toggle(mode=='wide')
        ticks(8)
        box, scene = geometry()
        assert all(abs(value-1)<.00001 for value in box[2:]),(mode,box)
        camera = scene['camera']
        def point(x,y):
            return coordinates(box,camera,x,y)
        def region(rect,pad=0):
            x,y,r,b=rect
            return [*point(x-pad,y-pad),*point(r+pad,b+pad)]
        def shot(label):
            return encoded(page.screenshot(path=str(out/f'{runtime}-{mode}-{label}.png'), animations='allow'))

        assert scene['pillow'], scene
        if mode=='classic':
            # Rest the pillow on a separate patch of carpet so the rug's blue weave cannot enter the colour mask.
            first=page.evaluate(SCREEN,[encoded(page.screenshot()),{'pillow':region(scene['pillow']['rect'],4)},None])['pillow']
            page.mouse.move(*first['inside'])
            page.mouse.down()
            ticks(3)
            assert native(page,SCENE,pet_id)['pillow']['held'], {'classicPillowHit':first}
            page.mouse.move(*point(902,430),steps=10)
            ticks(6)
            page.mouse.up()
            page.mouse.move(*point(820,300))
            ticks(20)
            box,scene=geometry()
        # An admitted cat can wander in front of the pillow or Case while switching modes.
        # Check the frozen frame used for all object measurements. Move an overlapping cat away.
        for attempt in range(3):
            native(page,'R=>R.debugOptions.pause()')
            page.wait_for_timeout(200)
            box,scene=geometry()
            if pet:
                pl,pt,pr,pb=scene['pet']['rect']
                def overlaps(rect):
                    l,t,r,b=rect
                    return pl<r and l<pr and pt<b and t<pb
                if any(overlaps(rect) for rect in (scene['pillow']['rect'],scene['case']['rect'],[295,92,775,373])):
                    native(page,'R=>R.debugOptions.resume()')
                    assert grab_pet(pet),{'stage':'clear furniture view','mode':mode}
                    page.mouse.move(*point(590,530),steps=8)
                    ticks(4)
                    page.mouse.up(button='right')
                    ticks(6)
                    continue
            break
        else:
            raise AssertionError({'stage':'cat still obscures furniture','mode':mode,'scene':scene})
        # The brick fireplace is baked into the original background. Keep the region clear of the chair and window.
        boxes={'fireplace':region([295,92,775,373]),'case':region(scene['case']['rect'],12),
               'pillow':region(scene['pillow']['rect'],5)}
        file=page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True)
        item=file.bounding_box()
        boxes['fileText']=[item['x']+2,item['y']+2,item['x']+item['width']-2,item['y']+item['height']-2]
        try:
            screen=shot('objects')
        finally:
            native(page,'R=>R.debugOptions.resume()')
        painted=page.evaluate(SCREEN,[screen,boxes,None])
        l,t,r,b=painted['case']['box']
        handle=page.evaluate(SCREEN,[screen,{'handle':[l+(r-l)*.22,t-45,l+(r-l)*.72,t+1]},None])['handle']
        # Fixed lettering and adjacent coloured shelves contain pixel-wide edges. An identical SHA-256
        # over their RGB samples catches smoothing even when the bounding dimensions do not change.
        regions={'pixelsCaseLabels':[l+12,t+11,l+102,t+77],
                 'pixelsCaseShelf':[l+125,t+64,l+263,t+118],
                 'pixelsFireplace':region([355,94,620,140])}
        fingerprints=page.evaluate(SCREEN,[screen,regions,None])
        assert all(row['colors']>=3 for row in fingerprints.values()),fingerprints
        record={'pixels':fingerprints,'objects':painted,'menu':[item['width'],item['height']],'scale':box[2:],
                'pillowDepth':scene['pillow']['rect'][3],'handle':handle}
        modes[mode]=record
        # The sash is a room-owned SPR filmstrip. Isolate its painted change from the room bitmap.
        wl,wt,wr,wb=scene['window']
        wl,wt,wr,wb=max(0,wl),max(0,wt),min(1018,wr),min(676,wb)
        xy=point((wl+wr)/2,(wt+wb)/2)
        patch=region([wl,wt,wr,wb])
        wc={'x':int(patch[0]),'y':int(patch[1]),'width':int(patch[2]-patch[0]),'height':int(patch[3]-patch[1])}
        first=encoded(page.screenshot(clip=wc))
        page.mouse.click(*xy,delay=120)
        ticks(24)
        assert native(page,SCENE,pet_id)['open']!=scene['open'],{'windowHit':xy,'mode':mode}
        second=encoded(page.screenshot(clip=wc))
        window_rect={'window':[0,0,wc['width'],wc['height']]}
        painted['window']=page.evaluate(SCREEN,[second,window_rect,first])['window']
        strip={'pixelsWindow':[12,18,min(85,wc['width']-2),min(82,wc['height']-2)]}
        record['windowPixels']=page.evaluate(SCREEN,[second,strip,None])
        page.mouse.click(*xy,delay=120)
        ticks(24)
        assert native(page,SCENE,pet_id)['open']==scene['open'],{'windowRestore':mode}
        # Just past the visible pillow's right edge at its widest painted row, both input paths should miss.
        outside=[painted['pillow']['box'][2]+9,painted['pillow']['inside'][1]]
        page.mouse.move(*outside)
        page.mouse.down()
        ticks(3)
        accidental=native(page,SCENE,pet_id)['pillow']['held']
        page.mouse.up()
        assert not accidental,{'unexpectedPillowHit':outside,'mode':mode,'painted':painted['pillow']}
        if pet:
            assert grab_pet(pet), {'stage':'scale scruff pickup','mode':mode}
            # Two positions at the same floor depth, with the background sampled before moving the pet over it.
            page.mouse.move(*point(400,420),steps=8)
            ticks(5)
            patch=region([655,312,938,638])
            clip={'x':int(patch[0]),'y':int(patch[1]),'width':int(patch[2]-patch[0]),'height':int(patch[3]-patch[1])}
            clean=encoded(page.screenshot(clip=clip))
            mouse=[800,420]
            page.mouse.move(*point(*mouse),steps=8)
            ticks(5)
            # The scruff grip may differ across animations. Match the held actor's world floor depth before sampling.
            for _ in range(6):
                held=native(page,SCENE,pet_id)['pet']
                assert held and held['held'],held
                l,t,r,b=held['rect']
                dx=800-(l+r)/2
                dy=530-b
                if abs(dx)<=3 and abs(dy)<=3:
                    break
                mouse=[mouse[0]+dx,mouse[1]+dy]
                page.mouse.move(*point(*mouse),steps=3)
                ticks(4)
            native(page,'R=>R.debugOptions.pause()')
            try:
                native(page,WATCH_PET,pet_id)
                samples=[]
                for _ in range(3):
                    native(page,'R=>R.debugOptions.step()')
                    page.wait_for_timeout(300)
                    reference=native(page,'(R,C,G)=>G.scalePetFrame')
                    assert reference and min(reference['size'])>0,reference
                    png=page.screenshot(clip=clip)
                    points=[]
                    for x,y,r,g,b in reference.pop('colors'):
                        sx,sy=point(x,y)
                        points.append([round(sx)-clip['x'],round(sy)-clip['y'],r,g,b])
                    measurement=page.evaluate(SCREEN,[encoded(png),{'pet':[0,0,clip['width'],clip['height']]},clean,points])
                    samples.append({**measurement['pet'],'native':reference,'colors':measurement['colors']})
                record['pet']=samples
            finally:
                native(page,'(R,C,G)=>{G.stopScalePetWatch?.();return R.debugOptions.resume();}')
            page.mouse.move(*point(590,530),steps=8)
            ticks(4)
            page.mouse.up(button='right')
            ticks(12)
        if mode=='wide':
            for name,pixels in (('case',handle),('pillow',painted['pillow'])):
                # Use an interior painted pixel, independent of the native eligibility or hit-test calculation.
                x,y=pixels['inside']
                before=native(page,SCENE,pet_id)[name]
                page.mouse.move(x,y)
                page.mouse.down()
                ticks(3)
                assert native(page,SCENE,pet_id)[name]['held'], {'paintedHit':name,'point':[x,y],'before':before}
                page.mouse.move(x+55,y-18,steps=8)
                ticks(4)
                moved=native(page,SCENE,pet_id)[name]
                page.mouse.up()
                ticks(5)
                assert moved['held'] and moved['rect']!=before['rect'], {'drag':name,'before':before,'after':moved}
            switch=scene['switch']
            page.mouse.click(*point((switch[0]+switch[2])/2,(switch[1]+switch[3])/2),delay=120)
            ticks(8)
            assert native(page,SCENE,pet_id)['burn']!=scene['burn'], {'fixtureHit':switch}
            file.click()
            page.locator('[role=menuitem]').filter(has_text='Exit').first.wait_for(state='visible',timeout=5000)
            page.keyboard.press('Escape')

    classic,wide=modes['classic'],modes['wide']
    assert abs(classic['pillowDepth']-wide['pillowDepth'])<=3, modes
    for name in ('case','pillow','fireplace','window','fileText','menu'):
        a=classic['menu'] if name=='menu' else classic['objects'][name]['size']
        b=wide['menu'] if name=='menu' else wide['objects'][name]['size']
        if name=='window':
            # Both curtains fit inside the original visible width. The exposed sash is narrower.
            assert 0<b[0]<a[0], {'classic':a,'wide':b}
        for i in ((1,) if name=='window' else (0,1)):
            assert abs(b[i]-a[i])<=1, {'subject':name,'classic':a,'wide':b}
    assert classic['pixels']==wide['pixels'],(classic['pixels'],wide['pixels'])
    assert classic['windowPixels']==wide['windowPixels'],(classic['windowPixels'],wide['windowPixels'])
    if pet:
        for mode in ('classic','wide'):
            for sample in modes[mode]['pet']:
                expected=sample['native']['size']
                assert all(abs(x-y)<=1 for x,y in zip(sample['size'],expected)), (mode,sample)
                assert sample['colors']['samples']>=50 and sample['colors']['mismatch']==0,(mode,sample)
        assert abs(classic['pet'][0]['native']['depth']-wide['pet'][0]['native']['depth'])<=2,modes
