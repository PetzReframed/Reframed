import {readOddballzWaveFormat} from './sound-wave.js';

// The original shell scans Songs\*.wav, selects every filename and then
// applies the saved exclusions (11b0:05d4). Its 0x800-byte table holds
// 31 complete 0x42-byte records. Each record starts with a 64-byte path.
export const popBoxCapacity=31;
export const popBoxImportBytes=64*1024*1024;

function songPath(name){
 if(typeof name!=='string'||!/^.+\.wav$/i.test(name)||/[\\/:*?"<>|\x00-\x1f]/.test(name)||
    name.length+7>=64||[...name].some(c=>c.charCodeAt(0)>255))
  throw Error('Choose a WAV file with a shorter filename the original Pop Box can read.');
 return '\\songs\\'+name;
}

export function bindOddballzPopBoxTunes(world){
 const {scene,shell,shelfSound}=world;
 const stock=scene.popBoxTunes??[];
 const songs=shell.popBoxTunes=[];
 const excluded=new Set(scene.creatureProfiles?.excludedPopBoxTunes??[]);
 for(const filename of stock)songs.push({filename,selected:!excluded.has(filename.toUpperCase())});
 for(const [filename,bytes] of scene.customPopBoxWaves??[]){
  if(songs.some(song=>song.filename.toUpperCase()===filename.toUpperCase()))continue;
  shelfSound.registerPopBoxTune(filename,bytes);
  songs.push({filename,selected:!excluded.has(filename.toUpperCase())});
 }
 world.openPopBoxTuneSelection=()=>({
  get songs(){return songs.map(song=>({...song}));},
  preview(filename){
   if(songs.some(song=>song.filename===filename))return shelfSound.previewPopBoxTune(filename,world.cat?.sound);
  },
  async accept(selectedFilenames){
   const selected=new Set(selectedFilenames);
   const edited=songs.slice();
   const changes=edited.filter(song=>song.selected!==selected.has(song.filename)).map(song=>song.filename.toUpperCase());
   if(!changes.length)return;
   const exclusions=edited.filter(song=>!selected.has(song.filename)).map(song=>song.filename.toUpperCase());
   await scene.writePopBoxSelection?.(exclusions,changes);
   for(const song of edited)song.selected=selected.has(song.filename);
  },
  async addSong(file){
   const filename=songPath(file?.name);
   if(!file.size||file.size>popBoxImportBytes)throw Error('Choose a WAV file of up to 64 MiB.');
   if(songs.some(song=>song.filename.toUpperCase()===filename.toUpperCase()))throw Error('A song with this name already exists.');
   if(songs.length>=popBoxCapacity)throw Error('The Pop Box song list is full.');
   if(!scene.addPopBoxSong)throw Error('Saving songs is unavailable in this browser.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(!readOddballzWaveFormat(bytes))throw Error('Choose an 8-bit or 16-bit mono or stereo PCM WAV.');
   await scene.addPopBoxSong(filename,file,stock.length);
   shelfSound.registerPopBoxTune(filename,bytes);
   songs.push({filename,selected:true});
   return filename;
  }
 });
}
