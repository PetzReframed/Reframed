import struct

def paint_color(checkpoint_option,stored,key,expected):
    raw=checkpoint_option(stored,key)
    assert raw is not None and len(raw)==4,(key,raw)
    assert raw==struct.pack('<i',expected),(key,raw,expected)
    return raw

def projected_away(cell,frame,jitter):
    # Original4ebc20: centre, bottom-align with y offset, then horizontal clamps.
    l,t,r,b=frame;cl,ct,cr,cb=cell
    dx=int((cl+cr)/2)-int((l+r)/2);dy=int((ct+cb)/2)-int((t+b)/2)
    l+=dx;r+=dx;t+=dy;b+=dy
    lift=jitter[1]-b+cb;t+=lift;b+=lift;l+=jitter[0];r+=jitter[0]
    if r>cr:shift=cr-r;l+=shift;r+=shift
    if l<cl:shift=cl-l;l+=shift;r+=shift
    return [l,t,r,b]

def nearest_empty(rect,cells):
    x=int((rect[0]+rect[2])/2);y=int((rect[1]+rect[3])/2)
    distances=[((int((c['rect'][0]+c['rect'][2])/2)-x)**2+(int((c['rect'][1]+c['rect'][3])/2)-y)**2) if not c['occupied'] else float('inf') for c in cells]
    assert min(distances)!=float('inf')
    return distances.index(min(distances))

def ensured_id(record):
    old=record['before']['id'];registry=record['registry']
    if old>=100 and not any(not r['self'] and r['id']==old for r in registry):return old
    used={r['id'] for r in registry if not r['unavailable']}|set(record['reserved']);candidate=max(old,record['minimumId'])
    for _ in range(65536):
        if candidate&65535 not in used:return candidate&65535
        candidate+=1
    raise AssertionError('Exhausted IDs')

def saved_projection(rows):
    saved=[];excluded=[]
    for row in rows:
        flags=row['flags']
        eligible=row['caseToy'] and not (flags['deleted']&255) and (flags['saveable']&255) and not (flags['loadFlags']&0x200)
        if eligible:saved.append(row);continue
        # Only the original nested stock treats are expected exclusions here.
        known=(row['module'] in ['Toyz/Chicken Treat Box.toy','Toyz/Fish Treat Box.toy'] and row['kind']=='treat' and row['root']==0x351c and row['selector']==1 and row['parentModule']==row['module'] and row['parentRoot']==0x3870 and row['caseToy'] and flags['deleted']==0 and flags['saveable']==0 and not(flags['loadFlags']&0x200))
        assert known,('Unexplained HostSave exclusion',row)
        excluded.append(row)
    return saved,excluded

def instrument(s):
 rules=[("import {createNativeDownloadLoading}","import {begin as auditBegin,ensured as auditEnsured,beforeParent as auditBeforeParent,afterParent as auditAfterParent,optionRead as auditOptionRead} from '/tests/kitchen-paint-stack-observer.mjs';\nimport {createNativeDownloadLoading}"),
 ("actor.execution.field3694=savedIdentity.id;","actor.execution.field3694=savedIdentity.id;const audit=auditBegin(world,host,live,actor);"),
 ("use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);","use('ensureNativeHostLoadedAlpoId',a=>createNativeAlpoInitialization(a,world).ensureUniqueId(),actor);auditEnsured(audit,actor);"),
 ("},nested);});parent(receiver,actor);","},nested);});auditBeforeParent(audit,world,receiver,actor);parent(receiver,actor);auditAfterParent(audit,world,receiver,actor);")]
 rules.append(("const read=(name,dest,size)=>use('readNativeHostSavedOption',(owner,k,b,n,t,z)=>createNativeOptionStorage(world).read(owner,k,b,n,t,z),world.global6658d0,name,dest,size,3,0);", "const read=(name,dest,size)=>{const result=use('readNativeHostSavedOption',(owner,k,b,n,t,z)=>createNativeOptionStorage(world).read(owner,k,b,n,t,z),world.global6658d0,name,dest,size,3,0);auditOptionRead(host,name,result,heap.bytes(dest,0,size));return result;};"))
 for old,new in rules:
  assert s.count(old)==1,('Source guard mismatch',old)
  s=s.replace(old,new)
 return s

def instrument_retirement(text):
 needle=' function destroyHost(actor,host,explicitHead=null){'
 assert text.count(needle)==1,('Retirement source guard mismatch',needle)
 return "import {hostRetirement as auditHostRetirement} from '/tests/kitchen-paint-stack-observer.mjs';\n"+text.replace(needle,needle+'auditHostRetirement(world,actor,host);')
