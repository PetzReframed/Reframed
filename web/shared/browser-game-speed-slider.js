export const BROWSER_GAME_SPEED_STEPS=Object.freeze([0,0.5,1,1.5,2,2.5,3]);

export function browserGameSpeedLabel(rate,t){
 if(rate===0)return t('menu.speed.pause');
 if(rate===1)return t('menu.speed.rateNormal');
 return t('menu.speed.rate',{rate});
}
