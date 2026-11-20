// Browser presentation categories, not additional native mixer channels.
// Paths come from original SOUNDS_GLOBAL/CASE/ADPT/MINIGAME and Area TXT
// resources; Music Box enumerates Resource\Songz. Unknown sounds stay audible.
const music = new Set(['adoptmusic.wav','birthmusic.wav','conception1.wav','conception2.wav','lovepiano1_16.wav','newluv04b.wav']);
export function classifyBrowserSound(name){
 if(typeof name!=='string')throw Error('Browser sound routing requires an ANSI sound path.');
 const path='/'+name.split('\0',1)[0].replaceAll('\\','/').toLowerCase().split('/').filter(x=>x&&x!=='.').join('/');
 if(path.includes('/art/sprites/minigames/sounds/'))return 'miniGames';
 if(/\/ptzfiles\/(cat|dog)\//.test(path))return 'pets';
 if(path.includes('/resource/songz/'))return 'music';
 if(path.includes('/art/sprites/sounds/')&&music.has(path.slice(path.lastIndexOf('/')+1)))return 'music';
 if(path.includes('/art/sprites/area/'))return 'ambience';
 if(path.includes('/art/sprites/case/sounds/')||path.includes('/art/sprites/adpt/sounds/')||path.endsWith('/art/sprites/sounds/camera.wav'))return 'interface';
 return 'effects';
}
export function createBrowserSoundRouting(world,{audio,output}){
 function routeNativeSoundBuffer(buffer,{mixer,name,owner}){
  // Original MiniGame+2a4 (593cc0) uses the dedicated global66bf70 XSound.
  // Its mixer provenance wins over a shared asset's ordinary classification.
  const gameMixer=world.global66bf70?.field28;
  const category=gameMixer&&mixer===gameMixer?'miniGames':classifyBrowserSound(name);
  audio.setDestination(buffer,output.destinationFor(category));
  return category;
 }
 return {hostServices:{routeNativeSoundBuffer}};
}
