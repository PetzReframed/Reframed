// A strict reader for a playscene made in the Playscene Editor (C:\Petz\Resource\Area\<name>.env beginning with
// 0x05000000 and the Editor's signature), for a file the player supplies (File > Local Files..., a backup's
// Playscenes). It walks the layout the Editor's writer 1000cd50 produces and its reader 1000d910 consumes
// (native-editor-save.js, native-editor-open.js) and refuses whatever that reader, or the code that later uses what
// it read, would trust: counts, lengths, indices, coordinates, the embedded pictures and sounds, and names that
// point at things the file does not carry. Nothing here runs or decodes the file; every read is inside its length.
// The file is one piece: the menu icon, the backdrop, every sprite picture and every sound are embedded copies
// (XMemory::StreamOut: 0x15aa7, the size, the bytes), so a playscene has no companion files to go missing.
// The layout (little endian; a string is its int32 length and bytes, no terminator):
// - header 1000d670: 00 00 00 05, the signature, a byte, a string, the author, the icon byte and (1) the icon as a
//   packed DIB, the description, the name, the id;
// - scene 1000cd50: the saved byte, the icon and backdrop file names, footprint, hole, rollable, growable,
//   bounciness, the contact sounds, the two defaults of an area above the horizon, the backdrop mode, the Horizon
//   (points and its selected byte), then six counted object lists: ledges and mouseholes (an outline each), areas
//   below the horizon (their own footprint to contact sounds, then an outline), areas above (two bytes, an
//   outline), interactions (outline, transparent colour, sounds, show mode, and a sprite: rectangle, frame rate,
//   picture names and embedded pictures) and paths (outline, speed, pause, direction, picture names, frame rate,
//   frame direction, transparent colour, embedded pictures); four background sound lists and their four rates;
// - the backdrop byte and (1) the embedded backdrop; per sound "more", \resource\playscene editor\<name> and the
//   embedded .wav; then "done" and the end of the file.
// What each bound protects is in petz/interface/file-storage.md ("Playscenes"); the numbers are EDITOR_PLAYSCENE_LIMITS.
const MiB=1024*1024;
export const EDITOR_PLAYSCENE_SIGNATURE='Playscene Editor (c) 2002 Ubi Soft Inc.';
export const EDITOR_PLAYSCENE_SOUND_FOLDER='\\resource\\playscene editor\\';
export const EDITOR_PLAYSCENE_LIMITS=Object.freeze({fileBytes:32*MiB,text:32767,path:255,sounds:256,objects:256,points:1024,frames:64,pictureSide:32767,pictureBytes:16*MiB,iconSide:32,iconBytes:8192,soundBytes:16*MiB,soundDecodedBytes:64*MiB,soundChunks:64,coordinate:32767,horizonWidth:1024,tiles:16384,nameLength:49});
// Stable reasons (the window has a sentence for each, localFiles.refused.playscene.<reason>); detail names the part.
export class EditorPlaysceneError extends Error{constructor(reason,detail=''){super('Editor playscene: '+reason+(detail?' ('+detail+')':''));this.name='EditorPlaysceneError';this.reason=reason;this.detail=String(detail);}}
const reject=(reason,detail)=>{throw new EditorPlaysceneError(reason,detail);};
const L=EDITOR_PLAYSCENE_LIMITS,view=b=>new DataView(b.buffer,b.byteOffset,b.byteLength),latin=b=>{let s='';for(let i=0;i<b.length;i++)s+=String.fromCharCode(b[i]);return s;};
// The name of a playscene's file, which is the playscene's name. Oberon's loader 4ce860 reads an Area's name as at
// most 49 characters, Go To lists a file up to its first dot, the Editor refuses \ / : * ? " < > | (10010550), and
// the port compares Area names as the C locale does, which covers ASCII only (native-area-lookup.js).
export function playsceneLookupKeys(name){
 const base=name.split('.',1)[0].toLowerCase();
 // The directory scan takes the first component. Go To also probes <name>Trn before the room itself.
 return /\.env$/i.test(name)&&base.endsWith('trn')?[base,base.slice(0,-3)]:[base];
}
export function editorPlaysceneFileName(name){
 if(typeof name!=='string'||!/\.env$/i.test(name))reject('name','ending');
 const base=name.slice(0,-4);
 if(!base||base.length>L.nameLength)reject('name',base?'length':'empty');
 if(base.trim()!==base||/[\\/:*?"<>|.]/.test(base)||!/^[\x20-\x7e]+$/.test(base))reject('name','characters');
 return base+'.env';
}
// A picture as Petz5Filmstrip's DIB loader 439c30 reads it (native-texture-dib.js): the width, height and depth at
// fixed offsets, the pixel rows from offset 54 (after the colour table for 8 bits, whose size it takes from the
// colours-used field), whatever the file's own offset field says. The Editor takes any uncompressed BMP
// (CheckForValidBitmap 436ef0), so a file with a longer Windows header is read too: what is required is that
// everything the loader reads lies inside the file and that the depth is one it has a branch for.
function picture(b,what){
 if(b.length<54||b.length>L.pictureBytes)reject('picture',what+' size');
 const d=view(b);
 if(d.getUint16(0,true)!==0x4d42||![40,52,56,108,124].includes(d.getUint32(14,true))||d.getUint32(30,true)!==0)reject('picture',what+' header');
 const width=d.getInt32(18,true),height=d.getInt32(22,true),rows=Math.abs(height),bits=d.getUint16(28,true),used=d.getUint32(46,true);
 if(![8,16,24,32].includes(bits))reject('picture',what+' depth');
 if(width<1||rows<1||width>L.pictureSide||rows>L.pictureSide)reject('picture',what+' dimensions');
 const start=54+(bits===8?(used?used&0xffff:256)*4&0xffff:0),packed=width*bits>>>3,padded=packed+(4-(packed&3)&3);
 // Every row, and for 8 bits any of the 256 colours a pixel can name (read from offset 54 in fours).
 if(start+(rows-1)*padded+packed>b.length||bits===8&&54+1024>b.length)reject('picture',what+' pixels');
 return{width,height:rows,bits};
}
// The menu icon: the packed DIB CreateDIBitmap is given (4601e0/460110; browser-surface-platform.js draws 8 and 24 bits).
function icon(b){
 if(b.length<40||b.length>L.iconBytes)reject('icon','size');
 const d=view(b),width=d.getInt32(4,true),height=d.getInt32(8,true),bits=d.getUint16(14,true),used=d.getUint32(32,true);
 if(d.getUint32(0,true)!==40||d.getUint16(12,true)!==1||d.getUint32(16,true)!==0)reject('icon','header');
 if(bits!==8&&bits!==24)reject('icon','depth');
 if(width<1||height<1||width>L.iconSide||height>L.iconSide)reject('icon','dimensions');
 if(used>256||bits!==8&&used!==0)reject('icon','palette');
 const colours=bits===8?used||256:0,start=40+colours*4,stride=Math.ceil(width*bits/32)*4;
 if(start+stride*height>b.length)reject('icon','pixels');
 if(bits===8)for(let y=0;y<height;y++)for(let x=0;x<width;x++)if(b[start+y*stride+x]>=colours)reject('icon','pixels');
 return{width,height,bits};
}
// A sound as WaveFile's reader 43c240 walks it (native-sound-wave-playback.js): it trusts every chunk size, stops at
// the first format and data pair or at the RIFF size, and hands anything but PCM to the ADPCM converter
// (browser-acm-platform.js), which reads one predictor or step index per block. The walk here is that walk, with
// every read inside the file.
function wave(b,what){
 if(b.length<44||b.length>L.soundBytes)reject('sound',what+' size');
 const d=view(b);
 if(d.getUint32(0,true)!==0x46464952||d.getUint32(8,true)!==0x45564157)reject('sound',what+' header');
 const end=d.getUint32(4,true)+8;if(end<20||end>b.length)reject('sound',what+' size');
 let at=12,format=null,data=null;
 for(let chunks=0;;){
  if(++chunks>L.soundChunks||at+8>b.length)reject('sound',what+' chunks');
  const tag=d.getUint32(at,true),size=d.getUint32(at+4,true),start=at+8;
  if(start+size>b.length)reject('sound',what+' chunks');
  if(tag===0x61746164){if(data)reject('sound',what+' chunks');data={start,size};if(format)break;}
  else if(tag===0x20746d66){
   if(format||size<16)reject('sound',what+' format');
   format={tag:d.getUint16(start,true),channels:d.getUint16(start+2,true),rate:d.getUint32(start+4,true),average:d.getUint32(start+8,true),block:d.getUint16(start+12,true),bits:d.getUint16(start+14,true),start,size};
   if(data)break;
  }
  at=start+size+(size&1);if(at>=end)break;
 }
 if(!format||!data)reject('sound',what+' chunks');
 const f=format;let decoded;
 if(f.tag===1){
  if(f.channels!==1&&f.channels!==2||f.bits!==8&&f.bits!==16||f.rate<8000||f.rate>48000)reject('sound',what+' format');
  const align=f.channels*f.bits/8;if(f.block!==align||f.average!==f.rate*align||data.size<align||data.size%align)reject('sound',what+' format');
  decoded=data.size/align*f.channels*4;
 }else if(f.tag===17||f.tag===2){
  // Mono 22,050 Hz, 4 bits: the two profiles of the game's own sounds.
  const header=f.tag===17?4:7,extra=f.size>=18?d.getUint16(f.start+16,true):-1;
  if(f.channels!==1||f.rate!==22050||f.bits!==4||extra<(f.tag===17?2:32)||f.size<18+extra||f.block<header||data.size<f.block)reject('sound',what+' format');
  const samples=d.getUint16(f.start+18,true);
  if(samples!==(f.block-header)*2+(f.tag===17?1:2)||f.tag===2&&d.getUint16(f.start+20,true)!==7)reject('sound',what+' format');
  if(f.tag===17){for(let p=data.start;p+f.block<=data.start+data.size;p+=f.block)if(b[p+2]>88||b[p+3]!==0)reject('sound',what+' blocks');}
  else for(let p=data.start;p+7<=data.start+data.size;p+=f.block)if(b[p]>6)reject('sound',what+' blocks');
  decoded=Math.ceil(data.size/f.block)*samples*4;
 }else reject('sound',what+' format');
 if(decoded>L.soundDecodedBytes)reject('sound',what+' length');
 return decoded;
}
// Reads the whole file or throws EditorPlaysceneError. Answers what it holds, for the window and the tests; files
// lists each embedded copy by the file name the playscene recorded for it (a picture's path, a sound's name) and
// where its bytes lie, for the Editor's folders (native-playscene-files.js).
export function readEditorPlayscene(bytes){
 if(!(bytes instanceof Uint8Array))reject('size','bytes');
 if(bytes.length>L.fileBytes)reject('size',String(L.fileBytes/MiB));
 const d=view(bytes);let at=0;
 const need=(n,what)=>{if(at+n>bytes.length)reject('truncated',what);};
 const u8=what=>{need(1,what);return bytes[at++];},i32=what=>{need(4,what);const v=d.getInt32(at,true);at+=4;return v;};
 const flag=what=>{const v=u8(what);if(v>1)reject('value',what);return v===1;};
 const int=(what,low,high)=>{const v=i32(what);if(v<low||v>high)reject('value',what);return v;};
 const count=(what,high,reason='count')=>{const v=i32(what);if(v<0||v>high)reject(reason,what);return v;};
 // A string the game keeps as a C string: no NUL, no control character (a description may have line breaks).
 function text(what,max=L.text,lines=false){
  const n=i32(what);if(n<0||n>max)reject('text',what);need(n,what);const part=bytes.subarray(at,at+n);at+=n;
  for(let i=0;i<n;i++){const c=part[i];if(c===0x7f||c<0x20&&!(lines&&(c===9||c===10||c===13)))reject('text',what);}
  return latin(part);
 }
 const memory=(what,max,reason)=>{if(i32(what)!==0x15aa7)reject(reason,what+' embedding');const n=i32(what);if(n<0||n>max)reject(reason,what+' size');need(n,what);const part=bytes.subarray(at,at+n);at+=n;return part;};
 const referenced=new Set();
 const soundName=what=>{const name=text(what,L.path-EDITOR_PLAYSCENE_SOUND_FOLDER.length);if(!/^[^\\/:*?"<>|]+\.wav$/i.test(name)||name.trim()!==name)reject('sound',what+' name');return name;};
 const sounds=what=>{const n=count(what,L.sounds),list=[];for(let i=0;i<n;i++){const name=soundName(what);referenced.add(name);list.push(name);}return list;};
 // kind: 'horizon' (left to right across at most 1,024 columns: 10003670 fills a 1,024-entry floor table from it),
 // 'box' (a ledge or mousehole: the five points of a rectangle, which the Editor edits in place by position),
 // 'closed' (first point repeated last), 'open'.
 function outline(what,kind,least=2){
  const n=count(what,L.points,'outline');if(n<least||kind==='box'&&n!==5)reject('outline',what);
  need(n*8+1,what);const points=[];
  for(let i=0;i<n;i++){const x=d.getInt32(at,true),y=d.getInt32(at+4,true);at+=8;if(x<-L.coordinate-1||x>L.coordinate||y<-L.coordinate-1||y>L.coordinate)reject('outline',what);points.push([x,y]);}
  flag(what);
  const same=(a,b)=>a[0]===b[0]&&a[1]===b[1],p=points;
  if(kind==='horizon'){for(let i=0;i<n;i++)if(p[i][0]<0||p[i][0]>L.horizonWidth||i&&p[i][0]<p[i-1][0])reject('horizon',what);}
  else if(kind==='box'){if(!same(p[4],p[0])||p[0][1]!==p[1][1]||p[1][0]!==p[2][0]||p[2][1]!==p[3][1]||p[3][0]!==p[0][0])reject('outline',what);}
  else if(kind==='closed'&&!same(p[n-1],p[0]))reject('outline',what);
  return n;
 }
 // -1 none, -2 the upper left pixel, a negative 0xRRGGBB, or one of the 256 palette entries (CXRGBColor 490da0).
 const colour=what=>{const v=i32(what);if(v>255)reject('value',what);return v;};
 let pictureCount=0,decodedBytes=0;
 const imageBytes=image=>image.width*image.height*4;
 const files=[],placed=(kind,name,part)=>files.push({kind,name,start:part.byteOffset-bytes.byteOffset,length:part.length});
 const embedded=(what,list)=>{if(i32(what)!==list.length)reject('picture',what+' count');for(const name of list){const part=memory(what,L.pictureBytes,'picture');decodedBytes+=imageBytes(picture(part,what));pictureCount++;placed('picture',name,part);}};
 // A picture's recorded file name is the full path the Editor's file dialog gave. The Editor opens the picture by it
 // again when it opens the playscene, through the game's file names: a drive, no "." or ".." part.
 const fileName=(what,reason)=>{const name=text(what,L.path);if(name&&(!/^[A-Za-z]:\\[^/:*?"<>|]+$/.test(name)||name.split('\\').some(p=>p==='.'||p==='..')))reject(reason,what+' name');return name;};
 const names=(what,least)=>{const n=count(what,L.frames),list=[];if(n<least)reject('picture',what+' count');for(let i=0;i<n;i++){const name=fileName(what,'picture');if(!name)reject('picture',what+' name');list.push(name);}return list;};
 const each=(what,body)=>{const n=count(what,L.objects);for(let i=0;i<n;i++)body(what+' '+(i+1));return n;};
 const surface=what=>{int(what+' footprint',0,4);int(what+' hole',0,3);flag(what+' rollable');flag(what+' growable');int(what+' bounciness',0,100);return sounds(what+' contact sounds');};

 if(bytes.length<8+EDITOR_PLAYSCENE_SIGNATURE.length||d.getUint32(0,true)!==0x05000000)reject('header','magic');at=4;
 if(d.getInt32(4,true)!==EDITOR_PLAYSCENE_SIGNATURE.length||text('signature',EDITOR_PLAYSCENE_SIGNATURE.length)!==EDITOR_PLAYSCENE_SIGNATURE)reject('header','signature');
 flag('header byte');text('header text');
 const author=text('author'),hasIcon=flag('icon byte'),iconPart=hasIcon?memory('icon',L.iconBytes,'icon'):null,menuIcon=iconPart?icon(iconPart):null;
 const description=text('description',L.text,true),name=text('name'),id=i32('id');
 flag('saved byte');
 const iconFile=fileName('icon file','icon'),backdropFile=fileName('backdrop file','picture');
 if(Boolean(iconFile)!==hasIcon)reject('icon','name');
 if(iconPart)placed('icon',iconFile,iconPart);
 surface('scene');flag('hangable');flag('gazeable');const mode=int('backdrop mode',0,8);
 outline('horizon','horizon');
 const objects={};
 objects.ledges=each('ledge',what=>outline(what,'box'));
 objects.mouseholes=each('mousehole',what=>outline(what,'box'));
 objects.below=each('area below',what=>{surface(what);outline(what,'closed');});
 objects.above=each('area above',what=>{flag(what);flag(what);outline(what,'closed');});
 objects.interactions=each('interaction',what=>{
  outline(what,'closed');colour(what+' colour');sounds(what+' sounds');int(what+' show mode',0,2);
  if(!flag(what+' sprite byte'))return;
  need(16,what);const r=[0,4,8,12].map(o=>d.getInt32(at+o,true));at+=16;
  if(r.some(v=>v<-L.coordinate-1||v>L.coordinate)||r[2]<r[0]||r[3]<r[1])reject('value',what+' rectangle');
  int(what+' frame rate',0,100);embedded(what+' picture',names(what+' picture',1));
 });
 objects.paths=each('path',what=>{
  const points=outline(what,'open',1);int(what+' speed',0,100);int(what+' pause',0,100);int(what+' direction',0,3);
  const frames=names(what+' picture',0);if(frames.length&&points<2)reject('outline',what); //a sprite flies from one point to the next
  int(what+' frame rate',0,100);flag(what+' frame direction');colour(what+' colour');embedded(what+' picture',frames);
 });
 for(let i=0;i<4;i++)sounds('background sounds '+(i+1));
 for(let i=0;i<4;i++)int('background rate '+(i+1),0,100);
 const hasBackdrop=flag('backdrop byte');if(hasBackdrop!==Boolean(backdropFile))reject('picture','backdrop name');
 const backdropPart=hasBackdrop?memory('backdrop',L.pictureBytes,'picture'):null,backdrop=backdropPart?picture(backdropPart,'backdrop'):null;
 if(backdropPart)placed('picture',backdropFile,backdropPart);
 // A tiled backdrop (mode 1) is drawn one tile at a time over the 1,024 by 768 scene whenever the scene is entered
 // (1000f300): a one-pixel tile is 786,432 draws, twelve seconds in the port.
 if(backdrop&&mode===1&&Math.ceil(1024/backdrop.width)*Math.ceil(768/backdrop.height)>L.tiles)reject('picture','backdrop tile');
 if(menuIcon)decodedBytes+=imageBytes(menuIcon);
 if(backdrop)decodedBytes+=imageBytes(backdrop);
 const carried=new Set();
 for(;;){
  const marker=text('sound marker',4);if(marker==='done')break;
  if(marker!=='more'||carried.size>=L.sounds)reject('sound','marker');
  const path=text('sound name',L.path);if(!path.startsWith(EDITOR_PLAYSCENE_SOUND_FOLDER))reject('sound','name');
  const file=path.slice(EDITOR_PLAYSCENE_SOUND_FOLDER.length);
  if(!/^[^\\/:*?"<>|]+\.wav$/i.test(file)||file.trim()!==file||carried.has(file))reject('sound','name');
  const part=memory('sound '+file,L.soundBytes,'sound');decodedBytes+=wave(part,file);carried.add(file);placed('sound',file,part);
 }
 if(at!==bytes.length)reject('trailing',String(bytes.length-at));
 for(const file of referenced)if(!carried.has(file))reject('sound-missing',file);
 return{size:bytes.length,author,description,name,id,icon:menuIcon,backdrop,objects,pictures:pictureCount+(backdrop?1:0),sounds:[...carried],files,decodedBytes};
}
