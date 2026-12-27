import assert from 'node:assert/strict';
import test from 'node:test';
import {editorConnection} from '../src/editor-connection.js';
import {createWorkspace} from '../src/editor-workspace.js';
import {editorInstaller} from '../src/editor-install.js';
import {createTrial,trialConfiguration} from '../src/editor-trial.js';
import {inspectPetAppearance} from '../../web/petz/pet-save.js';
import {visitor} from '../../tests/petz/rehoming-install-fixture.mjs';
import {readLocalSavedPet} from '../../web/petz/browser-rehoming-pet-file.js';

function fixture(trial={stop(){}},templates={}){
 const events=[],layers=new Map();
 const pen={
  clear:id=>id===undefined?layers.clear():layers.delete(id),image:()=>'/w==',
  place:(params,image)=>layers.set(params.assetId,{...params,image})
 };
 const workspace=createWorkspace({templates,application:()=>null,pen,trial,change:(event,id)=>events.push([event,id])});
 const call=async(...args)=>JSON.parse((await workspace.invoke(...args)).content[0].text);
 return {workspace,layers,events,call};
}
const create=['create_texture',{name:'Stripe',colors:{a:'#dd3322',b:'#ffffff'},rows:['ab','ba']}];

test('the client can test and request installation without writing a file',async()=>{
 const {workspace,call,events,layers}=fixture();
 assert.equal(new Set(workspace.tools.map(t=>t.name)).size,workspace.tools.length);
 const {assetId}=await call(...create);
 assert.ok(assetId);
 const view=await workspace.invoke('pen_place',{assetId,x:84,y:240});
 assert.equal(layers.get(assetId).x,84);
 assert.equal(view.content[1].type,'image');
 assert.equal(view.content[1].mimeType,'image/png');
 assert.equal(view.content[1].data,'/w==');
 assert.equal(view.content[0].text.includes('"bytes"'),false);
 assert.match((await call('validate_asset',{assetId})).sha256,/^[0-9a-f]{64}$/);
 assert.equal((await call('request_install',{assetId})).status,'Awaiting player approval');
 assert.deepEqual(events.at(-1),['review',assetId]);
 await assert.rejects(call('install',{assetId}),/Unknown tool/);
 for(const invalid of [{x:1.1},{eyeClosure:101},{roll:-361},{pitch:361},{yaw:2.5}]){
  await assert.rejects(call('pen_place',{assetId,...invalid}),/range/);
 }
 await assert.rejects(call('pen_place',{assetId,url:'file:'}),/Unexpected/);
 await call('discard_draft',{assetId});
 assert.equal(layers.size,0);
 assert.deepEqual(await call('list_drafts'),[]);
 await assert.rejects(call('request_install',{assetId}),/existing/);
});

test('pen_run applies the requested life stage only to the temporary pet',async()=>{
 const seen=[];
 const {workspace,call}=fixture({async run(pet){
  seen.push((await trialConfiguration(pet,null,{})).assetTrial.pet.bytes);
  return {ready:true};
 }});
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 for(const stage of ['juvenile','adult','saved'])await call('pen_run',{assetId,stage});
 const [young,grown]=seen.map(bytes=>inspectPetAppearance(bytes));
 assert.equal(young.biorhythms[8].value,12);
 assert.equal(grown.biorhythms[8].value,100);
 assert.equal(young.appearance.adult.text,young.appearance.juvenile.text);
 for(const file of seen)readLocalSavedPet(file);
 assert.deepEqual(seen[2],bytes);
 assert.deepEqual(workspace.get(assetId).bytes,bytes);
 await assert.rejects(call('pen_run',{assetId,stage:'unknown'}),/stage/);
});

test('pet render tools accept native angles, independent eyelids and gaze, and reject malformed poses',async()=>{
 const {workspace,call}=fixture();
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const pose={actorRotation:{yaw:-58,pitch:0,roll:-7,tilt:0},headRotation:[50,0,0],gaze:{mode:2},
  eyelids:{leftClosure:45,rightClosure:45,leftSlant:40,rightSlant:40}};
 const request={assetId,animation:143,frame:6,globalFrame:4730,angleUnits:'1/256 turn',pose};
 for(const name of ['pen_play','pen_place','pet_measure','pet_views','pet_portrait','pet_scale']){
  const extra=name==='pet_portrait'?{regenerate:true}:name==='pet_scale'?{height:150}:{};
  for(const enabled of [true,false]){
   await assert.rejects(call(name,{...request,...extra,depthOrder:enabled,shading:enabled}),/Start Petz/);
  }
 }
 for(const invalid of [{headRotation:[1,2]},{headRotation:[129,0,0]},{actorRotation:{...pose.actorRotation,tilt:-129}},
  {gaze:{mode:1,x:25}},{gaze:{mode:9}},{eyelids:{...pose.eyelids,rightClosure:101}},{extra:0}]){
  await assert.rejects(call('pen_play',{...request,pose:invalid}),/pose|gaze/i);
 }
 for(const invalid of [{angleUnits:'degrees'},{depthOrder:1},{shading:'yes'},{globalFrame:-1}]){
  await assert.rejects(call('pen_place',{...request,...invalid}),/angleUnits|depthOrder|shading|globalFrame/);
 }
});

test('the preview stage is available for every game and only accepts pet drafts',async()=>{
 const {workspace,call,layers}=fixture();
 const {assetId}=await call(...create);
 for(const game of ['reframed','petz4','petz5']){
  workspace.setTarget(game);
  const tool=workspace.tools.find(tool=>tool.name==='pen_stage');
  assert.deepEqual(tool.inputSchema.properties.stage.enum,['juvenile','adult','saved']);
  await assert.rejects(call('pen_stage',{assetId,stage:'adult'}),/pet draft/);
  await assert.rejects(call('pen_stage',{assetId,stage:'invalid'}),/Unsupported stage/);
  await assert.rejects(call('pen_stage',{assetId}),/Missing stage/);
 }
 assert.equal(layers.size,0);
});

test('MCP filters open drafts by File Manager folder without changing the workspace',async()=>{
 const {workspace,call,events}=fixture();
 const {assetId}=await call(...create);
 await call('create_palette',{name:'Sea',colors:Array(256).fill('#80abcd')});
 const all=await call('list_drafts');
 assert.deepEqual(all.map(row=>row.folder),['textures','palettes']);
 assert.equal(all[0].assetId,assetId);
 assert.deepEqual(await call('list_drafts',{folder:'textures'}),[all[0]]);
 for(const folder of ['breeds','catz','dogz','pigz','bunnyz']){
  assert.deepEqual(await call('list_drafts',{folder}),[]);
 }
 for(const folder of ['recycle','editor','../saves'])await assert.rejects(call('list_drafts',{folder}),/Unsupported folder/);
 assert.deepEqual(await call('list_drafts'),all);
 assert.equal(events.length,2);
 assert.equal(workspace.list().length,2);
});

test('a trial can share one palette across garments and choose separate Addballz colors without recoloring the pet',async()=>{
 let trial;
 const {workspace,call}=fixture({async run(pet,toy,signal,support,items){
  trial=(await trialConfiguration(pet,toy,{},support,items)).assetTrial;
  return {ready:true};
 }});
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const colors=Array(256).fill('#80abcd');
 const body=await call('create_palette',{name:'Sea',colors});
 const details=await call('create_palette',{name:'Sand',colors:Array(256).fill('#ffaa33')});
 const templateId='Clothes/Antlers.clo';
 const itemPalettes=[{templateId,paletteId:body.assetId,addballzId:details.assetId},
  {templateId:'Clothes/Black Sweater.clo',paletteId:body.assetId,addballzId:'original'}];
 await call('pen_run',{assetId,itemPalettes});
 assert.equal(trial.petPalette,'');
 assert.equal(trial.hexOptions,undefined);
 assert.deepEqual(trial.itemPalettes,[{templateId,palette:'Sea',addballz:'Sand'},
  {templateId:'Clothes/Black Sweater.clo',palette:'Sea',addballz:''}]);
 assert.deepEqual(trial.files.map(file=>file.name),['Sea.bmp','Sand.bmp']);
 await call('pen_run',{assetId,itemPalettes,supportIds:[body.assetId]});
 assert.equal(trial.petPalette,'Sea');
 assert.deepEqual(trial.hexOptions,{enablePaletteSwaps:true});
 assert.equal(trial.files.length,2);
 const clash=await call('create_palette',{name:'Sea',colors});
 await assert.rejects(call('pen_run',{assetId,itemPalettes,supportIds:[clash.assetId]}),/distinct filenames/);
 for(const rows of [[{templateId}],[{templateId,paletteId:assetId}],[null],Array(19).fill(itemPalettes[0])]){
  await assert.rejects(call('pen_run',{assetId,itemPalettes:rows}),/palette/);
 }
 workspace.setTarget('petz4');
 await assert.rejects(call('pen_run',{assetId,itemPalettes}),/Unexpected/);
});

test('every target exposes strict trial appearance flags without changing the staged pet',async()=>{
 const seen=[];
 const {workspace,call}=fixture({async run(pet,toy,signal,support,items,hexOptions){
  seen.push((await trialConfiguration(pet,toy,{},support,items,hexOptions)).assetTrial.hexOptions);
  return {ready:true};
 }});
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const hexOptions={texturedIrises:true,enableTransparency:false,enablePaletteSwaps:false};
 for(const game of ['reframed','petz5','petz4']){
  workspace.setTarget(game);
  const schema=workspace.tools.find(tool=>tool.name==='pen_run').inputSchema.properties.hexOptions;
  assert.equal(schema.additionalProperties,false);
  for(const key of Object.keys(hexOptions))assert.equal(schema.properties[key].type,'boolean');
  await call('pen_run',{assetId,hexOptions});
  assert.deepEqual(seen.at(-1),hexOptions);
 }
 for(const value of [null,[],false,'true',{texturedIrises:1},{enableTransparency:'false'},{enablePaletteSwaps:null},{petPalette:'Other'}])
  await assert.rejects(call('pen_run',{assetId,hexOptions:value}),/hexOptions/);
 assert.equal(seen.length,3);
 assert.deepEqual(workspace.get(assetId).bytes,bytes);
});

test('a stock trial toy takes an optional palette without requiring a dummy appearance edit',async()=>{
 const toyTemplateId='Toyz/Tug Toy.toy';
 const {workspace,call}=fixture({async run(pet,toy,signal,support,items){
  const config=await trialConfiguration(pet,toy,{},support,items);
  assert.equal(config.assetOverrides.size,0);
  assert.equal(config.assetTrial.toy,toyTemplateId);
  assert.equal(config.assetTrial.itemPalettes[0].addballz,'');
  return {ready:true};
 }},{templates:()=>[{id:toyTemplateId}]});
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 const itemPalettes=[{templateId:toyTemplateId,addballzId:'original'}];
 assert.ok((await call('pen_run',{assetId,toyTemplateId,itemPalettes})).ready);
 await assert.rejects(call('pen_run',{assetId,toyTemplateId,toyId:assetId}),/either/);
 await assert.rejects(call('pen_run',{assetId,toyTemplateId:'Toyz/Unknown.toy'}),/liveTrial/);
 workspace.setTarget('petz4');
 await assert.rejects(call('pen_run',{assetId,toyTemplateId}),/Unexpected/);
});

test('the live pen fits the game client only on request and waits for the room to return',async t=>{
 t.mock.timers.enable({apis:['setTimeout']});
 const visible={width:300,height:150},source={width:1200,height:600},frames=[],activity=[],readiness=[];
 const ctx={drawImage(...args){frames.push(args);},clearRect(){},fillRect(){assert.equal(this.fillStyle,'#314b63');}};
 const page={requestAnimationFrame:()=>1,cancelAnimationFrame(){}};
 const canvas={dataset:{},getContext:()=>ctx,toDataURL:()=>'data:image/png;base64,/w==',
  ownerDocument:{defaultView:page,visibilityState:'hidden',querySelector:()=>visible}};
 const stopping=Promise.withResolvers(),restored=Promise.withResolvers();
 let configuration,ready=false;
 const game={
  snapshot:()=>({assetTrial:ready}),currentTick:()=>27,
  assetTrial:{
   frameSource(client){assert.equal(client,visible);return source;},
   async run(value){configuration=value;ready=true;},
   async stop(){stopping.resolve();await restored.promise;ready=false;}
  }
 };
 const trial=createTrial({container:canvas,application:()=>game,templates:{},report(){},
  active:(on,lock)=>activity.push(on&&lock?'locked':on),ready:on=>readiness.push(on),getBackground:()=>'#314b63'});
 const {workspace,call}=fixture(trial);
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 assert.deepEqual(await call('pen_run',{assetId}),{ready:true,pet:assetId});
 assert.equal(configuration.assetTrial.background,'#314b63');
 assert.deepEqual(configuration.assetTrial.pet.bytes,bytes);
 assert.deepEqual(readiness,[true]);
 assert.deepEqual(frames,[]);
 assert.deepEqual(await call('pen_watch'),{tick:27});
 assert.deepEqual(frames,[[source,0,40,640,320]]);
 await call('pen_watch',{zoom:4,x:240,y:160});
 assert.deepEqual(frames.pop(),[source,-640,-280,2560,1280]);
 assert.equal(ctx.imageSmoothingEnabled,false);
 await assert.rejects(call('pen_watch',{zoom:33}),/range/);
 await assert.rejects(call('pen_watch',{zoom:0,x:10}),/center/);
 await assert.rejects(call('pen_run',{assetId,lockInput:'false'}),/boolean/);
 // A moving target, with the room letterboxed 40 pixels above and below it.
 let x=80;
 ctx.getImageData=(left,top,w,h)=>{
  assert.deepEqual([left,top,w,h],[0,40,640,320]);
  const pixels=new Uint32Array(w*h).fill(0xff634b31);
  for(let y=60;y<80;y++)pixels.fill(0xff1414ed,y*w+x,y*w+x+20);
  return {data:new Uint8ClampedArray(pixels.buffer)};
 };
 await call('pen_watch',{zoom:0});
 assert.deepEqual(frames.splice(1),[[source,0,40,640,320],[source,320-90*15,200-70*15,640*15,320*15]]);
 x=510;
 await call('pen_watch',{zoom:8});
 assert.deepEqual(frames.splice(1),[[source,0,40,640,320],[source,320-520*8,200-70*8,5120,2560]]);
 source.width=600;source.height=800;
 await call('pen_watch');
 assert.deepEqual(frames[1],[source,170,0,300,400]);
 assert.equal(ctx.imageSmoothingEnabled,true);
 ready=false;
 await assert.rejects(call('pen_watch'),/no longer available/);
 assert.equal(frames.length,2);
 let finished=false;
 const end=call('pen_end').then(()=>{finished=true;});
 await stopping.promise;
 assert.deepEqual(readiness,[true,false]);
 await assert.rejects(call('pen_watch'),/Start a live trial/);
 assert.equal(finished,false);
 assert.deepEqual(activity,[true]);
 restored.resolve();
 await end;
 assert.deepEqual(activity,[true,false]);
 const hexOptions={texturedIrises:true,enableTransparency:false};
 assert.deepEqual(await call('pen_run',{assetId,hexOptions}),{ready:true,pet:assetId,hexOptions});
 assert.deepEqual(configuration.assetTrial.hexOptions,hexOptions);
 await call('pen_end');
 await call('pen_run',{assetId,lockInput:true});
 assert.equal(activity.at(-1),'locked');
 t.mock.timers.tick(300000);
 await trial.stop();
 assert.equal(activity.at(-1),false);
 await call('pen_run',{assetId});
 assert.equal(activity.at(-1),true);
 await call('pen_end');
});

test('a transparent live trial captures RGBA frames and auto-zooms by alpha without a solid fill',async()=>{
 const visible={width:300,height:150},frames=[],clears=[],capturedFrames=[];
 const ctx={
  drawImage(...args){frames.push(args);},
  clearRect(...args){clears.push(args);},
  fillRect(){assert.fail('transparent live captures must not fill a solid background');}
 };
 const page={requestAnimationFrame:()=>1,cancelAnimationFrame(){}};
 const canvas={
  dataset:{},getContext:()=>ctx,toDataURL:()=>'data:image/png;base64,/w==',
  ownerDocument:{
   defaultView:page,visibilityState:'hidden',querySelector:()=>visible,
   createElement(tag){
    assert.equal(tag,'canvas');
    const created={width:0,height:0};
    created.getContext=()=>({
     createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),
     putImageData(image,x,y){capturedFrames.push({canvas:created,image,x,y});}
    });
    return created;
   }
  }
 };
 let configuration,ready=false,captureCount=0;
 const rgba=new Uint8ClampedArray(1200*600*4);
 rgba.set([10,20,30,255],0);
 const game={
  snapshot:()=>({assetTrial:ready}),currentTick:()=>99,
  assetTrial:{
   frameSource(){return visible;},
   async capture(){captureCount++;return {tick:42,width:1200,height:600,rgba};},
   async run(value){configuration=value;ready=true;},
   async stop(){ready=false;}
  }
 };
 const trial=createTrial({container:canvas,application:()=>game,templates:{},report(){},
  active(){},ready(){},getBackground:()=>'transparent'});
 const {workspace,call}=fixture(trial);
 const bytes=visitor(),{assetId}=workspace.importPet(readLocalSavedPet(bytes).name+'.pet',bytes);
 assert.deepEqual(await call('pen_run',{assetId}),{ready:true,pet:assetId});
 assert.equal(configuration.assetTrial.background,'transparent');
 assert.equal(captureCount,0);
 assert.deepEqual(await call('pen_watch'),{tick:42});
 assert.equal(captureCount,1);
 assert.equal(capturedFrames.length,1);
 assert.equal(frames[0][0],capturedFrames[0].canvas);
 assert.deepEqual(frames[0].slice(1),[0,40,640,320]);
 assert.deepEqual(clears.at(-1),[0,0,640,400]);
 // Transparent auto-zoom locates subjects strictly by non-zero alpha.
 ctx.getImageData=(left,top,w,h)=>{
  assert.deepEqual([left,top,w,h],[0,40,640,320]);
  const pixels=new Uint8ClampedArray(w*h*4);
  for(let y=60;y<80;y++)for(let x=80;x<100;x++){
   const at=(y*w+x)*4;
   pixels[at]=0;pixels[at+1]=0;pixels[at+2]=0;pixels[at+3]=255;
  }
  return {data:pixels};
 };
 await call('pen_watch',{zoom:0});
 assert.deepEqual(frames.slice(-1)[0].slice(1),[320-90*15,200-70*15,640*15,320*15]);
 await call('pen_watch',{zoom:4,x:240,y:160});
 assert.deepEqual(frames.slice(-1)[0].slice(1),[-640,-280,2560,1280]);
 await call('pen_end');
});

test('only the player installer submits checked copies to the running game',async()=>{
 const {workspace,call}=fixture();
 const seen=[];
 const game={
  pets(action,{bytes}){seen.push(action);bytes.fill(0);return {ok:true,ready:true};},
  sync:({name})=>{seen.push(name);return {applied:true};}
 };
 const files={
  openBrowserLocalFilesStore:async()=>({
   list:()=>[],close(){},put:({replace,bytes})=>{assert.equal(replace,false);assert.equal(bytes[0],66);}
  }),setBrowserLocalFilesActive(){},setBrowserLocalBreedsActive(){}
 };
 const installer=editorInstaller({application:()=>({localFiles:game}),files});
 const texture=await call(...create);
 assert.deepEqual(seen,[]);
 await installer.install(workspace.get(texture.assetId));
 const bytes=visitor(),name=readLocalSavedPet(bytes).name+'.pet';
 const pet=workspace.importPet(name.replace('.pet',' (1).pet'),bytes);
 assert.equal(pet.name,name);
 const copy=workspace.get(pet.assetId),pattern=workspace.get(texture.assetId);
 const configuration=await trialConfiguration(copy,null,{},[pattern]);
 const [file]=configuration.assetTrial.files;
 assert.equal(file.folder,'textures');
 assert.equal(file.name,texture.name);
 assert.deepEqual(file.bytes,pattern.bytes);
 assert.notEqual(file.bytes.buffer,pattern.bytes.buffer);
 await assert.rejects(trialConfiguration(copy,null,{},[copy]),/distinct breeds/);
 await assert.rejects(trialConfiguration(copy,null,{},[pattern,pattern]),/distinct breeds/);
 await assert.rejects(call('pen_run',{assetId:pet.assetId,supportIds:'invalid'}),/supporting drafts/);
 assert.notEqual(configuration.assetTrial.pet.bytes,bytes);
 configuration.assetTrial.pet.bytes.fill(0);
 await installer.install(workspace.get(pet.assetId));
 assert.deepEqual(seen,[texture.name,'import5']);
 assert.equal(readLocalSavedPet(bytes).name+'.pet',name);
 assert.equal(configuration.desktopBuild,true);
 assert.equal(configuration.localFilesActive,undefined);
});

test('the private session remains separate from the token and tool replies',async()=>{
 const {workspace}=fixture(),sent=[];
 const reply=Promise.withResolvers(),late=Promise.withResolvers();
 const request=async(url,options)=>{
  const op=url.split('/').pop(),body=JSON.parse(options.body);
  assert.equal(options.mode,'same-origin');
  assert.equal(options.headers['X-Reframed-Editor'],'1');
  sent.push(op);
  if(op==='start'){
   assert.deepEqual(body.tools,workspace.tools);
   return Response.json({session:'private',url:'http://127.0.0.1:5555/mcp',token:'client'});
  }
  assert.equal(body.session,'private');
  if(op==='next')return sent.length===2?Response.json({id:1,name:create[0],arguments:create[1]}):late.promise;
  if(op==='reply')reply.resolve(body);
  return Response.json({});
 };
 const server=editorConnection({tools:workspace.tools,invoke:workspace.invoke,disconnected:assert.fail,request});
 const info=await server.start();
 assert.equal(info.session,undefined);
 assert.equal(info.token,'client');
 await assert.rejects(server.start(),/already/);
 const {id,result}=await reply.promise;
 assert.equal(id,1);
 assert.equal(JSON.parse(result.content[0].text).kind,'texture');
 assert.doesNotMatch(JSON.stringify(result),/private|client/);
 await server.stop();
 late.resolve(Response.json({id:2,name:create[0],arguments:create[1]}));
 assert.equal(sent.at(-1),'stop');
 assert.equal(workspace.list().length,1);
});

test('closing the editor while starting or preparing a draft cancels publication',async()=>{
 const response=Promise.withResolvers(),stops=[];
 const server=editorConnection({request:async(url,{body})=>{
  if(url.endsWith('/start'))return response.promise;
  stops.push(JSON.parse(body));return Response.json({});
 }});
 const pending=server.start();
 await server.stop();
 response.resolve(Response.json({session:'pending'}));
 assert.equal(await pending,null);
 assert.deepEqual(stops,[{session:'pending'}]);
 const {workspace}=fixture();
 const abort=new AbortController();
 abort.abort();
 await assert.rejects(workspace.invoke(...create,abort.signal),/session ended/);
 assert.equal(workspace.list().length,0);
});
