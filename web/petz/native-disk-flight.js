// Sprite_Toss uses the shell's last mouse step for the pass count, after
// testing the release speed separately. A stationary last step gives zero.
// _ftol keeps the low dword. Invalid x87 conversions yield zero.
export const ftol=value=>!Number.isFinite(value)||value< -(2**63)||value>=2**63?0:Math.trunc(value)|0;

// RunClicksDropped 4a5720
export function diskPasses(distance){
 const steps=Math.trunc(ftol(distance-30)/25);
 return ((steps<7?steps:7)+1)|0;
}
export const diskSpeed=passes=>Math.imul(passes,2)+20;

// SetFlyingLoop 4a5890. Rolls here and in RunUpdate use rand() >> 2.
export function diskLoop(loop,rand){
 return Number(loop)&255?'UsedB':rand()%4?'UsedB':'UsedA';
}

// RunUpdate 4a5240 allows vertical drift both ways until the final pass.
export function diskDrift(drift,final,roll){
 const lower=final?0:-5;
 let fall=(roll%3+drift-1)|0;
 fall=fall<5?fall:5;
 return fall>lower?fall:lower;
}
export function diskReturnY(y,quarter,roll){
 y=(roll%(quarter*2)-quarter+y)|0;
 y=y<quarter*3?y:quarter*3;
 return y>quarter?y:quarter;
}
export function diskLandingTicks(elapsed,rand){
 return elapsed>10?(rand()%Math.trunc(elapsed/2)+Math.trunc(elapsed/4))|0:10;
}
