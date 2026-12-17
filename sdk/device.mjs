// Prefer verified renderer data to PCI names or the presence of driver utilities.
export function classify(name,maxSize,requested='auto'){
  const kind=/swiftshader|software|llvmpipe|warp\b|softpipe|basic render/i.test(name)?'software':
    /nvidia|geforce|radeon|amd\b|intel|adreno|apple (m|a)\d|mali/i.test(name)?'hardware':'unknown';
  if(!['light','advanced','cinematic','auto'].includes(requested))throw Error('Unknown render tier');
  const tier=requested==='auto'?(kind==='hardware'&&maxSize>=4096?'advanced':'light'):requested;
  const [width,shadow]=({light:[540,512],advanced:[810,1024],cinematic:[1080,2048]})[tier];
  if(Math.max(shadow,width*16/9)>maxSize)throw Error('Render tier exceeds GPU limits');
  return {name,kind,tier,width,height:width*16/9,shadow,maxSize};
}

export function probe(gl,tier){
  const ext=gl.getExtension('WEBGL_debug_renderer_info');
  return classify(gl.getParameter(ext?.UNMASKED_RENDERER_WEBGL??gl.RENDERER),
    Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE)),tier);
}
