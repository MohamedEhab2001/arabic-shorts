import subprocess
import unittest


class Dynamics(unittest.TestCase):
    def test_motion_contract(self):
        subprocess.run(["node", "--input-type=module", "-e", """
        import {World,fabric,digits} from './sdk/dynamics.mjs';
        import assert from 'node:assert/strict';
        assert.throws(()=>new World({hz:0}));
        const w=new World({floor:60});
        const sheet=fabric(w,{cols:10,rows:4,pinned:u=>u===0,position:(u,v)=>[u*90,20*v,0]});
        const a=w.point([30,10,0],0), b=w.point([30,40,0],0);
        w.exclude(sheet.mesh,a,b,8);
        for(let n=0;n<320;n++) w.step();
        assert.equal(sheet.at(0,0).x[1],0);
        assert(sheet.at(9,3).x[1]>25);
        for(const p of sheet.mesh){
          assert(p.x.every(Number.isFinite));assert(p.x[1]<=60);
          assert(Math.hypot(p.x[0]-30,Math.max(0,10-p.x[1],p.x[1]-40),p.x[2])>=8.999);
        }
        const hand=Array.from({length:5},()=>({origin:[0,0],lengths:[3,2,1]}));
        const angles=hand.map(()=>[0,0,0]);
        const base=digits(hand,angles);
        angles[3][1]=1;
        const bent=digits(hand,angles);
        for(let n=0;n<5;n++)assert.equal(JSON.stringify(bent[n])===JSON.stringify(base[n]),n!==3);
        assert.throws(()=>digits([],[]));
        """],check=True)

    def test_articulation_and_replay(self):
        subprocess.run(["node", "--input-type=module", "-e", """
        import {ActiveRig,World,separate,bakeMotion} from './sdk/dynamics.mjs';
        import assert from 'node:assert/strict';
        const w=new World({hz:90,gravity:[0,0,0]});
        const r=new ActiveRig(w);
        const foot=r.target('foot',[0,0,0],{pinned:true});
        const hip=r.target('hip',[0,-10,0],{mass:3,compliance:.005});
        const spine=r.target('spine',[0,-20,0],{mass:1,compliance:.005});
        r.connect('foot','hip',10);r.connect('hip','spine',10);
        assert.throws(()=>r.connect('bad','hip',10));
        const track=bakeMotion({frames:450,fps:30,substeps:3,warmup:20,step(t){
          if(t>1&&t<1.4)spine.force[0]+=2000;
          w.step();
        },snapshot:()=>r.pose()});
        assert.equal(track.length,450);
        assert(track[38].hip[0]>.05);
        for(const frame of track){
          assert.deepEqual(frame.foot,[0,0,0]);
          assert(Math.abs(Math.hypot(...frame.hip)-10)<.1);
        }
        assert.deepEqual(track[0].hip,[0,-10,0]);
        const free=w.point([0,0,0]);
        separate([free,foot],3);
        assert.deepEqual(foot.x,[0,0,0]);assert.equal(Math.hypot(...free.x),3);
        assert.throws(()=>bakeMotion({frames:1,fps:0,substeps:1}));
        """], check=True)
