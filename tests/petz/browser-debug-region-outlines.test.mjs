import test from 'node:test';
import assert from 'node:assert/strict';
import {regionOutlines} from '../../web/petz/browser-debug-region-outlines.js';

const rectangle=(l,t,r,b)=>({points:[[l,t],[r,t],[r,b],[l,b]],hole:false});
const area=loop=>loop.points.reduce((sum,p,i)=>{const q=loop.points[(i+1)%loop.points.length];return sum+p[0]*q[1]-q[0]*p[1];},0)/2;
function inside(points,x,y){
 let value=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const a=points[i],b=points[j];
  if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])value=!value;
 }
 return value;
}
function sameCoverage(rows,loops){
 const xs=[...new Set(rows.flatMap(r=>[r[0],r[2]]))].sort((a,b)=>a-b),ys=[...new Set(rows.flatMap(r=>[r[1],r[3]]))].sort((a,b)=>a-b);
 for(let i=1;i<xs.length;i++)for(let j=1;j<ys.length;j++){
  const x=(xs[i-1]+xs[i])/2,y=(ys[j-1]+ys[j])/2;
  const expected=rows.some(([l,t,r,b])=>x>=l&&x<r&&y>=t&&y<b);
  assert.equal(loops.reduce((sum,loop)=>sum+(inside(loop.points,x,y)?loop.hole?-1:1:0),0)>0,expected,`${x},${y}`);
 }
 for(const loop of loops){
  assert.notDeepEqual(loop.points[0],loop.points.at(-1));
  assert.equal(area(loop)<0,loop.hole);
  for(let i=0;i<loop.points.length;i++){
   const a=loop.points[i],b=loop.points[(i+1)%loop.points.length],c=loop.points[(i+2)%loop.points.length];
   assert.ok(a[0]===b[0]||a[1]===b[1]);assert.ok((b[0]-a[0])*(c[1]-b[1])!==(b[1]-a[1])*(c[0]-b[0]));
  }
 }
}

test('edge-adjacent and overlapping rectangles have one simplified exact outline',()=>{
 for(const rows of [
  [[0,0,4,4],[4,0,8,4]],
  [[0,0,8,4],[1,1,3,3],[0,0,8,4]],
  [[0,0,4,4],[2,0,8,4]],
 ])assert.deepEqual(regionOutlines(rows),[rectangle(0,0,8,4)]);
 const rows=[[0,0,4,4],[2,2,6,6]],loops=regionOutlines(rows);
 assert.deepEqual(loops,[{points:[[0,0],[4,0],[4,2],[6,2],[6,6],[2,6],[2,4],[0,4]],hole:false}]);
 sameCoverage(rows,loops);assert.equal(loops.reduce((sum,loop)=>sum+area(loop),0),28);
});

test('stepped floors and T-junctions retain their exact outer boundary without interior splits',()=>{
 for(const rows of[
  [[0,3,2,10],[2,2,4,10],[4,1,6,10]],
  [[0,0,6,2],[2,2,4,6]],
  [[0,0,2,6],[2,2,4,4],[4,0,6,6]],
 ]){
  const before=structuredClone(rows),loops=regionOutlines(rows);
  assert.equal(loops.length,1);sameCoverage(rows,loops);assert.deepEqual(rows,before);
  assert.deepEqual(regionOutlines([...rows].reverse()),loops);
 }
});

test('corner-only contact stays disconnected while frame holes retain opposite winding',()=>{
 assert.deepEqual(regionOutlines([[0,0,2,2],[2,2,4,4]]),[rectangle(0,0,2,2),rectangle(2,2,4,4)]);
 const rows=[[0,0,10,3],[0,7,10,10],[0,3,3,7],[7,3,10,7],[20,0,22,2]],loops=regionOutlines(rows);
 assert.deepEqual(loops,[rectangle(0,0,10,10),rectangle(20,0,22,2),{points:[[3,3],[3,7],[7,7],[7,3]],hole:true}]);
 sameCoverage(rows,loops);assert.equal(loops.reduce((sum,loop)=>sum+area(loop),0),88);
});

test('negative coordinates, empty rows and 4096 coincident rectangles remain bounded and deterministic',()=>{
 assert.deepEqual(regionOutlines([]),[]);
 assert.deepEqual(regionOutlines([[0,0,0,5],[3,4,2,8],[0,NaN,1,2]]),[]);
 assert.deepEqual(regionOutlines(Array.from({length:4096},()=>[-448,336,1472,1080])),[rectangle(-448,336,1472,1080)]);
 assert.equal(regionOutlines(Array.from({length:4097},()=>[0,0,1,1])),null);
});

test('pathological crossing bars request rectangle fallback before unbounded boundary allocation',()=>{
 const rows=[];
 for(let i=0;i<180;i++){rows.push([i*2,0,i*2+1,360]);rows.push([0,i*2,360,i*2+1]);}
 assert.equal(regionOutlines(rows),null);
});
