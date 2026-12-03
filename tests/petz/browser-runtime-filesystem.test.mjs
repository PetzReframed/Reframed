import test from 'node:test';import assert from 'node:assert/strict';import {createBrowserRuntimeFilesystem,isRuntimeFilesystemSnapshot} from '../../web/petz/browser-runtime-filesystem.js';import {TEST_PETS} from './test-pets.js';
const str=b=>String.fromCharCode(...b.subarray(0,b.indexOf(0)));

test('authenticated filesystem ifstreams do not copy whole files on each open',()=>{
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:/Game/large.env',bytes:new Uint8Array(4096).fill(7)}],currentDirectory:'C:/Game'}),h=fs.hostServices;
 const original=Uint8Array.prototype.slice;let fullCopies=0,first,second;
 Uint8Array.prototype.slice=function(...args){if(this.length===4096)fullCopies++;return original.apply(this,args);};
 try{first=h.constructNativePetSaveFileInput('C:/Game/large.env',0x81,0x1a4,1);second=h.constructNativePetSaveFileInput('C:/Game/large.env',0xa1,0x1a4,1);}finally{Uint8Array.prototype.slice=original;}
 try{assert.equal(fullCopies,0,'opening private immutable snapshots must not allocate full-size slice copies');assert.equal(first.length,4096);assert.equal(second.get(),7);assert.equal(first.position,0);assert.equal(second.position,1);}
 finally{h.destroyNativePetSaveFileInput(first);h.destroyNativePetSaveFileInput(second);}
 assert.equal(fs.diagnostics().openInputs,0);
});

test('open ifstreams keep independent immutable snapshots across replacement, removal and exposed mutations',()=>{
 const path='C:/Game/a.env',source=Uint8Array.of(1,2,0,3),fs=createBrowserRuntimeFilesystem({files:[{path,bytes:source}],currentDirectory:'C:/Game'}),h=fs.hostServices;
 const open=()=>h.constructNativePetSaveFileInput(path,0x81,0x1a4,1),a=open(),b=open(),crt=h.fopen(path,'rb');
 source.fill(9);fs.fileBytes(path).fill(8);a.copyOriginal().fill(7);a.copyRemaining().fill(6);
 assert.equal(a.get(),1);assert.equal(b.position,0);assert.equal(h.fseek(crt,3,0),0);assert.equal(h.ftell(crt),3);
 const replacement=Uint8Array.of(4,5);fs.mountFile({path,bytes:replacement});replacement.fill(9);const c=open();fs.removeFile(path);
 assert.deepEqual([...c.copyOriginal()],[4,5]);assert.deepEqual([...a.copyOriginal()],[1,2,0,3]);
 const seen=[];a.getInto(x=>{seen.push(x);return true;},0);assert.deepEqual(seen,[2]);assert.equal(a.get(),0);assert.equal(a.get(),3);
 const out=new Uint8Array(5).fill(165);h.readNativePetSaveStream(b,out,5);assert.deepEqual([...out],[1,2,0,3,165]);assert.equal(b.failed,true);assert.equal(b.lastCount,4);assert.equal(c.failed,false);
 h.closeNativePetSaveFileInput(a);assert.throws(()=>h.readNativePetSaveStream(a,new Uint8Array(1),1),/live owned/);assert.equal(c.get(),4);
 assert.equal(h.fread(out,1,1,crt),1);assert.equal(out[0],3);assert.equal(h.ftell(crt),4);assert.equal(c.position,1);
 h.destroyNativePetSaveFileInput(a);h.destroyNativePetSaveFileInput(b);h.destroyNativePetSaveFileInput(c);h.fclose(crt);
 assert.equal(fs.diagnostics().openInputs,0);assert.equal(fs.diagnostics().openFiles,0);
});
test('Adopted Petz scans use NTFS filename order and retain an open search snapshot',()=>{
 const directory='C:/Game/Adopted Petz';
 const files=['zoe.pet','Tabby2.pet','tabby10.PET','\x9cuf.pet','\xe9toile.pet','Yeti.txt'].map(name=>({path:directory+'/'+name,bytes:Uint8Array.of(1)}));
 const fs=createBrowserRuntimeFilesystem({files,currentDirectory:directory}),h=fs.hostServices;
 const data=new Uint8Array(320);
 const start=pattern=>h.findFirstFileA(pattern,data);
 function collect(search){
  assert.notEqual(search,-1);
  const names=[];
  do{names.push(str(data.subarray(44)));}while(h.findNextFileA(search,data));
  assert.equal(h.findClose(search),1);
  return names;
 }
 const open=start('*.pet');
 fs.mountFile({path:directory+'/Alfie.pet',bytes:Uint8Array.of(2)});
 assert.deepEqual(collect(open),['tabby10.PET','Tabby2.pet','zoe.pet','\xe9toile.pet','\x9cuf.pet']);
 assert.deepEqual(collect(start(directory+'/*.PET')),['Alfie.pet','tabby10.PET','Tabby2.pet','zoe.pet','\xe9toile.pet','\x9cuf.pet']);
});

test('mounted enumeration preserves recorded order and owns snapshots independently of CWD',()=>{const p=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\Toyz\\z.toy',bytes:Uint8Array.of(1)},{path:'C:\\Game\\Toyz\\a.toy',bytes:Uint8Array.of(2)}],directories:['C:\\Game'],currentDirectory:'C:\\Game'}),h=p.hostServices,out=new Uint8Array(320);assert.equal(h.setCurrentDirectoryA('c:/game/toyz'),1);const search=h.findFirstFileA('*.TOY',out);assert.equal(str(out.subarray(44)),'z.toy');h.setCurrentDirectoryA('C:\\Game');assert.equal(h.findNextFileA(search,out),1);assert.equal(str(out.subarray(44)),'a.toy');assert.equal(h.findNextFileA(search,out),0);assert.equal(h.findClose(search),1);assert.equal(h.findClose(search),0);assert.equal(p.diagnostics().activeSearches,0);assert.equal(h.setCurrentDirectoryA('C:\\Missing'),0);});
test('FILE and ifstream read the same immutable bytes and retain real close/destruction lifetimes',()=>{const bytes=Uint8Array.of(77,90,7),p=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\Area.env',bytes}],currentDirectory:'C:\\Game'}),h=p.hostServices;bytes.fill(0);const file=h.fopen('C:\\Game\\Area.env','rb'),out=new Uint8Array(4).fill(165);assert.equal(h.fread(out,1,4,file),3);assert.deepEqual([...out],[77,90,7,165]);h.fclose(file);const input=h.constructNativePetSaveFileInput('C:\\Game\\Area.env',0x81,h.getNativePetSaveFileOpenProtection(),1);out.fill(165);h.readNativePetSaveStream(input,out,4);assert.equal(input.failed,true);assert.deepEqual([...out],[77,90,7,165]);h.closeNativePetSaveFileInput(input);h.destroyNativePetSaveFileInput(input);assert.throws(()=>h.readNativePetSaveStream(input,out,1),/live owned/);const missing=h.constructNativePetSaveFileInput('C:\\Game\\missing.env',0x81,0x1a4,1);assert.equal(missing.fileDescriptor,-1);assert.equal(missing.failed,true);h.destroyNativePetSaveFileInput(missing);assert.equal(p.diagnostics().openInputs,0);assert.equal(p.diagnostics().openFiles,0);});
test('new/replaced/removed virtual files stay consistent across CRT, istream, enumeration and notification observers',()=>{const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\A.env',bytes:Uint8Array.of(1)}],currentDirectory:'C:\\Game'}),h=fs.hostServices,events=[],unsubscribe=fs.subscribeDirectoryChanges(e=>events.push(e)),old=h.fopen('C:\\Game\\A.env','rb');fs.mountFile({path:'C:\\Game\\A.env',bytes:Uint8Array.of(2,3)});const current=h.constructNativePetSaveFileInput('C:\\Game\\A.env',0xa1,0x1a4,1),out=new Uint8Array(2);assert.equal(h.fread(out,1,2,old),1);assert.equal(out[0],1);h.readNativePetSaveStream(current,out,2);assert.deepEqual([...out],[2,3]);fs.mountFile({path:'C:\\Game\\B.env',bytes:Uint8Array.of(4)});assert.equal(fs.removeFile('C:\\Game\\A.env'),1);assert.equal(h.fopen('C:\\Game\\A.env','rb'),null);const found=new Uint8Array(320),search=h.findFirstFileA('*.env',found);assert.equal(str(found.subarray(44)),'B.env');assert.equal(h.findNextFileA(search,found),0);h.findClose(search);h.fclose(old);h.destroyNativePetSaveFileInput(current);assert.deepEqual(events.map(e=>[e.kind,e.action]),[['file','modify'],['file','add'],['file','remove']]);unsubscribe();fs.removeFile('C:\\Game\\B.env');assert.equal(events.length,3);});

test('committed pet rename updates both mounted paths before any directory notification',()=>{
 const directory='C:\\Petz\\Adopted Petz';
 const from=directory+'\\Old.pet',to=directory+'\\New.pet',caseOnly=directory+'\\NEW.pet',peer=directory+'\\Friend.pet';
 const fs=createBrowserRuntimeFilesystem({currentDirectory:directory,files:[
  {path:from,bytes:Uint8Array.of(1),stat:{mtime:11,ctime:10}},
  {path:peer,bytes:Uint8Array.of(9),stat:{mtime:21,ctime:20}},
 ]});
 const h=fs.hostServices,old=h.fopen(from,'rb'),events=[];
 function read(path){
  const file=h.fopen(path,'rb'),buffer=new Uint8Array(1);
  assert.ok(file);assert.equal(h.fread(buffer,1,1,file),1);h.fclose(file);return buffer[0];
 }
 const unsubscribe=fs.subscribeDirectoryChanges(({action,path})=>{
  const names=fs.listFileNames(directory);
  assert.equal(fs.fileExists(from),false);
  assert.equal(h.fopen(from,'rb'),null);
  assert.equal(names[1],'Friend.pet');
  const input=h.constructNativePetSaveFileInput(to,0xa1,0x1a4,1),metadata=new Uint8Array(36);
  assert.equal(h.nativePetSaveFstat(input.fileDescriptor,metadata),0);
  const stat=new DataView(metadata.buffer);
  events.push([action,path,names[0],read(to),input.get(),stat.getInt32(28,true),stat.getInt32(32,true)]);
  h.destroyNativePetSaveFileInput(input);
 });
 const bytes=Uint8Array.of(2),stat={mtime:12,ctime:10};
 assert.throws(()=>fs.replacePetFile(from,{path:peer,bytes,stat}),/available replacement/);
 assert.deepEqual(fs.listFileNames(directory),['Old.pet','Friend.pet']);
 assert.equal(read(from),1);assert.equal(read(peer),9);assert.deepEqual(events,[]);
 assert.equal(fs.replacePetFile(from,{path:to,bytes,stat}),1);
 bytes.fill(8);stat.mtime=99;
 assert.equal(read(to),2);
 assert.equal(fs.replacePetFile(to,{path:caseOnly,bytes:Uint8Array.of(3),stat:{mtime:13,ctime:10}}),1);
 unsubscribe();
 assert.deepEqual(events,[
  ['remove',from,'New.pet',2,2,12,10],
  ['add',to,'New.pet',2,2,12,10],
  ['modify',caseOnly,'NEW.pet',3,3,13,10],
 ]);
 assert.deepEqual(fs.listFileNames(directory),['NEW.pet','Friend.pet']);
 assert.equal(read(caseOnly),3);assert.equal(read(peer),9);
 const historical=new Uint8Array(1);
 assert.equal(h.fread(historical,1,1,old),1);assert.equal(historical[0],1);h.fclose(old);
 assert.equal(fs.diagnostics().openFiles,0);assert.equal(fs.diagnostics().openInputs,0);
});

test('saved fstat uses immutable original timestamps for live descriptors and preserves other bytes',()=>{
 const path=`C:\\Game\\${TEST_PETS.maleCat.name}.pet`,fs=createBrowserRuntimeFilesystem({files:[{path,bytes:Uint8Array.of(1),stat:{mtime:123,ctime:456}}],currentDirectory:'C:\\Game'}),h=fs.hostServices;
 const input=h.constructNativePetSaveFileInput(path,0xa1,0x1a4,1),out=new Uint8Array(40).fill(165);
 fs.mountFile({path,bytes:Uint8Array.of(2),stat:{mtime:789,ctime:999}});
 assert.equal(h.nativePetSaveFstat(input.fileDescriptor,out),0);const d=new DataView(out.buffer);assert.equal(d.getInt32(28,true),123);assert.equal(d.getInt32(32,true),456);assert.ok(out.subarray(0,28).every(v=>v===165));assert.ok(out.subarray(36).every(v=>v===165));
 h.destroyNativePetSaveFileInput(input);out.fill(165);assert.equal(h.nativePetSaveFstat(input.fileDescriptor,out),-1);assert.ok(out.every(v=>v===165));assert.equal(fs.diagnostics().openInputs,0);
 const current=h.constructNativePetSaveFileInput(path,0xa1,0x1a4,1);h.nativePetSaveFstat(current.fileDescriptor,out);assert.equal(d.getInt32(28,true),789);h.destroyNativePetSaveFileInput(current);
 fs.mountFile({path,bytes:Uint8Array.of(3)});const missing=h.constructNativePetSaveFileInput(path,0xa1,0x1a4,1);assert.throws(()=>h.nativePetSaveFstat(missing.fileDescriptor,out),/explicit original/);h.destroyNativePetSaveFileInput(missing);
});
test('an absolute pattern searches its own directory; a missing directory finds nothing',()=>{const h=createBrowserRuntimeFilesystem({files:[{path:'C:\\Petz\\Resource\\Wallpaper\\Logo.bmp',bytes:Uint8Array.of(1)}],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'}).hostServices,out=new Uint8Array(320);const search=h.findFirstFileA('C:\\Petz\\Resource\\Wallpaper\\logo.bmp',out);assert.equal(str(out.subarray(44)),'Logo.bmp');assert.equal(h.findNextFileA(search,out),0);assert.equal(h.findClose(search),1);assert.equal(h.findFirstFileA('C:\\Petz\\Resource\\Missing\\logo.bmp',out),-1);assert.equal(h.findFirstFileA('C:/Petz/Resource/Wallpaper/*.bmp',out)===-1,false);});


test('file-error FormatMessageA preserves exact measured text, bounded buffers and unsupported boundary',()=>{
 const fs=createBrowserRuntimeFilesystem({files:[],directories:['C:\\Petz'],currentDirectory:'C:\\Petz'}),api=fs.hostServices;
 for(const [code,text]of[[2,'The system cannot find the file specified.\r\n'],[3,'The system cannot find the path specified.\r\n'],[5,'Access is denied.\r\n'],[32,'The process cannot access the file because it is being used by another process.\r\n'],[112,'There is not enough space on the disk.\r\n'],[183,'Cannot create a file when that file already exists.\r\n']]){const output=new Uint8Array(100).fill(81);assert.equal(api.formatMessageA(0x1000,null,code,0x400,output,text.length,null),0);assert.equal(api.getLastError(),122);assert.ok(output.every(b=>b===81));assert.equal(api.formatMessageA(0x1000,null,code,0x400,output,text.length+1,null),text.length);assert.equal(String.fromCharCode(...output.subarray(0,text.length)),text);assert.equal(output[text.length],0);assert.ok(output.subarray(text.length+1).every(b=>b===81));}
 assert.throws(()=>api.formatMessageA(0x1000,null,999,0x400,new Uint8Array(100),100,null),/recovered file-error FormatMessageA code/);assert.throws(()=>api.formatMessageA(0,null,2,0x400,new Uint8Array(100),100,null),/ABI/);
});
test('binary ofstream truncates on open, publishes on close and fails without its directory',()=>{const p=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\Area\\old.env',bytes:Uint8Array.of(9,9,9)}],directories:['C:\\Game'],currentDirectory:'C:\\Game'}),h=p.hostServices,events=[];p.subscribeDirectoryChanges(e=>events.push([e.path,e.action]));const z=s=>Uint8Array.from(s+'\0',c=>c.charCodeAt(0)),prot=h.getNativePetSaveFileOpenProtection();
 assert.throws(()=>h.constructNativeEditorFileOutput(z('C:\\Game\\Area\\x.env'),0x81,prot,1),/ofstream ABI/);
 const out=h.constructNativeEditorFileOutput(z('C:\\Game\\Area\\old.env'),0x82,prot,1);assert.notEqual(out.fileDescriptor,-1);assert.equal(h.constructNativePetSaveFileInput(z('C:\\Game\\Area\\old.env'),0xa1,prot,1).length,0);
 h.writeNativeEditorFileOutput(out,Uint8Array.of(1,2,3,4),3);h.writeNativeEditorFileOutput(out,Uint8Array.of(5),1);h.destroyNativeEditorFileOutput(out);assert.deepEqual(Array.from(h.constructNativePetSaveFileInput(z('C:\\Game\\Area\\old.env'),0xa1,prot,1).copyOriginal()),[1,2,3,5]);
 assert.deepEqual(events,[['C:\\Game\\Area\\old.env','modify'],['C:\\Game\\Area\\old.env','modify']]);
 const missing=h.constructNativeEditorFileOutput(z('C:\\Game\\None\\a.env'),0x82,prot,1);assert.equal(missing.fileDescriptor,-1);assert.throws(()=>h.writeNativeEditorFileOutput(missing,Uint8Array.of(1),1),/live owned output/);h.destroyNativeEditorFileOutput(missing);assert.equal(p.fileExists('C:\\Game\\None\\a.env'),false);});
// Memory (soak 2026-11-02): the CRT read platform behind the runtime filesystem took a second private
// copy of every mounted file (~277 MB of the startup files packet). It now reads the filesystem's own
// copy; the caller's array is still copied once, so later changes to it are not seen.
test('one private copy per mounted file serves both the CRT and the namespace',()=>{
 const NativeArray=Uint8Array,original=NativeArray.prototype.slice;let copies=0;NativeArray.prototype.slice=function(...a){if(this.length===4096)copies++;return original.apply(this,a);};globalThis.Uint8Array=new Proxy(NativeArray,{construct(target,args){if(args[0] instanceof NativeArray&&args[0].length===4096)copies++;return Reflect.construct(target,args);}});
 let fs;try{fs=createBrowserRuntimeFilesystem({files:[{path:'C:/Game/big.bin',bytes:new Uint8Array(4096).fill(7)}],currentDirectory:'C:/Game'});fs.mountFile({path:'C:/Game/more.bin',bytes:new Uint8Array(4096).fill(9)});}finally{globalThis.Uint8Array=NativeArray;NativeArray.prototype.slice=original;}
 assert.equal(copies,2);
 const read=name=>{const h=fs.hostServices,file=h.fopen(name+'\0','rb'),out=new Uint8Array(4096);assert.equal(h.fread(out,1,4096,file),4096);h.fclose(file);return out;};
 assert.ok(read('C:/Game/big.bin').every(v=>v===7));assert.ok(read('C:/Game/more.bin').every(v=>v===9));
});
// Memory (iPhone report, 2026-11-11): a start decoded each file into a fresh array and the filesystem copied it
// again (2 x 288 MB beside the payload). A start-up record marked owned gives its array away instead.
test('a start-up record marked owned is kept as the snapshot without a copy; any other record is still copied',()=>{
 const given=new Uint8Array(4096).fill(5),kept=new Uint8Array(4096).fill(6);
 const NativeArray=Uint8Array;let copies=0;globalThis.Uint8Array=new Proxy(NativeArray,{construct(target,args){if(args[0] instanceof NativeArray&&args[0].length===4096)copies++;return Reflect.construct(target,args);}});
 let fs;try{fs=createBrowserRuntimeFilesystem({files:[{path:'C:/Game/given.bin',bytes:given,owned:true},{path:'C:/Game/kept.bin',bytes:kept},{path:'C:/Game/flag.bin',bytes:new Uint8Array(4096),owned:1}],currentDirectory:'C:/Game'});}finally{globalThis.Uint8Array=NativeArray;}
 assert.equal(copies,2,'only the records not marked owned:true are copied');
 assert.equal(isRuntimeFilesystemSnapshot(given),true);assert.equal(isRuntimeFilesystemSnapshot(kept),false);
 kept.fill(9); //the caller's own array is not the file
 const read=name=>{const h=fs.hostServices,file=h.fopen(name+'\0','rb'),out=new Uint8Array(4096);assert.equal(h.fread(out,1,4096,file),4096);h.fclose(file);return out;};
 assert.ok(read('C:/Game/given.bin').every(v=>v===5));assert.ok(read('C:/Game/kept.bin').every(v=>v===6));
});

// Load on demand (native-asset-store.js): a room file that is not loaded has no bytes in the filesystem, only its head.
// The saved-offspring recovery (native-petz-info-tail-reading.js) looks at the next bytes of an owned ifstream.
test('an owned ifstream is peeked without moving it, and a deferred file still yields no byte past its head',()=>{
 const head=Uint8Array.from({length:8},(_,i)=>i+1),fs=createBrowserRuntimeFilesystem({files:[{path:'C:/Game/Adopted Petz/pet.pet',bytes:Uint8Array.of(5,6,7)},{path:'C:/Game/Area/Room.env',size:100,bytes:null,head}],currentDirectory:'C:/Game'}),h=fs.hostServices;
 const input=h.constructNativePetSaveFileInput('C:\\Game\\Adopted Petz\\pet.pet',0xa1,h.getNativePetSaveFileOpenProtection(),1),out=new Uint8Array(3);
 assert.equal(h.peekNativePetSaveStream(input,out,3),3);assert.deepEqual([...out],[5,6,7]);assert.equal(input.position,0);h.readNativePetSaveStream(input,out,1);assert.equal(h.peekNativePetSaveStream(input,out,3),2);assert.equal(input.position,1);
 h.closeNativePetSaveFileInput(input);assert.throws(()=>h.peekNativePetSaveStream(input,out,1),/live owned/);h.destroyNativePetSaveFileInput(input);
 const room=h.constructNativePetSaveFileInput('C:\\Game\\Area\\Room.env',0x81,h.getNativePetSaveFileOpenProtection(),1),inside=new Uint8Array(9);assert.equal(h.peekNativePetSaveStream(room,inside,8),8);assert.deepEqual([...inside.subarray(0,8)],[1,2,3,4,5,6,7,8]);
 assert.throws(()=>h.peekNativePetSaveStream(room,inside,9),/deferred file/);h.destroyNativePetSaveFileInput(room);assert.equal(fs.diagnostics().openInputs,0);
});
test('a deferred file with a head is listed, lets an ifstream read inside the head, and yields no byte past it by any service',()=>{
 const head=Uint8Array.from({length:64},(_,i)=>i===0?0x4d:i===1?0x5a:i),lastError={value:0};
 const fs=createBrowserRuntimeFilesystem({files:[{path:'C:/Game/Area/Room.env',size:5000,bytes:null,head},{path:'C:/Game/Area/Bare.env',size:70,bytes:null},{path:'C:/Game/Area/Here.env',bytes:new Uint8Array(100).fill(9)}],currentDirectory:'C:/Game',lastError}),h=fs.hostServices;
 const found=new Uint8Array(320),search=h.findFirstFileA('C:\\Game\\Area\\*.env',found),sizes={};
 do{sizes[str(found.subarray(44))]=new DataView(found.buffer).getUint32(32,true);}while(h.findNextFileA(search,found));h.findClose(search);
 assert.deepEqual(sizes,{'Room.env':5000,'Bare.env':70,'Here.env':100}); // listed with their sizes
 const input=h.constructNativePetSaveFileInput('C:\\Game\\Area\\Room.env',0x81,h.getNativePetSaveFileOpenProtection(),1),word=new Uint8Array(4);
 h.readNativePetSaveStream(input,word,4);assert.deepEqual([...word],[0x4d,0x5a,2,3]);assert.equal(input.length,5000);assert.equal(input.failed,false);
 assert.equal(input.get(),4);const rest=new Uint8Array(59);input.read(rest,59);assert.equal(rest[58],63); // up to the head's last byte
 assert.throws(()=>input.get(),/deferred file .*Room\.env to be loaded/);assert.throws(()=>input.read(new Uint8Array(1),1),/deferred file/);
 assert.throws(()=>input.copyOriginal(),/deferred file/);assert.throws(()=>input.copyRemaining(),/deferred file/);
 h.closeNativePetSaveFileInput(input);
 const line=h.constructNativePetSaveFileInput('C:\\Game\\Area\\Room.env',0x81,h.getNativePetSaveFileOpenProtection(),1);
 assert.throws(()=>line.getInto(()=>true,0xff),/deferred file/,'a string that runs past the head'); // no 0xff inside the head
 assert.throws(()=>h.constructNativePetSaveFileInput('C:\\Game\\Area\\Bare.env',0x81,h.getNativePetSaveFileOpenProtection(),1),/deferred file/); // no head: nothing can be read
 assert.throws(()=>h.fopen('C:\\Game\\Area\\Room.env','rb'),/deferred file/);assert.throws(()=>fs.fileBytes('C:\\Game\\Area\\Room.env'),/deferred file/);
 assert.equal(fs.fileBytes('C:\\Game\\Area\\Here.env').length,100);assert.equal(fs.fileBytes('C:\\Game\\Area\\None.env'),null);
});
test('the asset guard is told of every open and of each read past the head of a guarded file, and changes nothing',()=>{
 const bytes=Uint8Array.from({length:200},(_,i)=>i),fs=createBrowserRuntimeFilesystem({files:[{path:'C:/Game/Area/Room.env',bytes},{path:'C:/Game/Area/Free.env',bytes:new Uint8Array(50)}],currentDirectory:'C:/Game'}),h=fs.hostServices,seen=[];
 assert.throws(()=>fs.guardAssetFiles({head(){}}),/asset guard/);
 fs.guardAssetFiles({head:key=>key==='c:\\game\\area\\room.env'?64:null,beyond:(key,service)=>seen.push([key,service])});
 const input=h.constructNativePetSaveFileInput('C:\\Game\\Area\\Room.env',0x81,h.getNativePetSaveFileOpenProtection(),1),word=new Uint8Array(4);
 h.readNativePetSaveStream(input,word,4);assert.deepEqual([...word],[0,1,2,3]);assert.deepEqual(seen,[]); // inside the head: silent
 const more=new Uint8Array(100);input.read(more,100);assert.equal(more[99],103);assert.deepEqual(seen,[['c:\\game\\area\\room.env','ifstream']]); // past it: reported, and read
 const file=h.fopen('C:\\Game\\Area\\Room.env','rb');assert.ok(file);h.fclose(file);assert.equal(fs.fileBytes('C:\\Game\\Area\\Room.env').length,200);
 assert.deepEqual(seen.slice(1),[['c:\\game\\area\\room.env','fopen'],['c:\\game\\area\\room.env','fileBytes']]);
 const free=h.constructNativePetSaveFileInput('C:\\Game\\Area\\Free.env',0x81,h.getNativePetSaveFileOpenProtection(),1);free.read(new Uint8Array(50),50);h.fclose(h.fopen('C:\\Game\\Area\\Free.env','rb'));assert.equal(seen.length,3);
 fs.guardAssetFiles(null);h.fclose(h.fopen('C:\\Game\\Area\\Room.env','rb'));assert.equal(seen.length,3);
});
