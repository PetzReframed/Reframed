import assert from 'node:assert/strict';import{readFileSync}from'node:fs';
const raw=readFileSync(new URL('./native-host-save-id-collision-reload-state.js',import.meta.url),'utf8'),anchor="await import('/petz/native-family-room-toy-construction.js')";assert.equal(raw.split(anchor).length,2);
const tables=new Map(),probe=eval('('+raw.replace(anchor,'({nativeFamilyRoomToyKind:t=>tables.get(t)??null})')+')');
const text=s=>new TextEncoder().encode(s+'\0');let serial=1;const token=x=>x.token??=serial++;
function actor(kind,module,selector){const table={module:{container:module}},host={field9:text(''),field114:0,field110:[]},s={field0:table,field3694:serial++,field399c:selector,field140:1,field144:2,field148:11,field14c:22,field3b64:null,field3b58:{fieldc:null},field3430:host,flag366a:1,field39a8:0,flag1c8:0};tables.set(table,kind);for(let i=0;i<37;i++)s['field'+(0x3ac4+i*4).toString(16)]=i;
for(const k of ['field3c68','field3c6c','field3c70','field3c74','field3c7c'])Object.defineProperty(s,k,{configurable:true,get(){throw Error('noncanonical tail read '+k)}});return{execution:s,name:text(kind)};}
const stock=actor('bowl','Toyz/Food Bowl.toy',0),forged=actor(null,'Toyz/Paint Can.toy',0),a={field9:text('Family Room'),field32a:text('Family Room'),field114:2,field110:[stock,forged]};for(const x of a.field110)x.execution.field3b64=x.execution.field3b58.fieldc=a;
const heap={token,bytes:(x,o,n)=>{assert.equal(o,0x3696);assert.equal(n,256);return x.name},readPointer:(x,o)=>x[o/4]};const world={global66a820:a,global66a810:{actors:[stock,forged],actorCount:2}};
// A forged Paint path cannot grant access to class-specific fields.
const r=await probe({owners:{world,heap},snapshot:()=>({tick:1})});assert.equal(r.hosts['Family Room'].length,2);for(const x of r.hosts['Family Room']){assert.equal(x.color,null);assert.equal(x.mouth,null);assert.equal(x.properties.length,37);assert.deepEqual(x.rect,[1,2,11,22])}
console.log('Actual full observer: ordinary stock and copied-path tail rejection PASS');
