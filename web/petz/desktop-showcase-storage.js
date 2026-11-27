// A Showcase reads the player's pets and settings. Changes belong to this visit.
export function showcaseOptions(source){
 const changes=new Map();
 function keys(){
  const names=new Set();
  for(let i=0;i<source.length;i++)names.add(source.key(i));
  for(const [name,value] of changes){if(value===null)names.delete(name);else names.add(name);}
  return [...names];
 }
 return {
  getItem(name){name=String(name);return changes.has(name)?changes.get(name):source.getItem(name);},
  setItem(name,value){changes.set(String(name),String(value));},
  removeItem(name){changes.set(String(name),null);},
  get length(){return keys().length;},
  key(index){return keys()[index]??null;}
 };
}

export async function showcasePetStore(source){
 const files=await (source.mountFiles?source.mountFiles():source.loadFiles());
 const key=path=>path.replaceAll('/','\\').toLowerCase();
 const rows=new Map(files.map(file=>[key(file.path),file]));
 let revision=0;
 function write(path,bytes,stat){
  const file={path,bytes,stat,id:'showcase-'+(++revision)};
  rows.set(key(path),file);
  return file;
 }
 return {
  mountFiles:()=>[...rows.values()],
  commit:({name,bytes,stat})=>write('C:\\Petz\\Adopted Petz\\'+name,bytes,stat),
  rename({source,target,bytes,stat}){rows.delete(key(source));return write(target,bytes,stat);},
  move({source,target}){const file=rows.get(key(source));if(!file)throw Error('Showcase pet is missing.');rows.delete(key(source));const moved={...file,path:target};rows.set(key(target),moved);return moved;},
  remove:({path})=>rows.delete(key(path))
 };
}
