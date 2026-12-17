import {solve} from './grip.mjs';
import {digits} from './dynamics.mjs';
import {poseLibrary} from './poses.mjs';

// Normalized curls, thumb first. Artists supply the local axes, lengths,
// rest/closed rotations and any landmark corrections for their own drawings.
export const fingerNames=['thumb','index','middle','ring','little'];
const values={
  rest:[.25,.12,.17,.22,.32], fist:[.86,1,1,1,1], point:[.7,0,.95,.98,1],
  pinch:[.55,.35,.74,.85,.93], key:[.65,.53,.83,.9,.99], carry:[.2,.28,.32,.37,.43],
  open:[0,0,0,0,0], salute:[.66,.01,.01,.01,.01], stop:[.09,.02,.06,.08,.12],
  wave:[.15,.07,.22,.35,.54], relax:[.33,.31,.38,.47,.56], walk:[.41,.48,.55,.6,.66],
  thumbUp:[0,1,1,1,1], two:[.81,0,0,1,1], three:[.83,0,0,0,1],
  four:[1,0,0,0,0], call:[0,1,1,1,0], horns:[.83,0,1,1,0],
  hook:[.71,.65,1,1,1], beckon:[.61,.81,.39,.36,.35], tap:[.48,.09,.77,.8,.85],
  latch:[.7,.57,.61,.78,.84], insert:[.34,.18,.2,.23,.29], card:[.58,.38,.7,.78,.85],
  pen:[.76,.63,.58,.84,.92], handle:[.81,.74,.81,.87,.91], sphere:[.42,.44,.48,.55,.62],
  cup:[.37,.52,.56,.6,.68], support:[.36,.24,.31,.4,.5], release:[.16,.23,.16,.13,.1]
};
export const handPoseNames=Object.freeze(Object.keys(values));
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

// Keep the distal pad aligned with the supplied surface tangent. Report a
// reach miss rather than stretching a digit to meet an impossible target.
export function contactFinger({origin,lengths},target,angle,side=1) {
  if (lengths.length!==3 || !lengths.every(x=>Number.isFinite(x)&&x>0) ||
      !Number.isFinite(angle) || Math.abs(side)!==1 || target.length!==2)
    throw Error('Invalid contact');
  const [a,b,c]=lengths;
  const pad=[c*Math.cos(angle),c*Math.sin(angle)];
  const wrist=target.map((v,i)=>v-pad[i]);
  const {joint,end,miss}=solve(origin,wrist,a,b,side);
  return {points:[origin.slice(),joint,end,end.map((v,i)=>v+pad[i])],miss};
}
