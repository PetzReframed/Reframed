import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';
import {createNativeHeapRecordViews} from './native-actor-storage.js';

// MG_PrarieDog591100/591150 and592010..59236c. Board values are
// computer=0, player=1, empty=2. Keep native first-match priority and the
// winner field left by unsuccessful speculative moves.
export function createNativePrairieDogRules(world){
 const fail=n=>{throw Error('Native Prairie Dog rules require '+n+'.');};
 function storage(actor){const heap=nativeRuntimeMemoryFor(actor);if(!heap)fail('shared actor storage');const v=createNativeHeapRecordViews(heap,actor);return{heap,board:v.record(0x431c,36),weights:v.record(0x4340,36)};}
 const get=(r,i)=>r['field'+(i*4).toString(16)],set=(r,i,n)=>{r['field'+(i*4).toString(16)]=n;};
 function first(actor,board){const value=get(board,0);if(value===2)return false;if((value===get(board,1)&&value===get(board,2))||(value===get(board,3)&&value===get(board,6))||(value===get(board,4)&&value===get(board,8))){actor.execution.field4318=value===0?0:1;return true;}return false;}
 function second(actor,board){const value=get(board,2);if(value===2)return false;if((value===get(board,4)&&value===get(board,6))||(value===get(board,5)&&value===get(board,8))){actor.execution.field4318=value===0?0:1;return true;}return false;}
 function winner(actor,board=storage(actor).board){if(first(actor,board)||second(actor,board))return true;for(const [a,b,c]of[[1,4,7],[3,4,5],[6,7,8]]){const value=get(board,a);if(value!==2&&value===get(board,b)&&value===get(board,c)){actor.execution.field4318=value===0?0:1;return true;}}return false;}
 function probe(actor,player){const {heap,board}=storage(actor),bytes=world.getNativePrairieDogRulesStackBytes?.(actor,8);if(!(bytes instanceof Uint8Array)||bytes.length!==8)fail('8 automatic bytes');const raw=heap.registerStackStorage(bytes),v=createNativeHeapRecordViews(heap,raw);v.pointers.add(4);const locals=v.record(0,8);locals.field0=0;locals.field4=board;
  try{for(let row=0;row<3;row++){for(let col=0;col<3;col++){const index=row*3+col;if(get(board,index)!==2)continue;set(board,index,player);if(winner(actor,board)&&actor.execution.field4318===player){if(player===1){set(board,index,0);actor.execution.field4478=index;actor.execution.field3c6c=12;}else{actor.execution.field3c6c=12;actor.execution.field4478=index;}heap.releaseStackStorage(raw);return true;}set(board,index,2);}locals.field0=row+1;locals.field4=heap.bytes(actor,0x431c+(row+1)*12,4);}heap.releaseStackStorage(raw);return false;
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 function initializeWeights(actor){const {weights}=storage(actor);for(let i=0;i<9;i++)set(weights,i,1);for(const i of[0,8,6,2])set(weights,i,2);set(weights,4,5);}
 function excludeOccupied(actor){const {board,weights}=storage(actor);for(let i=0;i<9;i++)if(get(board,i)!==2)set(weights,i,-1);}
 function chooseWeighted(actor){const {heap,board,weights}=storage(actor),bytes=world.getNativePrairieDogRulesStackBytes?.(actor,4);if(!(bytes instanceof Uint8Array)||bytes.length!==4)fail('4 automatic bytes');const raw=heap.registerStackStorage(bytes);heap.writePointer(raw,0,actor);
  try{let best=0,index=-1;for(let i=0;i<9;i++){const value=get(weights,i);if(value>best){best=value;index=i;}}if(index<0){for(let i=0;i<9;i++)if(get(board,i)===2){index=i;break;}}if(index>=0){set(board,index,0);actor.execution.field4478=index;actor.execution.field3c6c=12;}heap.releaseStackStorage(raw);
  }catch(error){if(Number.isInteger(error?.nativeCode))heap.releaseStackStorage(raw);throw error;}
 }
 return{first,second,winner,winningMove:actor=>probe(actor,0),blockingMove:actor=>probe(actor,1),initializeWeights,excludeOccupied,chooseWeighted};
}
