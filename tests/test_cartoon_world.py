import json
from pathlib import Path
import subprocess
import unittest

from tools import product


class CartoonWorld(unittest.TestCase):
    def test_clean_export(self):
        base = Path("styles/cartoon-world-3d")
        exported = set(product.files())
        for f in base.iterdir():
            if f.is_file():
                self.assertIn(str(f), exported)
        self.assertEqual(json.loads((base / "style.json").read_text())["api"], 1)

    def test_wrist_follows_prop_during_turn(self):
        subprocess.run(["node", "--input-type=module", "-e", """
          import assert from 'node:assert/strict'
          import * as THREE from 'three'
          import {grasp} from './styles/cartoon-world-3d/renderer.mjs'
          import {spoon} from './styles/cartoon-world-3d/props.mjs'
          const camera=new THREE.PerspectiveCamera(38,9/16,10,8000)
          const prop=spoon()
          for (let i=0;i<120;i++) {
            camera.position.set(120*Math.sin(i/24),42,2750+i)
            camera.lookAt(0,0,0)
            camera.updateMatrixWorld()
            prop.rotation.set(.05,Math.PI*i/119,-.35,'ZYX')
            prop.scale.setScalar(.67)
            const wrist=[632+18*Math.sin(i/23),1130-i]
            grasp(prop,camera,...wrist)
            const point=prop.localToWorld(new THREE.Vector3(0,-420,-9)).project(camera)
            assert.ok(Math.hypot((1+point.x)*540-wrist[0],(1-point.y)*960-wrist[1]) < .001)
          }
        """], check=True)
