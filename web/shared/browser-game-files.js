// What File > Back Up... downloads, in both games (port addition): the choice of the game a download is made for, and
// the parts every set of files for a game has. Petz 5's choice is Reframed, Petz 5 or Petz 4
// (../petz/browser-export-target.js), Oddballz's Reframed or Original (../oddballz/backup-page.js). Reframed, the first
// of each, is the game's own backup, the one download Restore reads; the others are files for an original game. The
// windows load this module for the choice alone: the ZIP writer is fetched when files for a game are made.
//
// A choice is {key, targets, texts}: the key it is kept under in the storage the game hands in, its targets (the first
// is the default and is kept as no key, so a browser that has nothing stored has the default) and the prefix of the
// targets' words in the page catalog (<texts><target>). Both windows show it as one classic drop-down after the words
// "Make files for:" (exportTarget.label).
export function readBrowserExportChoice(storage,{key,targets}){try{const value=storage?.getItem(key);return targets.includes(value)?value:targets[0];}catch{return targets[0];}}
export function writeBrowserExportChoice(storage,target,{key,targets}){if(!targets.includes(target))return;try{if(target===targets[0])storage?.removeItem(key);else storage?.setItem(key,target);}catch{}}
// The drop-down: a label with its select. onChange(target) after the choice is kept.
export function createBrowserExportChoiceSelect(doc,{t,storage,choice,onChange=null}){
 const label=doc.createElement('label'),select=doc.createElement('select');label.dataset.exportTarget='true';label.textContent=t('exportTarget.label')+' ';select.className='nd-combo'; //the classic drop-down of the window it stands in (browser-classic-dialog-style.js)
 for(const target of choice.targets){const option=doc.createElement('option');option.value=target;option.textContent=t(choice.texts+target);select.append(option);}
 select.value=readBrowserExportChoice(storage,choice);select.addEventListener('change',()=>{writeBrowserExportChoice(storage,select.value,choice);onChange?.(select.value);});label.append(select);
 return{element:label,select};
}
// A set of files for a game (Petz 5's files for the original Petz 5 and for Petz 4, Oddballz's for the original
// Oddballz): one ZIP laid out as that game's folders, for the player to copy there. It has no backup.json, so Restore
// does not take it. add(member, part) puts a file in (part: {bytes}, or {blob, size, crc}, as the backup's writer takes
// it); two files never take one name as Windows compares names (game: the game the error names). What is left out, with
// the reason the window gives it: name(code, name, detail) a file by its name, leave(code, count) a kind of file,
// counted. finish(prefix): {file (null when nothing was put in), leftOut: the named files in their order, then the
// kinds in the order each was first left out: [{code, name, detail}, ..., {code, count}, ...]}.
export async function createBrowserGameFiles(game){
 const {createBackupArchiveWriter,backupArchiveFilename}=await import('./browser-file-backup.js'),writer=createBackupArchiveWriter(),names=new Set(),named=[],kinds=new Map();
 return{
  add(member,part){const key=member.toLowerCase();if(names.has(key))throw Error('Two files for '+game+' are named '+member+'.');names.add(key);writer.add(member,part);},
  name(code,name,detail=''){named.push({code,name,detail:String(detail)});},
  leave(code,count=1){if(count>0)kinds.set(code,(kinds.get(code)??0)+count);},
  finish(prefix){return{file:names.size?new File(writer.finish(),backupArchiveFilename(prefix),{type:'application/zip',lastModified:0}):null,leftOut:[...named,...[...kinds].map(([code,count])=>({code,count}))]};},
 };
}
// The lines the Back Up window lists under a set of files, in the page's words (texts: the prefix of that game's
// sentences): first each file left out by name with its reason (<texts>left.pet, "{name}: {reason}", the reason
// <texts>pet.<code>), then what a file that was given went without (<texts>lost.<code>), then the kinds
// (<texts>left.<code>, with their count).
export function browserGameFilesLines({leftOut,lost=[]},t,texts){
 return[...leftOut.filter(row=>row.name!==undefined).map(row=>t(texts+'left.pet',{name:row.name,reason:t(texts+'pet.'+row.code,{detail:row.detail??''})})),
  ...lost.map(row=>t(texts+'lost.'+row.code,{name:row.name})),
  ...leftOut.filter(row=>row.name===undefined).map(row=>t(texts+'left.'+row.code,{count:row.count}))];
}
