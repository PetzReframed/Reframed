import {readFileSync} from 'node:fs';

const tree=new URL('../../resources/oddballz/',import.meta.url);

export async function loadStockOddballzTransformResolver(folders={HK:'HONKER',WA:'WALRET',LP:'LIPS',AN:'ZOTT',AE:'MODVARK',QP:'QUADRPUS',DI:'DYNAROO'}){
 const {loadOddballzTransformations}=await import('../../web/oddballz/bundle.js');
 const files={},data=new Map(),modules=new Map(),json=path=>JSON.parse(readFileSync(new URL(path,tree),'utf8'));
 function record(module,type,name){
  if(!modules.has(module))modules.set(module,json(module+'/module.json').entries);
  return modules.get(module).find(row=>row.type===type&&row.name===name);
 }
 function add(key,module,row,bytes){
  files[key]={source:{module,type:row.type,name:row.name,path:row.file},size:bytes.length,resource:{size:row.size,sha256:row.sha256}};
  data.set(key,bytes);
 }
 const names=json('program/strings.json');
 for(let block=576;block<=579;block++){
  const bytes=[];
  for(let i=0;i<16;i++){
   const text=Buffer.from(names[(block-1)*16+i]??'','latin1');bytes.push(text.length,...text);
  }
  add('transforms/names/'+block,'program',record('program',6,block),Uint8Array.from(bytes));
 }
 function lnz(module,name){
  const row=record(module,'LNZ',name),bytes=new Uint8Array(row.padded);
  bytes.set(readFileSync(new URL(module+'/'+row.file,tree)));return {row,bytes};
 }
 const eggs=Object.entries(folders).map(([code,folder])=>({code,sourceModule:'EGGZ/'+folder+'/'+folder+'.ODD'}));
 const bitmaps=new Map(),palettes=json('index.json').pictures.palettes;
 const {loadBrowserPictureJxl,browserPictureJxlUnpack}=await import('../../web/shared/browser-picture-jxl.js');
 const {readOddballzPalette,oddballzColourLookup}=await import('../../web/oddballz/art.js');
 await loadBrowserPictureJxl();
 for(const [code,folder] of Object.entries(folders)){
  const sources=[[code+'/odx','eggs/'+folder+'/odx'],[code+'/odd','eggs/'+folder+'/odd'],['retail','common/retail'],['base','common/base']];
  // The exporter (tools/oddballz/assets/bundle.py, _texture_stems) adds each
  // file named by a form's first [Texture List], up to its first empty line.
  const materials=new Set(['ANT4','ELFANT10','HAIR10','SUEDE10','DALMAT1','DALMAT2','FEATHERS','LEOPARD2','SNAKE1','COW2','COW3']);
  for(let id=9200;id<=9250;id++){
   const name=names[id].split('\\').pop().slice(0,-4).toUpperCase(),hit=sources.find(([,module])=>record(module,'LNZ',name));
   if(!hit)continue;
   const [scope,module]=hit,key='transforms/'+scope+'/'+name;
   if(!files[key]){const {row,bytes}=lnz(module,name);add(key,module,row,bytes);}
   const lines=Buffer.from(data.get(key)).toString('latin1').split('\n'),start=lines.findIndex(line=>line.startsWith('[Texture List]'));
   for(let i=start+1;start>=0&&i<lines.length;i++){
    const text=lines[i].split(';')[0].trim();
    if(!text)break;
    materials.add(text.split(/\s+/)[0].replaceAll('/','\\').split('\\').pop().replace(/\.[^.]*$/,'').toUpperCase());
   }
  }
  for(const name of materials){
   const hit=sources.find(([,module])=>record(module,'BMP',name));if(!hit)continue;
   const [scope,module]=hit,key='transforms/textures/'+scope+'/'+name;if(files[key])continue;
   const row=record(module,'BMP',name),{palette,...recipe}=row.picture;
   files[key]={file:row.sha256,picture:{sha256:row.sha256,size:row.size},source:{module,type:'BMP',name,path:row.file}};
   if(!bitmaps.has(row.sha256)){
    recipe.format='petz-picture-jxl-v1';if(palette)recipe.head+=palettes[palette];
    bitmaps.set(row.sha256,browserPictureJxlUnpack({recipe,jxl:readFileSync(new URL(module+'/'+row.file,tree))}));
   }
   data.set(key,bitmaps.get(row.sha256));
  }
 }
 const rgb=readOddballzPalette(readFileSync(new URL('common/base/text/PAL.out',tree)));
 return loadOddballzTransformations({manifest:{files,eggs,hatchable:eggs},file:async key=>data.get(key)},
  {rgb,colours:oddballzColourLookup(rgb),master:lnz('common/base','MASTER').bytes});
}
