//1018:07b1 reads sound names;1098:0000 supplies its byte-oriented lines.
//The pure reader and the sound owner's setup share the same byte parser.
import{oddballzScan}from './lnz.js';

export function readOddballzSoundTable(bytes,stageRoot){
 return parseSoundTable({nameCount:0,table:null},bytes,stageRoot);
}

//07b1 retires the old table before reading any replacement bytes. The caller
//has already invalidated the40 shared cache IDs. Queue/channel state is not
//part of this operation; malformed adapter input retains the completed prefix.
export function setupOddballzSoundTable(owner,bytes,stageRoot){
 owner.nameCount=0;
 owner.table=null;
 // 1018:07b1 leaves an empty owner when the requested file cannot open.
 if(bytes===null)return null;
 return parseSoundTable(owner,bytes,stageRoot);
}

function parseSoundTable(owner,bytes,stageRoot){
 if(!(bytes instanceof Uint8Array))throw Error('A sound table needs resource bytes.');
 if(typeof stageRoot!=='string'||[...stageRoot].some(c=>c.charCodeAt(0)===0||c.charCodeAt(0)>255))throw Error('A sound table needs a byte-valued stage root.');
 let position=0;
 function line(){
  const end=Math.min(position+256,bytes.length);
  //NUL is EOF only at the start of a read. An embedded NUL truncates the C
  //string, but the reader still consumes the following bytes through LF/end.
  if(position===end||bytes[position]===0)return null;
  let text='',copied=0,terminated=false;
  while(position<end){
   const c=bytes[position++];copied++;
   if(c===0)terminated=true;
   if(!terminated)text+=String.fromCharCode(c);
   //CR is skipped after every copied byte, including LF. A leading CR is
   //copied normally; this deliberately is not split(/\r?\n/) or trim().
   if(bytes[position]===13)position++;
   if(c===10)break;
  }
  //The original appends NUL to a256-byte local buffer. Do not emulate its
  //overflow, or invent bytes for failed scans into unwritten native storage.
  if(copied>=256)throw Error('Unsupported256-byte sound line overflow.');
  return text;
 }
 const prefix='Sounds root path=',first=line();
 if(first===null||!first.startsWith(prefix))throw Error('Invalid sound table header.');
 const token=oddballzScan(first.slice(prefix.length),'%s').values[0];
 if(token===undefined)throw Error('Unsupported unwritten sound root.');
 const root=stageRoot+'\\'+token+'\\';
 if(root.length>=256)throw Error('Unsupported256-byte sound root overflow.');
 owner.root=root;
 //1018:0a96 counts every non-EOF line unless its FIRST byte is LF; whitespace
 //is not a blank-line terminator. It then rewinds and scans exactly that count.
 for(let row;(row=line())!==null&&row.charCodeAt(0)!==10;){
  if(++owner.nameCount>1024)throw Error('Unsupported16-bit sound slot offset wrap.');
 }
 position=0;line();
 const names=new Array(owner.nameCount);
 owner.table={root,names};
 for(let i=0;i<owner.nameCount;i++){
  const name=oddballzScan(line(),'%s').values[0];
  if(name===undefined)throw Error('Unsupported unwritten sound name.');
  if(name.length>=64)throw Error('Unsupported64-byte sound slot overflow.');
  names[i]=name;
 }
 //0c2a..0c35 forms each64-byte slot address with SHL AX,6. The count limit
 //above excludes native address wrap; no unused/uninitialized slot bytes are
 //represented. Native diagnostic right-button+Shift interruption is excluded.
 return owner.table;
}
