import {createHash} from 'node:crypto';
import {addAuthoredHatching} from './oddballz-authored-creature-resources.mjs';
import {pcmWave} from './oddballz-local-files-fixture.mjs';
import {ODDBALLZ_BUNDLE_FORMAT,ODDBALLZ_BUNDLE_ROUTE,openOddballzBundle} from '../../web/oddballz/bundle.js';

// An authored Brain event table. Response 181 records the event without starting an activity.
export function enableAuthoredBrain(scene,eventIds){
 const events=new Uint8Array(3960).fill(255),words=new DataView(events.buffer);
 for(const event of eventIds){
  const offset=event*20;
  words.setInt16(offset,25,true);words.setInt16(offset+2,181,true);words.setInt16(offset+4,100,true);
 }
 scene.brainDefaults={events,responses:new Uint8Array(716),groups:new Uint8Array(600)};
 scene.resolveTransformation??=()=>null;
}

export function enableAuthoredFloorHatch(scene){
 enableAuthoredBrain(scene,[]);
 // Original WAD segment 60 at 2d56 and 3cce. Event 41 (throw) has no response.
 // Event 40 (gentle drop) admits response 101 at priority 100.
 const {events,responses}=scene.brainDefaults;
 const eventWords=new DataView(events.buffer),responseWords=new DataView(responses.buffer);
 for(const [event,row] of [[40,[100,101,10,100,-1,10,100,-1,0,100]],[41,[0,-1,10,100,-1,10,100,-1,0,100]]]){
  row.forEach((word,i)=>eventWords.setInt16(event*20+i*2,word,true));
 }
 responseWords.setInt16(101*4,20,true);
 responseWords.setInt16(101*4+2,-1,true);
}

export async function openAuthoredBundle(authored){
 const origin=process.env.ODDBALLZ_FIXTURE_ORIGIN;
 if(origin&&!authored)return openOddballzBundle({fetch:(route,options)=>fetch(new URL(route,origin),options)});
 const {manifest,blobs}=authored??authoredPlaypenBundle({secondEgg:true});
 return openOddballzBundle({fetch:async url=>{
  if(url===ODDBALLZ_BUNDLE_ROUTE+'manifest.json')return Response.json(manifest);
  const bytes=blobs.get(url.slice(ODDBALLZ_BUNDLE_ROUTE.length));
  return bytes?new Response(bytes):new Response(null,{status:404});
 }});
}

// The sheet the asset tree keeps (tools/petz/assets/kinds/filmstrips.py sheet()): an 8-bit bitmap as wide as the widest
// padded row, the distinct frames stacked from the top in the order of their offsets, each band's rows the FLM's.
export function sheetOf(blocks,flm,filler=253){
 const width=Math.max(...blocks.map(b=>b[0])),height=blocks.reduce((sum,b)=>sum+b[1],0),bmp=new Uint8Array(14+40+1024+width*height),view=new DataView(bmp.buffer);
 bmp.set([0x42,0x4d]);view.setUint32(2,bmp.length,true);view.setUint32(10,1078,true);view.setUint32(14,40,true);view.setInt32(18,width,true);view.setInt32(22,height,true);view.setUint16(26,1,true);view.setUint16(28,8,true);
 const bands=[];let at=0;for(const [stride,rows] of blocks){const band=new Uint8Array(width*rows).fill(filler);for(let r=0;r<rows;r++)band.set(flm.subarray(at+r*stride,at+(r+1)*stride),r*width);bands.push(band);at+=stride*rows;}
 let to=1078;for(const band of bands.reverse()){bmp.set(band,to);to+=band.length;}
 return bmp;
}

const record=bytes=>({size:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});

// Each source frame is a solid rectangle, specified as name, left, top, width,
// height and palette index. FLH coordinates and FLM rows are packaged separately.
function addStrip(add,key,frames){
 const header=new Uint8Array(12+40*frames.length),table=new DataView(header.buffer),bands=[],parts=[];
 table.setUint32(0,101,true);table.setUint16(4,frames.length,true);
 table.setUint16(6,Math.max(...frames.map(f=>f[3])),true);table.setUint16(8,Math.max(...frames.map(f=>f[4])),true);
 let offset=0;
 for(const [i,[name,x,y,width,height,colour,flags=4]] of frames.entries()){
  const at=12+40*i,stride=(width+3)&~3;
  for(const [j,value] of [x,y,x+width,y+height].entries())table.setInt16(at+2*j,value,true);
  header.set(new TextEncoder().encode(name),at+16);
  table.setUint32(at+32,flags,true);table.setUint32(at+36,offset,true);
  const rows=new Uint8Array(stride*height);
  for(let row=0;row<height;row++)rows.fill(colour,row*stride,row*stride+width);
  parts.push(rows);bands.push([stride,height]);offset+=rows.length;
 }
 const flm=Buffer.concat(parts),sheet=sheetOf(bands,flm);
 add(key+'.flh',header);add(key+'.flm',sheet,{picture:record(sheet),frames:record(flm)});
}

// Bytes to serve under ODDBALLZ_BUNDLE_ROUTE. All entries are ordinary literals
// in one supported raw packet, including the indexed BMP sheets for each strip.
export function authoredPlaypenBundle({shelfWidth=72,secondEgg=false,animatedWobble=false,ageModels=false,infoButtons=false,popupHelp=false,sizeButton=false,crateTab=false,shelfTab=false,trayArrows=false,paintButtons=false,flavorViewer=false,dropperTool=false,seismoBall=false,gravitron=false,roboPogo=false,popBox=false,atomicBall=false,snoBlaster=false,transformer=false,forms=false,camera=false,liquiFood=false,locopop=false,switchFrames=false,tutorial=false,backgroundTile=false,oddLoveBreedName,sleepSchedule=false,whistleVoices=false,trayVoices=false,eggHandlingSounds=false,movingAlder=false}={}){
 const parts=[],files={},blobs=new Map();let offset=0;
 function add(key,bytes,metadata={}){
  files[key]={packet:'start',offset,...record(bytes),...metadata};
  parts.push(bytes);offset+=bytes.length;
 }
 const palette=['// Authored palette','1 PAL BEGIN',"  '00 03 00 00'",
  ...Array.from({length:256},(_,i)=>"  '"+[i,i,i,0].map(n=>n.toString(16).padStart(2,'0')).join(' ')+"'"),'END;'];
 if(paintButtons){
  // FLM pixels carry the palette lookup's canonical marker. Give 250 its own green
  // key and distinguish selector 8's swatch from selector 7 in the 4-bit lookup.
  palette[3+250]="  '00 ff 00 00'";
  palette[3+92]="  'ff 00 00 00'";
 }
 add('palette',new TextEncoder().encode(palette.join('\r\n')));
 addStrip(add,'filmstrips/PLAY',[['Tile',0,0,2,2,5]]);
 const playpens=[];
 if(backgroundTile){
  const bitmap=sheetOf([[4,1]],Uint8Array.of(40,41,40,41));
  for(const index of [40,41])bitmap.set([index,index,index],54+4*index);
  add('playpens/GARDEN.bmp',bitmap,{picture:record(bitmap)});playpens.push('GARDEN');
 }
 const toys=['RGunA','BallA','MagnA','MoleA','JackA','WindA','FireA','BarsA','LPopA','GJarA','SwchA','DropA','ViewA'];
 const shelf=[['ShlfA',0,0,shelfWidth,32,23],['Shlf_FnlA',0,0,4,2,25],
  // Both clickable controls need their center below the Shelf's 30-pixel drag strip.
  ...toys.map((name,i)=>[name,2+i*3,['DropA','SwchA'].includes(name)?30:3,2,2,paintButtons&&['DropA','ViewA'].includes(name)?250:30+i])];
 if(liquiFood){
  const slot=shelf.findIndex(([name])=>name==='BarsA');
  shelf.splice(slot,1,...Array.from({length:7},(_,i)=>[i?'BarsA'+i:'BarsA',182,30,18+i,12,250,i===6?4:0]));
  const sequences=['GrabbedA','GrabLoopA','DroppedA',...[...'ABCDE'].map(letter=>'PlayLoop'+letter)];
  addStrip(add,'filmstrips/FOOD',sequences.map(name=>[name,0,0,8,8,250]));
 }
 if(atomicBall){
  shelf[shelf.findIndex(([name])=>name==='MoleA')]=['MoleA',transformer?215:165,30,20,12,69];
  addStrip(add,'filmstrips/MOLE',['GrabbedA','DroppedA','PlayLoopB'].map((name,i)=>[name,0,0,12,12,70+i]));
  addStrip(add,'filmstrips/QURK',['LQuarkA','LQuarkA1','RQuarkA','RQuarkA1'].map((name,i)=>[name,-10,-8,30,24,110+i,i%2?4:0]));
 }
 if(snoBlaster){
  shelf[shelf.findIndex(([name])=>name==='FireA')]=['FireA',transformer?125:165,30,32,12,65];
  addStrip(add,'filmstrips/FIRE',['GrabbedA','DroppedA','DroppedA1','DroppedA2'].map((name,i)=>[name,0,0,36,10,70+i,i===1||i===2?0:4]));
 }
 if(transformer){
  shelf[shelf.findIndex(([name])=>name==='RGunA')]=['RGunA',165,30,32,12,65];
  const gun=['GrabbedA','GrabLoopA','DroppedA','DroppedA1','DroppedA2'];
  addStrip(add,'filmstrips/RGUN',gun.map((name,i)=>[name,0,0,36,10,70+i,i===2||i===3?0:4]));
  addStrip(add,'filmstrips/RBUL',[['FiredA',0,0,8,8,120]]);
 }
 if(locopop)shelf[shelf.findIndex(([name])=>name==='LPopA')]=['LPopA',165,28,16,14,paintButtons?250:64];
 if(paintButtons)for(const [i,x] of [130,140].entries()){
  shelf.push([`Drop_Button${i}A`,x,15,6,6,23,0],[`Drop_Button${i}B`,x,15,6,6,61]);
 }
 if(trayArrows)for(const [i,x] of [150,160].entries()){
  shelf.push([`EgCr_Button${i}A`,x,15,6,6,23,0],[`EgCr_Button${i}B`,x,15,6,6,61]);
 }
 if(switchFrames){
  shelf[shelf.findIndex(([name])=>name==='SwchA')]=['SwchA',175,30,4,2,45];
  shelf.push(['SwchB',182,30,4,2,65]);
 }
 if(flavorViewer){
  shelf[shelf.findIndex(([name])=>name==='ViewA')]=['ViewA',175,30,4,2,250];
  addStrip(add,'filmstrips/VIEW',[['BaseA',0,0,44,148,45],['View_Button0B',2,1,38,8,46],['View_Button1B',2,129,38,8,46],
   ...Array.from({length:6},(_,i)=>['View_View'+i+'A',3,12+i*19,35,14,253])]);
 }
 if(dropperTool){
  shelf[shelf.findIndex(([name])=>name==='DropA')]=['DropA',186,30,4,2,250];
  addStrip(add,'filmstrips/DROP',[['GrabbedA',0,0,6,6,250],['DroppedA',0,0,6,6,250]]);
 }
 if(seismoBall){
  shelf[shelf.findIndex(([name])=>name==='BallA')]=['BallA',185,25,13,12,61];
  const sequences=['GrabbedA','DroppedA',...[...'ABCDEF'].map(letter=>'PlayLoop'+letter)];
  addStrip(add,'filmstrips/BALL',sequences.map((name,i)=>[name,0,0,8,8,70+i]));
 }
 if(popBox){
  shelf[shelf.findIndex(([name])=>name==='JackA')]=['JackA',transformer?215:180,28,16,14,64];
  const sequences=['HeadA','TakeOutA','DroppedA','DroppedB','DroppedC','GrabbedA','GrabbedB','PlayLoopA','PopA','PopA1'];
  addStrip(add,'filmstrips/JACK',sequences.map((name,i)=>[name,0,0,12,12,75+i,name==='PopA'?0:4]));
 }
 if(roboPogo){
  shelf[shelf.findIndex(([name])=>name==='WindA')]=['WindA',205,26,18,14,64];
  // Use the original PlayLoopA footprint for the authored toy's moving target.
  const frames=['TakeOutA','GrabbedA','GrabbedB','GrabbedC','TiredA','CalmA','AngryA'].map(name=>[name,0,0,41,48,81]);
  for(const loop of ['PlayLoopA','PlayLoopB','PlayLoopC']){
   frames.push([loop,0,0,41,48,82,0],[loop+'1',0,0,41,48,83,0],[loop+'2',0,0,41,48,84,4]);
  }
  addStrip(add,'filmstrips/WIND',frames);
 }
 if(gravitron){
  shelf[shelf.findIndex(([name])=>name==='MagnA')]=['MagnA',202,27,14,12,62];
  addStrip(add,'filmstrips/MAGN',['GrabbedA','DroppedA','PlayLoopA','PlayLoopB'].map((name,i)=>[name,0,0,8,8,78+i]));
 }
 if(infoButtons)for(const [i,x] of [80,90].entries()){
  shelf.push([`Shlf_Button${i}A`,x,15,6,6,23,0],[`Shlf_Button${i}B`,x,15,6,6,61]);
 }
 if(camera)shelf.push(['Shlf_Button4A',138,15,6,6,23,0],['Shlf_Button4B',138,15,6,6,61]);
 if(sizeButton)for(const [i,letter] of [...'ABCD'].entries()){
  shelf.push([`Shlf_Button2${letter}`,100,15,6,6,61+i,i===3?4:0]);
 }
 if(crateTab){
  shelf.push(['ShlfB',3,0,shelfWidth-3,32,65]);
  for(const [i,letter] of [...'ABCD'].entries())shelf.push([`EgCr_Tab${letter}`,110,15,6,6,60+i,i===3?4:0]);
 }
 if(shelfTab){
  shelf.push(['ShlfC',1,0,shelfWidth-1,32,67]);
  for(const [i,letter] of [...'ABCD'].entries())shelf.push([`Shlf_Tab${letter}`,120,15,6,6,50+i,i===3?4:0]);
 }
 for(const [i,letter] of [...'ABCDEFGHIJKL'].entries()){
  const x=16+(i%6)*8,y=12+Math.floor(i/6)*8;
  shelf.push(['Egg'+letter,x,y,6,6,23],['Egg'+letter+'_Shadow',x,y,6,6,57]);
 }
 addStrip(add,'filmstrips/SHLF',shelf);
 const eggFrames=[['PutAwayA',0,0,6,6,71],['GrabbedA',0,0,6,6,93],...(animatedWobble?
  [['WobblesA',0,0,6,6,84,0],['WobblesA1',1,0,8,6,85,4]]:[['WobblesA',0,0,6,6,93]]),
  ['DroppedA',0,0,6,6,68],['IntoEggA',0,0,6,6,81]];
 const eggs=[{code:'AA',name:'Alder',tray:1,slot:1}];
 if(popupHelp){
  const labels={9310:'Light Switch',9311:'Collect an egg',9401:'Shelf Help'};
  for(const block of [582,583,588,589]){
   const words=Array.from({length:16},(_,i)=>Buffer.from(labels[(block-1)*16+i]??''));
   const data=Buffer.concat(words.flatMap(word=>[Buffer.from([word.length]),word]));
   add((block===582?'egg-info':'popup')+'/strings/'+block,data,{resource:record(data),source:{module:'program',type:6,name:block,path:'strings.json'}});
  }
 }
 if(tutorial){
  eggs[0].sourceModule='EGGZ/ALDER/ALDER.ODD';
  const stb=Buffer.from('[ODDBALLZ]\r\nstring0=Meet Alder.\r\nstring1=Starter Alder.\r\nstring2=Try stroking Alder.\r\n');
  add('egg-tips/AA',stb,{resource:record(stb),source:{module:'eggs/ALDER/odd',type:'STB',name:'AA',path:'text/AA.stb'}});
  for(let block=564;block<=570;block++){
   const words=Array.from({length:16},(_,i)=>Buffer.from('Hint '+((block-1)*16+i)));
   const data=Buffer.concat(words.flatMap(word=>[Buffer.from([word.length]),word]));
   add('tips/'+block,data,{resource:record(data),source:{module:'program',type:6,name:block,path:'strings.json'}});
  }
 }
 addStrip(add,'eggs/AA',eggFrames);
 if(secondEgg){
  addStrip(add,'eggs/BB',eggFrames.map(([name,x,y,width,height,colour,flags])=>[name,x,y,width,height,colour+1,flags]));
  eggs.push({code:'BB',name:'Birch',tray:1,slot:2});
 }
 const shelfControlSounds=sizeButton||shelfTab||crateTab||trayArrows||paintButtons||infoButtons||dropperTool||flavorViewer||locopop;
 if(eggHandlingSounds||shelfControlSounds||switchFrames||seismoBall||gravitron||atomicBall||snoBlaster||popBox||roboPogo||liquiFood||camera||transformer){
  const names=Array(roboPogo?149:paintButtons||infoButtons?125:liquiFood||transformer?115:100).fill('UNUSED.WAV');
  const cues=eggHandlingSounds||roboPogo||gravitron||seismoBall?[[98,'PULL1',20],[99,'PUT2',28]]:[];
  if(eggHandlingSounds&&!gravitron)cues.push([85,'MUTATE18',85]);
  if(shelfControlSounds||switchFrames||seismoBall||gravitron||atomicBall||snoBlaster||popBox||roboPogo||liquiFood||camera||transformer)cues.push([38,'EC_CLOS1',8],[43,'EC_OPEN1',9],[46,'EC_SUCK1',10]);
  if(sizeButton||shelfTab||crateTab)cues.push([41,'EC_MAX1',119],[42,'EC_MIN1',120]);
  if(trayArrows)cues.push([44,'EC_ROTA1',121]);
  if(infoButtons)cues.push([37,'EC_BUTB1',122],[124,'SS_BUTB1',123]);
  if(paintButtons)cues.push([36,'EC_BUTA1',124],[123,'SS_BUTA1',125]);
  if(dropperTool||flavorViewer)cues.push([24,'DY_DROP2',126,'retail'],[25,'DY_PICK1',127,'retail'],[26,'DY_PUT1',128,'retail'],[97,'POP2',129]);
  if(switchFrames)cues.push([65,'LS_OFF1',117,'retail'],[66,'LS_ON1',118,'retail']);
  if(locopop)cues.push([95,'POP',130,'retail']);
  if(seismoBall)['BB_FDIN1','BB_FDOT1','BB_HIT1','BB_MOVE2','BB_ROLL4','BB_THUD2'].forEach((name,i)=>cues.push([i,name,101+i,'retail']));
  if(gravitron){
   ['MA_CRAK1','MA_FDOT1','MA_FDOT2','MA_HIT3','MA_NUET1','MA_ON1','MA_PICK1','MA_STUK1']
    .forEach((stem,i)=>cues.push([67+i,stem,90+i,'retail']));
   for(const [slot,stem,edition] of [[84,'MUTATE17','retail'],[85,'MUTATE18','base'],[86,'MUTATE3','retail'],[89,'MUTATE7','retail'],[87,'MUTATE5','retail']])
    cues.push([slot,stem,slot,edition]);
  }
  if(snoBlaster)cues.push([49,'FE_SPRA1',81,'retail'],[47,'EXPLODE1',82]);
  if(camera)cues.push([12,'CAMERA',55]);
  if(transformer)cues.push([103,'RG_EMPT1',61],[104,'RG_FIRE1',62],[106,'RG_HIT1',63]);
  if(atomicBall)['MO_FDOT1','MO_HIGH1','MO_LOW1','MO_MDHT1','MO_MED1'].forEach((name,i)=>cues.push([76+i,name,71+i]));
  if(liquiFood){
   cues.push([40,'EC_IRSO1',56],[39,'EC_IRSC1',57]);
   ['SF_PICK1','SF_PICK2','SF_PUT1','SF_PUT2'].forEach((stem,i)=>cues.push([111+i,stem,31+i,'retail']));
  }
  if(roboPogo){
   const stems=['WU_HOP1','WU_HOP2','WU_OFF1','WU_ON1','WU_POKE1','WU_SOFT2','WU_WIND1'];
   stems.forEach((stem,i)=>cues.push([142+i,stem,42+i,'retail']));
  }
  if(popBox){
   cues.push([56,'JB_POP1',11,'retail'],[57,'JB_RSET1',12,'retail'],[96,'POP1',131,'retail']);
   for(let n=1;n<=4;n++){
    const path='songs/JB_TUNE'+n+'.WAV';
    add(path,pcmWave({frames:80,level:n+2}),{source:{archive:'ODDBALLZ.Z',path}});
   }
  }
  for(const [slot,stem,level,edition='base'] of cues){
   const wave=pcmWave({frames:80,level});
   names[slot]=stem+'.WAV';
   add('sounds/'+stem,wave,{resource:record(wave),source:{module:'sounds/'+edition,type:'WAV',name:stem,path:'sounds/'+stem+'.wav'}});
  }
  const table=Buffer.from(['Sounds root path=Sounds',...names,'',''].join('\n'));
  add('common/default_sounds',table,{resource:record(table),source:{module:'common/base',type:'TXT',name:'ODDSND',path:'text/ODDSND.txt'}});
 }
 if(forms){
  for(let block=576;block<=579;block++){
   const words=Array.from({length:16},(_,i)=>{
    const id=(block-1)*16+i;
    return Buffer.from(id<=9250?'\\ptzfiles\\odd\\'+(id===9227?'cow':'form'+id)+'.lnz':'');
   });
   const data=Buffer.concat(words.flatMap(word=>[Buffer.from([word.length]),word]));
   add('transforms/names/'+block,data,{resource:record(data),source:{module:'program',type:6,name:block,path:'strings.json'}});
  }
 }
 if(whistleVoices||trayVoices||forms){
  eggs[0].sourceModule='EGGZ/ALDER/ALDER.ODD';
  const names=Array(trayVoices?220:141).fill('UNUSED.WAV');
  if(forms){
   if(locopop)names[95]='SOUNDS\\POP.WAV';
   names[17]='SOUNDS\\COW.WAV';
   const wave=pcmWave({frames:80,level:68});
   const descriptor={name:'COW',module:'eggs/ALDER/odx',size:wave.length,packed:false,wave:record(wave)};
   const header=Buffer.from(JSON.stringify({waves:[descriptor]})),length=Buffer.alloc(4);
   length.writeUInt32LE(header.length);
   const bytes=Buffer.concat([length,header,wave]),item=record(bytes),file=item.sha256+'.bin';
   files['cat-waves/AA/voice']={...item,file,voice:{waves:1,size:wave.length}};
   blobs.set(file,bytes);
  }
  if(whistleVoices){names[139]='SOUNDS\\WHISTLE1.WAV';names[140]='SOUNDS\\WHISTLE2.WAV';}
  if(trayVoices)for(const [stem,level,slots] of [['AA_LAFF1',12,[214,215,216,217,218,219]],['AA_EGGG1',16,[176,177]]]){
   if(trayVoices==='ordinary'&&slots[0]===214)continue;
   const wave=pcmWave({frames:80,level});
   for(const slot of slots)names[slot]='PTZFILES\\ODD\\AA\\SOUNDS\\'+stem+'.WAV';
   add('cat-waves/AA/'+stem,wave,{resource:record(wave),source:{module:'eggs/ALDER/odd',type:'WAV',name:stem,path:'sounds/'+stem+'.wav'}});
  }
  const table=Buffer.from(['Sounds root path=.',...names,'',''].join('\n'));
  add('cat-sounds/AA',table,{resource:record(table),source:{module:'eggs/ALDER/odd',type:'TXT',name:'AA_SND',path:'text/AA_SND.txt'}});
  if(whistleVoices)for(const [i,module] of ['sounds/base','sounds/retail'].entries()){
   const name='WHISTLE'+(i+1),wave=pcmWave({frames:80,level:(i+1)*4});
   add('sounds/'+name,wave,{resource:record(wave),source:{module,type:'WAV',name,path:'sounds/'+name+'.wav'}});
  }
 }
 const hatching=addAuthoredHatching(add,record,{forms,snoBlaster,ageModels,locopop,oddLoveBreedName,sleepSchedule,paintButtons,movingAlder,eggSounds:whistleVoices||trayVoices||forms});
 const bytes=Buffer.concat(parts),packet=record(bytes),file=packet.sha256+'.bin';
 blobs.set(file,bytes);
 return {manifest:{format:ODDBALLZ_BUNDLE_FORMAT,playpens,eggs,
  ...hatching,files,packets:{start:{...packet,file}}},blobs};
}

