import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createBrowserDebugGeometryFrames} from '../../web/petz/browser-debug-geometry-frames.js';
import {createBrowserFramePresenter} from '../../web/petz/browser-frame-presenter.js';

function fixture(){
 const made=[],frames=[],clock={now:1000};let next=0;
 const doc={createElement(tag){
  const calls=[],context={measureText(text){return{width:text.length*6*(Number.parseFloat(this.font)||11)/11};},
   setTransform(...args){calls.push(['transform',...args]);},clearRect(...args){calls.push(['clear',...args]);},
   strokeRect(...args){calls.push(['rect',this.strokeStyle,...args]);},beginPath(){calls.push(['begin']);},
   moveTo(...args){calls.push(['move',...args]);},lineTo(...args){calls.push(['line',...args]);},closePath(){calls.push(['close']);},stroke(){calls.push(['stroke',this.strokeStyle]);},
   strokeText(...args){calls.push(['strokeText',...args]);},fillText(...args){calls.push(['text',this.fillStyle,...args]);},fillRect(...args){calls.push(['fill',this.fillStyle,...args]);},
   arc(...args){calls.push(['arc',...args]);}
  };
  const node={tag,calls,context,dataset:{},style:{},hidden:false,width:0,height:0,attributes:{},
   setAttribute(k,v){this.attributes[k]=v;},getContext:()=>context,remove(){this.removed=true;}};
  made.push(node);return node;
 }};
 const view={devicePixelRatio:4,performance:{now:()=>clock.now},requestAnimationFrame(fn){frames.push({id:++next,fn});return next;},cancelAnimationFrame(id){const i=frames.findIndex(frame=>frame.id===id);if(i>=0)frames.splice(i,1);}};
 const target=()=>{
  const draws=[],context={drawImage:bitmap=>draws.push(bitmap)};
  return{width:720,height:480,offsetLeft:13,offsetTop:17,offsetWidth:720,offsetHeight:480,screenWidth:360,draws,
   ownerDocument:doc,getContext:()=>context,getBoundingClientRect(){return{width:this.screenWidth,height:this.screenWidth*2/3};}};
 };
 const host=()=>({style:{},offsetLeft:3,offsetTop:7,children:[],appendChild(node){this.children.push(node);}});
 const run=time=>{clock.now=time;for(const frame of frames.splice(0))frame.fn(time);};
 const bitmap=()=>({width:720,height:480,close(){this.closed=true;}});
 return{made,view,target,host,run,bitmap};
}
const geometry=()=>({width:720,height:480,rects:[
 {kind:'room',label:'Room',x:0,y:0,width:720,height:480},
 {kind:'shelf',label:'Shelf 1',x:100,y:150,width:80,height:40},
 {kind:'hit',label:'Toy',x:200,y:250,width:20,height:30}
],polygons:[{kind:'region',label:'Floor',points:[[0,120],[360,100],[720,120]],closed:false}]});
const record=(element,seq,data=geometry(),hidden=false)=>({element,seq,x:0,y:0,hidden,styles:[],geometry:data});

test('debug layer draws native room, shelf, interaction bounds and open floor lines without drawing on the game canvas',()=>{
 const f=fixture(),api=createBrowserDebugGeometryFrames(f.view),visible=f.target(),element=f.host(),data=geometry(),before=structuredClone(data);
 api.show(record(element,1,data),visible);
 const [layer]=f.made;
 assert.equal(layer.attributes['aria-hidden'],'true');assert.equal(layer.style.pointerEvents,'none');
 assert.deepEqual([layer.width,layer.height],[720,480],'device pixel ratio does not multiply the overlay allocation');
 assert.deepEqual([layer.style.left,layer.style.top,layer.style.width,layer.style.height],['10px','10px','720px','480px']);
 assert.deepEqual(layer.calls.filter(call=>call[0]==='rect'),[
  ['rect','#00e5ff',0.5,0.5,719,479],['rect','#70ff70',100.5,150.5,79,39],['rect','#ff69e9',200.5,250.5,19,29]
 ]);
 assert.deepEqual(layer.calls.filter(call=>['move','line'].includes(call[0])).slice(0,3),[['move',0.5,120.5],['line',360.5,100.5],['line',720.5,120.5]]);
 assert.equal(layer.calls.some(call=>call[0]==='close'),false,'a floor horizon must not close into a triangle');
 assert.deepEqual(visible.draws,[]);assert.deepEqual(data,before);
 assert.ok(layer.calls.some(call=>call[0]==='text'&&call[2]==='Hit-test bounds'));
 const count=layer.calls.length;api.show(record(element,1,data),visible);assert.equal(layer.calls.length,count,'same native frame does not redraw at presentation phases');
 visible.offsetWidth=360;visible.offsetHeight=240;visible.screenWidth=180;
 api.show(record(element,1,data),visible);assert.equal(layer.style.width,'360px');assert.ok(layer.calls.length>count,'CSS scale changes refresh the same snapshot');
 api.dispose();assert.equal(layer.removed,true);
});

test('newer hidden geometry defeats late records and retiring a window releases its overlay',()=>{
 const f=fixture(),api=createBrowserDebugGeometryFrames(f.view),visible=f.target(),element=f.host(),data=geometry();
 api.show(record(element,2,data),visible);const layer=f.made[0];
 api.show(record(element,4,null,true),visible);assert.equal(layer.hidden,true);
 api.show(record(element,3,data),visible);assert.equal(layer.hidden,true,'late publication cannot restore disabled outlines');
 api.show(record(element,5,data),visible);assert.equal(layer.hidden,false);assert.equal(f.made.length,1);
 api.retire(visible);assert.equal(layer.removed,true);
});

test('main-thread and worker frame records show debug snapshots without interpolation or native pixel writes',()=>{
 for(const worker of [false,true]){
  const f=fixture(),presenter=createBrowserFramePresenter(f.view),visible=f.target(),element=f.host(),backing=f.bitmap();
  presenter.setFrameRate(60);
  if(!worker){presenter.bind(backing,visible);f.run(1000);}
  const send=(seq,data)=>worker?presenter.submit(visible,f.bitmap(),null,seq,[record(element,seq,data)]):presenter.overlay(backing,record(element,seq,data));
  send(1,geometry());f.run(1010);const layer=f.made[0],first=layer.calls.filter(call=>call[0]==='rect').length;
  const moved=geometry();moved.rects[2].x=212;send(2,moved);f.run(1060);
  assert.deepEqual(layer.calls.filter(call=>call[0]==='rect').at(-1),['rect','#ff69e9',212.5,250.5,19,29]);
  for(const time of [1077,1094,1111])f.run(time);
  assert.equal(layer.calls.filter(call=>call[0]==='rect').length,first*2,'native bounds stay at the update snapshot through all display phases');
  assert.equal(visible.draws.length,worker?2:1,'only original game bitmaps reach the visible game canvas');
  presenter.dispose();assert.equal(layer.removed,true);
 }
});

test('actual worker overlay serializer and page mapper carry geometry and clear records as plain data',()=>{
 const worker=readFileSync(new URL('../../web/petz/browser-worker-bridge.js',import.meta.url),'utf8');
 const page=readFileSync(new URL('../../web/petz/browser-native-application-host.js',import.meta.url),'utf8');
 const body=(source,start)=>{const at=source.indexOf(start);assert.ok(at>=0);return source.slice(at,source.indexOf('\n }',at)+3);};
 const element={},encode=new Function('objects',body(worker,'function overlay(o){')+';return overlay;')({handleOf:value=>{assert.equal(value,element);return 7;}});
 const decode=new Function('objects','emptyStyles',body(page,'function overlay(record){')+';return overlay;')({object:id=>{assert.equal(id,7);return element;}},[]);
 for(const [seq,data,hidden] of [[1,geometry(),false],[2,null,true]]){
  const input=record(element,seq,data,hidden),output=decode(structuredClone(encode(input)));
  assert.equal(output.element,element);assert.deepEqual(output.geometry,data);assert.equal(output.hidden,hidden);assert.equal(output.seq,seq);
 }
});

const intersects=(a,b)=>a.x<b.x+b.width&&a.x+a.width>b.x&&a.y<b.y+b.height&&a.y+a.height>b.y;
function labelBoxes(calls,units=1){
 return calls.filter(call=>call[0]==='strokeText').map(([,text,x,y])=>({text,x:x-1.5*units,y:y-1.5*units,width:text.length*6*units+3*units,height:14*units}));
}
function strokedPaths(calls){
 const paths=[];let points=[];
 for(const call of calls){
  if(call[0]==='begin')points=[];
  if(call[0]==='move'||call[0]==='line')points.push(call.slice(1));
  if(call[0]==='stroke'&&points.length>1)paths.push(points);
 }
 return paths;
}
function assertReadable(calls,width,height,units=1){
 const labels=labelBoxes(calls,units);
 const legend=calls.find(call=>call[0]==='fill'&&call[1]==='rgba(0,0,0,0.8)');
 assert.ok(legend,'the legend has a reserved visible background');
 const reserved={x:legend[2],y:legend[3],width:legend[4],height:legend[5]};
 for(let i=0;i<labels.length;i++){
  const label=labels[i];
  assert.ok(label.x>=0&&label.y>=0&&label.x+label.width<=width&&label.y+label.height<=height,'label stays inside the viewport: '+label.text);
  assert.equal(intersects(label,reserved),false,'label stays clear of the legend: '+label.text);
  for(let j=0;j<i;j++)assert.equal(intersects(label,labels[j]),false,'text does not overlap: '+label.text+' / '+labels[j].text);
 }
 return labels;
}

test('nearby rectangle and polygon labels occupy separate readable positions without moving their outlines',()=>{
 const f=fixture(),api=createBrowserDebugGeometryFrames(f.view),visible=f.target(),element=f.host();visible.screenWidth=720;
 const data={width:720,height:480,rects:[
  {kind:'region',label:'Region 10: Hoop preference',x:180,y:180,width:200,height:100},
  {kind:'region',label:'Region 11: Decoration placement',x:181,y:181,width:180,height:80},
  {kind:'region',label:'Region 8: Rolling',x:182,y:180,width:160,height:60},
 ],polygons:[{kind:'region',label:'Region 9: Claw-sharpening target',points:[[180,181],[300,181],[300,240]],closed:false}]};
 const before=structuredClone(data);api.show(record(element,1,data),visible);const layer=f.made[0];
 const labels=assertReadable(layer.calls,720,480);
 assert.equal(labels.length,4,'each overlapping area still gets its purpose text');
 assert.deepEqual(labels.map(label=>label.text).sort(),[...data.rects,...data.polygons].map(shape=>shape.label).sort());
 assert.deepEqual(layer.calls.filter(call=>call[0]==='rect'),data.rects.map(r=>['rect','#ffe34d',r.x+0.5,r.y+0.5,r.width-1,r.height-1]));
 assert.deepEqual(data,before,'label placement cannot alter hit regions or their anchors');
 const leaders=strokedPaths(layer.calls).slice(1),anchors=[...data.rects.map(r=>[r.x,r.y]),data.polygons[0].points[0]];
 assert.ok(leaders.length>=3,'displaced labels have leaders in addition to the polygon outline');
 const atAnchor=([x,y])=>anchors.some(([ax,ay])=>Math.abs(x-ax)<=4&&Math.abs(y-ay)<=4);
 const atLabel=([x,y])=>labels.some(b=>x>=b.x-2&&x<=b.x+b.width+2&&y>=b.y-2&&y<=b.y+b.height+2);
 for(const path of leaders){
  const first=path[0],last=path.at(-1);
  assert.ok(atAnchor(first)&&atLabel(last)||atLabel(first)&&atAnchor(last),'a leader connects an original area anchor with its displaced label');
 }
 const count=layer.calls.length;api.show(record(element,2,structuredClone(data)),visible);
 assert.deepEqual(labelBoxes(layer.calls.slice(count)),labels,'identical geometry has stable placements across native snapshots');
});

test('labels sharing the legend corner or viewport edges stay visible and separated at each display scale',()=>{
 for(const screenWidth of [720,360]){
  const f=fixture(),api=createBrowserDebugGeometryFrames(f.view),visible=f.target(),element=f.host();visible.screenWidth=screenWidth;
  const data={width:720,height:480,rects:[
   {kind:'region',label:'Region 0: Digging',x:0,y:0,width:300,height:200},
   {kind:'region',label:'Region 2: Seeds',x:0,y:0,width:200,height:150},
   {kind:'region',label:'Region 8: Rolling',x:710,y:470,width:10,height:10},
   {kind:'region',label:'Region 10: Hoop',x:711,y:471,width:9,height:9},
  ],polygons:[]};
  api.show(record(element,1,data),visible);
  const labels=assertReadable(f.made[0].calls,720,480,720/screenWidth);
  assert.equal(labels.length,4,'edge clamping must not discard these labels');
 }
});

test('long region text is shortened to fit without covering neighboring labels or crossing the viewport',()=>{
 const f=fixture(),api=createBrowserDebugGeometryFrames(f.view),visible=f.target(),element=f.host();
 Object.assign(visible,{width:320,height:240,offsetWidth:320,offsetHeight:240,screenWidth:320});
 const text='Region 10: '+ 'Hoop preference and decoration placement '.repeat(4);
 const data={width:320,height:240,rects:[
  {kind:'region',label:text,x:310,y:210,width:10,height:20},
  {kind:'region',label:'Region 8: Rolling',x:309,y:210,width:11,height:20},
 ],polygons:[]};
 api.show(record(element,1,data),visible);
 const labels=assertReadable(f.made[0].calls,320,240);
 assert.equal(labels.length,2);
 const shortened=labels.find(label=>label.text.startsWith('Region 10:'));
 assert.ok(shortened&&shortened.text.length<text.length,'an oversized label is shortened instead of painted outside the canvas');
 assert.match(shortened.text,/(?:\u2026|\.\.\.)$/);
});

test('dense region labels report overflow instead of painting unreadable overlapping text',()=>{
 const f=fixture(),api=createBrowserDebugGeometryFrames(f.view),visible=f.target(),element=f.host();
 Object.assign(visible,{width:320,height:240,offsetWidth:320,offsetHeight:240,screenWidth:320});
 const data={width:320,height:240,rects:Array.from({length:300},(_,i)=>({kind:'region',label:'Region '+i+': Shared area',x:160,y:130,width:100,height:70})),polygons:[]};
 api.show(record(element,1,data),visible);const calls=f.made[0].calls;
 const labels=assertReadable(calls,320,240);
 assert.ok(labels.length>0&&labels.length<300,'visible labels are bounded by the available display space');
 const note=calls.find(call=>call[0]==='text'&&/\d+.*labels?.*(?:hidden|omitted|more)|\d+\s+more.*labels?/i.test(call[2]));
 assert.ok(note,'the overlay explains that additional labels could not fit');
 const omitted=Number(note[2].match(/\d+/)[0]);
 assert.equal(labels.length+omitted,300,'overflow count preserves the complete region count');
 assert.equal(calls.filter(call=>call[0]==='rect').length,300,'crowded text does not remove the actual geometry');
});

test('partially offscreen regions clamp label anchors into the viewport and circles render hit-balls',()=>{
 const f=fixture(),api=createBrowserDebugGeometryFrames(f.view),visible=f.target(),element=f.host();visible.screenWidth=720;
 const data={width:720,height:480,
  rects:[{kind:'region',label:'Region 3: Hanging and mounting',x:410,y:-100,width:260,height:202},{kind:'draw',label:'Baby',x:300,y:240,width:80,height:120}],
  polygons:[{kind:'region',label:'Window flight',points:[[-50,49],[91,49],[91,176],[-50,176]],closed:true}],
  circles:[{kind:'hit',label:'',x:340,y:280,radius:14}]};
 api.show(record(element,1,data),visible);
 const calls=f.made[0].calls;
 assertReadable(calls,720,480);
 assert.deepEqual(calls.filter(call=>call[0]==='arc'),[['arc',340,280,14,0,Math.PI*2]]);
 assert.ok(calls.some(call=>call[0]==='text'&&call[2]==='Draw bounds'));
 assert.ok(calls.some(call=>call[0]==='text'&&call[2]==='Hit-test bounds'));
 for(const path of strokedPaths(calls)){
  const [[x0,y0]]=path;
  if(path.length===2&&x0>=400)assert.ok(y0>=0,'partially negative wall region anchors its leader inside the visible top edge');
 }
});
