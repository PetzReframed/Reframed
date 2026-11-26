"""Pure adopted-pet selectors shared by Salon browser checks."""
ROSTER=r"""(R,C,G,name)=>{const{world:w,heap:h}=R.owners,rows=[];for(let i=0;i<w.global66aa04;i++){const b=h.bytes(w.global66aa00,i*0x430,0x430),n=b.subarray(2,258),text=String.fromCharCode(...n.subarray(0,n.indexOf(0)));if(text===name)rows.push({name:text,id:new DataView(b.buffer,b.byteOffset,b.byteLength).getUint16(0,true)});}if(rows.length!==1)throw Error('Expected exact selected adopted descriptor');return rows[0];}"""

def observer_for_pet(source,pet_id):
 """source aimed at the pet pet_id: the PET_ID placeholder of the salon states (paint, towel, sponge) becomes the ID,
 and carrying's cat finder (ACTOR, by name) one by that ID. pet_id is None before the check knows its pet's ID (it
 reads it from the roster once the pet is imported): then no pet matches and the state reports the scene alone."""
 assert pet_id is None or (isinstance(pet_id,int) and not isinstance(pet_id,bool) and 3000<=pet_id<=3999),pet_id
 from tests.petz.check_browser_native_carrying import ACTOR,actor_finder
 ident='null' if pet_id is None else str(pet_id)
 observed=source.replace('===PET_ID','==='+ident).replace(ACTOR,actor_finder('(s.field3694&65535)==='+ident))
 assert observed!=source and 'PET_ID' not in observed,'no pet selector to aim'
 return observed

def selected_pet(role):
 """The salon checks' pet by role: the test male cat or the test male dog (tests/petz/test-pets.js)."""
 assert role in ('maleCat','maleDog'),role
 from tests.petz.built_pets import names
 name=names()[role]
 return {'name':name,'filename':name+'.pet','extension':'.dog' if role=='maleDog' else '.cat'}

def verify_identity(identity,selection,pet_id):
 assert identity and identity['id']==pet_id and identity['token']>0,identity
 assert identity['module'].lower().endswith(selection['extension']),identity
 return identity
