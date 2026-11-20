// Native room options span registry values and large .lkv files. Stage both
// in memory and publish one complete generation with a single Storage write.
// A browser refresh reads that generation, never an in-progress Host save.
export function createBrowserOptionCheckpoint({storage,namespace='petz-native.application.v1'}){
 if(typeof storage?.getItem!=='function'||typeof storage?.setItem!=='function'||typeof storage?.removeItem!=='function'||!namespace)throw TypeError('World checkpoints require Storage and a namespace.');
 const key=namespace+':world-checkpoint.v1',owns=k=>k.startsWith(namespace+':80000002:')||k.startsWith(namespace+'-files:');
 let values=new Map(),dirty=false;
 const stored=storage.getItem(key);let committed=stored;
 if(stored!==null){const record=JSON.parse(stored);if(record?.version!==1||!Array.isArray(record.entries))throw Error('Invalid world checkpoint.');for(const row of record.entries){if(!Array.isArray(row)||row.length!==2||typeof row[0]!=='string'||!owns(row[0])||(row[1]!==null&&typeof row[1]!=='string')||values.has(row[0]))throw Error('Invalid world checkpoint entry.');values.set(row[0],row[1]);}}
 function getItem(input){const name=String(input);if(!owns(name))return storage.getItem(name);if(!values.has(name))values.set(name,storage.getItem(name));return values.get(name);}
 const staged=Object.freeze({getItem,
  setItem(input,value){const name=String(input),text=String(value);if(!owns(name)){storage.setItem(name,text);return;}if(getItem(name)!==text){values.set(name,text);dirty=true;}},
  removeItem(input){const name=String(input);if(!owns(name)){storage.removeItem(name);return;}if(getItem(name)!==null){values.set(name,null);dirty=true;}},
 });
 // Read the generation visible to the game, including older keys it still inherits.
 function* entries(){
  const keys=new Set(values.keys());
  for(let i=0;i<storage.length;i++){const name=storage.key(i);if(typeof name==='string'&&owns(name))keys.add(name);}
  for(const name of keys){const raw=getItem(name);if(raw!==null)yield [name,raw];}
 }
 function commit(){if(!dirty)return false;const encoded=JSON.stringify({version:1,entries:[...values]});if(encoded===committed){dirty=false;return false;}storage.setItem(key,encoded);committed=encoded;dirty=false;return true;}
 function transaction(operation){if(typeof operation!=='function')throw TypeError('World checkpoint requires a synchronous operation.');const previous=new Map(values),wasDirty=dirty;try{const result=operation();if(result?.then)throw Error('World checkpoint operation must be synchronous.');return result;}catch(error){values=previous;dirty=wasDirty;throw error;}}
 // Confirmed native Close can await save dialogs and thread joins. Its caller
 // owns exclusive scheduling and calls commit last; failed cleanup restores the
 // staged generation while the last durable checkpoint remains untouched.
 async function transactionAsync(operation){if(typeof operation!=='function')throw TypeError('World checkpoint requires an asynchronous operation.');const previous=new Map(values),wasDirty=dirty;try{return await operation();}catch(error){values=previous;dirty=wasDirty;throw error;}}
 return Object.freeze({storage:staged,entries,commit,transaction,transactionAsync,get dirty(){return dirty;}});
}
