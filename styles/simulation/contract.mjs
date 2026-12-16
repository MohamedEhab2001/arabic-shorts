import {launch,range} from "./math.mjs";

export function validate(scene,duration) {
  range(duration,.01,3600);
  const s=scene.simulation;
  if(!s)throw Error("Missing simulation");
  if(s.seed!==undefined)range(s.seed,0,4294967295);
  switch(s.kind){
    case "flight": {
      if(!Array.isArray(s.cases)||s.cases.length!==2)throw Error("Two gravity cases required");
      for(const item of s.cases){
        if(typeof item.label!=="string"||!item.label.trim())throw Error("Missing case label");
        launch(s.speed,item.gravity);
      }
      range(s.rate??1,.01,10);range(s.start??0,0,duration);
      break;
    }
    case "orbit": {
      const inner=range(s.inner??1.25,1.05,2.2);
      range(s.outer??2,inner+.1,3);range(s.tilt??.35,.18,.55);range(s.turns??.2,-2,2);
      break;
    }
    case "flood": {
      range(s.gate??.3,.12,.7);
      range(s.right??.07,.01,range(s.left??1,.12,1.1)-.05);
      const start=range(s.release??1,0,duration);
      range((duration-start)*range(s.rate??1,.01,30),0,30);
      break;
    }
    default:throw Error("Unknown simulation");
  }
  let prior=0;
  for(const note of scene.notes??[]){
    range(note.start,prior,duration);
    range(note.end,note.start,duration);
    if(note.end===note.start||typeof note.title!=="string"||!note.title.trim())throw Error("Invalid note");
    prior=note.end;
  }
}
