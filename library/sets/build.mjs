// Build the same core pack for any channel. JSON and .glb require only Node and Three.
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'
import * as T from 'three'
import {buildScene} from '../../sdk/environment/kit.mjs'
import {validateWorld} from '../../sdk/environment/view.mjs'
import {exportGLB} from '../../sdk/environment/glb.mjs'
import {loadSet} from '../../tools/environment/registry.mjs'
import {buildSet,setIds,partIds,placePart} from './index.mjs'

const sha256=bytes=>createHash('sha256').update(bytes).digest('hex')

export function exportLibrary(folder,{blender=false}={}){
 const root=resolve(folder)
 mkdirSync(root)
 mkdirSync(join(root,'parts'))
 function put(file,bytes){
   writeFileSync(join(root,file),bytes,{flag:'wx'})
   return {file,sha256:sha256(bytes)}
 }
 function compile(id,{world,cameras,marks,looks}){
   const scene=put(id+'.json',JSON.stringify(validateWorld(world)))
   const glb=put(id+'.glb',exportGLB(world))
   const formats={glb}
   if(blender){
     const file=id+'.blend'
     const args=['-b','--factory-startup','--disable-autoexec','--python-exit-code','1','-t','2',
       '-P',fileURLToPath(new URL('./blend.py',import.meta.url)),'--',join(root,scene.file),join(root,file),
       JSON.stringify({cameras,marks})]
     const processResult=spawnSync(process.env.BLENDER_BIN||'blender',args,{stdio:'inherit'})
     if(processResult.error)throw processResult.error
     if(processResult.status!==0)throw Error('Could not build editable set '+id)
     formats.blend={file,sha256:sha256(readFileSync(join(root,file)))}
   }
   return {id,scene,marks,cameras,looks,exports:formats}
 }
 const sets=setIds.map(id=>compile(id,buildSet(T,id)))
 const parts=partIds.map(id=>{
   const model=buildScene(T,k=>placePart(k,id),{seed:392})
   return {id,solids:model.solids,glb:put('parts/'+id+'.glb',exportGLB(model))}
 })
 const catalog={version:1,sets,parts}
 put('sets.json',JSON.stringify(catalog,null,2))
 for(const id of setIds)loadSet(join(root,'sets.json'),id,{verifyExports:true})
 return catalog
}

if(process.argv[1]===fileURLToPath(import.meta.url)){
 const [folder,option,...extra]=process.argv.slice(2)
 if(!folder||folder.startsWith('-')||(option!==undefined&&option!=='--blender')||extra.length)
   throw Error('Usage: node library/sets/build.mjs NEW_DIRECTORY [--blender]')
 const catalog=exportLibrary(folder,{blender:option==='--blender'})
 console.log('Built',catalog.sets.length,'sets and',catalog.parts.length,'parts in',resolve(folder))
}
