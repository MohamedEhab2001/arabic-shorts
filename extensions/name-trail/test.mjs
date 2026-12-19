import test from 'node:test';
import assert from 'node:assert/strict';
import {view} from './index.mjs';
const places=[{label:'A',region:'X',lon:32,lat:30},{label:'A',region:'Y',lon:31,lat:31}];
const data={places,shots:[{at:0,focus:0,compare:1},{at:2,focus:1},{at:4,focus:0}]};
test('first shot ready at zero, comparison does not advance count',()=>{
  const v=view(data,0);
  assert.deepEqual(v.project(32,30),[540,960]);
  assert.deepEqual(v.seen,[0]);
  const [x,y]=v.project(31,31);
  assert.ok(x<540 && y<960);
});
test('smooth camera and stable random access',()=>{
  const mid=view(data,2.29).project(31,31);
  assert.ok(mid[0]>300 && mid[0]<540);
  assert.deepEqual(view(data,3).project(31,31),[540,960]);
  assert.deepEqual(view(data,2.29).project(31,31),mid);
});
test('repeat visit does not increment',()=>assert.deepEqual(view(data,5).seen,[0,1]));
test('invalid positions and cuts fail early',()=>{
  for(const v of [{places:[{...places[0],lat:99}]},{shots:[]},{shots:[{at:0,focus:2}]},
    {shots:[{at:0,focus:0,compare:-1}]},{shots:[data.shots[0],data.shots[0]]}])
    assert.throws(()=>view({...data,...v},0));
});
