import {nativeRuntimeMemoryFor} from '../shared/native-runtime-memory.js';

// Floor corrections belong to the active room presentation. The native
// SurfaceMap and its cached Classic average remain unchanged.
const profiles=new WeakMap(),empty=Object.freeze([]);
const owner=map=>nativeRuntimeMemoryFor(map)?.owner(map)??null;

export function setWideRoomSurfaceHorizons(map,segments){
 const heap=nativeRuntimeMemoryFor(map),key=owner(map);
 if(!heap)throw Error('Wide room horizons require a native SurfaceMap.');
 const bytes=heap.bytes(map,0,32),data=new DataView(bytes.buffer,bytes.byteOffset,32);
 const width=data.getInt32(16,true)*data.getInt32(20,true);
 if(width<=0)throw Error('Wide room horizons require loaded native columns.');
 const rows=segments.filter(([left,right])=>left<right).map(row=>[...row]);
 rows.sort((a,b)=>a[0]-b[0]);
 for(let i=1;i<rows.length;i++)if(rows[i][0]<rows[i-1][1])throw Error('Wide room horizon bands must not overlap.');
 if(rows.length)profiles.set(key,Object.freeze(rows.map(row=>Object.freeze(row))));
 else profiles.delete(key);
}

export function clearWideRoomSurfaceHorizons(map){profiles.delete(owner(map));}
export function wideRoomSurfaceHorizonSegments(map){return profiles.get(owner(map))??empty;}
export function wideRoomSurfaceHorizonAt(map,x){
 for(const [left,right,height]of wideRoomSurfaceHorizonSegments(map))if(x>=left&&x<right)return height;
 return undefined;
}
