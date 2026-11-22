import {readOddballzWaveFormat} from './sound-wave.js';

// The original shell scans Songs\*.wav, selects every filename and then
// applies the saved exclusions (11b0:05d4). Its 0x800-byte table holds
// 31 complete 0x42-byte records. Each record starts with a 64-byte path.
export const popBoxCapacity=31;
export const popBoxImportBytes=64*1024*1024;

// The path a song of that file name has in the box's list; a name the list cannot hold is refused.
export function popBoxSongPath(name){
 if(typeof name!=='string'||!/^.+\.wav$/i.test(name)||/[\\/:*?"<>|\x00-\x1f]/.test(name)||
    name.length+7>=64||[...name].some(c=>c.charCodeAt(0)>255))
  throw Error('Choose a WAV file with a shorter filename the original Pop Box can read.');
 return '\\songs\\'+name;
}

// The Pop Box panel's songs (pop-box.js createOddballzPopBoxJukeboxControl), in the box's order, each with its slot
// in the box's list (Jack +7fcb) and the name shown. oddballzPopBoxTracks: the ticked songs, which the box plays by
// itself and Repeat walks. oddballzPopBoxList: every song the box has, with its tick, which the panel lists. The
// controls read songs from here only. A player's own songs are kept in the Local Files store (local-files-runtime.js),
// which gives them to the box as scene.customPopBoxWaves and takes a new one through scene.addPopBoxSong.
const songRow=(song,slot)=>({slot,filename:song.filename,label:song.label??song.filename.split(/[\\/]/).pop().replace(/\.wav$/i,'')});
export function oddballzPopBoxTracks(songs=[]){
 return songs.flatMap((song,slot)=>song.selected?[songRow(song,slot)]:[]);
}
export function oddballzPopBoxList(songs=[]){
 return songs.map((song,slot)=>({...songRow(song,slot),ticked:Boolean(song.selected)}));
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
   const filename=popBoxSongPath(file?.name);
   if(!file.size||file.size>popBoxImportBytes)throw Error('Choose a WAV file of up to 64 MiB.');
   if(songs.some(song=>song.filename.toUpperCase()===filename.toUpperCase()))throw Error('A song with this name already exists.');
   if(songs.length>=popBoxCapacity)throw Error('The Pop Box song list is full.');
   if(!scene.addPopBoxSong)throw Error('Saving songs is unavailable in this browser.');
   const bytes=new Uint8Array(await file.arrayBuffer());
   if(!readOddballzWaveFormat(bytes))throw Error('Choose an 8-bit or 16-bit mono or stereo PCM WAV.');
   // The store answers the song as it keeps it (local-files-runtime.js: its name, and the file it rewrote for the
   // box), which is what the box plays from now on and after every later start.
   const kept=await scene.addPopBoxSong(filename,file,stock.length),stored=kept?.filename??filename;
   shelfSound.registerPopBoxTune(stored,kept?.bytes??bytes);
   songs.push({filename:stored,selected:true});
   return stored;
  },
  // Local Files (local-files-page.js) renames and deletes the player's own songs in its store; these make the box's
  // list and its sound files follow at once, with no restart. They change nothing that is kept: the window stores
  // the file first and the ticks (scene.writePopBoxSelection) afterwards.
  // stock: a tune of the served box itself, never the player's. slot: a song's row in the box's list, -1 for none.
  stock:filename=>stock.some(name=>name.toUpperCase()===String(filename).toUpperCase()),
  slot:filename=>songs.findIndex(song=>song.filename.toUpperCase()===String(filename).toUpperCase()),
  // Answers {slot, selected} of the row that was renamed or removed, null when the box has no such song.
  renameSong(filename,to){
   const slot=this.slot(filename);if(slot<0||this.stock(filename))return null;
   const song=songs[slot];shelfSound.renamePopBoxTune?.(song.filename,to);song.filename=to;
   return{slot,selected:song.selected};
  },
  removeSong(filename){
   const slot=this.slot(filename);if(slot<0||this.stock(filename))return null;
   const [song]=songs.splice(slot,1);shelfSound.forgetPopBoxTune?.(song.filename);
   return{slot,selected:song.selected};
  }
 });
}
