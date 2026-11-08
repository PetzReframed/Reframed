export function visibleWet(row){
 const m=row.media,w=row.weather,f=m.weather;if(f[0]+f[1]!==1||m.night!==1)return false;
 if(m.props.some((p,i)=>p.visible!==Boolean(f[1-i])||p.day!==false))return false;
 const target=row.inventory.fixtures[f[1]?0:1],group=f[1]?'SnowN':'RainN',s=w.screen,r=target.rect;
 if(!(r[0]<s[2]&&r[2]>s[0]&&r[1]<s[3]&&r[3]>s[1]))return false;
 return w.draws.some(d=>d.token===target.token&&d.group===group&&d.tick>=row.inventory.tick-5&&Math.max(d.clip[0],d.bounds[0],s[0])<Math.min(d.clip[2],d.bounds[2],s[2])&&Math.max(d.clip[1],d.bounds[1],s[1])<Math.min(d.clip[3],d.bounds[3],s[3]));
}
export function captureCommitted(G,readRow,readStored){
 if(!G.__salonRefreshArmed)return;
 try{
  const row=readRow();if(!row||row.weather.weatherEnabled!==1||row.media.mode!==3||!visibleWet(row))return;
  const stored=readStored();G.__salonRefreshCommitted={row:structuredClone(row),stored};
 }catch(error){G.__salonRefreshError=String(error?.stack??error);}
}
