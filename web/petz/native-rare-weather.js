import {NativeRandom} from '../shared/native-random.js';
import {nativeRoomHostKey} from './native-room-host-policy.js';
import {rareWeatherShader} from './native-rare-weather-drawing.js';

const outdoor=['thunderstorm','fog'],snow=['fog'],none=[];
export function rareWeatherChoices(area){
 switch(nativeRoomHostKey(area)){
  case 'adoptionCenter':case 'backYard':case 'beach':case 'southSeas':return outdoor;
  case 'snowScene':return snow;
  default:return none;
 }
}

// A separate clock and random stream leave the original weather chooser and
// pet behavior alone. Only an actual thunderstorm starts the rain maker.
const interval=120*20;
export function createNativeRareWeather(world,{surface,thunder,random=null}){
 let controller=null,room=null,choices=none,lastTick=null,clearTicks=0;
 let active=null,forced=false,remaining=0,elapsed=0,nextStrike=0,light=0;
 let previous=null,previousLight=0,previousNight=false,previousWind=0;
 let previousHandle=null,previousWidth=0,previousHeight=0;
 const shaderCache={};
 const sample=()=> (random??=new NativeRandom(world.nextUnixTime()>>>0)).next()/32768;
 function change(mode){
  if(active===mode)return;
  if(active==='thunderstorm')thunder.stop();
  if(!mode)shaderCache.unshaded=null;
  active=mode;elapsed=light=clearTicks=0;nextStrike=60;
 }
 function reset(){
  change(null);
  shaderCache.unshaded=null;
  previousHandle=null;previousWidth=previousHeight=0;
  controller=room=lastTick=null;choices=none;clearTicks=0;forced=false;
 }
 function update(owner,area,manual,precipitating){
  if(owner!==controller){
   reset();controller=owner;room=area;choices=rareWeatherChoices(area);
  }
  if(!choices.length)return manual;
  const tick=world.getShlGlobals().field368;
  if(lastTick===tick)return manual??active;
  lastTick=tick;
  if(manual!=null){
   clearTicks=0;
   forced=choices.includes(manual);
   change(forced?manual:null);
   if(!forced)return manual;
  }else if(active){
   if(forced||--remaining===0){
    forced=false;change(null);
    // Retire storm rain even if the native controller's stop minute is far away.
    return 'clear';
   }
  }else{
   if(precipitating)clearTicks=0;
   else if(++clearTicks===interval){
    clearTicks=0;
    // Each available effect occupies one of twenty equally likely slots.
    const mode=choices[Math.floor(sample()*20)];
    if(mode){
     change(mode);
     remaining=(mode==='fog'?45:30)*20+Math.floor(sample()*400);
    }
   }
  }
  if(active)elapsed++;
  if(active==='thunderstorm'){
   const age=elapsed-nextStrike;
   // One diffuse glow, followed by thunder. Never alternate bright and dark frames.
   if(age>=0){
    light=age<5?age/5:Math.max(0,(20-age)/15);
    if(age===20){thunder.play();nextStrike=elapsed+220+Math.floor(sample()*200);}
   }
  }
  return active;
 }
 function beginDraw(destination,repaint,bounds){
  const mode=world.nativeAssetTrial?null:active;
  if(!mode&&!previous){
   if(shaderCache.unshaded){shaderCache.unshaded=null;world.nativeFrameMotion?.weather?.(destination,null);}
   return null;
  }
  const night=mode&&(world.wideRoomNight?.()||Boolean(room.field6a4&1));
  const wind=mode==='fog'?Math.floor(elapsed/10)*5:0;
  const handle=mode?surface.bitmapForSurface(destination):null;
  const info=handle?surface.describeBitmap(handle):null;
  const needUnshaded=Boolean(mode&&world.nativeFrameMotion?.beforeClip&&!shaderCache.unshaded?.valid);
  const surfaceChanged=Boolean(mode&&(handle!==previousHandle||info?.width!==previousWidth||info?.height!==previousHeight));
  let fullRepaint=false;
  if(mode!==previous||night!==previousNight||light!==previousLight||wind!==previousWind||needUnshaded||surfaceChanged){
   repaint();fullRepaint=true;
  }
  previous=mode;previousNight=night;previousLight=light;previousWind=wind;
  previousHandle=handle;previousWidth=info?.width??0;previousHeight=info?.height??0;
  if(!mode){
   shaderCache.unshaded=null;
   world.nativeFrameMotion?.weather?.(destination,null);
   return null;
  }
  return rareWeatherShader(surface,destination,mode,night,light,wind,bounds,shaderCache,fullRepaint);
 }
 // The room updates its pets before it advances the sky. They see this
 // signal for the update that draws the first light, even with audio muted.
 function lightningDue(){
  if(active!=='thunderstorm'||elapsed!==nextStrike||world.nativeAssetTrial)return false;
  const selection=world.nativeRoomWeatherMode?.(controller);
  return (world.nativeSceneOptions?.weatherEnabled(room)??true)&&(forced?selection==='thunderstorm':selection==null);
 }
 return {update,reset,beginDraw,lightningDue,activeFor:owner=>controller===owner?active:null};
}
