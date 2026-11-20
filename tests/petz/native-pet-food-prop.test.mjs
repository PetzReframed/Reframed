import test from 'node:test';
import assert from 'node:assert/strict';
import {createNativePetFoodProp} from '../../web/petz/native-pet-food-prop.js';

// Pet +834 FindAFoodProp (5718d0): area search for adjective 12 == 100, then the
// Case (only when +350 says it is on this shelf), then 12 >= 50 in the area and the Case.
function fixture({found={},shelf=1,refused=new Set()}={}){
 const calls=[],caseSprite={tag:'case',field130:{field4:0}},head={};head.field4=head;head.field8=head;
 const world={global66ab54:caseSprite,resolveReferenceLinkHead:()=>head,
  invokeNativePetFoodPropVirtual:(actor,table,slot,...args)=>{
   if(slot===0x380){const [,recursive,parent,adjective,op,value,end]=args;const key=`${parent===caseSprite?'case':'area'}:${op}:${value}`;calls.push(['find',key]);assert.deepEqual([recursive,adjective,end],[0,12,-1]);return found[key]??null;}
   if(slot===0x350){calls.push(['shelf']);return shelf;}
   if(slot===0x35c){calls.push(['refuse',args[0]?.tag??args[0]]);return refused.has(args[0])?1:0;}
   throw Error(`slot ${slot}`);
  }};
 const pet={execution:{field0:{address:0x5b7e28}}};
 return{find:()=>createNativePetFoodProp(world).invoke(pet,pet.execution.field0,0x834),calls,head};
}
const food=tag=>({tag});

test('FindAFoodProp returns the first area candidate with adjective 12 == 100',()=>{
 const best=food('best'),f=fixture({found:{'area:0:100':best}});
 assert.equal(f.find(),best);assert.deepEqual(f.calls,[['find','area:0:100']]);
});

test('FindAFoodProp gives up when the Case is not on this shelf',()=>{
 const f=fixture({shelf:0,found:{'area:1:50':food('half')}});
 assert.equal(f.find(),null);assert.deepEqual(f.calls,[['find','area:0:100'],['shelf']]);
});

test('FindAFoodProp takes an unrefused Case prop, otherwise tries 12 >= 50 in the area, then the Case',()=>{
 const cased=food('cased'),f=fixture({found:{'case:0:100':cased}});
 assert.equal(f.find(),cased);assert.deepEqual(f.calls,[['find','area:0:100'],['shelf'],['find','case:0:100'],['refuse','cased']]);
 assert.equal(f.head.field4,f.head,'the Case temporary is unlinked');
 const refused=food('refused'),half=food('half'),g=fixture({found:{'case:0:100':refused,'area:1:50':half},refused:new Set([refused])});
 assert.equal(g.find(),half);assert.deepEqual(g.calls,[['find','area:0:100'],['shelf'],['find','case:0:100'],['refuse','refused'],['find','area:1:50']]);
 const last=food('last'),h=fixture({found:{'case:1:50':last}});
 assert.equal(h.find(),last);assert.deepEqual(h.calls.slice(-2),[['find','case:1:50'],['refuse','last']]);
 const no=fixture({found:{'case:1:50':last},refused:new Set([last])});assert.equal(no.find(),null,'a refused last Case candidate returns null');
});
