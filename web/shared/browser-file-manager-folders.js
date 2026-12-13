// Folders organize the list only. The game's flat file keys, saves and backup
// members never move. Each game's settings backup includes its own tree.
const keys={petz:'petz-port.file-manager-folders',oddballz:'oddballz.file-manager-folders',babyz:'babyz:file-manager-folders'};
const maxLength=512*1024;
function fail(code){throw Object.assign(new Error('File Manager folders: '+code),{code});}
function label(value){
 if(typeof value!=='string')fail('name');
 const name=value.trim().normalize('NFC');
 if(!name||name.length>80||/[\\/:*?"<>|\x00-\x1f]|\.$/.test(name))fail('name');
 return name;
}
function checkKey(key,max=1024){
 if(typeof key!=='string'||!key.length||key.length>max)fail('name');
}
const empty=()=>({version:1,next:1,folders:[],files:[]});
function validate(data){
 if(data?.version!==1||Object.keys(data).length!==4||!Number.isSafeInteger(data.next)||data.next<1||
    !Array.isArray(data.folders)||data.folders.length>512||
    !Array.isArray(data.files)||data.files.length>4096)fail('limit');
 const byId=new Map(),names=new Set(),placements=new Map();
 for(const row of data.folders){
  const {id,parent,name,category}=row;
  checkKey(category,128);
  if(Object.keys(row).length!==4||typeof parent!=='string'||typeof id!=='string'||
     !/^f[1-9]\d*$/.test(id)||Number(id.slice(1))>=data.next||byId.has(id))fail('missing');
  if(label(name)!==name)fail('name');
  const key=JSON.stringify([category,parent,name.toLowerCase()]);
  if(names.has(key))fail('duplicate');
  names.add(key);
  byId.set(id,row);
 }
 // A move can also put a descendant beyond the depth limit.
 for(const row of data.folders){
  let current=row;
  for(let depth=1;current.parent!=='';depth++){
   current=byId.get(current.parent);
   if(current?.category!==row.category)fail('missing');
   if(current===row)fail('cycle');
   if(depth>=16)fail('limit');
  }
 }
 for(const pair of data.files){
  if(!Array.isArray(pair)||pair.length!==2)fail('missing');
  const [file,id]=pair,folder=byId.get(id);
  if(!folder)fail('missing');
  checkKey(file);
  if(!placements.has(folder.category))placements.set(folder.category,new Map());
  const files=placements.get(folder.category);
  if(files.has(file))fail('duplicate');
  files.set(file,id);
 }
 return placements;
}
export function createFileManagerFolders({storage,game}){
 if(!Object.hasOwn(keys,game))fail('name');
 const key=keys[game];
 let data=empty(),placements=new Map(),saved;
 function reload(){
  try{
   const text=storage?.getItem(key);
   if(text===saved)return;
   saved=text;
   data=empty();placements=new Map();
   if(text&&text.length<=maxLength){
    const parsed=JSON.parse(text);
    placements=validate(parsed);
    data=parsed;
   }
  }catch{ /* A damaged preference must not hide any files. */ }
 }
 reload();
 function commit(next){
  const index=validate(next),text=JSON.stringify(next);
  if(text.length>maxLength)fail('limit');
  try{
   // A different window may already have reorganized the same files.
   if(storage.getItem(key)!==saved)fail('storage');
   storage.setItem(key,text);
  }catch{fail('storage');}
  saved=text;
  data=next;
  placements=index;
 }
 function category(category){
  checkKey(category,128);
  const own=row=>row.category===category;
  const folder=file=>placements.get(category)?.get(file)??'';
  function requireFolder(id){
   if(!data.folders.some(row=>row.id===id&&own(row)))fail('missing');
  }
  function change(id,fields){
   requireFolder(id);
   commit({...data,folders:data.folders.map(row=>row.id===id?{...row,...fields}:row)});
  }
  function assign(file,id){
   checkKey(file);
   if(id!=='')requireFolder(id);
   const previous=folder(file);
   if(previous===id)return;
   const files=data.files.filter(([name,parent])=>name!==file||parent!==previous);
   if(id!=='')files.push([file,id]);
   commit({...data,files});
  }
  return {
   list:()=>data.folders.filter(own).map(({id,parent,name})=>({id,parent,name})),
   create(parent,name){
    const id='f'+data.next;
    commit({...data,next:data.next+1,folders:[...data.folders,{category,id,parent,name:label(name)}]});
    return id;
   },
   rename:(id,name)=>change(id,{name:label(name)}),
   move:(id,parent)=>change(id,{parent}),
   remove(id){
    requireFolder(id);
    if(data.folders.some(row=>row.parent===id)||data.files.some(pair=>pair[1]===id))fail('not-empty');
    commit({...data,folders:data.folders.filter(row=>row.id!==id)});
   },
   folder,assign,
   // A batch of new files takes one settings write. Existing placements
   // belong to the earlier file, even when an import overlays a game file.
   addFiles(names,id){
    const additions=[];
    for(const name of new Set(names))if(!folder(name))additions.push([name,id]);
    if(!additions.length)return;
    requireFolder(id);
    commit({...data,files:data.files.concat(additions)});
   },
   removeFile:file=>assign(file,''),
   renameFile(file,next){
    checkKey(file);checkKey(next);
    if(file===next)return;
    const previous=folder(file),replaced=folder(next);
    if(!previous&&!replaced)return;
    const files=data.files.filter(([name,id])=>name!==next||id!==replaced)
     .map(([name,id])=>name===file&&id===previous?[next,id]:[name,id]);
    commit({...data,files});
   },
   // Supply the complete, unfiltered listing after a successful read.
   reconcile(fileKeys){
    if(!fileKeys||typeof fileKeys==='string'||typeof fileKeys[Symbol.iterator]!=='function')fail('name');
    const live=new Set(fileKeys);
    for(const file of live)checkKey(file);
    const files=data.files.filter(([file,id])=>folder(file)!==id||live.has(file));
    if(files.length!==data.files.length)commit({...data,files});
   }
  };
 }
 return {category,reload};
}
