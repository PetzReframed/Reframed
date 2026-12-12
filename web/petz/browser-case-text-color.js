const hexColor=value=>typeof value==='string'&&/^#[0-9a-f]{6}$/i.test(value)?value.toUpperCase():null;

export function caseTextRgb(value){
 const hex=hexColor(value);
 return hex?[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)):null;
}

export function createCaseTextColorSetting(storage,apply,background=false){
 const key=background?'petz.case.buttonBackgroundColor':'petz.case.buttonTextColor';
 let value=null;
 try{value=hexColor(storage?.getItem(key));}catch{}
 return {
  get value(){return value;},
  async set(next){
   const color=hexColor(next);
   if(next!==null&&color===null)throw TypeError('Expected a six-digit Case text color.');
   const store=choice=>{if(choice===null)storage?.removeItem(key);else storage?.setItem(key,choice);};
   store(color);
   try{await apply(color);}catch(error){store(value);throw error;}
   value=color;
  },
 };
}

export function rgbToHsv([red,green,blue],previousHue=0){
 const max=Math.max(red,green,blue),min=Math.min(red,green,blue),delta=max-min;
 let h=previousHue;
 if(delta){
  const sector=max===red?(green-blue)/delta:max===green?2+(blue-red)/delta:4+(red-green)/delta;
  h=(sector*60+360)%360;
 }
 return {h,s:max?delta/max:0,v:max/255};
}

export function hsvToRgb({h,s,v}){
 const channel=n=>{
  const k=(n+h/60)%6;
  return Math.round(255*v*(1-s*Math.max(0,Math.min(k,4-k,1))));
 };
 return [channel(5),channel(3),channel(1)];
}
