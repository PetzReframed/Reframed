import test from 'node:test';import assert from 'node:assert/strict';import {createBrowserRuntimeFilesystem} from '../web/browser-runtime-filesystem.js';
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
test('mounted enumeration preserves recorded order and owns snapshots independently of CWD',()=>{const p=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\Toyz\\z.toy',bytes:Uint8Array.of(1)},{path:'C:\\Game\\Toyz\\a.toy',bytes:Uint8Array.of(2)}],directories:['C:\\Game'],currentDirectory:'C:\\Game'}),h=p.hostServices,out=new Uint8Array(320);assert.equal(h.setCurrentDirectoryA('c:/game/toyz'),1);const search=h.findFirstFileA('*.TOY',out);assert.equal(str(out.subarray(44)),'z.toy');h.setCurrentDirectoryA('C:\\Game');assert.equal(h.findNextFileA(search,out),1);assert.equal(str(out.subarray(44)),'a.toy');assert.equal(h.findNextFileA(search,out),0);assert.equal(h.findClose(search),1);assert.equal(h.findClose(search),0);assert.equal(p.diagnostics().activeSearches,0);assert.equal(h.setCurrentDirectoryA('C:\\Missing'),0);});
test('FILE and ifstream read the same immutable bytes and retain real close/destruction lifetimes',()=>{const bytes=Uint8Array.of(77,90,7),p=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\Area.env',bytes}],currentDirectory:'C:\\Game'}),h=p.hostServices;bytes.fill(0);const file=h.fopen('C:\\Game\\Area.env','rb'),out=new Uint8Array(4).fill(165);assert.equal(h.fread(out,1,4,file),3);assert.deepEqual([...out],[77,90,7,165]);h.fclose(file);const input=h.constructNativePetSaveFileInput('C:\\Game\\Area.env',0x81,h.getNativePetSaveFileOpenProtection(),1);out.fill(165);h.readNativePetSaveStream(input,out,4);assert.equal(input.failed,true);assert.deepEqual([...out],[77,90,7,165]);h.closeNativePetSaveFileInput(input);h.destroyNativePetSaveFileInput(input);assert.throws(()=>h.readNativePetSaveStream(input,out,1),/live owned/);const missing=h.constructNativePetSaveFileInput('C:\\Game\\missing.env',0x81,0x1a4,1);assert.equal(missing.fileDescriptor,-1);assert.equal(missing.failed,true);h.destroyNativePetSaveFileInput(missing);assert.equal(p.diagnostics().openInputs,0);assert.equal(p.diagnostics().openFiles,0);});
test('new/replaced/removed virtual files stay consistent across CRT, istream, enumeration and notification observers',()=>{const fs=createBrowserRuntimeFilesystem({files:[{path:'C:\\Game\\A.env',bytes:Uint8Array.of(1)}],currentDirectory:'C:\\Game'}),h=fs.hostServices,events=[],unsubscribe=fs.subscribeDirectoryChanges(e=>events.push(e)),old=h.fopen('C:\\Game\\A.env','rb');fs.mountFile({path:'C:\\Game\\A.env',bytes:Uint8Array.of(2,3)});const current=h.constructNativePetSaveFileInput('C:\\Game\\A.env',0xa1,0x1a4,1),out=new Uint8Array(2);assert.equal(h.fread(out,1,2,old),1);assert.equal(out[0],1);h.readNativePetSaveStream(current,out,2);assert.deepEqual([...out],[2,3]);fs.mountFile({path:'C:\\Game\\B.env',bytes:Uint8Array.of(4)});assert.equal(fs.removeFile('C:\\Game\\A.env'),1);assert.equal(h.fopen('C:\\Game\\A.env','rb'),null);const found=new Uint8Array(320),search=h.findFirstFileA('*.env',found);assert.equal(str(found.subarray(44)),'B.env');assert.equal(h.findNextFileA(search,found),0);h.findClose(search);h.fclose(old);h.destroyNativePetSaveFileInput(current);assert.deepEqual(events.map(e=>[e.kind,e.action]),[['file','modify'],['file','add'],['file','remove']]);unsubscribe();fs.removeFile('C:\\Game\\B.env');assert.equal(events.length,3);});

test('saved fstat uses immutable original timestamps for live descriptors and preserves other bytes',()=>{
 const path='C:\\Game\\Pouncer.pet',fs=createBrowserRuntimeFilesystem({files:[{path,bytes:Uint8Array.of(1),stat:{mtime:123,ctime:456}}],currentDirectory:'C:\\Game'}),h=fs.hostServices;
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
