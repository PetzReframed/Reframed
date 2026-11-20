"""Pure adopted-pet selectors shared by Salon browser checks."""
ROSTER=r"""(R,C,G,name)=>{const{world:w,heap:h}=R.owners,rows=[];for(let i=0;i<w.global66aa04;i++){const b=h.bytes(w.global66aa00,i*0x430,0x430),n=b.subarray(2,258),text=String.fromCharCode(...n.subarray(0,n.indexOf(0)));if(text===name)rows.push({name:text,id:new DataView(b.buffer,b.byteOffset,b.byteLength).getUint16(0,true)});}if(rows.length!==1)throw Error('Expected exact selected adopted descriptor');return rows[0];}"""

def observer_for_pet(source,pet_id):
 assert isinstance(pet_id,int) and not isinstance(pet_id,bool) and 3000<=pet_id<=3999,pet_id
 assert '===3004' in source, 'Original adopted selector changed'
 return source.replace('===3004','==='+str(pet_id)).replace('id:3004','id:'+str(pet_id))

def selected_pet(name):
 assert name in ('Pouncer','Chip'),name
 return {'name':name,'filename':name+'.pet','extension':'.dog' if name=='Chip' else '.cat'}

def verify_identity(identity,selection,pet_id=3004):
 assert identity and identity['id']==pet_id and identity['token']>0,identity
 assert identity['module'].lower().endswith(selection['extension']),identity
 return identity
