// The only executable plugin is a path explicitly passed by the operator.
// Data in a script, proposal or exported plan never selects a plugin.
import {readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {directorBrief,planShots} from '../../sdk/direction/index.mjs'
const [mode,input,destination,option,arg]=process.argv.slice(2)
const read=path=>JSON.parse(readFileSync(path,'utf8'))
if(!input||!destination||!['brief','manual','automatic','ai'].includes(mode))
 throw Error('Expected MODE scene.json output.json [--proposal proposal.json | --director trusted-module.mjs]')
const scene=read(input)
let result
if(mode==='brief')result=directorBrief(scene)
else{
 const options={mode}
 if(option==='--proposal')options.proposal=read(arg)
 else if(mode==='ai'&&option==='--director')options.director=(await import(pathToFileURL(arg))).default
 else if(option)throw Error('Unknown option')
 result=await planShots(scene,options)
}
writeFileSync(destination,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
