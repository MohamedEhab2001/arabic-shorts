import {talk} from '../kinematics/speech.mjs'
import {expression} from '../kinematics/expression.mjs'

const categories=[
  ['seal',/[بمپ]/u],['bite',/[فڤ]/u],['round',/[وؤُ]/u],
  ['tall',/[اأآعحهءى]/u],['spread',/[يإئِ]/u],
  ['teeth',/[سصزثذظش]/u],['tip',/[تدضطنلر]/u]
]

// Word timings are optional. Preserve a recorded viseme track when one exists.
export function speechTrack(rows) {
  return rows.map(r=>{
    if (r.offscreen || r.voice?.keys?.length || !r.words?.length) return r
    const keys=[]
    let last=0
    for (const {start,end,text} of r.words) {
      if (!(start>=last && end>start && end<=r.d)) throw RangeError('Invalid word timing')
      const letters=Array.from(text.normalize('NFC')).filter(l=>/[\p{L}ُِ]/u.test(l))
      letters.forEach((letter,i)=>{
        const kind=categories.find(([,test])=>test.test(letter))?.[0]??'mid'
        keys.push([start+(end-start)*i/letters.length,kind,1])
      })
      keys.push([end,'rest',0])
      last=end
    }
    return {...r,voice:{...r.voice,keys}}
  })
}

export function act(m,action,cue,rows,time) {
  const presets=m.rig.expressions.presets
  if (cue.emotion) {
    action.face=Object.hasOwn(presets,cue.emotion)
      ? {...presets[cue.emotion],...action.face}
      : expression(cue.emotion,action.face)
  }
  if (!cue.speaker) return
  const pose=action.face??{}
  const voice=talk(rows,cue.speaker,time)
  const row=rows.find(r=>!r.offscreen&&r.r===cue.speaker&&r.t<=time&&time<r.t+r.d)
  const key=row?.voice.keys?.findLast(([s])=>s<=time-row.t)
  const mouth=key?.[1]??(voice.open>.12?'tall':'rest')
  const viseme=m.rig.expressions.mouths.includes(mouth)?mouth:voice.open>.12?'tall':'rest'
  action.face={...pose,...voice,viseme,brow:(pose.brow??0)+(voice.brow??0),tilt:(pose.tilt??0)+(voice.tilt??0)}
}

export function gaze(players,rows,time) {
  const row=rows.find(r=>!r.offscreen&&r.t<=time&&time<r.t+r.d)
  if (!row) return
  const target=players.find(p=>p.speaker===row.r)
  if (!target) return
  for (const p of players) {
    if (p===target || !p.speaker || p.action.face?.gaze!=null) continue
    p.action.face={...p.action.face,gaze:Math.tanh((target.x-p.x)/(p.scale*180))}
  }
}
