// The simulated defense has only four, five and six rushers. Keep the
// denominator to plays it can represent. Use the same clean sample and
// field bands as the pass rush report. Never read a result to make a call.
import {distanceBand} from '../pocket.js'

export function rushScout(list,learnCoverage=false){
 const base=list.filter(x=>x.side==='SF'&&x.rush>=4&&x.zone!=='unknown')
 if(base.length<24)return null
 const cache=new Map()
 return ({down,distance,spot})=>{
  const band=distanceBand(Math.ceil(distance-1e-6)),zone=spot<=20?'own20':spot>=80?'red':'middle'
  const key=[down,band,zone].join('|')
  if(cache.has(key))return cache.get(key)
  const downs=base.filter(x=>+x.r.down===down)
  const distances=downs.filter(x=>x.band===band)
  const zones=distances.filter(x=>x.zone===zone)
  const [sample,scope]=[[zones,'Down, distance band and field zone'],[distances,'Down and distance band'],
    [downs,'Down only'],[base,'All field situations']].find(([rows])=>rows.length>=24)
  const five=sample.filter(x=>x.rush===5).length,six=sample.filter(x=>x.rush>=6).length
  const profile={n:sample.length,scope,five,six,yearCount:new Set(sample.map(x=>x.r.season)).size,
    games:new Set(sample.map(x=>x.r.game_id)).size}
  if(learnCoverage){
    // Use exact matches only. A 2-Man tag, for example, is not Cover 2.
    const shells={COVER_1:1,COVER_2:2,COVER_3:4}
    const cover=sample.filter(x=>x.rush===4&&Object.hasOwn(shells,x.coverage)).map(x=>shells[x.coverage])
    if(cover.length>=8)profile.cover=cover
  }
  cache.set(key,profile)
  return profile
 }
}

// A six-or-more draw maps to the six-man blitz. Four-man calls rotate
// independently of the charted outcome and of the user's pending choice.
// In-game adjustment only. Each excess pass nudges the five-man rate up
// by two percentage points, each excess run down. Keep the six-man share
// intact. Balanced calls always reproduce the study distribution.
export function adjustedRush(profile,attempts,total){
 const base=(profile.five+profile.six)/profile.n
 const shift=total<3?0:(2*attempts-total)*.02
 return Math.max(profile.six/profile.n,Math.min(1,base+shift))
}
export function defensiveDraw(profile,draw,coverage,rate=adjustedRush(profile,0,0)){
 if(draw<profile.six/profile.n)return 5
 if(draw<rate)return 3
 const pool=profile.cover||[0,1,2,4]
 return pool[Math.floor(coverage*pool.length)]
}
