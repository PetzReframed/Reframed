export function sharedIndexedDB(){
 const stores=new Map(),holds=[];let made=false,turn=Promise.resolve(),deleteError=null;
 const order=(a,b)=>typeof a==='number'&&typeof b==='number'?a-b:String(a)<String(b)?-1:String(a)>String(b)?1:0,clone=v=>v instanceof Blob?v:structuredClone(v);
 function transaction(tab,mode){
  const queue=[];let draft=null,done=false,started=false,release;const mine=new Promise(resolve=>{release=resolve;});
  const step=()=>{if(done)return;const next=queue.shift();if(next){next();queueMicrotask(step);return;}done=true;if(mode==='readwrite')for(const [name,s]of draft)stores.set(name,s);release();tx.oncomplete?.();};
  const start=()=>{if(done){release();return;}started=true;draft=new Map([...stores].map(([name,s])=>[name,{...s,rows:new Map(s.rows)}]));queueMicrotask(step);};
  const enqueue=()=>{const before=turn;turn=before.then(()=>mine);before.then(start);};
  const ask=work=>{const request={};queue.push(()=>{request.result=work();request.onsuccess?.();});return request;};
  const tx={error:null,abort(){if(done)throw Object.assign(Error('finished'),{name:'InvalidStateError'});done=true;if(started)release();queueMicrotask(()=>tx.onabort?.());},
   objectStore(name){const s=()=>draft.get(name),keys=()=>[...s().rows.keys()].sort(order);
    return{getAll:()=>ask(()=>keys().map(k=>clone(s().rows.get(k)))),getAllKeys:()=>ask(keys),get:k=>ask(()=>clone(s().rows.get(k))),getKey:k=>ask(()=>s().rows.has(k)?k:undefined),delete:k=>{if(deleteError){const error=deleteError;deleteError=null;throw error;}return ask(()=>{s().rows.delete(k);});},
     // Auto-increment insertion into an unoccupied destination. Unique-index collisions are exercised in Chromium.
     add:value=>ask(()=>{const row=clone(value),store=s(),key=store.next++;row[store.keyPath]=key;store.rows.set(key,row);return key;}),
     put:(value,key)=>ask(()=>{const row=clone(value);let k=s().keyPath!==null?row[s().keyPath]:key;if(k===undefined&&s().autoIncrement){k=s().next++;if(s().keyPath!==null)row[s().keyPath]=k;}s().rows.set(k,row);return k;}),
     index:field=>({get:k=>ask(()=>clone([...s().rows.values()].find(row=>row[field]===k))),
      getKey:k=>ask(()=>[...s().rows].find(([,row])=>row[field]===k)?.[0])}),
     openCursor(){const request={};let list=null,at=0;const emit=()=>{queue.push(()=>{list??=keys();request.result=at<list.length?{value:clone(s().rows.get(list[at])),continue(){at++;emit();}}:null;request.onsuccess?.();});};emit();return request;}};}};
  const held=holds.findIndex(h=>h.tab===tab&&h.mode===mode&&--h.count===0);
  if(held<0)enqueue();else{const [h]=holds.splice(held,1);h.reached();h.opened.then(enqueue);}
  return tx;
 }
 const connection=tab=>({createObjectStore(name,{keyPath=null,autoIncrement=false}={}){made=true;stores.set(name,{keyPath,autoIncrement,next:1,rows:new Map()});return{createIndex(){}};},close(){},transaction:(_names,mode)=>transaction(tab,mode)});
 return{failNextDelete(error){deleteError=error;},rows:name=>[...(stores.get(name)?.rows.values()??[])],put:(name,row)=>{stores.get(name).rows.set(row[stores.get(name).keyPath],row);},
  hold(tab,mode,count=1){const h={tab,mode,count};h.at=new Promise(resolve=>{h.reached=resolve;});h.opened=new Promise(resolve=>{h.open=resolve;});holds.push(h);return h;},
  indexedDB:tab=>({open(_name,version=1){const request={};queueMicrotask(()=>{request.result=connection(tab);if(!made)request.onupgradeneeded?.({oldVersion:0,newVersion:version});request.onsuccess?.();});return request;}})};
}
