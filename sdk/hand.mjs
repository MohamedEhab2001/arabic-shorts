import {digits} from './dynamics.mjs';
import {poseLibrary} from './poses.mjs';

// Normalized curls, thumb first. Artists supply the local axes, lengths,
// rest/closed rotations and any landmark corrections for their own drawings.
export const fingerNames=['thumb','index','middle','ring','little'];
const values={
  rest:[.25,.12,.17,.22,.32], fist:[.86,1,1,1,1], point:[.7,0,.95,.98,1],
  pinch:[.55,.35,.74,.85,.93], key:[.65,.53,.83,.9,.99], carry:[.2,.28,.32,.37,.43]
};
export const handPose=poseLibrary(Object.fromEntries(Object.entries(values).map(
  ([name,v])=>[name,Object.fromEntries(fingerNames.map((k,i)=>[k,v[i]]))]
)));

export function shapeHand(spec,controls,correctives=[]) {
  const angles=spec.map(({origin,rest,closed,lengths},i)=>{
    const curl=controls[fingerNames[i]];
    if (origin.length!==2 || !origin.every(Number.isFinite) ||
        !Number.isFinite(curl) || curl<0 || curl>1 ||
        rest.length!==lengths.length || closed.length!==lengths.length)
      throw Error('Invalid hand binding');
    return rest.map((a,j)=>a+(closed[j]-a)*curl);
  });
  const chains=digits(spec,angles);
  // Offset skin landmarks, never stretch the underlying bones.
  const skin=structuredClone(chains);
  for (const {digit,joint,delta,weight} of correctives) {
    if (!skin[digit]?.[joint] || delta.length!==2 || ![...delta,weight].every(Number.isFinite))
      throw Error('Invalid correction');
    skin[digit][joint]=skin[digit][joint].map((n,i)=>n+delta[i]*weight);
  }
  return {chains,skin};
}

// A renderer owns the contours and can mask any subset behind its prop.
export function drawGrip({back,object,front}) {
  back();
  object?.();
  front();
}
