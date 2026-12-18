import {strict as assert} from 'node:assert';
import {draw,ramp} from './index.mjs';
assert.deepEqual([-1,0,.5,1,3].map(t=>ramp(t,0,1)),[0,0,.5,1,1]);
assert.throws(()=>ramp(1,0,0),RangeError);
function sample(mode,seconds) {
  const calls=[];
  const ctx=new Proxy({globalAlpha:1},{get:(obj,k)=>obj[k] ?? ((...a)=>calls.push([k,...a]))});
  draw(ctx,{seconds,color:'red',props:{size:500,data:{mode,lines:['عنوان','تجربة']}}});
  assert.equal(calls.filter(x=>x[0]==='save').length,calls.filter(x=>x[0]==='restore').length);
  return calls;
}
for (const mode of ['focus','heading','wipe']) {
  const before=sample(mode,.23);
  assert.notDeepEqual(before,sample(mode,1));
  assert.deepEqual(before,sample(mode,.23));
  assert.deepEqual(sample(mode,-1),[]);
}
assert.throws(()=>sample('invalid',0),RangeError);
