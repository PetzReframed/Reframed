// Converted breed variants share the base module's resources. Only the changes to
// its genome instructions run, and only while initializing the selected preview.
// Mostly Flealess changes the level byte at RVA 0x1281 in Alley Cat's virtual 450.
export const adoptionVariants=[
 {command:0xef02,file:'Alley Cat.cat',label:'Mostly Flealess',behavior:{11:3}}
];

const initializing=new WeakMap();
export function withAdoptionVariant(actor,variant,initialize){
 if(!variant)return initialize();
 initializing.set(actor,variant);
 try{return initialize();}finally{initializing.delete(actor);}
}

export function adoptionBehaviorLevels(actor,file){
 const variant=initializing.get(actor);
 return variant?.file===file?variant.behavior:null;
}
