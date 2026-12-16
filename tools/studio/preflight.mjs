import {readFileSync} from "node:fs";
import {rig} from "../../styles/mixed-scene/stage.mjs";
import {simulation} from "../../sdk/physics.mjs";

const scenes = JSON.parse(readFileSync(0,"utf8"));
for(const {scene,seconds} of scenes){
  try {
    if(scene.mode==="simulation"){
      const {validate}=await import("../../styles/simulation/contract.mjs");
      validate(scene,seconds);
    }
    if(scene.mode==="stage"){
      const model=rig(scene.stage);
      // Test the planned camera and all poses at preview cadence, including the final pose.
      for(let i=0;i<=Math.ceil(seconds*30);i++)model.seek(Math.min(seconds,i/30));
    }
    if(scene.mode==="physics")simulation(scene.physics,seconds)(seconds);
  }catch(error){
    console.error(scene.id+": "+error.message);
    process.exitCode=1;
    break;
  }
}
