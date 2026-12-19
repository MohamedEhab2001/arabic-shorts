// Read a local set by id and check its identity before allocating GPU resources.
import {readFileSync,realpathSync} from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {checkCamera} from '../../sdk/environment/kit.mjs'
import {validateWorld} from '../../sdk/environment/view.mjs'
import {stageMarks} from '../../sdk/environment/marks.mjs'
import {daylight} from '../../sdk/lighting/daylight.mjs'

export function loadSet(manifest,id,{verifyExports=false,actor}={}){
 const folder=path.dirname(realpathSync(manifest))
 const catalog=JSON.parse(readFileSync(manifest,'utf8'))
 if(catalog.version!==1||!Array.isArray(catalog.sets))throw Error('Invalid catalog')
 const matches=catalog.sets.filter(set=>set.id===id)
 if(!id||matches.length!==1)throw Error('Expected exactly one set with this id')
 const spec=matches[0]
 function read({file,sha256}){
  const full=realpathSync(path.resolve(folder,file)),rel=path.relative(folder,full)
  if(path.isAbsolute(file)||path.isAbsolute(rel)||rel.split(path.sep)[0]==='..')
   throw Error('Asset outside catalog')
  const data=readFileSync(full)
  if(createHash('sha256').update(data).digest('hex')!==sha256)throw Error('Asset mismatch')
  return data
 }
 const world=validateWorld(JSON.parse(read(spec.scene)))
 const marks=stageMarks(world,spec.marks,actor)
 const cameras=new Map(Object.entries(spec.cameras).map(([k,v])=>[k,checkCamera(v)]))
 if(!cameras.size||!marks.size||!Array.isArray(spec.looks)||!spec.looks.length)throw Error('Empty stage layout')
 for(const key of spec.looks)daylight(key)
 if(verifyExports)for(const item of Object.values(spec.exports??{}))read(item)
 return {world,cameras,marks,looks:spec.looks}
}
