import {isNativeLedgeReferenceTable,NATIVE_ADOPTION_REFERENCE_TABLE,NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE,NATIVE_CASE_REFERENCE_TABLE,createNativeReferenceLink,NATIVE_REFERENCE_LINK_BASE_VTABLE,NATIVE_REFERENCE_LINK_VTABLE,
 NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,NATIVE_SPRITE_REFERENCE_LINK_VTABLE,
 NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,
 NATIVE_TEXTURE_CACHE_LINK_VTABLE,NATIVE_UTILITY_REFERENCE_LINK_VTABLE,isNativeModuleReleasingReferenceTable,isNativeModuleDetachingReferenceTable} from './native-reference-link.js';

export const NATIVE_REFERENCE_HEAD_VTABLE=Object.freeze({address:0x5a76d0});
const releasing=new Set([NATIVE_ADOPTION_REFERENCE_TABLE,NATIVE_WORLD_CONTROLLER_REFERENCE_TABLE,NATIVE_CASE_REFERENCE_TABLE,NATIVE_REFERENCE_LINK_VTABLE,NATIVE_CHARACTER_REFERENCE_LINK_VTABLE,
 NATIVE_SPRITE_REFERENCE_LINK_VTABLE,NATIVE_GLOBAL_PET_OWNER_LINK_VTABLE,
 NATIVE_TEXTURE_REFERENCE_LINK_VTABLE,NATIVE_TEXTURE_CACHE_LINK_VTABLE,NATIVE_UTILITY_REFERENCE_LINK_VTABLE]);

// Reference head4058d0..40593e, EH594818/5d7c00. Reload head+4 after each
// virtual unlink; a native exception destroys only the head's base link.
// Neither the head's allocation nor its referenced clients are freed here.
export function createNativeReferenceHeadDestruction(world){
 const links=createNativeReferenceLink(world);
 function retire(head){
  head.field0=NATIVE_REFERENCE_HEAD_VTABLE;
   let reference=head.field4;
   while(reference!==head){
    const table=reference.field0;
    if(isNativeLedgeReferenceTable(table,reference)||releasing.has(table)||isNativeModuleReleasingReferenceTable(table)||table?.address===0x5aa4ac||table?.address===0x5b5fec||table?.address===0x5b9c78||table?.address===0x5aa8d0)links.unlink(reference); //5b5fec (Oberon), 5b9c78 (Pet Dirt target), and 5aa8d0 (ScriptSprite) slot0 is the same406470
    else if(table===NATIVE_REFERENCE_LINK_BASE_VTABLE||isNativeModuleDetachingReferenceTable(table))links.detach(reference);
    else{
     if(typeof world.unlinkReferenceLink!=='function')throw Error(`Native reference head destruction requires unknown virtual unlink (${table?.module?.container??'EXE'}:${Number.isInteger(table?.rva)?table.rva.toString(16):Number.isInteger(table?.address)?table.address.toString(16):'unknown'}, reference kind ${reference.nativeKind??reference.kind??'unknown'}).`);
     const result=world.unlinkReferenceLink(reference,table);
     if(result?.then)throw Error('Native reference head destruction requires synchronous virtual unlink.');
    }
    reference=head.field4;
   }
 }
 function destroy(head){
  try{retire(head);}catch(error){if(Number.isInteger(error?.nativeCode))links.destroy(head,0);throw error;}
  links.destroy(head,0);
 }
 return{destroy,retire};
}
