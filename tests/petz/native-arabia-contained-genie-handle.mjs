// Read-only original Genie 10001820 / MoveFrameRect435b30 mapping.
export function readHandle(actor,frames){const s=actor.execution,film=s.field3c24,handle=frames.find(film,'HandleLoc'),from=(film.field112<<16)>>16;
 const a=frames.rectangle(film,{},from),b=frames.rectangle(film,{},handle),rect={field0:s.field140,field4:s.field144,field8:s.field148,fieldc:s.field14c};
 rect.field0=(rect.field0+b.field0-a.field0)|0;rect.field4=(rect.field4+b.field4-a.field4)|0;rect.field8=(rect.field0-b.field0+b.field8)|0;rect.fieldc=(rect.field4-b.field4+b.fieldc)|0;
 const array=r=>[r.field0,r.field4,r.field8,r.fieldc];return{index:handle,current:from,currentFrame:array(a),handleFrame:array(b),rect:array(rect)};}
