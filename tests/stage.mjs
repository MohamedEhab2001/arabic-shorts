import {rig} from "../styles/mixed-scene/stage.mjs";
import assert from "node:assert/strict";
const parent={id:"root",shape:"ring",rotation:[0,0,[[0,0],[2,Math.PI]]]};
const child={id:"orb",shape:"ball",parent:"root",position:[200]};
const r=rig({objects:[parent,child]});
for (const t of [1,0,2,1]) {
  r.seek(t);
  const [x,y]=r.nodes.get("orb").mesh.matrixWorld.elements.slice(12);
  assert.ok(Math.abs(Math.hypot(x,y)-200)<1e-6);
  if(t===1)assert.ok(Math.abs(y-200)<1e-6);
}
for(const objects of [[child],[parent,parent],[{...parent,size:[1,-1,1]}]])
  assert.throws(()=>rig({objects}));
