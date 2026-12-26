// Worker-to-page deduplicating codec for Ballz scene display-list packets.
// Immutable LUTs, breed topologies, fur variant pixels, rarely-changing tables
// (lineFuzz, palette, colorMap, furBindings) and repeated previous pose endpoints
// are taught once and referenced by ID across worker messages.

import {buildFurLookup} from './browser-scene-display-list-capture.js';

const SENDER_CACHE_LIMIT=256;
const RECEIVER_CACHE_LIMIT=512;
const ENDPOINT_RING_SIZE=512;
const ENDPOINT_RING_MASK=ENDPOINT_RING_SIZE-1;

function rememberBounded(set,id,limit=SENDER_CACHE_LIMIT){
 if(set.has(id))return;
 if(set.size>=limit){
  const oldest=set.values().next().value;
  set.delete(oldest);
 }
 set.add(id);
}

function setBounded(map,key,value,limit=RECEIVER_CACHE_LIMIT){
 if(map.has(key))map.delete(key);
 else if(map.size>=limit){
  const oldest=map.keys().next().value;
  map.delete(oldest);
 }
 map.set(key,value);
}

function bytesEqual(a,b){
 if(a===b)return true;
 if(!a||!b||a.length!==b.length)return false;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
 return true;
}

function int32Equal(a,b){
 if(a===b)return true;
 if(!a||!b||a.length!==b.length)return false;
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false;
 return true;
}

function lineFuzzEqual(a,b){
 if(a===b)return true;
 if(!a||!b||a.length!==b.length)return false;
 for(let i=0;i<a.length;i++){
  if(!a[i]&&!b[i])continue;
  if(!int32Equal(a[i],b[i]))return false;
 }
 return true;
}

function fursEqual(a,b){
 if(a===b)return true;
 if(!a||!b||a.length!==b.length)return false;
 for(let i=0;i<a.length;i++){
  const fa=a[i],fb=b[i];
  if(fa===fb)continue;
  if(fa.id!==fb.id||fa.width!==fb.width||fa.height!==fb.height||fa.stride!==fb.stride||
     fa.periodX!==fb.periodX||fa.periodY!==fb.periodY||fa.collapseFlag!==fb.collapseFlag||fa.ownBand!==fb.ownBand)return false;
  for(let v=0;v<11;v++){
   const va=fa.variants[v],vb=fb.variants[v];
   if((va?va.id:0)!==(vb?vb.id:0))return false;
  }
 }
 return true;
}

export function createBallzScenePoseSender(){
 const sentLuts=new Set(),sentTopologies=new Set(),sentVariants=new Set();
 const sentPalettes=new Set(),sentColorMaps=new Set(),sentLineFuzz=new Set(),sentFurBindings=new Set();
 const lastEndpointByActor=new Map();
 let nextSeq=1,nextSynId=-1;
 let lastSynPalette=null,lastSynColorMap=null,lastSynLineFuzz=null,lastSynFurBindings=null;

 return function packScenePose(scenePose){
  if(!scenePose)return null;
  let teach=null;
  if(!sentLuts.has(scenePose.luts.id)){
   sentLuts.add(scenePose.luts.id);
   (teach??={}).luts=scenePose.luts;
  }
  if(!sentTopologies.has(scenePose.topology.id)){
   sentTopologies.add(scenePose.topology.id);
   (teach??={}).topology=scenePose.topology;
  }

  let furBindingsId=scenePose.furBindingsId;
  if(furBindingsId===undefined){
   if(lastSynFurBindings&&int32Equal(lastSynFurBindings.ballFurIds,scenePose.ballFurIds)&&
      int32Equal(lastSynFurBindings.paintFurIds,scenePose.paintFurIds)&&
      fursEqual(lastSynFurBindings.furs,scenePose.furs)){
    furBindingsId=lastSynFurBindings.id;
   }else{
    furBindingsId=nextSynId--;
    lastSynFurBindings={
     id:furBindingsId,
     furs:scenePose.furs.map(f=>({
      id:f.id,width:f.width,height:f.height,stride:f.stride,
      periodX:f.periodX,periodY:f.periodY,collapseFlag:f.collapseFlag,ownBand:f.ownBand,
      variants:f.variants.map(v=>v?{id:v.id}:null)
     })),
     ballFurIds:scenePose.ballFurIds.slice(),
     paintFurIds:scenePose.paintFurIds.slice()
    };
   }
  }
  if(!sentFurBindings.has(furBindingsId)){
   const furRefs=[];
   for(let i=0;i<scenePose.furs.length;i++){
    const fur=scenePose.furs[i];
    const variantIds=new Int32Array(11);
    for(let v=0;v<11;v++){
     const slot=fur.variants[v];
     if(!slot){variantIds[v]=0;continue;}
     variantIds[v]=slot.id;
     if(!sentVariants.has(slot.id)){
      sentVariants.add(slot.id);
      const shared=typeof SharedArrayBuffer==='function'&&slot.pixels.buffer instanceof SharedArrayBuffer;
      ((teach??={}).variants??=[]).push({id:slot.id,pixels:shared?slot.pixels:slot.pixels.slice()});
     }
    }
    furRefs.push({
     id:fur.id,width:fur.width,height:fur.height,stride:fur.stride,
     periodX:fur.periodX,periodY:fur.periodY,collapseFlag:fur.collapseFlag,ownBand:fur.ownBand,
     variantIds
    });
   }
   rememberBounded(sentFurBindings,furBindingsId);
   (teach??={}).furBindings={
    id:furBindingsId,
    furRefs,
    ballFurIds:scenePose.ballFurIds,
    paintFurIds:scenePose.paintFurIds
   };
  }

  let lineFuzzId=scenePose.lineFuzzId;
  if(lineFuzzId===undefined){
   if(lastSynLineFuzz&&lineFuzzEqual(lastSynLineFuzz.arrays,scenePose.lineFuzz)){
    lineFuzzId=lastSynLineFuzz.id;
   }else{
    lineFuzzId=nextSynId--;
    lastSynLineFuzz={id:lineFuzzId,arrays:scenePose.lineFuzz.map(a=>a?a.slice():null)};
   }
  }
  if(!sentLineFuzz.has(lineFuzzId)){
   rememberBounded(sentLineFuzz,lineFuzzId);
   (teach??={}).lineFuzz={id:lineFuzzId,value:scenePose.lineFuzz};
  }

  let paletteId=scenePose.paletteId;
  if(paletteId===undefined){
   if(lastSynPalette&&bytesEqual(lastSynPalette.bytes,scenePose.palette)){
    paletteId=lastSynPalette.id;
   }else{
    paletteId=nextSynId--;
    lastSynPalette={id:paletteId,bytes:scenePose.palette.slice()};
   }
  }
  if(!sentPalettes.has(paletteId)){
   rememberBounded(sentPalettes,paletteId);
   (teach??={}).palette={id:paletteId,value:scenePose.palette};
  }

  let colorMapId=scenePose.colorMapId;
  if(colorMapId===undefined){
   if(lastSynColorMap&&bytesEqual(lastSynColorMap.bytes,scenePose.colorMap)){
    colorMapId=lastSynColorMap.id;
   }else{
    colorMapId=nextSynId--;
    lastSynColorMap={id:colorMapId,bytes:scenePose.colorMap.slice()};
   }
  }
  if(!sentColorMaps.has(colorMapId)){
   rememberBounded(sentColorMaps,colorMapId);
   (teach??={}).colorMap={id:colorMapId,value:scenePose.colorMap};
  }

  const actorKey=scenePose.actorId??0;
  const immutable=scenePose.actorId!==undefined;
  const prev=lastEndpointByActor.get(actorKey);
  const a=scenePose.a,b=scenePose.b;
  const seq=nextSeq++;
  let aFrom=0,packedA=a;
  if(prev&&a&&(seq-prev.seq)<ENDPOINT_RING_SIZE&&a.count===prev.count&&
     ((immutable&&a.frame===prev.frame)||bytesEqual(a.frame,prev.frame))&&
     ((immutable&&a.points===prev.points)||bytesEqual(a.points,prev.points))){
   aFrom=prev.seq;
   packedA={bounds:a.bounds,count:a.count};
  }
  if(b){
   const nextFrame=immutable?b.frame:b.frame.slice();
   const nextPoints=immutable?b.points:b.points.slice();
   if(prev!==undefined){
    prev.seq=seq;prev.frame=nextFrame;prev.points=nextPoints;prev.count=b.count;
    if(lastEndpointByActor.size>=SENDER_CACHE_LIMIT){
     lastEndpointByActor.delete(actorKey);
     lastEndpointByActor.set(actorKey,prev);
    }
   }else{
    if(lastEndpointByActor.size>=SENDER_CACHE_LIMIT){
     const oldest=lastEndpointByActor.keys().next().value;
     lastEndpointByActor.delete(oldest);
    }
    lastEndpointByActor.set(actorKey,{seq,frame:nextFrame,points:nextPoints,count:b.count});
   }
  }

  return {
   teach,
   seq,
   aFrom,
   lutId:scenePose.luts.id,
   topologyId:scenePose.topology.id,
   furBindingsId,
   lineFuzzId,
   paletteId,
   colorMapId,
   before:scenePose.before,
   transparent253:scenePose.transparent253,
   texturedIrises:scenePose.texturedIrises,
   shellNoFur:scenePose.shellNoFur,
   shellNoLines:scenePose.shellNoLines,
   tau:scenePose.tau,radScale:scenePose.radScale,rotTau:scenePose.rotTau,
   surface:scenePose.surface,
   a:packedA,
   b
  };
 };
}

export function createBallzScenePoseReceiver(){
 const lutsById=new Map(),topologiesById=new Map(),variantsById=new Map();
 const furBindingsById=new Map(),lineFuzzById=new Map(),palettesById=new Map(),colorMapsById=new Map();
 const endpointSeqs=new Float64Array(ENDPOINT_RING_SIZE);
 const endpointFrames=new Array(ENDPOINT_RING_SIZE).fill(null);
 const endpointPoints=new Array(ENDPOINT_RING_SIZE).fill(null);
 let endpointOverflow=null;

 return function unpackScenePose(packed){
  if(!packed)return null;
  if(packed.luts&&packed.topology)return packed; // Already an in-process scenePose
  if(packed.teach){
   const teach=packed.teach;
   if(teach.luts)lutsById.set(teach.luts.id,teach.luts);
   if(teach.topology)topologiesById.set(teach.topology.id,teach.topology);
   if(teach.variants){
    for(let i=0;i<teach.variants.length;i++)variantsById.set(teach.variants[i].id,teach.variants[i]);
   }
   if(teach.furBindings){
    const fb=teach.furBindings;
    const furs=new Array(fb.furRefs.length);
    let valid=true;
    for(let i=0;i<fb.furRefs.length;i++){
     const ref=fb.furRefs[i];
     const variants=new Array(11).fill(null);
     for(let v=0;v<11;v++){
      const vid=ref.variantIds[v];
      if(vid){
       const found=variantsById.get(vid);
       if(!found){valid=false;break;}
       variants[v]=found;
      }
     }
     if(!valid)break;
     furs[i]={...ref,variants};
    }
    if(valid){
     setBounded(furBindingsById,fb.id,{
      furs,
      furById:buildFurLookup(furs),
      ballFurIds:fb.ballFurIds,
      paintFurIds:fb.paintFurIds
     });
    }
   }
   if(teach.lineFuzz)setBounded(lineFuzzById,teach.lineFuzz.id,teach.lineFuzz.value);
   if(teach.palette)setBounded(palettesById,teach.palette.id,teach.palette.value);
   if(teach.colorMap)setBounded(colorMapsById,teach.colorMap.id,teach.colorMap.value);
  }

  const luts=lutsById.get(packed.lutId),topology=topologiesById.get(packed.topologyId);
  if(!luts||!topology)return null;

  const furBindings=furBindingsById.get(packed.furBindingsId);
  const lineFuzz=lineFuzzById.get(packed.lineFuzzId);
  const palette=palettesById.get(packed.paletteId);
  const colorMap=colorMapsById.get(packed.colorMapId);
  if(!furBindings||!lineFuzz||!palette||!colorMap)return null;

  let a=packed.a;
  if(packed.aFrom){
   const aSeq=packed.aFrom;
   if(Number.isInteger(aSeq)&&aSeq>0){
    const slot=aSeq&ENDPOINT_RING_MASK;
    if(endpointSeqs[slot]===aSeq){
     a={bounds:packed.a.bounds,frame:endpointFrames[slot],points:endpointPoints[slot],count:packed.a.count};
    }else{
     const prev=endpointOverflow?.get(aSeq);
     if(!prev)return null;
     a={bounds:packed.a.bounds,frame:prev.frame,points:prev.points,count:packed.a.count};
    }
   }else{
    const prev=endpointOverflow?.get(aSeq);
    if(!prev)return null;
    a={bounds:packed.a.bounds,frame:prev.frame,points:prev.points,count:packed.a.count};
   }
  }
  if(packed.seq&&packed.b){
   const bSeq=packed.seq;
   if(Number.isInteger(bSeq)&&bSeq>0){
    const slot=bSeq&ENDPOINT_RING_MASK;
    endpointSeqs[slot]=bSeq;
    endpointFrames[slot]=packed.b.frame;
    endpointPoints[slot]=packed.b.points;
   }else{
    setBounded(endpointOverflow??=new Map(),bSeq,{frame:packed.b.frame,points:packed.b.points});
   }
  }

  return {
   luts,topology,
   furs:furBindings.furs,
   furById:furBindings.furById,
   ballFurIds:furBindings.ballFurIds,
   paintFurIds:furBindings.paintFurIds,
   before:packed.before,
   lineFuzz,
   palette,
   colorMap,
   transparent253:packed.transparent253,
   texturedIrises:packed.texturedIrises,
   shellNoFur:packed.shellNoFur,
   shellNoLines:packed.shellNoLines,
   tau:packed.tau,radScale:packed.radScale,rotTau:packed.rotTau,
   surface:packed.surface,
   a,b:packed.b
  };
 };
}
