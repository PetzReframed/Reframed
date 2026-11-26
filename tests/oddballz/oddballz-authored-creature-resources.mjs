import {ODDBALLZ_OPCODES as op,ODDBALLZ_SCRIPT_TEXT} from '../../web/oddballz/script.js';

// Alder is original test artwork. Keep the physical body's 67-ball topology:
// shaping and controllers address numbered body parts even when omitted from the drawing.
const ballCount=67,frameCount=3;

function animation(){
 const header=Buffer.alloc(3830+4*frameCount);
 for(const [offset,value] of [[0,3830],[2,14],[4,11],[6,ballCount],[8,frameCount],[1428,1],[1430,frameCount]])header.writeUInt16LE(value,offset);
 // Raw BDT coordinates and BHD diameters precede the native 8-bit fixed-point
 // projection. Leave the ears visibly apart even at the newborn scale.
 const body=[[0,0,0,112],[-54,-50,6,70],[54,-50,6,70],[0,27,-36,42]];
 const frameSize=14+6*ballCount+2;
 const clip=Buffer.alloc(7+frameCount*frameSize);
 clip.writeUInt32LE(clip.length);clip.writeUInt16LE(11,4);
 for(let f=0;f<frameCount;f++){
  const at=7+f*frameSize;header.writeUInt32LE(at,3830+4*f);
  for(const [i,value] of [-89,-89,-57,89,56,56].entries())clip.writeInt16LE(value,at+2*i);
  clip.writeUInt16LE((f===0?1:0)|(f===frameCount-1?2:0),at+12);
  for(const [i,[x,y,z,size]] of body.entries()){
   header.writeInt16LE(size,28+2*i);
   const pos=at+14+6*i;
   clip.writeInt16LE(x,pos);clip.writeInt16LE(y-(i===0?0:f*2),pos+2);clip.writeInt16LE(z,pos+4);
  }
 }
 return {header,clip};
}

function scripts(){
 // Action numbers are the game's. The authored scripts share an idle pose
 // except for the emergence actions, which visibly rise before signalling cue 0.
 const pool=[];
 function script(words){
  const offset=pool.length;
  pool.push(words.length+3,op.startPos,...words,op.endPos);
  return offset;
 }
 const still=script([0,0,0,0]),emerge=script([0,1,2,op.cueCode,0,2,1,0]);
 const count=1024,prefix=Buffer.from(ODDBALLZ_SCRIPT_TEXT+'\0','ascii'),start=prefix.length;
 const bytes=Buffer.alloc(start+8+count*16+4+2*pool.length);
 prefix.copy(bytes);
 for(const [i,n] of [2,1,0,count].entries())bytes.writeInt16LE(n,start+i*2);
 const hatching=new Set([720,1008,1010,1020]);
 for(let id=0;id<count;id++){
  const at=start+8+16*id;
  for(const [i,n] of [1,1,1,67,0,0].entries())bytes.writeInt16LE(n,at+i*2);
  bytes.writeUInt32LE(hatching.has(id)?emerge:still,at+12);
 }
 const end=start+8+16*count;
 bytes.writeUInt32LE(pool.length,end);
 for(const [i,word] of pool.entries())bytes.writeInt16LE(word,end+4+2*i);
 return bytes;
}

export function addAuthoredHatching(add,record,ageModels=false){
 const {header,clip}=animation(),lnz=lines=>Buffer.from(lines.join('\r\n')+'\r\n','ascii');
 const resource=(key,bytes,source)=>add(key,bytes,{resource:record(bytes),...(source&&{source})});
 resource('creature/header',header);
 add('creature/animations',clip,{parts:[record(clip)]});
 // The first hatch applies effects 7/9 against these absolute bounds.
 // Leaving the four words at their constructor zero would shrink the body to zero.
 resource('creature/master',lnz(['[Default Scales]','100','100','','[MinBallScale]','80','','[MaxBallScale]','125','',
  '[MinMasterScale]','80','','[MaxMasterScale]','125','']));
 const model=['[Breed Name]','Alder','','[Key Balls]','1','0','0','3','-1','-1','-1','3','-1','-1','-1','',
  '[Eyes]','-1 , -1','-1 , -1','','[Ballz Info]',...([111,135,147,159].map(colour=>colour+' , 244 , -1 , 0 , 0 , 0 , 0 , -1')),'',
  '[Omissions]',...Array.from({length:ballCount-4},(_,i)=>String(i+4)),''];
 const descriptor={code:'AA',name:'Alder',textures:[]};
 if(ageModels){
  const source=name=>({module:'eggs/ALDER/odd',type:'LNZ',name,path:'lnz/'+name+'.lnz'});
  descriptor.littleOne={name:'AA_SMALL.lnz',file:'creatures/AA/little_one'};
  resource('creatures/AA/lnz',lnz([...model,'[Default Scales]','120','110','','[Little one]',descriptor.littleOne.name,'']),source('AA'));
  resource(descriptor.littleOne.file,lnz([...model,'[Default Scales]','80','90','']),source('AA_SMALL'));
 }else resource('creatures/AA/lnz',lnz(model));
 resource('creatures/AA/scripts',scripts());
 return {creature:{...descriptor,animation:0,frame:0},hatchable:[descriptor]};
}
