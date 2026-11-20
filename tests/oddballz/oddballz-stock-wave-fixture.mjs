import {readFileSync} from 'node:fs';
const tree=new URL('../../resources/oddballz/',import.meta.url);

export function stockSharedWaveBundle(retail,base=[]){
 const read=path=>readFileSync(new URL(path,tree)),files={},data=new Map(),hashes=new Map();
 // Use the source records and payloads needed by the real loader, without a full export.
 for(const [module,stems] of [['common/base',['ODDSND']],['sounds/base',['EC_CLOS1','EC_OPEN1','EC_SUCK1','POP2',...base]],
  ['sounds/retail',retail]]){
  const {entries}=JSON.parse(read(module+'/module.json'));
  for(const stem of stems){
   const row=entries.find(r=>r.name===stem&&r.type===(stem==='ODDSND'?'TXT':'WAV'));
   const key=stem==='ODDSND'?'common/default_sounds':'sounds/'+stem;
   files[key]={size:row.size,resource:{size:row.size,sha256:row.sha256},source:{module,type:row.type,name:stem,path:row.file}};
   data.set(key,read(module+'/'+row.file));hashes.set(stem,row.sha256);
  }
 }
 return {read,hashes,bundle:{manifest:{files},file:key=>data.get(key)}};
}
