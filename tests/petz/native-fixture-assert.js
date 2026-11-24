// Small portable assertion adapter for the shared integration fixture.
const fail = message => { throw new Error(message || 'Integration assertion failed'); };
const same = (a,b) => {
 if(Object.is(a,b))return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 if(ArrayBuffer.isView(a)||ArrayBuffer.isView(b))return a.constructor===b.constructor&&a.length===b.length&&Array.from(a).every((v,i)=>Object.is(v,b[i]));
 if(Array.isArray(a)!==Array.isArray(b))return false;
 const ak=Object.keys(a),bk=Object.keys(b);return ak.length===bk.length&&ak.every(k=>Object.hasOwn(b,k)&&same(a[k],b[k]));
};
export const fixtureAssert={
 ok(value,message){if(!value)fail(message);},
 equal(a,b,message){if(!Object.is(a,b))fail(message||`Expected ${String(a)} === ${String(b)}`);},
 notEqual(a,b,message){if(Object.is(a,b))fail(message||'Expected different values');},
 deepEqual(a,b,message){if(!same(a,b))fail(message||'Expected deeply equal values');},
 notDeepEqual(a,b,message){if(same(a,b))fail(message||'Expected deeply different values');},
 throws(work,pattern,message){let caught;try{work();}catch(error){caught=error;}if(!caught||!pattern.test(String(caught.message)))fail(message||`Expected exception matching ${pattern}; got ${caught}`);},
};
