// The first pass keeps the exact color of the regular browser renderer.
// A second draw records device depth, including cutouts in the performer art.
export function focusPass(T,renderer,width,height){
 const color=new T.FramebufferTexture(width,height)
 color.minFilter=color.magFilter=T.LinearFilter
 const depth=new T.WebGLRenderTarget(width,height)
 depth.depthTexture=new T.DepthTexture(width,height)
 const uniforms={
   picture:{value:color},zMap:{value:depth.depthTexture},near:{value:0},far:{value:0},
   focus:{value:0},scale:{value:0},pixel:{value:new T.Vector2(1/width,1/height)}
 }
 const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
   fragmentShader:`
    varying vec2 v;
    uniform sampler2D picture,zMap;
    uniform vec2 pixel;
    uniform float near,far,focus,scale;
    float rangeAt(vec2 p){
     return near*far/(far-texture2D(zMap,p).r*(far-near));
    }
    void main(){
     float z=rangeAt(v);
     float r=min(13.,scale*abs(1.-focus/z));
     vec3 center=texture2D(picture,v).rgb;
     if(r<.46){gl_FragColor=vec4(center,1.);return;}
     vec3 sum=center;
     float w=1.;
     vec2 d=vec2(1.,0.);
     for(int i=0;i<48;i++){
       d=mat2(-.73737,.67549,-.67549,-.73737)*d;
       vec2 p=v+pixel*r*d*sqrt((float(i)+.5)/48.);
       float s=rangeAt(p);
       float take=step(z*.95,s);
       sum+=texture2D(picture,p).rgb*take;w+=take;
     }
     gl_FragColor=vec4(sum/w,1.);
    }`
 })
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),mat)
 mesh.frustumCulled=false
 const scene=new T.Scene(),camera=new T.Camera()
 scene.add(mesh)
 return {
  run(input,cam,optics){
   const {distance,aperture,gate,mm}=optics
   if(![distance,aperture,gate,mm].every(n=>n>0&&Number.isFinite(n))||distance*1000<=mm)
     throw RangeError('Invalid depth of field')
   renderer.copyFramebufferToTexture(new T.Vector2(0,0),color)
   renderer.setRenderTarget(depth)
   try{renderer.render(input,cam)}finally{renderer.setRenderTarget(null)}
   uniforms.near.value=cam.near;uniforms.far.value=cam.far
   uniforms.focus.value=distance
   uniforms.scale.value=.5*height*mm*mm/(aperture*(distance*1000-mm)*gate)
   renderer.render(scene,camera)
  },
  dispose(){color.dispose();depth.dispose();mesh.geometry.dispose();mat.dispose()}
 }
}
