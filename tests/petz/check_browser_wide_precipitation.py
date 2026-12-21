"""Verify falling native room particles on the hosted game's visible widescreen canvas."""
import time

from tests.petz.native_application_context import native
from tests.petz.check_browser_native_options import DIALOG, close_general, control, open_general


def weather_room(page, room_id=None, mode=None):
    """Read the room or change its weather once the game accepts the command."""
    # An autosave can take the exclusive boundary while a screenshot is in flight.
    # Only retry a refusal before admission. Apply already returns the new snapshot.
    command = """async (R,C,G,[roomId,mode])=>{
      try{
        const options=R.cheatOptions;
        const state=await (mode===null?options.snapshot():options.apply({action:'set-room-weather',roomId,mode}));
        return state.room;
      }catch(error){
        if(error?.said?.message?.key==='cheats.refusal.busy')return null;
        throw error;
      }
    }"""
    for _ in range(50):
        room = native(page, command, [room_id, mode])
        if room is not None:
            return room
        page.wait_for_timeout(100)
    raise AssertionError('The game stayed busy during the weather check.')


# Stage three already-falling native actors once. Their next ticks, movement,
# clipping, dirty regions, drawing, and presentation all run through the game.
STAGE = """async (R,C,G,mode)=>{
 const {world,heap,surface}=R.owners,area=world.global66a820;
 if(!world.wideRoomActive()||world.holdWideRoomFrame())return false;
 const {nativeWeatherParticleKind}=await import('/petz/native-weather-particles.js');
 const actors=[];
 for(let i=0;i<area.field114&&actors.length<3;i++){
  const a=heap.readPointer(area.field110,i*4),s=a?.execution;
  if(s&&nativeWeatherParticleKind(s.field0)===mode&&s.flag3c75&&s.flag3c74)actors.push(a);
 }
 if(actors.length<3)return false;
 const {createNativeWorldFrameActorDrawing}=await import('/petz/native-world-frame-actor-drawing.js');
 const key='drawNativeFramePublicationActor',prior=Object.getOwnPropertyDescriptor(world,key);
 const draw=world[key]??createNativeWorldFrameActorDrawing(world).draw;
 const zones=[[0,448,140,650],[1472,1920,140,650],[448,1472,768,1070]];
 const positions=[[-260,230],[1280,270],[550,812]];
 const owner=new Map(actors.map((a,i)=>[a,i])),samples=zones.map(()=>[]);
 world[key]=function(renderer,actor,destination,region){
  const i=owner.get(actor);
  if(i===undefined||!actor.execution.flag3c75)return draw.call(this,renderer,actor,destination,region);
  const s=actor.execution,shell=world.getShlGlobals();
  const handle=surface.bitmapForSurface(destination),info=surface.describeBitmap(handle);
  const origin=surface.bitmapOriginForSurface(destination),pixels=surface.bitmapPixels(handle);
  const [x0,x1,y0,y1]=zones[i],l=s.field140+shell.field2bc,r=s.field148+shell.field2bc;
  const t=s.field144+shell.field2c0,b=s.field14c+shell.field2c0,points=[];
  if(info.bitsPerPixel===24&&r-l<=40&&b-t<=40){
   for(let y=Math.max(y0,t);y<Math.min(y1,b);y++)for(let x=Math.max(x0,l);x<Math.min(x1,r);x++){
    // A foreground frame has a guard band around the visible client.
    const sx=x-shell.field2bc+origin.x,sy=y-shell.field2c0+origin.y;
    if(sx<0||sy<0||sx>=info.width||sy>=info.height)continue;
    const at=(info.topDown?sy:info.height-1-sy)*info.stride+sx*3;
    points.push([x,y,at,pixels[at+2]<<16|pixels[at+1]<<8|pixels[at]]);
   }
  }
  const result=draw.call(this,renderer,actor,destination,region);
  for(const [x,y,at,before] of points){
   const rgb=pixels[at+2]<<16|pixels[at+1]<<8|pixels[at];
   if(rgb!==before){
    samples[i].push([x,y,rgb,t]);if(samples[i].length>16)samples[i].shift();
    break;
   }
  }
  return result;
 };
 G.widePrecipitation={samples,stop(){
  if(prior)Object.defineProperty(world,key,prior);else delete world[key];
  delete G.widePrecipitation;
 }};
 actors.forEach((a,i)=>{[a.execution.field3c6c,a.execution.field3c70]=positions[i];});
 return true;
}"""

VISIBLE = """samples=>{
 const source=document.querySelector('[data-wide-room=true]:not([data-wide-room-loading]) [data-petz-main-window] canvas');
 const hits=[[],[],[]];if(!source||source.width!==1920||source.height!==1080)return hits;
 const rows=samples.flatMap((entries,i)=>entries.map(row=>[i,...row]));if(!rows.length)return hits;
 const strip=document.createElement('canvas');strip.width=rows.length;strip.height=1;
 const ctx=strip.getContext('2d',{willReadFrequently:true});
 rows.forEach(([,x,y],j)=>ctx.drawImage(source,x,y,1,1,j,0,1,1));
 const data=ctx.getImageData(0,0,rows.length,1).data;
 rows.forEach(([i,x,y,rgb,top],j)=>{
  const at=j*4;if(data[at+3]===255&&(data[at]<<16|data[at+1]<<8|data[at+2])===rgb)hits[i].push(top);
 });
 return hits;
}"""


def check_wide_precipitation(page, healthy):
    """Call in the restored Adoption Center once its widescreen frame is visible."""
    room = weather_room(page)
    weather = room['weather']
    assert {'rain', 'snow'} <= {choice['value'] for choice in weather['choices']}, room

    def toggle_weather_effects():
        open_general(page)
        control(page, 0x40B).click()
        close_general(page)
        page.locator(DIALOG).wait_for(state='hidden')

    if not weather['enabled']:
        toggle_weather_effects()
    try:
        for mode in ('rain', 'snow'):
            active = weather_room(page, room['id'], mode)['weather']
            assert active['active'] == mode and active['mode'] == mode, active
            deadline = time.monotonic() + 60
            try:
                while not native(page, STAGE, mode):
                    healthy()
                    assert time.monotonic() < deadline, f'Three native {mode} particles never started'
                    page.wait_for_timeout(75)
                observed = [set(), set(), set()]
                while min(map(len, observed)) < 2:
                    healthy()
                    samples = native(page, '(R,C,G)=>G.widePrecipitation.samples')
                    for seen, hits in zip(observed, page.evaluate(VISIBLE, samples)):
                        seen.update(hits)
                    assert time.monotonic() < deadline, {'mode': mode, 'visibleHeights': observed, 'nativeSamples': samples}
                    page.wait_for_timeout(45)
            finally:
                native(page, '(R,C,G)=>G.widePrecipitation?.stop()')
    finally:
        try:
            if weather['mode'] == 'natural':
                weather_room(page, room['id'], weather['active'])
            weather_room(page, room['id'], weather['mode'])
        finally:
            if not weather['enabled']:
                toggle_weather_effects()
