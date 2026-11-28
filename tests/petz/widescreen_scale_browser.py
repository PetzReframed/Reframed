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
SCREEN = """async ([screen,boxes,background])=>{
 async function decode(data){
  const blob=new Blob([Uint8Array.from(atob(data),c=>c.charCodeAt(0))],{type:'image/png'}),img=await createImageBitmap(blob);
  const c=new OffscreenCanvas(img.width,img.height),ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.drawImage(img,0,0);img.close();return ctx.getImageData(0,0,c.width,c.height);
 }
 const img=await decode(screen),before=background&&await decode(background),out={};
 for(const [key,[l,t,r,b]] of Object.entries(boxes)){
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
        # The brick fireplace is baked into the original background. Keep the region clear of the chair and window.
        boxes={'fireplace':region([295,92,775,373]),'case':region(scene['case']['rect'],12),
               'pillow':region(scene['pillow']['rect'],5)}
        file=page.get_by_role('menubar').get_by_role('menuitem',name='File',exact=True)
        item=file.bounding_box()
        boxes['fileText']=[item['x']+2,item['y']+2,item['x']+item['width']-2,item['y']+item['height']-2]
        screen=shot('objects')
        painted=page.evaluate(SCREEN,[screen,boxes,None])
        l,t,r,b=painted['case']['box']
        handle=page.evaluate(SCREEN,[screen,{'handle':[l+(r-l)*.22,t-45,l+(r-l)*.72,t+1]},None])['handle']
        record={'objects':painted,'menu':[item['width'],item['height']],'scale':box[2:],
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
        painted['window']=page.evaluate(SCREEN,[second,{'window':[0,0,wc['width'],wc['height']]},first])['window']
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
            samples=[]
            wanted={s['pose'] for s in modes.get('classic',{}).get('pet',[])}
            for attempt in range(36):
                status=native(page,SCENE,pet_id)['pet']
                assert status and status['held'], status
                if mode=='classic' or status['pose'] in wanted:
                    png=page.screenshot(clip=clip)
                    measured=page.evaluate(SCREEN,[encoded(png),{'pet':[0,0,clip['width'],clip['height']]},clean])['pet']
                    samples.append({**measured,'pose':status['pose'],'depth':status['depth']})
                    if len(samples)>=3:
                        break
                ticks(1)
            record['pet']=samples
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
        for i in (0,1):
            ratio=wide['scale'][i]/classic['scale'][i] if name in ('fireplace','window') else 1
            assert abs(b[i]-a[i]*ratio)<=max(3,a[i]*.035), {'subject':name,'classic':a,'wide':b,'expectedRatio':ratio}
    assert wide['scale'][0]>classic['scale'][0]*1.25, modes
    if pet:
        pairs=[(a,b) for a in classic['pet'] for b in wide['pet'] if a['pose']==b['pose'] and abs(a['depth']-b['depth'])<=2]
        assert pairs,'No matching held pose and depth'
        assert any(all(abs(x-y)<=max(5,.07*x) for x,y in zip(a['size'],b['size'])) for a,b in pairs), pairs
