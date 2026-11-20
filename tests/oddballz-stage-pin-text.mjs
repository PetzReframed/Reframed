// Host font coverage only. The replay supplies clipping, indexed colour and position.
export function trayOneTextPlatform(ink){
 if(!Array.isArray(ink)||!ink.length||ink.some(p=>!Number.isInteger(p)||p<0||p>=1600))
  throw Error('Invalid tray-one glyph for stage replay');
 return {drawEggTrayNumber(surface,tray,left,top){
  if(tray!==1)throw Error('No glyph supplied for tray '+tray);
  for(const p of ink){
   const x=left+p%40,y=top+Math.floor(p/40);
   if(x>=0&&x<surface.width&&y>=0&&y<surface.height)surface.pixels[y*surface.width+x]=244;
  }
 }};
}
