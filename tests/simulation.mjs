import assert from "node:assert/strict";
import {launch,orbit,reservoir,ballistic,random} from "../styles/simulation/math.mjs";
import {validate} from "../styles/simulation/contract.mjs";
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8);
const a=launch(5,9.81),b=launch(5,4.905);
close(a.height*2,b.height);close(b.duration,2*a.duration);
close(a.at(a.peak),a.height);close(a.at(10),0);
assert.throws(()=>launch(1,0));
for(const e of [0,.2,.85]){
  const period=2*Math.PI*Math.sqrt(8/5);
  close(orbit(2,e,5,period)[0],2*(1-e));
  close(orbit(2,e,5,period/2)[0],-2*(1+e));
}
const sim=reservoir(),sum=v=>v.reduce((x,y)=>x+y,0);
const initial=sum(sim(0)),mid=sim(2);
for(const t of [0,.1,2,7,12,1,30]){
  const h=sim(t);
  close(sum(h),initial);assert.ok(h.every(x=>x>0));
}
assert.deepEqual(sim(2),mid);
assert.deepEqual(ballistic(0,0,3,-5,10,1),[3,0]);
assert.equal(random(100)(),random(100)());
assert.throws(()=>validate({simulation:{kind:"flood",rate:6}},10));
assert.throws(()=>validate({simulation:{kind:"orbit",inner:1.7,outer:1.3}},10));
assert.throws(()=>validate({simulation:{kind:"orbit"},notes:[{start:2,end:0}]},10));
