import {makeSnap,snap,tick,throwTo,calls,capture,recordMoment} from './engine.js'
import {look} from './audible.js'
import {shells} from './defense.js'

// Only the field situations come from film. The defensive looks are
// simulated and the same for either decision on a given rep.
export const options=calls.flatMap((c,i)=>c.under?[i]:[])
export const size=6
const key='football-god.short-yardage.v1'
const binary=v=>typeof v==='boolean'
const validSeed=seed=>Number.isSafeInteger(seed)&&seed>=0&&seed<=0x7fffffff
const fresh=()=>({seed:Math.floor(Math.random()*0x80000000),rows:[]})
export function situationFor(seed,index,field){
 if(!validSeed(seed)||!Number.isInteger(index)||index<0||index>=size)throw new RangeError('Bad rep')
 // A reproducible Fisher–Yates shuffle. Every series sees all six shells.
 const order=shells.map((_,i)=>i)
 let draw=seed
 for(let k=order.length-1;k>0;k--){
   draw=(Math.imul(draw,1664525)+1013904223)>>>0
   const j=Math.floor((k+1)*draw/4294967296)
   ;[order[j],order[k]]=[order[k],order[j]]
 }
 const {spot,down,distance}=field??{spot:index%2?89:72,down:3,distance:1}
 if(![3,4].includes(down)||![1,2,3].includes(distance)||!Number.isInteger(spot)||spot<1||spot+distance>100)throw new RangeError('Bad situation')
 return {seed:(seed+index*149)>>>0,scheme:order[index],spot,down,distance,concept:options[0]}
}

export function readEdge(s){
 const {box,deep}=look(s)
 const tight=s.players[3]
 // The two safeties can line up within five yards when the end zone
 // compresses. The cue follows the underneath defender even there.
 const edge=s.players.slice(11,20).filter(d=>d.homeX-s.spot<=5&&d.homeZ<-4&&d.homeZ>=-12)
   .sort((a,b)=>a.homeZ-b.homeZ)[0]
 if(!edge)return {box,deep}
 return {box,deep,marker:edge.i,number:edge.number,width:tight.homeZ-edge.homeZ}
}

export const converts=v=>!!v&&!v.turnover&&!v.safety&&(v.first||v.touch)
// Fixed QB input at 1.15 seconds, plus the normal windup. Hold the
// front, seed and field constant, with no user steering on either play.
export function compareCalls(s){
 if(!s?.verdict||s.defend||s.kick||s.adjustment||!options.includes(s.concept))return []
 return options.map(concept=>{
   const alt=makeSnap({concept,spot:s.spot,distance:s.distance,down:s.down,scheme:s.scheme,seed:s.seed,classicWrap:s.classicWrap,legacyGaps:s.legacyGaps,legacyEdge:s.legacyEdge})
   snap(alt)
   const frames=[capture(alt)]
   while(!alt.verdict){
     if(!calls[concept].run&&alt.step===138)throwTo(alt,3)
     tick(alt)
     if(recordMoment(alt))frames.push(capture(alt))
   }
   return {concept,name:calls[concept].name,kind:'call',frames,verdict:alt.verdict,
     release:alt.releaseInfo?.time,space:alt.releaseInfo?.space}
 })
}

export function summarize(s,choices){
 if(!s?.verdict||!options.includes(s.concept)||choices.length!==2)return
 const chosen=choices.find(a=>a.concept===s.concept),other=choices.find(a=>a.concept!==s.concept)
 return {call:s.concept,gain:s.verdict.gain,live:converts(s.verdict),picked:converts(chosen.verdict),
   other:converts(other.verdict),play:s.verdict.title}
}
export function totals(rows){
 const split=rows.filter(v=>v.picked!==v.other)
 return {live:rows.filter(v=>v.live).length,split:split.length,correct:split.filter(v=>v.picked).length}
}
export function validSession(s){
 return validSeed(s?.seed)&&Array.isArray(s.rows)&&s.rows.length<=size&&s.rows.every(v=>
   v&&options.includes(v.call)&&Number.isFinite(v.gain)&&Math.abs(v.gain)<=100&&typeof v.play==='string'&&
   v.play.length<=48&&[v.live,v.picked,v.other].every(binary))
}
const pending=new Map()
const seriesKey=id=>id?key+'.'+id:key
export function loadShort(id){
 if(pending.has(id))return pending.get(id)
 try{
  const saved=JSON.parse(localStorage.getItem(seriesKey(id)))
  if(validSession(saved))return saved
 }catch{}
 return fresh()
}
export function saveShort(series,id){
 if(!validSession(series))return false
 try{
   localStorage.setItem(seriesKey(id),JSON.stringify(series))
   pending.delete(id)
   return true
 }catch{pending.set(id,series);return false}
}
export const newSeries=fresh
