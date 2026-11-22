// 1118:270c/2812 use section ODDBALLZ and STRING 1000 + profile id.
// The original writer emits decimal words. Duplicate-key precedence, hex
// integers and alternate Windows code pages have no original save fixture.
const labels=[
 'Liveliness','Energy','Independence','Seriousness','Fullness','Analness','Fleas',
 'Fear','Sickness','Proper Diet','Talkative','Happiness','Normal Walk','Fast Walk','Age',
];
const definitions=[
 ...labels.map((label,i)=>[label,6+i,0,100]),
 ['Oddball Name',45], // Dialog 616 accepts 128 ANSI characters.
 ['Last Day',55,1,31],['Last Month',56,1,12],
 ['Last Year',57,0,32767], // Native tm_year (year minus 1900), signed WORD.
 ['First Time',99,0,1],
 ['Brand New Egg',137,0,1], // 1118:19ee reads the tray greeting flag and clears it after registration.
];
const fields=new Map(definitions.map(([label,...field])=>[label.toLowerCase(),field]));
const labelsById=new Map(definitions.map(([label,id])=>[id,label]));
export const oddballzEggProfileLabel=id=>labelsById.get(id);
const trimIni=value=>value.replace(/^[ \t]+|[ \t]+$/g,'');
const decoder=new TextDecoder('windows-1252');
export const ODDBALLZ_EGG_PROFILE_MAX_BYTES=65536;
export class OddballzEggVisitDateConflict extends Error{
 constructor(){super('Invalid egg profile visit date for the selected slot.');this.name='OddballzEggVisitDateConflict';}
}

export function possibleOddballzVisitDate(rows){
 const day=rows.get(55),month=rows.get(56),yearOffset=rows.get(57);
 if(!day||!month)return true; // Missing day/month (native read default zero).
 const year=1900+yearOffset; // A stored zero year denotes 1900.
 const leap=yearOffset===undefined||(year%4===0&&(year%100!==0||year%400===0));
 const lastDay=month===2?(leap?29:28):[4,6,9,11].includes(month)?30:31;
 return day<=lastDay;
}

export function readOddballzEggProfile(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length===0||bytes.length>ODDBALLZ_EGG_PROFILE_MAX_BYTES)
  throw Error('Expected a bounded original egg INI file.');
 if(bytes.includes(0)||(bytes[0]===0xef&&bytes[1]===0xbb&&bytes[2]===0xbf)||
    (bytes[0]===0xff&&bytes[1]===0xfe)||(bytes[0]===0xfe&&bytes[1]===0xff))
  throw Error('Expected an ANSI egg INI file.');
 const values=[],seen=new Set();let inSection=false,name;
 for(const raw of decoder.decode(bytes).split(/\r\n|[\r\n]/)){
  const line=trimIni(raw);
  if(!line||line.startsWith(';'))continue;
  if(line.startsWith('[')){
   inSection=line.toLowerCase()==='[oddballz]';
   continue;
  }
  if(!inSection)continue;
  const at=line.indexOf('=');
  if(at<0){
   const lower=line.toLowerCase();
   for(const label of fields.keys()){
    if(lower.startsWith(label)&&/^(?:$|[ \t:])/.test(lower.slice(label.length)))
     throw Error('Missing equals sign for '+label+'.');
   }
   continue;
  }
  const key=trimIni(line.slice(0,at)).toLowerCase(),field=fields.get(key);
  if(!field)continue;
  const [id,min,max]=field;
  if(seen.has(id))throw Error('Duplicate egg profile field: '+key+'.');
  seen.add(id);
  const value=trimIni(line.slice(at+1));
  if(id===45){
   const quote=value[0];
   name=value.length>=2&&(quote==='"'||quote==="'")&&value.at(-1)===quote?value.slice(1,-1):value;
   if(name.length>128||/[\u0000-\u001f\u007f-\u009f]/.test(name))throw Error('Invalid Oddball Name.');
  }else{
   const number=Number(value);
   if(!/^\+?\d+$/.test(value)||!Number.isInteger(number)||number<min||number>max)
    throw Error('Invalid egg profile value for '+key+'.');
   values.push([id,number]);
  }
 }
 if(!seen.size)throw Error('No supported fields in the ODDBALLZ section.');
 if(seen.has(55)&&seen.has(56)&&!possibleOddballzVisitDate(new Map(values)))throw Error('Invalid egg profile visit date.');
 return name===undefined?{values}:{values,name};
}

// The file of a slot's saved values, as text the reader above takes back to the same values and name: the section
// ODDBALLZ, one "Label=value" line for each of the reader's fields that is given, in the order of their profile
// numbers, decimal words, CR LF line ends, ANSI (windows-1252). values: [[id, value], ...] (other ids are passed
// over); name: the saved name, or undefined for none. A name is written between double quotes where the reader would
// otherwise change it (spaces at an end, or a pair of quotes around it). It throws for a value outside its field's
// range, for a name the file cannot hold (over 128 characters, a control character, a character windows-1252 does
// not have) and when nothing is given: such a file could not be read back.
// The original program's own writer emits the same lines (1118:2812: WritePrivateProfileString per value); the order
// of its lines has no original save fixture.
const ansi=new Map(Array.from({length:128},(_,i)=>[decoder.decode(Uint8Array.of(128+i)),128+i]));
export function writeOddballzEggProfile({values=[],name}={}){
 const rows=new Map(values),lines=['[ODDBALLZ]'];
 for(const [label,id,min,max] of [...definitions].sort((a,b)=>a[1]-b[1])){
  if(id===45){
   if(name===undefined)continue;
   if(typeof name!=='string'||name.length>128||/[\u0000-\u001f\u007f-\u009f]/.test(name))throw Error('Invalid Oddball Name.');
   const quoted=trimIni(name)!==name||name.length>=2&&(name[0]==='"'||name[0]==="'")&&name.at(-1)===name[0];
   lines.push(label+'='+(quoted?'"'+name+'"':name));
   continue;
  }
  const value=rows.get(id);
  if(value===undefined)continue;
  if(!Number.isInteger(value)||value<min||value>max)throw Error('Invalid egg profile value for '+label.toLowerCase()+'.');
  lines.push(label+'='+value);
 }
 if(lines.length===1)throw Error('No supported fields in the ODDBALLZ section.');
 const text=lines.join('\r\n')+'\r\n',bytes=new Uint8Array(text.length);
 for(let i=0;i<text.length;i++){
  const code=text.charCodeAt(i),byte=code<128?code:ansi.get(text[i]);
  if(byte===undefined)throw Error('Invalid Oddball Name.');
  bytes[i]=byte;
 }
 return bytes;
}
// The profile numbers of the fields a file holds (the name's, 45, among them).
export const ODDBALLZ_EGG_PROFILE_FIELDS=Object.freeze(definitions.map(([,id])=>id));
