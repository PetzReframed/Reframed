// Presentation-only room geometry shared across Petz Reframed and Babyz Reframed.
// The game frame and saved pictures never receive these pixels. Coordinates
// belong to the simulation snapshot rather than interpolated presentation phases.
export const DEBUG_GEOMETRY_COLORS=Object.freeze({room:'#00e5ff',region:'#ffe34d',shelf:'#70ff70',hit:'#ff69e9',draw:'#c0c0c0'});
export const DEBUG_GEOMETRY_NAMES=Object.freeze({room:'Room',region:'Regions',shelf:'Shelves',hit:'Hit-test bounds',draw:'Draw bounds'});

export function createBrowserDebugGeometryFrames(view){
 void view;
 const colors=DEBUG_GEOMETRY_COLORS,names=DEBUG_GEOMETRY_NAMES;
 const states=new Map();
 function remove(state){state.canvas?.remove();state.canvas=null;}
 function show(record,visible){
  if(!visible)return;
  let state=states.get(record.element);
  if(state&&record.seq<state.seq)return;
  if(!state||state.visible!==visible){
   if(state)remove(state);
   state={visible,seq:-1,canvas:null,place:null,geometry:null};states.set(record.element,state);
  }
  state.seq=record.seq;
  const geometry=record.geometry;
  if(record.hidden||!geometry||!(geometry.width>0&&geometry.height>0)){
   if(state.canvas)state.canvas.hidden=true;
   state.geometry=null;return;
  }
  const width=visible.width,height=visible.height;
  if(!(width>0&&height>0))return;
  const host=record.element,inside=host===visible.parentNode;
  const left=(visible.offsetLeft??0)-(inside?0:(host.offsetLeft??0)),top=(visible.offsetTop??0)-(inside?0:(host.offsetTop??0));
  const cssWidth=visible.offsetWidth??width,cssHeight=visible.offsetHeight??height;
  const screenWidth=visible.getBoundingClientRect?.().width??cssWidth;
  const units=Math.max(1,Math.ceil(geometry.width/(screenWidth||width)));
  const place=[left,top,cssWidth,cssHeight,width,height,units];
  if(state.geometry===geometry&&state.place?.every((value,i)=>value===place[i])&&!state.canvas?.hidden)return;
  state.geometry=geometry;state.place=place;
  if(!state.canvas){
   const canvas=visible.ownerDocument.createElement('canvas');
   canvas.dataset.debugGeometry='true';canvas.setAttribute('aria-hidden','true');
   Object.assign(canvas.style,{position:'absolute',pointerEvents:'none',imageRendering:'auto'});
   if(record.zIndex!==undefined)canvas.style.zIndex=String(record.zIndex);
   host.appendChild(canvas);state.canvas=canvas;
  }
  const canvas=state.canvas;
  if(record.fillHost){
   Object.assign(canvas.style,{left:'0',top:'0',width:'100%',height:'100%'});
   canvas.dataset.babyzDebugGeometry='true';
  }else Object.assign(canvas.style,{left:`${left}px`,top:`${top}px`,width:`${cssWidth}px`,height:`${cssHeight}px`});
  if(record.zIndex!==undefined)canvas.style.zIndex=String(record.zIndex);
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  canvas.hidden=false;
  const context=canvas.getContext?.('2d');
  if(!context)return;
  context.setTransform(1,0,0,1,0,0);context.clearRect(0,0,width,height);
  context.setTransform(width/geometry.width,0,0,height/geometry.height,0,0);
  context.lineWidth=units;context.lineJoin='miter';
  context.font=`${11*units}px Tahoma,Arial,sans-serif`;context.textBaseline='top';context.textAlign='left';
  const kinds=new Set(),labels=[];
  const clampAnchor=(ax,ay,minX,minY,maxX,maxY)=>[
   ax>=0&&ax<=geometry.width?ax:Math.max(0,Math.min(geometry.width-2*units,Math.max(minX,Math.min(maxX,2*units)))),
   ay>=0&&ay<=geometry.height?ay:Math.max(0,Math.min(geometry.height-2*units,Math.max(minY,Math.min(maxY,2*units)))),
  ];
  for(const rect of geometry.rects??[]){
   if(!(rect.width>0&&rect.height>0))continue;
   kinds.add(rect.kind);context.strokeStyle=colors[rect.kind]??colors.draw;
   context.strokeRect(rect.x+0.5,rect.y+0.5,Math.max(0,rect.width-1),Math.max(0,rect.height-1));
   if(rect.label){
    const [ax,ay]=clampAnchor(rect.x+2*units,rect.y+2*units,rect.x,rect.y,rect.x+rect.width,rect.y+rect.height);
    labels.push([rect.label,ax,ay,rect.kind]);
   }
  }
  for(const polygon of geometry.polygons??[]){
   if(polygon.points.length<2)continue;
   kinds.add(polygon.kind);context.strokeStyle=colors[polygon.kind]??colors.draw;context.beginPath();
   polygon.points.forEach(([x,y],i)=>context[i?'lineTo':'moveTo'](x+0.5,y+0.5));
   if(polygon.closed!==false)context.closePath();context.stroke();
   if(polygon.label){
    const inView=polygon.points.find(([px,py])=>px>=0&&px<=geometry.width&&py>=0&&py<=geometry.height)??polygon.points[0];
    const [ax,ay]=clampAnchor(inView[0]+2*units,inView[1]+2*units,inView[0],inView[1],inView[0],inView[1]);
    labels.push([polygon.label,ax,ay,polygon.kind]);
   }
  }
  for(const circle of geometry.circles??[]){
   if(!(circle.radius>0)||!Number.isFinite(circle.x)||!Number.isFinite(circle.y))continue;
   kinds.add(circle.kind);context.strokeStyle=colors[circle.kind]??colors.draw;
   if(typeof context.arc==='function'){
    context.beginPath();context.arc(circle.x,circle.y,circle.radius,0,Math.PI*2);context.stroke();
   }else{
    const r=circle.radius;context.strokeRect(circle.x-r+0.5,circle.y-r+0.5,Math.max(0,2*r-1),Math.max(0,2*r-1));
   }
   if(circle.label){
    const [ax,ay]=clampAnchor(circle.x+2*units,circle.y-circle.radius+2*units,circle.x-circle.radius,circle.y-circle.radius,circle.x+circle.radius,circle.y+circle.radius);
    labels.push([circle.label,ax,ay,circle.kind]);
   }
  }
  function fit(text,width){
   if(context.measureText(text).width<=width)return text;
   if(context.measureText('…').width>width)return '';
   let lo=0,hi=text.length;
   while(lo<hi){const mid=Math.ceil((lo+hi)/2);if(context.measureText(text.slice(0,mid)+'…').width<=width)lo=mid;else hi=mid-1;}
   return text.slice(0,lo)+'…';
  }
  const entries=Object.keys(names).filter(kind=>kinds.has(kind));
  const note='Bounds only; transparent pixels may not hit';
  const title='Room geometry';
  const row=14*units,pad=5*units,items=[];
  let x=2*pad,y=2*pad+row,textWidth=Math.max(context.measureText(title).width,context.measureText(note).width);
  for(const kind of entries){
   const width=context.measureText(names[kind]).width+20*units;
   if(x>2*pad&&x+width>geometry.width-2*pad){x=2*pad;y+=row;}
   items.push({kind,x,y});x+=width;textWidth=Math.max(textWidth,x-2*pad);
  }
  const legendWidth=Math.min(geometry.width-2*pad,textWidth+2*pad),legendHeight=y+2*row-pad;
  // Pack measured labels into nearby free rows. The legend reserves its own
  // space, including a possible overflow notice. Row gaps bound dense layouts
  // without repeatedly checking every previously placed text rectangle.
  const margin=2*units,gap=2*units,labelHeight=15*units,right=geometry.width-margin,rows=[],placed=[];
  function gaps(line,visit){
   let start=margin;
   for(const [left,end] of line.spans){if(left>start)visit(start,left);start=Math.max(start,end);}
   if(start<right)visit(start,right);
  }
  function available(line){line.space=0;gaps(line,(start,end)=>{line.space=Math.max(line.space,end-start);});}
  for(let top=margin;top+labelHeight<=geometry.height-margin;top+=labelHeight+gap){
   const line={top,spans:top<pad+legendHeight+row+gap&&top+labelHeight>pad-gap?[[Math.max(margin,pad-gap),Math.min(right,pad+legendWidth+gap)]]:[]};
   available(line);rows.push(line);
  }
  let hidden=0;
  for(const [original,anchorX,anchorY,kind] of labels){
   const text=fit(original,right-margin-2*margin),width=context.measureText(text).width+2*margin;
   const wantedX=anchorX-margin,wantedY=anchorY-margin;let best=null;
   if(text)for(const line of rows){
    const dy=line.top-wantedY;if(width>line.space||best&&dy*dy>best.score)continue;
    gaps(line,(start,end)=>{
     if(end-start<width)return;
     const left=Math.max(start,Math.min(end-width,wantedX)),dx=left-wantedX,score=dx*dx+dy*dy;
     if(!best||score<best.score)best={line,left,top:line.top,score};
    });
   }
   if(!best){hidden++;continue;}
   best.line.spans.push([Math.max(margin,best.left-gap),Math.min(right,best.left+width+gap)]);
   best.line.spans.sort((a,b)=>a[0]-b[0]);available(best.line);
   placed.push({text,x:best.left,y:best.top,width,anchorX,anchorY,color:colors[kind]??colors.draw});
  }
  // Draw leaders before every label, so later leaders cannot cross its text.
  context.lineWidth=units;
  for(const item of placed){
   const x=Math.max(item.x,Math.min(item.x+item.width,item.anchorX)),y=Math.max(item.y,Math.min(item.y+labelHeight,item.anchorY));
   if(Math.hypot(x-item.anchorX,y-item.anchorY)<=4*units)continue;
   context.strokeStyle=item.color;context.beginPath();context.moveTo(item.anchorX,item.anchorY);context.lineTo(x,y);context.stroke();
  }
  for(const item of placed){
   context.fillStyle='rgba(0,0,0,0.65)';context.fillRect(item.x,item.y,item.width,labelHeight);
   const x=item.x+margin,y=item.y+margin;
   context.strokeStyle='#171717';context.lineWidth=3*units;context.strokeText(item.text,x,y);
   context.fillStyle=item.color;context.fillText(item.text,x,y);
  }
  context.fillStyle='rgba(0,0,0,0.8)';context.fillRect(pad,pad,legendWidth,legendHeight+(hidden?row:0));
  context.fillStyle='#fff';context.fillText(title,2*pad,2*pad);
  items.forEach(({kind,x,y})=>{
   context.fillStyle=colors[kind];context.fillRect(x,y+4*units,7*units,2*units);
   context.fillText(names[kind],x+12*units,y);
  });
  context.fillStyle='#ddd';context.fillText(fit(note,legendWidth-2*pad),2*pad,y+row);
  if(hidden)context.fillText(fit(`${hidden} labels hidden (crowded view)`,legendWidth-2*pad),2*pad,y+2*row);
 }
 function retire(visible){for(const [element,state] of states)if(state.visible===visible){remove(state);states.delete(element);}}
 return{show,retire,dispose(){for(const state of states.values())remove(state);states.clear();}};
}
