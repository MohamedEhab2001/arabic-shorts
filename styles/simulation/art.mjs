export const tau=Math.PI*2;
export function gradient(c,y,end,...colors){
  const g=c.createLinearGradient(0,y,0,end);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
export function disk(c,x,y,r,color){
  c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");disk(c,x,y,r,g);
}
export function rect(c,x,y,w,h,color,r=0){
  c.fillStyle=color;
  if(!r)c.fillRect(x,y,w,h);
  else{c.beginPath();c.roundRect(x,y,w,h,r);c.fill()}
}
export function path(c,points,col,w=0){
  c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  if(w){c.strokeStyle=col;c.lineWidth=w;c.stroke()}else{c.closePath();c.fillStyle=col;c.fill()}
}
export function text(c,str,x,y,size,color="#fff",width=940,face="Alexandria"){
  c.font="800 "+size+"px "+face;c.textAlign="center";c.textBaseline="middle";c.fillStyle=color;
  c.fillText(str,x,y,width);
}
export function canvas(w,h){
  return Object.assign(document.createElement("canvas"),{width:w,height:h});
}
