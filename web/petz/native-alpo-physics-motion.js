// Source sections within Alpo::DoPhysics4a9ac0..4ac658. The owning coordinator
// supplies the same live records and child calls; these are not tick shortcuts.
export function createNativeAlpoPhysicsMotion(c){
 const {s,rect,screen,bounds,initial,number,setNumber,copy,move,midpoint,integer,normalize,invoke,caseObstructed,caseMatches,ledges,mount,history}=c;
 const angle=()=>number(0x3bd8),speed=()=>number(0x3bd0),setAngle=x=>setNumber(0x3bd8,x),setSpeed=x=>setNumber(0x3bd0,x);
 const same=(a,b)=>a.field0===b.field0&&a.field4===b.field4&&a.field8===b.field8&&a.fieldc===b.fieldc;
 function stop(){setSpeed(0);setNumber(0x3be0,0);setNumber(0x3be8,0);}
 function reflectSides(){
  if(rect.field8>bounds.field8&&angle()>=-c.pi/2&&angle()<c.pi/2)setAngle(-(c.pi/2+angle())-c.pi/2);
  if(rect.field0<bounds.field0&&(angle()<=-c.pi/2||angle()>=c.pi/2))setAngle(-c.pi/2-angle()-c.pi/2);
 }
 //4ac027..4ac119: apply native pseudo-depth projection to the current bounds.
 function project(){const center=midpoint(c.physical.field0,c.physical.field8),screenCenter=midpoint(screen.field0,screen.field8),product=Math.imul((center-screenCenter)|0,integer(number(0x3bf0))),dx=Math.trunc(product/450)|0;
  move(rect,(center-midpoint(rect.field0,rect.field8))|0,(c.physical.fieldc-rect.fieldc)|0);
  move(rect,integer(dx*2.7),integer(number(0x3bf0)*2.7));
 }
 //4ab56a..4ac387: airborne/pseudo-depth states0 and3, including all restart exits.
 function airborne(){
  setNumber(0x3bf0,number(0x3bf0)+number(0x3bf8));if(number(0x3bf0)<0){setNumber(0x3bf0,0);setNumber(0x3bf8,-number(0x3bf8));}
  move(rect,(midpoint(c.physical.field0,c.physical.field8)-midpoint(rect.field0,rect.field8))|0,(c.physical.fieldc-rect.fieldc)|0);
  let candidate=null,ledgeBounds=null,crossing=false;
  if(s.flag3663){const extra=Math.trunc(((rect.field8-rect.field0)|0)/3)|0;for(const entry of ledges()){const r=entry.bounds;if(rect.field0>((r.field0-extra)|0)&&rect.field8<((r.field8+extra)|0)&&rect.fieldc<=r.field4){candidate=entry;ledgeBounds={...r};crossing=invoke(0x28).fieldc<=r.field4;break;}}}
  normalize();
  if(angle()>=0&&angle()<=c.pi&&rect.fieldc>=c.floor){s.flag3b9d=1;const vertical=Math.sin(angle())*speed();
   if(vertical<15&&vertical>-15&&angle()>=0&&angle()<=c.pi){
    if(caseObstructed()&&s.field3c10===0){s.field3c10=3;copy(c.physical,invoke(0x28));copy(rect,c.physical);setNumber(0x3bf0,integer(((c.physical.fieldc-c.floor)|0)*(1/2.7)));setNumber(0x3bf0,number(0x3bf0)+(Math.trunc(((c.collision.fieldc-invoke(0x28).field4)|0)/4)|0));c.perspectiveShift();return true;}
    s.field3c10=1;copy(c.physical,invoke(0x28));let chosen=0;
    for(;chosen<5;chosen++){const old=history(chosen),dx=(midpoint(c.physical.field0,c.physical.field8)-midpoint(old.field0,old.field8))|0,dy=(midpoint(c.physical.field4,c.physical.fieldc)-midpoint(old.field4,old.fieldc))|0;const distance=Math.sqrt((Math.imul(dx,dx)+Math.imul(dy,dy))|0);if(c.round(distance)>25)break;}
    if(chosen===5)chosen=4;const old=history(chosen),dx=(midpoint(c.physical.field0,c.physical.field8)-midpoint(old.field0,old.field8))|0,dy=(midpoint(c.physical.field4,c.physical.fieldc)-midpoint(old.field4,old.fieldc))|0;
    setAngle(Math.atan2(dy,dx));setSpeed((Math.abs(Math.cos(angle())*0.7)+0.05)*speed());if(speed()<2)setSpeed(2);return true;
   }
   if(!caseObstructed()){setAngle(-angle());c.bounced=true;s.flag3b9c=1;}
  }
  normalize();reflectSides();
  const x=Math.cos(angle())*speed();let y=Math.sin(angle())*speed()*0.97+c.gravity;if(c.bounced)y*=c.material*c.rebound;
  setSpeed(Math.sqrt(y*y+x*x));setAngle(Math.atan2(y,x));normalize();move(c.physical,integer(Math.cos(angle())*speed()),integer(Math.sin(angle())*speed()));
  if(s.field3c10===0&&c.physical.fieldc>=c.floor)move(c.physical,0,((c.floor-c.physical.fieldc)|0)+1);
  project();
  if(c.bounced){for(let i=4;i>0;i--)copy(history(i),history(i-1));copy(history(0),rect);}
  if(candidate&&!caseObstructed()&&crossing&&rect.fieldc>=ledgeBounds.field4){const center=midpoint(rect.field0,rect.field8);if(center>ledgeBounds.field0&&center<ledgeBounds.field8){
   setAngle(-angle());setSpeed(speed()*0.7);let bottom=ledgeBounds.fieldc;if(((bottom-ledgeBounds.field4)|0)<4)bottom=(ledgeBounds.field4+4)|0;
   const draw=c.random(),divisor=Math.trunc(((bottom-ledgeBounds.field4)|0)/4)|0;s.flag3b9c=1;s.flag3b9d=1;const landing=(bottom-((draw>>2)%divisor))|0;move(rect,0,(landing-rect.fieldc)|0);
   if(speed()<12){s.field3c10=2;copy(c.physical,rect);setNumber(0x3bf0,0);setNumber(0x3bf8,0);mount(candidate,{field0:ledgeBounds.field0,field4:ledgeBounds.field4,field8:ledgeBounds.field8,fieldc:bottom});}
  }}return false;
 }
 //4aac7a..4ab56a: floor rolling, fractional movement, and stationary remount.
 function rolling(){
  copy(rect,invoke(0x28));
  if(rect.fieldc>bounds.fieldc&&angle()>=0&&angle()<=c.pi)setAngle(-angle());
  if(rect.field8>bounds.field8&&angle()>=-c.pi/2&&angle()<c.pi/2)setAngle(-(c.pi/2+angle())-c.pi/2);
  if(rect.field4<bounds.field4&&angle()>=-c.pi&&angle()<=0)setAngle(-angle());
  if(rect.field0<bounds.field0&&(angle()<=-c.pi/2||angle()>=c.pi/2))setAngle(-c.pi/2-angle()-c.pi/2);
  normalize();
  if(rect.field4<c.floor&&angle()>=-c.pi&&angle()<=0)setAngle(-angle());
  if(rect.field4>c.floor&&angle()<-0.15&&angle()>0.15-c.pi){const displacement=Math.abs(Math.sin(angle())*speed())*(1/700),curve=Math.sin(-angle())*(13/(((rect.field4-c.floor)|0)+10)+displacement);setAngle(-c.pi/2>angle()?angle()-curve:angle()+curve);}
  normalize();let dx=Math.cos(angle())*speed(),dy=Math.sin(angle())*speed();
  setNumber(0x3be0,number(0x3be0)+(dx-integer(dx)));setNumber(0x3be8,number(0x3be8)+(dy-integer(dy)));
  if(number(0x3be0)>=1){setNumber(0x3be0,number(0x3be0)-1);dx++;}if(number(0x3be0)<=-1){setNumber(0x3be0,number(0x3be0)+1);dx--;}
  if(number(0x3be8)>=1){setNumber(0x3be8,number(0x3be8)-1);dy++;}if(number(0x3be8)<=-1){setNumber(0x3be8,number(0x3be8)+1);dy--;}
  move(rect,integer(dx),integer(dy));copy(c.physical,rect);if(speed()<1||Number.isNaN(speed()))stop();setSpeed(c.friction*speed());
  const unchanged=same(rect,initial),unmounted=![s.field3680,s.field3688,s.field3684,s.field368c].some(Boolean);
  if(unmounted&&speed()===0&&unchanged&&invoke(0x28).fieldc<c.floor){if(!caseMatches(0xd4)){let found=false;for(const entry of ledges()){if(entry.bounds.fieldc===rect.fieldc){mount(entry,entry.bounds);s.field3c10=2;found=true;break;}}if(!found)s.field3c10=0;}else s.field3c10=0;}
  if(!caseMatches(0xe4)&&speed()===0&&unchanged&&invoke(0x28).fieldc>c.floor&&caseObstructed(0xf4)){c.force=1;return true;}
  return false;
 }
 //4abc15..4abca8.
 function mounted(){move(rect,integer(Math.cos(angle())*speed()),(s.field368c-rect.fieldc)|0);setSpeed(c.friction*speed()*0.5);if(speed()<1||Number.isNaN(speed()))stop();return false;}
 // A solid scene contact uses the same live rebound/material factors as the
 // native floor bounce. Rolling has already applied friction this tick: retain
 // tangential motion instead of applying friction twice or stopping every toy.
 function contact(normal){
  const restitution=c.material*c.rebound,x=Math.cos(angle())*speed(),y=Math.sin(angle())*speed(),toward=x*normal.x+y*normal.y;
  if(toward<0){const scale=(1+restitution)*toward,vx=x-scale*normal.x,vy=y-scale*normal.y;setSpeed(Math.hypot(vx,vy));setAngle(Math.atan2(vy,vx));
   const fx=number(0x3be0),fy=number(0x3be8),fraction=fx*normal.x+fy*normal.y;
   if(fraction<0){setNumber(0x3be0,fx-(1+restitution)*fraction*normal.x);setNumber(0x3be8,fy-(1+restitution)*fraction*normal.y);}
  }
  const falling=s.field3c10===0||s.field3c10===3;
  if(falling&&normal.y!==0&&number(0x3bf8)*normal.y<0)setNumber(0x3bf8,-number(0x3bf8)*restitution);
  if(speed()<1&&(!falling||Math.abs(number(0x3bf8))<1)){
   stop();setNumber(0x3bf0,0);setNumber(0x3bf8,0);s.field3c10=1;copy(c.physical,rect);
  }else{
   copy(c.physical,rect);if(falling)c.perspectiveShift();
  }
  if(toward<0){s.flag3b9c=1;s.flag3b9d=1;}
 }
 return{rolling,airborne,mounted,project,stop,contact};
}

// AlpoSprite::Do2DPhysics 4a9420. The Playpen, desktop and showcase
// have four screen edges. Preserve the fractional travel between ticks.
export function stepNativeAlpo2D(rect,screen,drag,read,write,integer,onHit,pi=Math.PI,tau=2*Math.PI){
  const {field0:left,field4:top,field8:right,fieldc:bottom}=rect;
  let angle=read(0x3bd8),speed=read(0x3bd0);
  if(angle>pi||angle< -pi){
   angle%=tau;
   if(angle>pi)angle-=tau;
   if(angle< -pi)angle+=tau;
  }
  let vx=Math.cos(angle)*speed,vy=Math.sin(angle)*speed;
  const hit=()=>{if(speed>0)onHit();};
  if(left<screen.left&&(angle<=-pi/2||angle>=pi/2)){vx=-vx;hit();}
  if(right>screen.right&&angle>=-pi/2&&angle<pi/2){vx=-vx;hit();}
  if(top<screen.top&&angle<=0){vy=-vy;hit();}
  if(bottom>screen.bottom&&angle>=0){vy=-vy;hit();}
  angle=Math.atan2(vy,vx);speed=Math.sqrt(vx*vx+vy*vy)*drag;
  if(speed<1)speed=0;
  write(0x3bd8,angle);write(0x3bd0,speed);
  function delta(component,offset){
   let steps=integer(component),rest=component-steps+read(offset);
   if(rest>=1){steps++;rest--;}else if(rest<=-1){steps--;rest++;}
   write(offset,rest);return steps;
  }
  const dx=delta(Math.cos(angle)*speed,0x3be0),dy=delta(Math.sin(angle)*speed,0x3be8);
  if(dx||dy)return {field0:(left+dx)|0,field4:(top+dy)|0,field8:(right+dx)|0,fieldc:(bottom+dy)|0};
}
