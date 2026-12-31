import {decodeLnzText,encodeLnzText} from '../../web/petz/editor/lnz-text.js';
import {inspectLnzFields} from '../../web/petz/editor/lnz-fields.js';
import {appearanceSchema,checkAppearance,editAppearance} from './editor-pet-appearance.js';

// Breed templates still contain the alternatives chosen when a new pet is born.
// Only append common rows. Editing or deleting a row by a saved pet's index
// could change a different branch and renumber the rest of its attachments.
const sections={textures:'Texture List',addBalls:'Add Ball',moves:'Move',projections:'Project Ball',paint:'Paint Ballz'};
function additions(key,required,description){
 const table=appearanceSchema.properties[key],properties={...table.items.properties};
 delete properties.index;delete properties.remove;
 if(key==='addBalls')delete properties.ball;
 return {...table,description:description??table.description,items:{...table.items,properties,required}};
}
export const breedAppearanceSchema={
 type:'object',required:['resource'],additionalProperties:false,minProperties:2,
 description:'For a cat or dog, choose one resource from inspect_asset.appearances. Append common rows to all its variations. Only use operations listed in append. When total is null, reference base balls only. When textureCount is null, omit texture or use -1.',
 properties:{
  resource:{type:'string'},
  textures:additions('textures',['assetId'],'Append a staged BMP to the texture list. Its new index starts at textureCount. Use mode 0, 1 (opaque only), or 10 to 149.'),
  addBalls:additions('addBalls',['parent','size','color'],'Attach to an earlier ball. New IDs start at total. Offsets default to zero.'),
  moves:additions('moves',['ball']),
  projections:additions('projections',['anchor','target','percent']),
  paint:additions('paint',['ball','size','color'])
 }
};
export function checkBreedAppearance(options){
 checkAppearance(options,breedAppearanceSchema);
 if(Object.keys(options).length===1)throw Error('Choose an appearance table to extend.');
}

const base='Ballz Info';
const names=new Map([base,...Object.values(sections)].map(name=>[name.toLowerCase(),name]));
// Keep insertion positions on the original text, before the blank line that
// terminates a table and outside any final branch without a closing ##.
function layout(text){
 const tables=new Map();
 let current=null;
 for(const line of text.matchAll(/[^\r\n]*(?:\r\n|\r|\n|$)/g)){
  const raw=line[0].replace(/[\r\n]+$/,'');
  if(!raw.trim()){current=null;continue;}
  const body=raw.split(/;|\/\//,1)[0].trim();
  if(!body)continue;
  if(body.startsWith('[')){
   const name=names.get(/^\[([^\]]+)\]/.exec(body)?.[1].trim().toLowerCase());
   current=null;
   if(!name)continue;
   if(tables.has(name)){tables.get(name).duplicate=true;continue;}
   current={rows:[]};tables.set(name,current);
  }else if(!current)continue;
  else if(body.startsWith('#')){
   current.variable=true;
   current.open=body!=='##';
  }else current.rows.push(body);
  if(!current.open)current.end=line.index+raw.length;
 }
 return tables;
}
const stable=table=>table&&!table.variable&&!table.duplicate;
function describe(tables,resource){
 const body=tables.get(base),balls=tables.get(sections.addBalls),textures=tables.get(sections.textures);
 if(!stable(body)||!body.rows.length)return null;
 const baseCount=body.rows.length;
 const total=stable(balls)?baseCount+balls.rows.length:null;
 const textureCount=stable(textures)?textures.rows.length:null;
 const append=Object.keys(sections).filter(key=>{
  const table=tables.get(sections[key]);
  if(!table||table.duplicate)return false;
  if(key==='textures')return textureCount!==null&&textureCount<256;
  if(key==='addBalls')return total!==null&&total<512;
  return table.rows.length<512;
 });
 return {resource,baseCount,total,textureCount,append};
}
export function inspectBreedAppearance(text,resource){
 return describe(layout(text),resource);
}

export function editBreedAppearance(bytes,options,textures){
 let text=decodeLnzText(bytes);
 const tables=layout(text),info=describe(tables,options.resource);
 const keys=Object.keys(sections).filter(key=>options[key]);
 for(const key of keys){
  if(!info?.append.includes(key))throw Error('Cannot append '+key+' in this resource. Check inspect_asset.appearances.');
  if(tables.get(sections[key]).rows.length+options[key].length>512)throw Error('Appearance exceeds the table limit across variations.');
 }
 // Give the saved-pet editor just the tables whose IDs are independent of
 // the variation seed. It builds and validates the new records together.
 const common=[];
 for(const name of [base,sections.addBalls,sections.textures]){
  const table=tables.get(name);
  if(stable(table))common.push('['+name+']',...table.rows);
 }
 const before=encodeLnzText(common.join('\n')),fields=inspectLnzFields(before);
 const after=inspectLnzFields(editAppearance(before,fields,options,new Map(),textures));
 const newline=text.match(/\r\n|\r|\n/)?.[0]??'\n';
 const edits=keys.map(key=>{
  const name=sections[key],table=tables.get(name),section=name.toLowerCase();
  const start=fields.sections.get(section)?.length??0;
  const rows=after.sections.get(section).slice(start).map(row=>row.sourceText);
  return {at:table.end,insert:newline+rows.join(newline)};
 });
 for(const {at,insert} of edits.sort((a,b)=>b.at-a.at))text=text.slice(0,at)+insert+text.slice(at);
 return encodeLnzText(text);
}
