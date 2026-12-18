export const expressions={
 Neutral:{},Delight:{smile:1,open:.48,brow:3},Alarm:{wide:1,brow:8,open:.95,round:.8},
 Suspicion:{asym:7,slant:.21,blink:.26,skew:4},Anger:{brow:-5,slant:.45,smile:-.6,open:.22},
 Worry:{slant:-.42,wide:.45,open:.31,round:.4},Fatigue:{blink:.68,brow:-4,open:.12},
 Smirk:{skew:8,smile:.6,asym:5},Effort:{blink:.9,slant:.42,brow:-4,open:.44},
 Wonder:{wide:.65,brow:6,open:.47,round:1},Sadness:{slant:-.37,smile:-1,blink:.23},
 Laughter:{blink:1,smile:1,open:1,brow:5}}
export function expression(name,{pitch=0,gaze=0,vertical=0,...overrides}={},library=expressions){
 if(!Object.hasOwn(library,name)||![gaze,vertical,pitch].every(Number.isFinite))throw Error('expression')
 return {...library[name],pitch:Math.max(-20,Math.min(20,pitch)),gaze:Math.max(-1,Math.min(1,gaze)),vertical:Math.max(-1,Math.min(1,vertical)),...overrides}
}
