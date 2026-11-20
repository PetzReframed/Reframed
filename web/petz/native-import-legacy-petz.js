import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {resolveNativeTaskResultTask} from './native-runtime-continuation.js';
import {createNativeSmartMessageBox} from './native-smart-message-box.js';
import {createNativeIntroDialog} from './native-intro-dialog.js';
import {createNativeApplicationHelp} from './native-application-help.js';
import {createNativeModuleLoading} from './native-module-loading.js';
import {createNativeBreedLoadInfo,nativeLoadInfoStorage,copyNativeLoadInfoBytes} from './native-breed-load-info.js';
import {createNativeAlpoIdAllocation} from './native-alpo-id-allocation.js';
import {createNativeSavedGuid} from './native-saved-guid.js';
import {createNativeDownloadLoading} from './native-download-loading.js';
import {createNativeLoadStringA} from './native-load-string.js';
import {createNativeLoadInfoReading} from './native-load-info-reading.js';
import {createNativePetIdentityInfo} from './native-pet-identity-info.js';
import {createNativePetBiorhythmUpdate} from './native-pet-biorhythm-update.js';
import {nativePetzInfoTraits} from './native-petz-info-storage.js';
import {createNativeBallzAppearance} from './native-ballz-appearance.js';
import {createNativePetLnzGeometry} from './native-pet-lnz-geometry.js';
import {createNativePetPicture} from './native-pet-picture.js';
import {createNativePetNewInfo} from './native-pet-new-info.js';
import {createNativeGenomeStartup} from './native-genome-startup.js';
import {createNativePetMatchmaker} from './native-pet-matchmaker.js';
import {createNativePetBiorhythms} from './native-pet-biorhythms.js';
import {createNativePetSaveSynchronization} from './native-pet-save-synchronization.js';
import {createNativePetSaveCoordinator} from './native-pet-save-coordinator.js';
import {createNativeApplicationStartupOptions} from './native-application-startup-options.js';
import {createNativeActorDeletion} from './native-actor-deletion.js';
import {constructNativePetzInfo} from './native-petz-info-construction.js';
import {createNativePetzInfoDestruction} from './native-petz-info-destruction.js';
import {isNativeBreedVtable} from './native-breed-startup-values.js';
import {randomSample} from './goal-selection.js';
import {NATIVE_IMPORT_CONFIRM_DIALOG} from './native-petz-profile.js';
import {NATIVE_ADOPTION_DIALOGS} from './native-adoption-dialogs.js';
// File > Import From > Dogz 1.0... and Catz 1.0... (ImportAnyPetz types 0 and 1).
// Dogz 1.0 4c4160 takes the folder of the chosen Dogz.exe: <folder>dogz.ini
// ([Dogz] "Pet Name", "age" (1), "Your Pet": the LNZ path whose file name
// picks the breed) and <folder>saved.lnz, both lower-cased. Catz 1.0 4c3790
// takes the chosen .cat, an INI ([Catz] "petName", "Age1" (1), "Cat1" the LNZ
// path, "saved Cat 256 color" the ball colours, "saved Cat 256 eyelid color").
// A file without the name, or an LNZ outside the five breeds, is "not a valid
// Dogz 1.0 / Catz 1.0 file" (0x1bc0/0x1bc1, MB_ICONHAND) when reporting and
// returns 0; otherwise dialog 171 (ImportConfirmDlgProc, Male 6, Female 7,
// Cancel 2) and the pet creation 4c5ea0, and the importer returns 1.
// Colours (4c44a0 Dogz, 4c3a40 Catz): the saved LNZ's "[256 Eyelid Color]"
// and "[256 Ball Color]" (4c3ea0: 67 values, 65 and 66 skipped) or the INI's
// colour string, compared with the breed's own LNZ (Data\<lnz>, or
// PTZFILES\CAT\RESOURCE\<lnz>, relative to the current directory): the same
// eyelid and (the first count bytes of) the same colours import no colours;
// otherwise an unchanged ball is -1, 4c3d70 drops the species' fixed balls,
// and each colour becomes a Petz 5 palette index (4c3e20: a Petz 1 ramp entry
// snaps to its ramp middle, 465000 finds the nearest of entries 10..149 of the
// DIB palette 662cd8, and an index inside those ramps becomes its ramp base).
// ImportPetzIColor 457c90 marks the changed balls in PetSavedColorInfo.
// 4c5ea0 builds the pet: the legal name (441840; renamed is 0x1bce "Illegal
// Name"), a taken "\Adopted Petz\<name>.pet" asks dialog 170 (4c57d0) for
// another name until Cancel (2) stops the import, then the wait dialog 178
// (4c5d00 names the pet), DLLNew of "\Resource\Dogz\" or "\Resource\Catz\" +
// the breed (missing: 0x1bc9), LoadInfo (session id 3000.., module string 1001,
// species, GUID 46cfa0), the owner's TextInfo, Age (juvenile 12 + the INI age,
// 1..99), the breed's Normal init with the breed's fixed seed (+3e10), the
// colours into PetzInfo +9c0 and LoadChangedColors 457870, the new pet's
// histories, Genome, attitudes, AncestryInfo and CommentInfo, the roster rows,
// SaveAnAdoptedPet 4d9d20 and "Petz Imported" (0x1bbd/0x1bbe); the sprite is
// then deleted. The import count 66a6a8 grows by one.
// Browser boundaries: a file input cannot see siblings, so the Dogz 1.0 picker
// takes several files (Dogz.exe, dogz.ini, saved.lnz) which the page mounts in
// one folder; the breed's own LNZ is never there, so that compare is skipped as
// for a missing file. 4c3ea0 reads an MSVCIRT ifstream line by line; this
// reader consumes each line's end and stops on a failed read, where the
// original loop could spin. No original Dogz 1.0 or Catz 1.0 file was
// available to verify against.
export const NATIVE_IMPORT_LEGACY_DIALOGS=Object.freeze({duplicate:Object.freeze({address:0x4c57d0}),waitNamed:Object.freeze({address:0x4c5d00})});
export const NATIVE_IMPORT_LEGACY_BREEDS=Object.freeze({
 dog:Object.freeze([['bigdog.lnz','Great Dane.dog',0x7463],['Bulldog.lnz','Bulldog.dog',0x2c9],['Chiua.lnz','Chihuahua.dog',0x47b9],['Scotty.lnz','Scottie.dog',0x64e2],['Terrier.lnz','Mutt.dog',0x3cc]].map(([lnz,module,seed])=>Object.freeze({lnz,module,seed}))), //648fb8..648f38
 cat:Object.freeze([['Aclown.lnz','Calico.cat',0x20e2],['Ahunter.lnz','B+W Shorthair.cat',0x7721],['Apersian.lnz','Persian.cat',0x52d1],['Asiamese.lnz','Siamese.cat',0x221c],['Ascaredy.lnz','Orange Shorthair.cat',0x432]].map(([lnz,module,seed])=>Object.freeze({lnz,module,seed})))}); //648e30..648da4
// The Dogz 1.0 (5b69a8) and Catz 1.0 (5b6ca8) palettes, 256 RGB triplets, and
// their ramp tables 5b6fb8 (dog: from 0x10, 6 per ramp, 20 ramps) and 5b6fa8 (cat: from 0x1c, 10 per ramp, 10 ramps).
const base64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const DOG_PALETTE=base64('AAAAgAAAAIAAgIAAAACAgACAAICAwMDAn2Bwz6+38/Pg+fnB/P2f/vyQ9O+t/v992MzEw7myrqagmZOOhIB8cG1rz5opwI4msIMioHcfkGscgGAZ1JNEyoQ3v3UqtGYdqVYQn0cD5D8J0zgIwzIGsysFoiUDkh4CnEsXjkQVgD0ScTcQYzAOVSkMrRACoQ4ClQ0CiQsCfQkBcQgBOCQaRiobVTAdZDcfcz0hgkQiAOYAANYAAMYAALUAAKUAAJQAqbNjmqRZjJRPfYVEbnY6X2Yw6ecI3NgOz8kTwboYtKwep50j/wAA8AAA4AAA0QAAwQAAsgAA2VrQxlK+skusn0OajDuJeTN3Go+zF4OkFXeUE2qFEV51D1JmbAnXXwjAUgaqRgWTOQN8LAJlGRYWIx8fLSgoNzExQjo6TENDo74Np6oLrJcJsIMHtW8FuVwEEHltEGlzEVl4Ekl+EzmDFCmJ/zMA/0sA/2QA/3wA/5UA/64A1oXbvpfRparHjby9dM6zXOCpbxAAeB0DgSoHijcLlEUPnVIT9/fd/wAA/wAz/wD//03M/03//7PM//8AAAAiAABNAACAAADMAAD/ADOAAE0AAGaAAIAAAICAALMAAP8AAP//CSIiDSYAEWwAEdIAGjPMGjP/GmYzAAAAGRkZMjIyTExMZWVlf39/mJiYsrKy////+Pv/8vf/7PT+5vD/4Oz/2un/1OX/gIAAhIcZiI8yjJZMkJ5llKV/ma2YnbWyTU1NTWZmTWaZXgAAZgAzZk3MZk3/gAAA////gDMzgE0AgGYzgIAAgICAgJkzgJlmgJnMgJn/gMwAgMwzgMxmgMyZgMzMgMz/gP8AgP8zgP9mgP+ZgP/MgP//jp+fmRmZmRpmogAAswAzswDMswD/szPMszP/s2bMs2b/wMDAxAAAzP//1e7V5gBm5gCZ5jMA5jMz5jNm5jOZ5mYA5mYz5mZm5maZ5pkA5pkz5pmZ59jcoKCkgICA/wAAAP8A//8AAAD//wD/AP//////');
const CAT_PALETTE=base64('AAAAgAAAAIAAgIAAAACAgACAAICAwMDAn2Bwz6+38/Pg+fnB/P2f/vyQ9O+t/v99AADUAGQRAqvqH7cUQEBARgClViwFkHE63QgG8giE/PMF/2QCMzMzLy8vLCwsKSkpJSUlIiIiHx8fGxsbGBgYFRUV4ePh3+Df3N7c2tva2NnY1dbV09TT0NHQzs/Oy8zLdnZ2cnJybm5uampqZ2dnY2NjX19fW1tbV1dXU1NThJnQfI/Dc4a3a3yqY3OdW2mQU2CDS1Z2Qk1pOkNcv5Jluo5itotgsYddrINbp4BYonxWnnhTmXVRlHFOlVALkk4Kj0wKjEsKiUkKhUcJgkYJf0QJfEIJeUEJ//8A+/oA9/QA8u4A7ugB6eMB5d0B4NcB3NEC18sC0HAPz28PzW4PzG0PymwPyWwOx2sOxmoOxGkOw2gOiw8Lhw4Kgw4Jfw0Jeg0IdgwIcgwHbgsHagsGZQoF/6rI+aHB8pi77I+04YWt33ym2HOf0mqYy2CRxVeK////UlJSjIyMpaWltbW1vb29xsbG1tbW3t7e7+/ve3NzUkpKOSkpKRgYxkJCjBAQWgAAcwAAlAAAtQAAxgAAtRgQjDkxcxgQvZSEWkI5YzkplHNjSjkxQjEpWkpCUkI5xoxrtXtaMSEYtYxzAAAAGRkZMjIyTExMZWVlf39/mJiYsrKy////+Pv/8vf/7PT+5vD/4Oz/2un/1OX/gIAAhIcZiI8yjJZMkJ5llKV/ma2YnbWySnNCOXMxISkhOZxCIZQ5EFohEJQxGLVCGL1CCHMphMb/a6XWe733UoStQmuMtc7nISkxc63nMUpjUoS9lLXeY4y9ITFKGCExADnOCCFrCDnGCEr/ACmcADG1AEL3CCmUIVL/GEr3MTFzOTmMGBhCAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA59jcoKCkgICA/wAAAP8A//8AAAD//wD/AP//////');
export const NATIVE_IMPORT_LEGACY_PALETTE_TABLES=Object.freeze({dog:Object.freeze({start:0x10,run:6,count:0x14,palette:DOG_PALETTE}),cat:Object.freeze({start:0x1c,run:0xa,count:0xa,palette:CAT_PALETTE})});
const latin1=bytes=>{let s='';for(let i=0;i<bytes.length;i+=0x2000)s+=String.fromCharCode(...bytes.subarray(i,i+0x2000));return s;};
// GetPrivateProfileStringA / GetPrivateProfileIntA over one file's bytes.
export function nativePrivateProfile(bytes){
 const lines=latin1(bytes).split(/\r?\n/);
 function find(section,key){
  let inside=false;
  for(const raw of lines){
   const line=raw.trim();if(!line||line[0]===';')continue;
   if(line[0]==='['){const end=line.indexOf(']');inside=end>0&&line.slice(1,end).trim().toLowerCase()===section.toLowerCase();continue;}
   if(!inside)continue;const eq=line.indexOf('=');if(eq<0||line.slice(0,eq).trim().toLowerCase()!==key.toLowerCase())continue;
   let value=line.slice(eq+1).trim();if(value.length>=2&&(value[0]==='"'||value[0]==="'")&&value.at(-1)===value[0])value=value.slice(1,-1);return value;
  }
  return null;
 }
 return{string:(section,key,fallback,size)=>(find(section,key)??fallback).slice(0,Math.max(0,size-1)),int:(section,key,fallback)=>{const value=find(section,key);if(value===null)return fallback;const match=/^[+-]?\d+/.exec(value);return match?parseInt(match[0],10)|0:0;}};
}
// An istream over text: get(line, n, '\n') consuming the line end, ws, >> int.
function createTextStream(s){
 let at=0,eof=false,fail=false;const space=c=>c===' '||c==='\t'||c==='\r'||c==='\n'||c==='\v'||c==='\f';
 return{get eof(){return eof;},get fail(){return fail;},
  line(limit){if(fail)return '';let out='';for(;;){if(at>=s.length){eof=true;break;}const c=s[at++];if(c==='\n')break;if(out.length<limit-1)out+=c;}return out.endsWith('\r')?out.slice(0,-1):out;},
  ws(){while(at<s.length&&space(s[at]))at++;if(at>=s.length)eof=true;},
  int(fallback){if(eof||fail){fail=true;return fallback;}this.ws();const match=/^[+-]?\d+/.exec(s.slice(at,at+32));if(!match){fail=true;return fallback;}at+=match[0].length;if(at>=s.length)eof=true;return parseInt(match[0],10)|0;}};
}
// 4c3ea0 over a file's bytes: the eyelid (-1 until read) and the ball colours.
export function nativeLegacyLnzColors(bytes){
 const stream=createTextStream(latin1(bytes)),colors=[];let eyelid=-1,found=0;
 while(found<2){
  const line=stream.line(0x200);if(stream.eof)break;
  if(line.startsWith('[256 Eyelid Color]')){found++;stream.ws();eyelid=stream.int(eyelid);stream.line(0x7fffffff);}
  else if(line.startsWith('[256 Ball Color]')){found++;for(let i=0;i<0x43;i++){if(stream.eof)break;stream.ws();const value=stream.int(null);stream.line(0x7fffffff);if(value===null)break;if(i!==0x41&&i!==0x42)colors.push(value);}}
  if(stream.fail)break;
 }
 return{eyelid,colors};
}
// 4c3e20 with 465000 over the DIB palette (BGR0 entries 10..149).
export function nativeLegacyColorIndex(palette,table,index){
 let i=index|0;if(i>=table.start&&i<table.start+table.run*table.count)i=table.start+Math.trunc(table.run/2)+Math.trunc((i-table.start)/table.run)*table.run;
 const source=table.palette,rq=(source[i*3]>>4)*17,gq=(source[i*3+1]>>4)*17,bq=(source[i*3+2]>>4)*17;
 let best=0x30000,value=0;
 for(let n=10;n<150;n++){const d=(palette[n*4+1]-gq)**2+(palette[n*4]-bq)**2+(palette[n*4+2]-rq)**2;if(d<best){best=d;value=n;}}
 if(value>9&&value<0x96)value=Math.trunc((value-10)/10)*10+10;
 return value;
}
// 4c3d70: the balls whose colour never imports (count above 0x40 only).
const FIXED_BALLS=Object.freeze({dog:[14,38,8,32,63,64,55],cat:[27,28,14,15,55,56,37,57,58,59,60,61,62]});
const ansi=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0));
export function createNativeImportLegacyPetz(world){
 const fail=n=>{throw Error(`Native Import From requires ${n}.`);},nil=x=>x===null||x===0||x===undefined;
 const call=(n,...a)=>{if(typeof world[n]!=='function')fail(n);const r=world[n](...a);if(r?.then)fail(`synchronous ${n}`);return r;};
 const shell=()=>call('getShlGlobals'),heap=()=>call('getNativeRuntimeMemory'),dlg=()=>call('getNativeApplicationGlobals');
 const bytes=p=>nativeRuntimeMemoryFor(p)?.bytes(p)??p;
 const text=p=>{if(typeof p==='string')return p.split('\0')[0];const b=bytes(p),n=b.indexOf(0);if(n<0)fail('terminated ANSI text');return String.fromCharCode(...b.subarray(0,n));};
 const put=(out,s)=>{if(s.length+1>out.length)fail('bounded native string copy');for(let i=0;i<s.length;i++)out[i]=s.charCodeAt(i)&255;out[s.length]=0;return out;};
 const lower=s=>s.replace(/[A-Z]/g,c=>c.toLowerCase()); //_strlwr
 const owner=()=>nil(world.global66a6c8)?shell().field540:world.global66a6c8;
 const smart=(hwnd,textId,titleId,flags,...args)=>createNativeSmartMessageBox(world).showTask(hwnd,textId,titleId,flags,...args); //WarnErr::SmartMessageBox 401df0
 const end=(h,result)=>world.closeNativeIntroDialog401ef0===undefined?createNativeIntroDialog(world,heap()).close(h,result):call('closeNativeIntroDialog401ef0',h,result); //401ef0
 const help=()=>world.invokeNativeIntroHelp40a080===undefined?createNativeApplicationHelp(world,heap()).run(0):call('invokeNativeIntroHelp40a080',0); //DoHelpThing(false) 40a080
 const item=(h,id)=>call('getDlgItem',h,id);
 function* frame(size,body){const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(size));try{const result=yield* body(raw,(o,n)=>memory.bytes(raw,o,n));memory.releaseStackStorage(raw);return result;}catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}}
 function* modal(id,parent,procedure,param){const d=dlg();d.field34=(d.field34+1)|0;const result=yield Object.freeze({kind:'dialog',module:shell().field518,id,parent,procedure,param});if(!Number.isInteger(result))fail('DialogBoxParamA integer result');return result;}
 // fopen(.., "rb") of a path, relative ones against the current directory, and the whole file's bytes; null when it cannot open.
 function readFile(path){
  let name=text(path);if(!/^([a-zA-Z]:|\\)/.test(name)){const cwd=new Uint8Array(0x104);call('getCurrentDirectoryA',0x104,cwd);name=text(cwd)+'\\'+name;}
  const file=call('fopen',ansi(name),ansi('rb'));if(nil(file))return null;
  const chunks=[];for(;;){const buffer=new Uint8Array(0x1000),n=call('fread',buffer,1,0x1000,file);if(n>0)chunks.push(buffer.subarray(0,n));if(n<0x1000)break;}
  call('fclose',file);const out=new Uint8Array(chunks.reduce((a,c)=>a+c.length,0));let at=0;for(const c of chunks){out.set(c,at);at+=c.length;}return out;
 }
 const profile=path=>{const data=readFile(path);return nativePrivateProfile(data??new Uint8Array());};
 const lnzColors=path=>{const data=readFile(path);return data===null?null:nativeLegacyLnzColors(data);}; //4c3ea0: false when the ifstream did not open
 const palette=()=>{const p=world.global662cd8===undefined?call('getNativeBitmapDibPalette'):world.global662cd8;const b=bytes(p);if(!(b instanceof Uint8Array)||b.length<1024)fail('the DIB palette 662cd8');return b;};
 // 457c90 into a PetSavedColorInfo (0xa44): the categories -1, the changed balls and their colours, the eyelid.
 function importColors(out,eyelid,colors){
  const d=new DataView(out.buffer,out.byteOffset,out.byteLength);for(let i=0;i<15;i++)d.setInt32(0x208+i*4,-1,true);out.fill(0,8,0x208);
  for(let i=colors.length-1;i>=0;i--)if(colors[i]>=0){out[8+i]=1;d.setInt32(0x244+i*4,colors[i],true);}
  out[0]=1;d.setInt32(4,eyelid,true);out[1]=1;
 }
 // The shared tail of 4c3a40/4c44a0 once the breed's own colours are known (or not): the compare, 4c3d70 and the remap.
 function convert(out,kind,eyelid,colors,defaults){
  if(defaults!==null){
   if(defaults.eyelid===eyelid){
    if(defaults.colors.length===colors.length){const a=new Uint8Array(Int32Array.from(colors).buffer),b=new Uint8Array(Int32Array.from(defaults.colors).buffer);let same=true;for(let i=0;i<colors.length;i++)if(a[i]!==b[i]){same=false;break;}if(same)return;} //4c3c0e: count bytes of the int vectors
    eyelid=-1;
   }
   for(let i=Math.min(colors.length,defaults.colors.length)-1;i>=0;i--)if(colors[i]===defaults.colors[i])colors[i]=-1;
  }
  if(colors.length>0x40)for(const i of FIXED_BALLS[kind])colors[i]=-1; //4c3d70
  const table=NATIVE_IMPORT_LEGACY_PALETTE_TABLES[kind],dib=palette();
  if(eyelid>=0)eyelid=nativeLegacyColorIndex(dib,table,eyelid);
  for(let i=0;i<colors.length;i++)if(colors[i]>=0)colors[i]=nativeLegacyColorIndex(dib,table,colors[i]);
  importColors(out,eyelid,colors);
 }
 // 4c3a40: the INI's colour string (istrstream, 0x43 reads, 65 and 66 skipped) and eyelid, against PTZFILES\CAT\RESOURCE\<lnz>.
 function catColors(lnz,file,out){
  out[0]=0;out[1]=0;const ini=profile(file),saved=ini.string('Catz','saved Cat 256 color','',0x200);if(!saved.length)return;
  const stream=createTextStream(saved),colors=[];let value=0;
  for(let i=0;i<0x43;i++){if(stream.eof)break;stream.ws();value=stream.int(value);if(i!==0x41&&i!==0x42)colors.push(value);}
  const eyelid=ini.int('Catz','saved Cat 256 eyelid color',-1);
  convert(out,'cat',eyelid,colors,lnzColors(ansi(`PTZFILES\\CAT\\RESOURCE\\${lnz}`)));
 }
 // 4c44a0: saved.lnz (nothing without it) against Data\<lnz>.
 function dogColors(lnz,saved,out){
  out[0]=0;out[1]=0;const read=lnzColors(saved);if(read===null)return;
  convert(out,'dog',read.eyelid,read.colors,lnzColors(ansi(`Data\\${lnz}`)));
 }
 const breedOf=(rows,path)=>{const cut=path.lastIndexOf('\\');if(!path.length||cut<0)return -1;const tail=path.slice(cut+1);return rows.findIndex(row=>call('stricmp',ansi(tail),ansi(row.lnz))===0);};
 const create=function*(...args){return world.createNativeImportedPet4c5ea0===undefined?yield* createPet(...args):yield* resolveNativeTaskResultTask(call('createNativeImportedPet4c5ea0',...args));};
 // 4c4160: frame 0xe90 (record +0, dogz.ini +44, name +148, saved.lnz +248, Your Pet +34c, colours +44c).
 function* dogz(folder,report){
  return yield* frame(0xe90,function*(raw,at){
   const memory=heap(),ini=at(0x44,260),name=at(0x148,256),saved=at(0x248,260),pet=at(0x34c,256),colors=at(0x44c,0xa44);
   put(ini,lower(text(folder)+'dogz.ini'));put(saved,lower(text(folder)+'saved.lnz'));
   const profileOf=profile(ini);put(name,profileOf.string('Dogz','Pet Name','',0x100));
   if(name[0]!==0){
    const age=profileOf.int('Dogz','age',1);put(pet,profileOf.string('Dogz','Your Pet','',0x100));
    const index=breedOf(NATIVE_IMPORT_LEGACY_BREEDS.dog,text(pet));
    if(index>=0){
     const row=NATIVE_IMPORT_LEGACY_BREEDS.dog[index];dogColors(row.lnz,saved,colors);
     memory.writePointer(raw,0,name);at(4,1)[0]=1;
     const result=yield* modal(0xab,owner(),NATIVE_IMPORT_CONFIRM_DIALOG,memory.bytes(raw,0,8));
     if(result!==2)yield* create(name,age,ansi(row.module),row.seed,colors,1,result===7);
     return 1;
    }
   }
   if(report)yield* smart(owner(),0x1bc0,0x1bbf,0x10,ini);
   return 0;
  });
 }
 // 4c3790: frame 0xe8c (record +0, file +44, name +148, Cat1 +248 (0x200), colours +448).
 function* catz(path,report){
  return yield* frame(0xe8c,function*(raw,at){
   const memory=heap(),file=at(0x44,260),name=at(0x148,256),cat=at(0x248,512),colors=at(0x448,0xa44);
   put(file,lower(text(path)));
   const profileOf=profile(file);put(name,profileOf.string('Catz','petName','',0x100));
   if(name[0]!==0){
    const age=profileOf.int('Catz','Age1',1);put(cat,profileOf.string('Catz','Cat1','',0x200));
    const index=breedOf(NATIVE_IMPORT_LEGACY_BREEDS.cat,text(cat));
    if(index>=0){
     const row=NATIVE_IMPORT_LEGACY_BREEDS.cat[index];catColors(row.lnz,file,colors);
     memory.writePointer(raw,0,name);at(4,1)[0]=0;
     const result=yield* modal(0xab,owner(),NATIVE_IMPORT_CONFIRM_DIALOG,memory.bytes(raw,0,8));
     if(result!==2)yield* create(name,age,ansi(row.module),row.seed,colors,0,result===7);
     return 1;
    }
   }
   if(report)yield* smart(owner(),0x1bc1,0x1bbf,0x10,file);
   return 0;
  });
 }
 // PetSprite virtuals of the new pet; its deletion is the breed's own slot 0.
 function* virtual(pet,slot,...args){
  const table=pet.execution.field0;
  if(world.invokeNativeImportedPetVirtual!==undefined)return yield* resolveNativeTaskResultTask(call('invokeNativeImportedPetVirtual',pet,table,slot,...args));
  if(!isNativeBreedVtable(table))return yield* resolveNativeTaskResultTask(call('invokeUnknownNativeImportedPetVirtual',pet,table,slot,...args));
  if(slot===0)return yield* createNativeActorDeletion(world).invokeTask(pet,table,0,...args);
  if(slot===0x468)return call('initializeNativeBreedNormal',pet,...args);
  if(slot===0x474)return createNativePetPicture(world).capture(pet);
  if(slot===0x5a0)return createNativePetMatchmaker(pet,world).compute(); //ComputeMatchmakerID 52ab70
  if(slot===0x8e8)return createNativePetBiorhythms(pet,world).load(); //LoadPetBiorhythms 57db10
  if(slot===0x8f0)return createNativePetLnzGeometry(pet,world).reload(); //UpdateLinezFileStuff 57da00
  if(slot===0x910)return createNativePetSaveSynchronization(world).synchronize(pet,...args);
  return fail(`a recovered PetSprite virtual ${slot.toString(16)}`);
 }
 const setAge=(pet,value)=>{const age=nativePetzInfoTraits(pet.execution.field4b64.field9b0.field0)[8];createNativePetBiorhythmUpdate(world).traitVirtual(age,age.field0,0x10,value);}; //Trait +160 vtable +10
 const allocate=n=>{const raw=call('allocateNativePetConstruction',n);return nil(raw)?null:raw;}; //PetzNew 463ff0: a null allocation leaves a null member, as the original's checks do
 const INVALID=new Set([...'\\/:*?<>|"'].map(c=>c.charCodeAt(0)));
 // 4c5ea0: frame 0x5c2e4 (PetzInfo +0, path +5bc88, LoadInfo +5bd8c, name +5c1bc, counter +5c2c4).
 function* createPet(source,age,module,seed,colors,dog,female){
  return yield* frame(0x5c2e4,function*(raw,at){
   const memory=heap(),info=constructNativePetzInfo(at(0,0x5bc88),world),path=at(0x5bc88,260),descriptor=nativeLoadInfoStorage(at(0x5bd8c,0x430)),name=at(0x5c1bc,256),counter=at(0x5c2c4,8);
   createNativeBreedLoadInfo(world).construct(descriptor,-1,null);
   const retire=value=>{createNativePetzInfoDestruction(world).destroy(info);return value;};
   try{
    const juvenile=12,sum=(age+juvenile)|0,years=sum<1?1:sum<100?sum:0x63; //GetJuvenileAge 4db210
    const modules=createNativeModuleLoading(world);
    call('createDirectoryA',modules.resolve(ansi('\\Adopted Petz\\'),null),null); //CShlGlobals::MakeFullPath 479330
    put(name,text(source));let n=name.indexOf(0);while(n>0&&name[n-1]===32)name[--n]=0;put(name,text(name).split('').filter(c=>!INVALID.has(c.charCodeAt(0))).join('')); //XSystem::StripTrailingBlanksAndNonLegalChars 441840
    if(text(name)!==text(source))yield* smart(owner(),0x1bce,0x1bcf,0,source,name);
    for(;;){
     put(path,'\\Adopted Petz\\'+text(name)+'.pet');
     const file=call('fopen',modules.resolve(path,null),ansi('rb')); //Petzfopen 490090 roots a "\" path at the game folder
     if(nil(file))break;
     call('fclose',file);
     if((yield* modal(0xaa,owner(),NATIVE_IMPORT_LEGACY_DIALOGS.duplicate,name))===2)return retire(undefined);
    }
    call('resetNativeAlpoInputCursor',world.global663238,-99,0); //XCursor::JumpCutToCursor 45f0f0(-99, false)
    descriptor.field0=world.getUniqueNativeAdoptionPetId===undefined?createNativeAlpoIdAllocation(null,world).getUniqueId(3000):call('getUniqueNativeAdoptionPetId',3000); //GetNewSessionID 4ac930
    descriptor.field308=0;put(descriptor.field202,(dog?'\\Resource\\Dogz\\':'\\Resource\\Catz\\')+text(module));put(descriptor.field2,text(name));
    descriptor.field314=1;descriptor.field310=dog?1:0;
    if(world.initializeNativeSavedGuid46cfa0===undefined)createNativeSavedGuid(world).initialize(descriptor.field320);else call('initializeNativeSavedGuid46cfa0',descriptor.field320);
    {const d=dlg();d.field34=(d.field34+1)|0;}
    const wait=call('createDialogParamA',shell().field518,0xb2,owner(),NATIVE_IMPORT_LEGACY_DIALOGS.waitNamed,name);call('showWindow',wait,5);call('updateWindow',wait);
    const loaded=world.loadNativeChildDownload463600===undefined?createNativeDownloadLoading(world,memory).load(0,descriptor.field202,descriptor.field308):call('loadNativeChildDownload463600',0,descriptor.field202,descriptor.field308); //XDownload::DLLNew 463600
    const pet=nil(loaded)?null:isNativeBreedVtable(loaded.execution?.field0)?loaded:call('castNativePetChildDownload',loaded,0,0x63bf48,0x6477a0,0); //__RTDynamicCast XDownload -> PetSprite
    if(nil(pet)){
     yield* smart(owner(),0x1bc9,0x1bbf,0x10,name,descriptor.field202);
     call('resetNativeAlpoInputCursor',world.global663238,0,1);call('destroyWindow',wait);return retire(undefined);
    }
    const library=pet.execution.field4,instance=nil(library)?world.global663324:call('getRawMemoryLibraryHandles',library)[0]; //XDownload +4, GetInstance; XDownload::s_NullLibInstance
    (world.loadStringA===undefined?createNativeLoadStringA(world).loadStringA:(...a)=>call('loadStringA',...a))(instance,0x3e9,descriptor.field102,0x100);
    copyNativeLoadInfoBytes(descriptor.field330,world.resolveNativeSavedBreedDisplay4bb9b0===undefined?createNativeLoadInfoReading(world).resolveBreedDisplay(descriptor.field102,descriptor.field310):call('resolveNativeSavedBreedDisplay4bb9b0',descriptor.field102,descriptor.field310),256);
    const saved274=shell().field274;shell().field274=0;
    const identity=createNativePetIdentityInfo(world),petInfo=()=>pet.execution.field4b64;
    {const raw=allocate(0xc);let value=null;if(raw!==null){value=identity.constructText(raw);identity.adoptText(value,memory.bytes(shell(),0x240,0x100),-1);}petInfo().field5bbb8=value;} //TextInfo 4b9e70
    setAge(pet,years);
    pet.execution.field3e10=seed;yield* virtual(pet,0x468,descriptor,1);
    memory.bytes(petInfo(),0x9c0,0xa44).set(colors); //+9c0/+9c1/+9c4, 4c69f0 +9c8, 4c6a20 +bc8, 49f220 +c04
    createNativeBallzAppearance(pet,world).adjust(pet.execution.field3080,colors); //XBallz::LoadChangedColors 457870
    setAge(pet,years);yield* virtual(pet,0x8f0);yield* virtual(pet,0x474,0xf3);
    call('queryPerformanceCounter',counter);petInfo().field9bc=new DataView(counter.buffer,counter.byteOffset,8).getInt32(0,true);
    const newInfo=createNativePetNewInfo(pet,world);
    petInfo().field5bb78=newInfo.constructHistory(); //VeterinaryHistory 4ee250
    petInfo().field5bb7c=newInfo.constructRelationships(); //AssociationMatrix 530c80
    const genetics=createNativeGenomeStartup(pet,world);{const raw=allocate(0x18);petInfo().field5bb88=raw===null?null:genetics.construct(raw);} //Genome 4bc580
    genetics.create(petInfo().field5bb88); //PetSprite::CreateGenome 4becc0
    petInfo().field5bb80=genetics.createSpriteAttitudes(petInfo().field5bb88);petInfo().field5bb84=genetics.createBehaviorAttitudes(petInfo().field5bb88);
    petInfo().field5bb98=0;petInfo().flag5bb9c=0;petInfo().flag5bbb0=female?1:0;petInfo().flag5bbb1=0;petInfo().flag5bbb2=0;
    {const raw=allocate(0x34);const ancestry=raw===null?null:identity.constructAncestry(raw,female?1:0,1); //AncestryInfo 4eedc0(female, true)
     ancestry.field1c.set(descriptor.field320);ancestry.field18=call('nextUnixTime',null);
     identity.setAncestryName(ancestry,name);identity.setAncestryBreed(ancestry,descriptor.field102);identity.setAncestryAdopter(ancestry,memory.bytes(shell(),0x240,0x100));petInfo().field5bbb4=ancestry;}
    {const raw=allocate(0x10);petInfo().field5bbbc=raw===null?null:identity.constructComment(raw);} //CommentInfo 4ba090
    petInfo().field5bbcc=(100000+((randomSample(()=>call('nextRandom'))>>2)%900000))|0; //rand2(100000, 999999) 490bc0
    petInfo().field5bbd0=0;petInfo().field5bbd4=0;petInfo().flag5bbd8=0;
    petInfo().field5bc00=yield* virtual(pet,0x5a0);yield* virtual(pet,0x8e8);setAge(pet,years);
    const registry=call('getNativePetRegistry'),row=registry.appendDescriptor();copyNativeLoadInfoBytes(row,descriptor,0x430);registry.assignInfo(registry.appendInfo(),petInfo()); //66aa00/66aa10 rows
    world.countNativeAdoptedPets47a460===undefined?createNativeApplicationStartupOptions(world).countAdopted(call('getNativeShellGlobalStorage').global668a84):call('countNativeAdoptedPets47a460',call('getNativeShellGlobalStorage').global668a84); //CSSvGlobals::SetNumAdoptedPetz 47a460
    yield* virtual(pet,0x910,1);
    {const w=world.global6597e4;if(!nil(w)){w.flag14=1;call('resetEvent',w.field0);}}
    yield* resolveNativeTaskResultTask(world.saveNativeAdoptedPet4d9d20===undefined?createNativePetSaveCoordinator(world).save(descriptor,petInfo(),1):call('saveNativeAdoptedPet4d9d20',descriptor,petInfo(),1)); //PetzInfo::SaveAnAdoptedPet 4d9d20
    {const w=world.global6597e4;if(!nil(w)){w.flag15=1;call('setEvent',w.field0);w.flag14=0;}}
    shell().field274=saved274;
    yield* virtual(pet,0,1);
    if(!nil(world.global66a6c8))call('showWindow',world.global66a6c8,5);
    call('destroyWindow',wait);call('resetNativeAlpoInputCursor',world.global663238,0,1);
    yield* smart(owner(),dog?0x1bbd:0x1bbe,0x1bbc,0,name,name);
    world.global66a6a8=(world.global66a6a8+1)|0;
    return retire(undefined);
   }catch(error){if(Number.isInteger(error?.nativeCode))createNativePetzInfoDestruction(world).destroy(info);throw error;}
  });
 }
 // 4c57d0, dialog 170: frame 0x400 (template +0, text +204); lParam is the name buffer, kept in 66a6b8.
 const restore=h=>call('setWindowLongA',item(h,0x468),-4,call('getWindowLongA',item(h,0x468),-21));
 function duplicateProcedure(h,message,wp,lp){
  if(message===0x110){
   const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x400)),template=memory.bytes(raw,0,0x100),out=memory.bytes(raw,0x204,0x1fc);
   try{world.global66a6b8=lp;call('getDlgItemTextA',h,0x467,template,0x100);call('sprintf',out,template,world.global66a6b8);call('setDlgItemTextA',h,0x467,out);call('setDlgItemTextA',h,0x468,world.global66a6b8);
    const old=call('setWindowLongA',item(h,0x468),-4,NATIVE_ADOPTION_DIALOGS.edit);call('setWindowLongA',item(h,0x468),-21,old);call('setFocus',item(h,0x468));memory.releaseStackStorage(raw);return 1;
   }catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
  }
  if(message===0x111){const id=wp&65535;if(id===1){call('getDlgItemTextA',h,0x468,world.global66a6b8,0x100);restore(h);end(h,1);}else if(id===2){restore(h);end(h,2);}else if(id===9)help();}
  return 0;
 }
 // 4c5d00, dialog 178 with the pet's name in its text (lParam).
 function waitNamedProcedure(h,message,wp,lp){
  if(message!==0x110)return 0;
  const memory=heap(),raw=memory.registerStackStorage(new Uint8Array(0x400)),template=memory.bytes(raw,0,0x200),out=memory.bytes(raw,0x200,0x200);
  try{call('getDlgItemTextA',h,0x490,template,0x100);call('sprintf',out,template,lp);call('setDlgItemTextA',h,0x490,out);memory.releaseStackStorage(raw);return 1;}
  catch(e){if(Number.isInteger(e?.nativeCode))memory.releaseStackStorage(raw);throw e;}
 }
 const procedures=new Map([[NATIVE_IMPORT_LEGACY_DIALOGS.duplicate,{procedure:duplicateProcedure}],[NATIVE_IMPORT_LEGACY_DIALOGS.waitNamed,{procedure:waitNamedProcedure}]]);
 return{dogz,catz,create:createPet,resolve:entry=>procedures.get(entry)??null};
}
