import {resumeSoundContext} from './audio.js';
const INVALID=0x80070057|0,NO_INTERFACE=0x80004002|0;
const DEVICE_CLSID=[0x46,0xd9,0xd4,0x47,0xe8,0x62,0xcf,0x11,0x93,0xbc,0x44,0x45,0x53,0x54,0,0];
const DEVICE_IID=[0x83,0xfa,0x9a,0x27,0x81,0x49,0xce,0x11,0xa5,0x21,0,0x20,0xaf,0x0b,0xe5,0x60];
const NOTIFY_IID=[0x83,0x07,0x21,0xb0,0xcd,0x89,0xd0,0x11,0xaf,0x08,0,0xa0,0xc9,0x25,0xcd,0x16];
//Portable ownership adapter for the DirectSound operations reached by Petz's
//actual mixer. PCM is decoded synchronously into real AudioBuffer channels.
//Caps advertise software/emulated PCM8/16 mono/stereo and continuous resampling;
//hardware voice counts stay zero. Pan uses centibel channel attenuation:
//https://learn.microsoft.com/en-us/previous-versions/windows/desktop/mt708938(v=vs.85)
//One secondary buffer's playback graph (source -> splitter -> left/right gains
//-> merger -> destination), built and started in that order; a failed start
//disconnects what it built. ended(source) runs when the source ends. A worker
//context supplies BROWSER_SOUND_GRAPH and BROWSER_SOUND_DISCONNECT, which run
//these same functions on the page in one call each (browser-remote-audio.js).
export const BROWSER_SOUND_GRAPH=Symbol('browser sound graph'),BROWSER_SOUND_DISCONNECT=Symbol('browser sound disconnect');
export function startBrowserSoundGraph(context,audio,loop,rate,channels,destination,leftGain,rightGain,offset,ended){
 const source=context.createBufferSource(),split=context.createChannelSplitter(channels),left=context.createGain(),right=context.createGain(),merge=context.createChannelMerger(2);
 source.buffer=audio;source.loop=loop;source.playbackRate.value=rate;source.connect(split);split.connect(left,0);split.connect(right,channels===1?0:1);left.connect(merge,0,0);right.connect(merge,0,1);merge.connect(destination);
 left.gain.value=leftGain;right.gain.value=rightGain;const started=context.currentTime;source.onended=()=>ended(source);
 try{source.start(0,offset);}catch(e){disconnectBrowserSoundNodes([source,split,left,right,merge]);throw e;}
 return [source,split,left,right,merge,started];
}
export function disconnectBrowserSoundNodes(nodes){for(const node of nodes)node.disconnect();}
export function createBrowserAudioPlatform(heap,context){
 const fail=what=>{throw Error(`Browser native audio requires ${what}.`);};
 for(const name of ['createBuffer','createBufferSource','createGain','createChannelSplitter','createChannelMerger'])if(typeof context?.[name]!=='function')fail(`AudioContext.${name}`);
 const objects=new WeakMap(),live=new Set(),events=new WeakMap(),critical=new WeakMap();let comCount=0;
 const nil=x=>x===null||x===0;
 const bytes=x=>x instanceof Uint8Array?x:heap.bytes(x);
 const data=x=>{const b=bytes(x);return new DataView(b.buffer,b.byteOffset,b.length);};
 const guid=(x,expected)=>{const b=x?.bytes??x;return b?.length===16&&expected.every((v,i)=>b[i]===v);};
 const make=(kind,extra={})=>{const handle=Object.freeze({field0:Object.freeze({kind:`browser-audio-${kind}`})});objects.set(handle,{kind,refs:1,...extra});live.add(handle);return handle;};
 const own=handle=>{const r=objects.get(handle);if(!r||r.refs===0)fail('live owned audio interface');return r;};
 const put=(out,value)=>{if(!out||!('value'in out))fail('mutable native output cell');out.value=value;};
 const format=x=>{const d=data(x),tag=d.getUint16(0,true),channels=d.getUint16(2,true),rate=d.getUint32(4,true),align=d.getUint16(12,true),bits=d.getUint16(14,true);if(tag!==1||![1,2].includes(channels)||![8,16].includes(bits)||align!==channels*(bits/8)||rate<8000||rate>192000)fail('PCM8/16 mono/stereo with valid sample rate and block alignment');return {channels,rate,align,bits};};
 // state is read once per call, through the sound output and background-mute
 // context wrappers. A page AudioContext changes state only between tasks; a
 // worker reads the page's mirrored state word once instead of twice.
 // Open suspended/interrupted graphs retain their real frozen audio clock.
 // Source scheduling and cancellation remain valid; startup activation is gated by the page.
 function ready(){const state=context.state;if(state==='closed')fail('open AudioContext');if(!['running','suspended','interrupted'].includes(state)&&typeof context.startRendering!=='function')fail('known open AudioContext state');}
 function current(r){if(!r.playing||r.primary)return r.position;const frames=(context.currentTime-r.started)*r.frequency+r.position;return r.loop?frames%r.frames:Math.min(frames,r.frames);}
 const startGraph=context[BROWSER_SOUND_GRAPH]??((...args)=>startBrowserSoundGraph(context,...args)),disconnectNodes=context[BROWSER_SOUND_DISCONNECT]??disconnectBrowserSoundNodes;
 function levels(r){const volume=r.volume===-10000?0:10**(r.volume/2000),left=r.pan>0?10**(-r.pan/2000):1,right=r.pan<0?10**(r.pan/2000):1;return [volume*left,volume*right];}
 function gains(r){if(!r.nodes)return;const [left,right]=levels(r);r.nodes.left.gain.value=left;r.nodes.right.gain.value=right;}
 function signal(r){for(const event of r.notifications??[])services.setEvent(event);}
 // The source (when given) is disconnected first, then the graph's nodes.
 function disconnect(r,source=null){const nodes=r.nodes?Object.values(r.nodes):[];if(source)nodes.unshift(source);if(nodes.length)disconnectNodes(nodes);r.nodes=null;}
 function stop(r,notify=true){if(!r.playing)return;r.position=current(r);r.playing=false;if(r.source){const source=r.source;source.onended=null;source.stop();r.source=null;disconnect(r,source);}else disconnect(r);if(notify)signal(r);}
 function release(handle){const r=own(handle);if(--r.refs)return r.refs;live.delete(handle);if(r.kind==='notify'){release(r.buffer);return 0;}if(r.kind==='buffer'){stop(r);if(r.raw)heap.hostServices.freeNativePetConstruction(r.raw);r.raw=null;}if(r.kind==='device'){for(const h of [...live]){const b=objects.get(h);if(b.kind==='buffer'&&b.device===handle&&b.primary){b.refs=1;release(h);}}}return 0;}
 function build(r){if(!r.dirty&&r.audio)return;const f=r.format;if(!f)fail('buffer PCM format');if(r.raw.length%f.align)fail('complete PCM sample frames');const frames=r.raw.length/f.align;if(frames===0)fail('nonempty PCM buffer');const audio=context.createBuffer(f.channels,frames,f.rate),d=data(r.raw);for(let ch=0;ch<f.channels;ch++){const dst=audio.getChannelData(ch);for(let i=0;i<frames;i++){const at=i*f.align+ch*(f.bits/8);dst[i]=f.bits===8?(d.getUint8(at)-128)/128:d.getInt16(at,true)/32768;}}r.audio=audio;r.frames=frames;r.dirty=false;}
 function play(r,reserved,priority,flags){if(reserved!==0||priority!==0||(flags&~1))return INVALID;ready();r.loop=!!(flags&1);if(r.primary){if(!r.loop)return INVALID;r.playing=true;return 0;}if(r.lock)fail('unlocked sound buffer before playback');if(r.playing){r.source.loop=r.loop;return 0;}build(r);if(r.position>=r.frames)r.position=0;
  // One ended handler per buffer: it receives the source that ended.
  r.ended??=source=>{if(r.source!==source)return;r.source=null;r.playing=false;r.position=0;disconnect(r,source);signal(r);};
  const [left,right]=levels(r),[source,split,leftNode,rightNode,merge,started]=startGraph(r.audio,r.loop,r.frequency/r.format.rate,r.format.channels,r.destination??context.destination,left,right,r.position/r.format.rate,r.ended);
  r.nodes={split,left:leftNode,right:rightNode,merge};r.source=source;r.started=started;r.playing=true;return 0;}
 function invoke(handle,captured,slot,...args){const r=own(handle);if(captured!==handle.field0)fail('canonical captured audio interface table');if(slot===4)return ++r.refs;if(slot===8)return release(handle);
  if(r.kind==='notify'){if(slot!==12)fail(`notification virtual${slot}`);const [count,record]=args;if(count!==1||(record.field0>>>0)!==0xffffffff)fail('reached single stop notification');if(!events.has(record.field4))fail('owned notification event');own(r.buffer).notifications=[record.field4];return 0;}
  if(r.kind==='device'){
   if(slot===0x28){if(!nil(args[0]))return INVALID;r.initialized=true;return 0;}
   if(slot===0x18){if(![1,2,3,4].includes(args[1]))return INVALID;r.window=args[0];r.level=args[1];return 0;}
   if(slot===0x10){const d=data(args[0]);if(d.byteLength<96||d.getUint32(0,true)!==96)return INVALID;for(let i=4;i<96;i+=4)d.setUint32(i,0,true);d.setUint32(4,0xf3f,true);d.setUint32(8,8000,true);d.setUint32(12,192000,true);return 0;}
   if(slot===12){const [descriptor,out,outer]=args;if(!nil(outer))return INVALID;const raw=descriptor instanceof Uint8Array?descriptor:null,d=raw?data(raw):null,get=o=>d?d.getUint32(o,true):descriptor[`field${o.toString(16)}`],flags=get(4),primary=!!(flags&1);if(get(0)!==20)return INVALID;const f=primary?null:format(d?heap.readPointer(raw,16):descriptor.field10),size=get(8)>>>0;if(!primary&&(!size||size%f.align))return INVALID;const storage=primary?null:heap.hostServices.allocateNativePetConstruction(size);if(!primary&&nil(storage))return 0x8007000e|0;const b=make('buffer',{device:handle,primary,format:f,raw:storage,dirty:true,audio:null,frequency:f?.rate??22050,volume:0,pan:0,position:0,playing:false,loop:false,source:null,nodes:null,notifications:[],lock:null});put(out,b);return 0;}
   fail(`device virtual${slot}`);
  }
  if(r.kind!=='buffer')fail('buffer interface');
  if(slot===0){if(!guid(args[0],NOTIFY_IID)){put(args[1],null);return NO_INTERFACE;}r.refs++;put(args[1],make('notify',{buffer:handle}));return 0;}
  if(slot===0x38){if(!r.primary)return INVALID;r.format=format(args[0]);r.frequency=r.format.rate;return 0;}
  if(slot===0x24){put(args[0],r.playing?(1|(r.loop?4:0)):0);return 0;}
  if(slot===0x2c){const [offset,length,p1,n1,p2,n2,flags]=args;if(r.primary||r.playing||r.lock)fail('stopped unlocked secondary buffer');if(flags!==0||!Number.isInteger(offset)||!Number.isInteger(length)||offset<0||offset>=r.raw.length||length<0||length>r.raw.length)return INVALID;const first=Math.min(length,r.raw.length-offset),second=length-first,a=heap.bytes(r.raw,offset,first),b=second?heap.bytes(r.raw,0,second):null;r.lock={a,b,first,second};put(p1,a);put(n1,first);put(p2,b);put(n2,second);return 0;}
  if(slot===0x4c){const lock=r.lock;if(!lock||args[0]!==lock.a||args[1]!==lock.first||args[2]!==lock.b||args[3]!==lock.second)return INVALID;r.lock=null;r.dirty=true;return 0;}
  if(slot===0x34){
   const offset=args[0];if(r.primary)return 0x88780032|0;if(!Number.isInteger(offset)||offset<0||offset>=r.raw.length)return INVALID;
   // DirectSound positions are bytes, rounded down to the PCM block. Seeking
   // a playing buffer replaces its WebAudio source without a stop notification.
   const playing=r.playing,loop=r.loop;if(playing)stop(r,false);
   r.position=Math.floor(offset/r.format.align);
   return playing?play(r,0,0,Number(loop)):0;
  }
  if(slot===0x30)return play(r,...args);
  if(slot===0x48){stop(r);return 0;}
  if(slot===0x3c){const v=args[0];if(!Number.isInteger(v)||v< -10000||v>0)return INVALID;r.volume=v;gains(r);return 0;}
  if(slot===0x40){const v=args[0];if(!Number.isInteger(v)||Math.abs(v)>10000)return INVALID;r.pan=v;gains(r);return 0;}
  // The start time is read only by a playing secondary buffer (current).
  if(slot===0x44){const v=args[0]===0?r.format.rate:args[0];if(!Number.isInteger(v)||v<100||v>200000)return INVALID;if(r.playing&&!r.primary){r.position=current(r);r.started=context.currentTime;}r.frequency=v;if(r.source)r.source.playbackRate.value=v/r.format.rate;return 0;}
  fail(`buffer virtual${slot}`);
 }
 const services={
  coInitialize(reserved){if(!nil(reserved))return INVALID;return comCount++?1:0;},coUninitialize(){if(!comCount)fail('balanced COM initialization');comCount--;},
  coCreateInstance(clsid,outer,scope,iid,out){if(!nil(outer)||scope!==1||!guid(clsid,DEVICE_CLSID)||!guid(iid,DEVICE_IID)){put(out,null);return NO_INTERFACE;}put(out,make('device',{initialized:false}));return 0;},
  invokeNativeSoundBuffer:invoke,
  createEvent(attributes,manual,initial,name){if(!nil(attributes)||!nil(name))fail('unnamed local event');const h=Object.freeze({});events.set(h,{manual:!!manual,signaled:!!initial,closed:false});return h;},
  setEvent(h){const e=events.get(h);if(!e||e.closed)return false;e.signaled=true;return true;},resetEvent(h){const e=events.get(h);if(!e||e.closed)return false;e.signaled=false;return true;},closeHandle(h){const e=events.get(h);if(!e||e.closed)return false;e.closed=true;return true;},
  waitForMultipleObjects(count,handles,all,timeout){if(count!==handles.length)fail('matching event count');const rows=Array.from(handles,h=>{const e=events.get(h);if(!e||e.closed)fail('live owned wait events');return e;});const index=rows.findIndex(e=>e.signaled),done=all?rows.every(e=>e.signaled):index>=0;if(done){for(const e of all?rows:[rows[index]])if(!e.manual)e.signaled=false;return all?0:index;}if(timeout===0)return 0x102;fail('asynchronous host wait for unsignaled events');},
  initializeCriticalSection(h){if(critical.has(h))fail('uninitialized critical section');critical.set(h,{depth:0});},enterCriticalSection(h){const c=critical.get(h);if(!c)fail('initialized critical section');c.depth++;},leaveCriticalSection(h){const c=critical.get(h);if(!c?.depth)fail('owned critical section entry');c.depth--;},deleteCriticalSection(h){const c=critical.get(h);if(!c||c.depth)fail('unlocked initialized critical section');critical.delete(h);},
 };
 function setDestination(handle,destination){const r=own(handle);if(r.kind!=='buffer'||r.primary)fail('secondary sound buffer destination');if(!destination||typeof destination!=='object')fail('audio destination node');if(r.destination===destination)return;r.destination=destination;if(r.nodes){r.nodes.merge.disconnect();r.nodes.merge.connect(destination);}}
 return {setDestination,hostServices:services,resume:signal=>resumeSoundContext(context,signal),inspect(handle){const r=own(handle);return {kind:r.kind,refs:r.refs,playing:r.playing??false,position:r.kind==='buffer'?current(r):0,format:r.format?{...r.format}:null,raw:r.raw??null,audioBuffer:r.audio??null};},diagnostics(){return {interfaces:live.size,comInitializations:comCount};}};
}
