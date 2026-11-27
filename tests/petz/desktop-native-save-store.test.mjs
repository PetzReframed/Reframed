import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {openDesktopNativeSaveStore} from '../../web/petz/desktop-native-save-store.js';

const bytes=Uint8Array.of(3,7),id=createHash('sha256').update(bytes).digest('hex');
const source={folder:'petz',name:'Cat.pet',id,size:bytes.length,createdMs:1000,modifiedMs:2000};

test('desktop pet saves mount disk bytes and profile rename publishes updated contents with its source identity',async()=>{
 const calls=[];
 const fetch=async(url,options)=>{
  calls.push({url,options});
  if(options.method==='POST')return Response.json({file:{...source,name:'Tabby.pet'}});
  if(url.endsWith('/Cat.pet'))return new Response(bytes);
  return Response.json({files:url.endsWith('/petz')?[source]:[]});
 };
 const store=await openDesktopNativeSaveStore({name:'fixture',fetch,validateName:n=>n.toLowerCase(),validateBytes(){},
  locatePet:name=>({directory:'Adopted Petz',name})});
 try{
  const [cat]=await store.mountFiles();
  assert.equal(cat.path,'C:\\Petz\\Adopted Petz\\Cat.pet');
  assert.deepEqual(cat.stat,{ctime:1,mtime:2});
  assert.deepEqual(cat.bytes,bytes);
  const renamed=await store.rename({source:'Cat.pet',target:'Tabby.pet',expectedId:id,bytes,stat:cat.stat});
  assert.equal(renamed.name,'Tabby.pet');
  const {url,options}=calls.at(-1);
  assert.equal(url,'/__desktop/resources/petz/Cat.pet');
  assert.equal(options.headers['If-Match'],'"'+id+'"');
  assert.equal(options.headers['X-Reframed-Target-Name'],'Tabby.pet');
  assert.equal(options.body,bytes);
 }finally{store.close();}
});

test('desktop playscene creation requires an empty filename and stale saves fail',async()=>{
 const calls=[];
 const fetch=async(url,options)=>{
  calls.push({url,options});
  if(options.headers['If-Match'])return new Response(null,{status:412});
  return Response.json({file:{...source,folder:'area',name:'Beach.env'}});
 };
 const store=await openDesktopNativeSaveStore({name:'fixture',fetch,sceneDirectory:'C:\\Petz\\Resource\\Area',
  validateName:n=>n.toLowerCase(),validateBytes(){}});
 try{
  const record=await store.commit({name:'Beach.env',bytes,expectedId:null,stat:{ctime:1,mtime:2}});
  assert.equal(record.path,'C:\\Petz\\Resource\\Area\\Beach.env');
  assert.equal(calls[0].options.headers['If-None-Match'],'*');
  await assert.rejects(store.commit({name:'Beach.env',bytes,expectedId:id,stat:record.stat}),{win32Error:32});
 }finally{store.close();}
});

test('desktop breed dependency scan reads each distinct saved pet once',async()=>{
 const {authoredCurrentSave}=await import('./native-authored-save-fixture.mjs');
 const {TEST_PETS}=await import('./test-pets.js');
 const data=authoredCurrentSave(TEST_PETS.maleCat,{breed:'Archive Shorthair'}),digest=createHash('sha256').update(data).digest('hex');
 const cat={...source,id:digest,size:data.length};
 const retrieved=[];
 const fetch=async(url,options)=>{
  if(url.endsWith('.pet')){retrieved.push(url);assert.equal(options.headers['If-Match'],'"'+digest+'"');return new Response(data);}
  if(url.endsWith('/petz'))return Response.json({files:[cat]});
  if(url.endsWith('/returned'))return Response.json({files:[{...cat,folder:'returned',name:'Other.pet'}]});
  return Response.json({files:[]});
 };
 const store=await openDesktopNativeSaveStore({name:'fixture',fetch,validateName:n=>n.toLowerCase()});
 try{
  assert.deepEqual(await store.withBreedPaths(paths=>[...paths]),['c:\\petz\\resource\\catz\\archive shorthair.cat']);
  assert.deepEqual(retrieved,['/__desktop/resources/petz/Cat.pet']);
 }finally{store.close();}
});
