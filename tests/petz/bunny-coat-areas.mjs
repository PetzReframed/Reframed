// Which parent each body area of a baby bunny's coat is from (web/petz/native-bunny-coats.js NATIVE_BUNNY_COAT_AREAS),
// read from looks as tests/petz/native-pig-bunny-appearance-fixture.mjs signatureForInfo gives them:
// balls [colour, outline colour, fuzz, outline type, size, group, texture]; added balls [parent ball, x, y, z, colour,
// ..., group at 7, ..., texture at 12]; paint [ball, direction x y z, size, ..., texture at 8, colour at 9, ...].
// Shared by the Node litter test and the browser check (which serves this file to the page).
import {NATIVE_BUNNY_COAT_AREAS} from '../../web/petz/native-bunny-coats.js';

const texture=(stage,index)=>index<0?null:stage.textures[index].split('\\').at(-1);
// Where an added ball sits (a mating renumbers the added balls): its parent ball and offset.
const place=(stage,ball)=>ball<67?String(ball):stage.addBalls[ball-67].slice(0,4).join(',');
// A paint ball's direction is written to a pet file with six significant digits and made a unit vector again at the
// load, so the same patch read from a save and fresh from the breed file differs by about a millionth: two
// decimals tell patches apart and keep such a pair equal.
const direction=value=>{const rounded=Math.round(value*100)/100;return rounded===0?0:rounded;};
// An area's coat in one stage (adult or young) of a look: its balls, its added balls (found by the places of the
// breed's own order, `places`), the paint on them and, for the head, the eyelid. null when an added ball is missing.
export function bunnyAreaCoat(stage,area,places){
 const added=[];
 for(const k of area.added){const row=stage.addBalls.find(a=>a.slice(0,4).join(',')===places[k]);if(!row)return null;added.push([places[k],row[4],row[7],texture(stage,row[12])]);}
 const on=new Set([...area.balls.map(String),...area.added.map(k=>places[k])]);
 const paint=stage.paint.filter(p=>on.has(place(stage,p[0]))).map(p=>[place(stage,p[0]),direction(p[1]),direction(p[2]),direction(p[3]),p[4],texture(stage,p[8]),p[9]].join(' ')).sort();
 return JSON.stringify([area.balls.map(i=>{const b=stage.balls[i];return[i,b[0],b[1],b[5],texture(stage,b[6])];}),added,paint,area.eyelid?stage.eyelids:null]);
}
// For each area, in NATIVE_BUNNY_COAT_AREAS' order: 'dam', 'sire', 'either' (the parents do not differ there) or
// 'neither'. own, dam and sire are one stage each; the dam's added balls are in the breed's own order.
export function bunnyAreaSources(own,dam,sire){
 const places=dam.addBalls.map(a=>a.slice(0,4).join(','));
 return NATIVE_BUNNY_COAT_AREAS.map(area=>{
  const mine=bunnyAreaCoat(own,area,places),first=bunnyAreaCoat(dam,area,places),second=bunnyAreaCoat(sire,area,places);
  return mine===null||(mine!==first&&mine!==second)?'neither':first===second?'either':mine===first?'dam':'sire';
 });
}
export const bunnyAreaNames=NATIVE_BUNNY_COAT_AREAS.map(area=>area.name);
