"""Native ComfyUI API graph based on Comfy-Org video_ltx2_5_i2v, without the optional prompt rewriter."""
FILES={
    'model':'diffusion_models/ltx-2.5-22b-distilled-transformer-comfy-int8-convrot.safetensors',
    'text':'text_encoders/gemma4-12b-with-proj-ltx-2.5-comfy-int8-convrot.safetensors',
    'video':'vae/ltx-2.5-video-vae-bf16.safetensors',
    'audio':'vae/ltx-2.5-audio-vae-bf16.safetensors',
    'up':'latent_upscale_models/ltx-2.5-latent-spatial-upscaler-x2-bf16-1.0.safetensors'
}
# Width, height, second diffusion pass. The small mode uses a single pass.
PROFILES={'normal':(576,1024,True),'lite':(352,640,False),'tiny':(288,512,False)}
def graph(shot,profile,tag):
    w,h,refine=PROFILES[profile]
    g={}
    def node(kind,**inputs):
        key=str(len(g)+1)
        g[key]=dict(class_type=kind,inputs=inputs)
        return [key,0]
    def second(a):return [a[0],1]
    def file(k):return FILES[k].split('/')[-1]
    model=node('UNETLoader',unet_name=file('model'),weight_dtype='default')
    clip=node('CLIPLoader',clip_name=file('text'),type='ltxv',device='default' if refine else 'cpu')
    video=node('VAELoader',vae_name=file('video'))
    audio=node('VAELoader',vae_name=file('audio'))
    source=node('LoadImage',image=shot['id']+'.png')
    image=node('LTXVPreprocess',image=source,img_compression=18)
    def encode(t):return node('CLIPTextEncode',clip=clip,text=t)
    pos=encode(shot['prompt']+' Preserve the original stylized 3D character proportions, faces, clothing, and warm lighting. No cuts, subtitles or text overlays.')
    cond=node('LTXVConditioning',positive=pos,negative=encode('cuts, extra fingers, morphing, fused limbs, sliding feet, subtitles'),frame_rate=24.0)
    frames=shot['seconds']*24+1
    latent=node('EmptyLTXVLatentVideo',width=w//2 if refine else w,height=h//2 if refine else h,length=frames,batch_size=1)
    sound=node('LTXVEmptyLatentAudio',audio_vae=audio,frames_number=frames,frame_rate=24,batch_size=1)
    sampler=node('KSamplerSelect',sampler_name='euler_ancestral')
    guide=node('LTXVDualCFGGuider',model=model,positive=cond,negative=second(cond),video_cfg=1.,audio_cfg=1.)
    def sample(latent,sound,strength,seed,schedule):
        start=node('LTXVImgToVideoInplace',vae=video,image=image,latent=latent,strength=strength,bypass=False)
        av=node('LTXVConcatAVLatent',video_latent=start,audio_latent=sound)
        noise=node('RandomNoise',noise_seed=seed)
        sigmas=node('ManualSigmas',sigmas=schedule)
        result=node('SamplerCustomAdvanced',noise=noise,guider=guide,sampler=sampler,sigmas=sigmas,latent_image=av)
        return node('LTXVSeparateAVLatent',av_latent=result)
    v=sample(latent,sound,.82,shot['seed'],'1.0, 0.99375, 0.9875, 0.98125, 0.975, 0.909375, 0.725, 0.421875, 0.0')
    if refine:
        up=node('LatentUpscaleModelLoader',model_name=file('up'))
        big=node('LTXVLatentUpsampler',samples=v,upscale_model=up,vae=video)
        v=sample(big,second(v),1.,42,'0.85, 0.7250, 0.4219, 0.0')
    images=node('VAEDecodeTiled',vae=video,samples=v,tile_size=320,overlap=64,temporal_size=32,temporal_overlap=8)
    node('SaveImage',images=images,filename_prefix=tag+'/frame')
    return g

