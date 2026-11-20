// Test fixture: writes a Playscene Editor file in the layout of the Editor's writer 1000cd50 (native-editor-save.js),
// independently of the reader under test (web/petz/browser-playscene-file.js). It writes whatever it is given, valid or
// not; overrides replaces a labelled int32 (a count, a length, an embedding signature) after the content is laid out.
const SIGNATURE='Playscene Editor (c) 2002 Ubi Soft Inc.',FOLDER='\\resource\\playscene editor\\';
const box=(l,t,r,b)=>[[l,t],[r,t],[r,b],[l,b],[l,t]];
export const playsceneBox=box;
// An uncompressed bottom-up BMP (top-down with a negative height); 8 bits has the 256-colour table.
export function playsceneBmp(width,height,bits=24,{offset=null,compression=0,colours=0,seed=1}={}){
 const rows=Math.abs(height),palette=bits===8?(colours||256)*4:0,packed=width*bits>>>3,stride=packed+(4-(packed&3)&3),start=54+palette,out=new Uint8Array(start+stride*rows),d=new DataView(out.buffer);
 out[0]=0x42;out[1]=0x4d;d.setUint32(2,out.length,true);d.setUint32(10,offset??start,true);d.setUint32(14,40,true);d.setInt32(18,width,true);d.setInt32(22,height,true);d.setUint16(26,1,true);d.setUint16(28,bits,true);d.setUint32(30,compression,true);d.setUint32(34,stride*rows,true);d.setUint32(46,colours,true);
 for(let i=0;i<palette;i++)out[54+i]=i&3?(i*7)&255:0;
 for(let i=start;i<out.length;i++)out[i]=(i*seed+bits)&(bits===8&&colours?colours-1:255);
 return out;
}
// The saved menu icon: a packed DIB (header, table, pixels) without the file header.
export function playsceneIcon(width=32,height=32,bits=24,{colours=0}={}){
 const table=bits===8?(colours||256)*4:0,stride=Math.ceil(width*bits/32)*4,out=new Uint8Array(40+table+stride*height),d=new DataView(out.buffer);
 d.setUint32(0,40,true);d.setInt32(4,width,true);d.setInt32(8,height,true);d.setUint16(12,1,true);d.setUint16(14,bits,true);d.setUint32(32,colours,true);
 for(let i=40+table;i<out.length;i++)out[i]=bits===8?i%(colours||256):i&255;
 return out;
}
const riff=chunks=>{const size=chunks.reduce((n,[,body])=>n+8+body.length+(body.length&1),4),out=new Uint8Array(8+size),d=new DataView(out.buffer);let at=12;
 out.set([0x52,0x49,0x46,0x46]);d.setUint32(4,size,true);out.set([0x57,0x41,0x56,0x45],8);
 for(const [tag,body]of chunks){for(let i=0;i<4;i++)out[at+i]=tag.charCodeAt(i);d.setUint32(at+4,body.length,true);out.set(body,at+8);at+=8+body.length+(body.length&1);}
 return out;};
const format=(tag,channels,rate,average,block,bits,extra=[])=>{const out=new Uint8Array(16+(extra.length?2+extra.length:0)),d=new DataView(out.buffer);d.setUint16(0,tag,true);d.setUint16(2,channels,true);d.setUint32(4,rate,true);d.setUint32(8,average,true);d.setUint16(12,block,true);d.setUint16(14,bits,true);if(extra.length){d.setUint16(16,extra.length,true);out.set(extra,18);}return out;};
const words=values=>{const out=new Uint8Array(values.length*2),d=new DataView(out.buffer);values.forEach((v,i)=>d.setInt16(i*2,v,true));return out;};
export function playsceneWave({rate=22050,channels=1,bits=8,frames=64,extraChunks=[]}={}){const align=channels*bits/8,data=new Uint8Array(frames*align).map((_,i)=>(i*13)&255);return riff([['fmt ',format(1,channels,rate,rate*align,align,bits)],['data',data],...extraChunks]);}
// Mono 22,050 Hz IMA ADPCM (tag 17) and Microsoft ADPCM (tag 2), the profiles of the game's own Editor sounds.
export function playsceneImaWave({block=256,blocks=2,index=10}={}){const data=new Uint8Array(block*blocks);for(let b=0;b<blocks;b++){data[b*block+2]=index;for(let i=4;i<block;i++)data[b*block+i]=(i*5)&255;}return riff([['fmt ',format(17,1,22050,11100,block,4,words([(block-4)*2+1]))],['fact',new Uint8Array(4)],['data',data]]);}
export function playsceneMsWave({block=256,blocks=2,predictor=1}={}){const data=new Uint8Array(block*blocks);for(let b=0;b<blocks;b++){data[b*block]=predictor;data[b*block+1]=16;for(let i=7;i<block;i++)data[b*block+i]=(i*3)&255;}
 return riff([['fmt ',format(2,1,22050,10752,block,4,words([(block-7)*2+2,7,256,0,512,-256,0,0,192,64,240,0,460,-208,392,-232]))],['fact',new Uint8Array(4)],['data',data]]);}
export const playsceneRiff=riff,playsceneWaveFormat=format;
// scene: every part is optional; see the defaults (an empty scene, as the Editor saves a new one).
export function buildEditorPlayscene(scene={},overrides={}){
 const parts=[],labels=new Map();let size=0;
 const raw=b=>{parts.push(b);size+=b.length;},u8=v=>raw(Uint8Array.of(Number(v)&255));
 const i32=(v,label)=>{if(label)labels.set(label,size);const b=new Uint8Array(4);new DataView(b.buffer).setInt32(0,v|0,true);raw(b);};
 const text=(s,label)=>{const b=typeof s==='string'?Uint8Array.from(s,c=>c.charCodeAt(0)):s;i32(b.length,label);raw(b);};
 const strings=(list,label)=>{i32(list.length,label);for(const s of list)text(s);};
 const memory=(b,label)=>{i32(0x15aa7,label+'.signature');i32(b.length,label+'.length');raw(b);};
 const outline=(o,label)=>{const points=Array.isArray(o)?o:o.points;i32(points.length,label);for(const [x,y]of points){i32(x);i32(y);}u8(o.selected??0);};
 const surface=(s,label)=>{i32(s.footprint??0);i32(s.hole??0);u8(s.rollable??0);u8(s.growable??0);i32(s.bounciness??50);strings(s.sounds??[],label+'.sounds');};
 const pictures=(list,label)=>{i32(list.length,label+'.embedded');list.forEach((p,i)=>memory(p.bytes,label+'.'+i));};
 raw(scene.magic??Uint8Array.of(0,0,0,5));text(scene.signature??SIGNATURE);
 u8(scene.headerByte??0);text(scene.headerText??'');text(scene.author??'Tester','author');
 const icon=scene.icon??null;u8(scene.iconByte??(icon?1:0));if(icon)memory(icon,'icon');
 text(scene.description??'','description');text(scene.name??'Scene','name');i32(scene.id??0x1234567);
 u8(scene.saved??1);text(scene.iconFile??(icon?'C:\\Uploads\\icon.bmp':''));
 const backdrop=scene.backdrop??null;text(scene.backdropFile??(backdrop?'C:\\Uploads\\backdrop.bmp':''));
 surface(scene.floor??{},'floor');u8(scene.hangable??0);u8(scene.gazeable??0);i32(scene.mode??0);
 outline(scene.horizon??[[0,256],[1024,256]],'horizon');
 const list=(items,label,body)=>{i32(items.length,label);items.forEach((item,i)=>body(item,label+'.'+i));};
 list(scene.ledges??[],'ledges',outline);list(scene.mouseholes??[],'mouseholes',outline);
 list(scene.below??[],'below',(a,label)=>{surface(a,label);outline(a,label+'.points');});
 list(scene.above??[],'above',(a,label)=>{u8(a.hangable??0);u8(a.gazeable??0);outline(a,label+'.points');});
 list(scene.interactions??[],'interactions',(a,label)=>{outline(a,label+'.points');i32(a.colour??-1);strings(a.sounds??[],label+'.sounds');i32(a.show??0);
  const s=a.sprite??null;u8(a.spriteByte??(s?1:0));if(!s)return;
  for(const v of s.rect??[100,100,116,116])i32(v);i32(s.rate??50);strings(s.pictures.map(p=>p.name??'C:\\Uploads\\frame.bmp'),label+'.pictures');pictures(s.embedded??s.pictures,label+'.pictures');});
 list(scene.paths??[],'paths',(a,label)=>{outline(a,label+'.points');i32(a.speed??50);i32(a.pause??14);i32(a.direction??0);const frames=a.pictures??[];strings(frames.map(p=>p.name??'C:\\Uploads\\flyer.bmp'),label+'.pictures');
  i32(a.rate??50);u8(a.frameDirection??0);i32(a.colour??-1);pictures(a.embedded??frames,label+'.pictures');});
 for(let i=0;i<4;i++)strings(scene.background?.[i]??[],'background.'+i);
 for(const v of scene.rates??[15,42,62,85])i32(v);
 u8(scene.backdropByte??(backdrop?1:0));if(backdrop)memory(backdrop,'backdrop');
 (scene.sounds??[]).forEach((s,i)=>{text(s.marker??'more');text(s.path??FOLDER+s.name,'sound.'+i+'.name');memory(s.bytes,'sound.'+i);});
 text(scene.end??'done');if(scene.trailing)raw(scene.trailing);
 const out=new Uint8Array(size),d=new DataView(out.buffer);let at=0;for(const p of parts){out.set(p,at);at+=p.length;}
 for(const [label,value]of Object.entries(overrides)){if(!labels.has(label))throw Error('No such label: '+label);d.setInt32(labels.get(label),value,true);}
 return out;
}
// A scene with one of everything the format holds.
export function fullEditorPlayscene(change={},overrides={}){
 const frame=n=>({name:'C:\\Uploads\\frame'+n+'.bmp',bytes:playsceneBmp(20,12,24,{seed:n})});
 return buildEditorPlayscene({author:'Tester',description:'A corner for flowers.\r\nSecond line.',name:'Garden',icon:playsceneIcon(32,32,8),backdrop:playsceneBmp(64,48,24),mode:2,
  floor:{footprint:2,hole:1,rollable:1,growable:1,bounciness:40,sounds:['Bird1.wav']},hangable:1,gazeable:1,
  horizon:[[0,256],[300,240],[300,250],[1024,256]],
  ledges:[box(100,300,220,330)],mouseholes:[{points:box(400,400,440,440),selected:1}],
  below:[{footprint:4,hole:3,bounciness:100,sounds:['Loop 01.WAV','Bird1.wav'],points:[[10,400],[200,400],[200,500],[10,400]]}],
  above:[{hangable:1,gazeable:0,points:[[10,40],[200,40],[200,100],[10,100],[10,40]]}],
  interactions:[{points:box(500,100,600,200),colour:-2,sounds:['Click.wav'],show:2,sprite:{rect:[500,100,520,112],rate:80,pictures:[frame(1),frame(2)]}},{points:[[5,5],[5,5]],colour:-0x7f00ff01,show:1}],
  paths:[{points:[[0,75],[512,90],[1024,75]],speed:100,pause:100,direction:3,pictures:[{name:'C:\\Uploads\\bird.bmp',bytes:playsceneBmp(9,7,8)},{name:'C:\\Uploads\\bird2.bmp',bytes:playsceneBmp(8,6,32)},{name:'C:\\Uploads\\bird3.bmp',bytes:playsceneBmp(8,-6,16)}],rate:0,frameDirection:1,colour:253},{points:[[7,7]]}],
  background:[['Ocean1.wav'],[],['Loop 05.WAV'],[]],rates:[0,100,62,85],
  sounds:[{name:'Bird1.wav',bytes:playsceneWave()},{name:'Loop 01.WAV',bytes:playsceneImaWave()},{name:'Click.wav',bytes:playsceneWave({rate:44100,channels:2,bits:16,frames:200,extraChunks:[['LIST',new Uint8Array(7)]]})},{name:'Ocean1.wav',bytes:playsceneWave({bits:16})},{name:'Loop 05.WAV',bytes:playsceneMsWave()}],
  ...change},overrides);
}
