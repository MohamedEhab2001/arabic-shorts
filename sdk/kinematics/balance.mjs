// Quasi-static frontal-plane balance. Offsets in actor units, load relative to body mass.
export function balance(m,ratio,offset,{stance=m.hip+3,margin=4}={}){
 if(![ratio,offset,stance,margin].every(Number.isFinite)||ratio<0||stance<=margin||margin<0)throw Error('load')
 const com=ratio*offset/(1+ratio)
 const shift=Math.max(-stance*.64,Math.min(stance*.64,-com))
 const residual=shift+com
 if(Math.abs(residual)>stance-margin)throw Error('outside support')
 return {shift,drop:(m.thigh+m.shin)*(.024+.16*ratio/(.45+ratio)),lean:-ratio*30/(.6+ratio),residual,stance}
}
