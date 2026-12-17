import subprocess
import unittest

from tools.calibrate import choose


class Performance(unittest.TestCase):
    def test_budget(self):
        runs = [dict(tier="ultra", failed=True), dict(tier="light", p95=50),
                dict(tier="advanced", p95=67), dict(tier="cinematic", p95=500)]
        self.assertEqual(choose(runs, 80), "advanced")
        self.assertEqual(choose(runs, 500), "cinematic")
        with self.assertRaises(ValueError):
            choose(runs, 10)

    def test_tiers(self):
        subprocess.run(["node", "--input-type=module", "-e", """
        import assert from 'node:assert/strict';
        import {tiers,performanceProfile} from './sdk/performance.mjs';
        assert.equal(tiers.length,5);
        assert.throws(()=>performanceProfile('bad'));
        tiers.forEach((tier,i)=>assert.equal(performanceProfile(tier).level,i));
        """], check=True)

    def test_motion(self):
        subprocess.run(["node", "--input-type=module", "-e", """
        import assert from 'node:assert/strict';
        import {joint,follow,settle} from './sdk/performance.mjs';
        for(const sign of [-1,1])for(let i=0;i<=400;i++){
          const {pivot:[x,y],end:[u,v]}=joint([0,0],[i,i/3],92,99,sign);
          assert(Math.abs(Math.hypot(x,y)-92)<1e-6);
          assert(Math.abs(Math.hypot(x-u,y-v)-99)<1e-6);
        }
        assert.throws(()=>joint([1,2],[1,3],-2,4));
        const frame=t=>follow(Math.sin,t,.22,8)+settle(t-1);
        const track=Array.from({length:450},(_,i)=>frame(i/30));
        for(let i=449;i>=0;i--)assert.equal(track[i],frame(i/30));
        """], check=True)

    def test_encoder_policy(self):
        subprocess.run(["node", "-e", """
        const assert=require('node:assert/strict');
        const {choose}=require('./engine/encoder');
        assert.equal(choose('cpu',()=>assert.fail()).name,'libx264');
        assert.equal(choose('auto',()=>false).name,'libx264');
        assert.equal(choose('auto',()=>true).name,'h264_nvenc');
        assert.throws(()=>choose('bad'));
        assert.throws(()=>choose('nvenc',()=>false));
        """], check=True)

    def test_worker_tie(self):
        from tools.calibrate import recommend
        trials = [dict(elapsedMs=t+20, setupMs=20, workers=i)
                  for i, t in enumerate([410, 300, 211, 209], 1)]
        self.assertEqual(recommend(trials), 3)
