import {chromium} from 'playwright'
import {readFile} from 'node:fs/promises'

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||undefined})
try {
  const page=await browser.newPage()
  await page.route('**/*',async route=>{
    const path=new URL(route.request().url()).pathname
    if(path==='/')return route.fulfill({contentType:'text/html',body:'<canvas width="384" height="384"></canvas>'})
    if(!/^\/sdk\/(kinematics|rig|mesh)\/[a-z-]+\.mjs$/.test(path))return route.abort()
    await route.fulfill({contentType:'text/javascript',body:await readFile('.'+path)})
  })
  await page.goto('http://fixture.invalid/')
  const count=await page.evaluate(async()=>{
    const {illustration}=await import('/sdk/rig/illustration.mjs')
    const {makeHand,capsule}=await import('/sdk/kinematics/digits.mjs')
    const c=document.querySelector('canvas').getContext('2d',{willReadFrequently:true})
    let count=0
    for(const deform of [false,true])for(const side of [-1,1])for(const size of [.72,1,1.26]){
      const m={span:50*size,arm:100*size,fore:90*size,palette:{skin:'#ffdfa4',edge:'#88472b',trim:'#11736b',ink:'#000000'},
        rig:{appearance:{style:{deform,fabric:{arm:[24,18,15].map(x=>x*size)}}}}}
      for(const tilt of [0,.6,-.61,1.1,-1.23])for(const kind of ['rest','open','hold','knock','handle','support']){
        const bound=['handle','support'].includes(kind)
        const h=makeHand(side,bound?'hold':kind,tilt+Math.PI/2,{spec:{scale:size},
          twist:bound?0:Math.PI/2,object:bound?capsule():undefined})
        h.support=kind==='support'
        const arm={tip:[0,0,0],joint:[-m.fore,0,0],root:[-m.fore-m.arm,0,0]}
        const p={limbs:[{side,arm,hand:h}],props:{}}
        c.setTransform(1,0,0,1,0,0)
        c.clearRect(0,0,384,384)
        c.translate(192,192);c.scale(4/size,4/size)
        const draw=slot=>{c.save();illustration[slot](c,m,p,{side});c.restore()}
        draw('forearm')
        if(bound){
          c.save();c.rotate(tilt);c.fillStyle='#ef7500'
          c.fillRect(12*size,-33*size,8*size,66*size);c.restore()
        }
        draw('hand')
        const data=c.getImageData(0,0,384,384).data
        const pixel=(x,y)=>4*(Math.round(192+x*4)+384*Math.round(192+y*4))
        const skin=i=>data[i]>209 && data[i+1]>169 && data[i+3]>245
        const check=(test,what)=>{
          if(!test)throw Error(JSON.stringify({what,kind,deform,side,tilt,size}))
        }
        // Sample both sides of the old double seam, including where the
        // transverse end cap used to cross the centre of the forearm.
        for(let x=-3;x<=3;x+=.25)for(let y=-2;y<=2;y+=.5)
          check(skin(pixel(x,y)),'disconnected wrist or transverse stroke')
        const local=(x,y)=>pixel(x*Math.cos(tilt)-y*Math.sin(tilt),x*Math.sin(tilt)+y*Math.cos(tilt))
        let thickness=0
        for(let y=-12;y<12;y+=.25) if(skin(local(9,y)))thickness+=.25
        check(thickness>7,'palm collapsed in profile')
        if(bound){
          let covered=0
          for(let y=-6;y<=6;y+=.25)if(skin(local(16,y)))covered++
          check(covered>=31,'uncovered grip centre')
          for(const y of [-25,25])check(data[local(16,y)+2]===0 && data[local(16,y)+3]===255,'lost handle')
        }
        count++
      }
      // An ink sentinel detects reintroduction of universal dark sleeve
      // outlines even when the character's own trim is dark.
      c.resetTransform();c.clearRect(0,0,384,384);c.translate(70,190)
      const arm={root:[0,0,0],joint:[m.arm,0,0],tip:[m.arm,m.fore,0]}
      illustration.sleeve(c,m,{limbs:[{side,arm}]},{side})
      const data=c.getImageData(0,0,384,384).data
      for(let i=0;i<data.length;i+=4)if(data[i+3]>240&&data[i]+data[i+1]+data[i+2]<12)throw Error('black sleeve outline')
    }
    return count
  })
  console.log('Checked',count,'composited wrist and grip views')
} finally {
  await browser.close()
}
