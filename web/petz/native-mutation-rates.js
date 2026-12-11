// The numeric keys match the mutable genes in chromosome 2.
export const MUTATION_DEFAULTS=Object.freeze({
  12:10,13:10,14:10,15:10,16:10,17:10,19:10,20:10,
  eyeShade:20,heterochromia:1,
});

export function mutationRates(value){
  return Object.fromEntries(Object.entries(MUTATION_DEFAULTS).map(([key,fallback])=>{
    const rate=value?.[key];
    return [key,Number.isInteger(rate)&&rate>=0&&rate<=100?rate:fallback];
  }));
}

export function mutationRate(world,key){
  return world.nativeMutationRates?.[key]??MUTATION_DEFAULTS[key];
}
