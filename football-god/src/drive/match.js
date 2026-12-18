import {calls,names} from './engine.js'
import {adjustedRush,defensiveDraw} from './scout.js'
import {selectConcept} from './playbook.js'
import {possessions} from './series.js'
import {shells} from './defense.js'
export const TEAM=['Forge','Harbor']
export const minutes=t=>Math.floor(t/60)+':'+String(t%60).padStart(2,'0')
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
export const fgLength=spot=>117-spot
const resetSeries=(awayBall,spot=30)=>({awayBall,spot,down:1,distance:Math.min(10,100-spot)})
const key='football-god.match.v1'
// A rejected write leaves an older game on disk. Keep the latest whistle
// (including a restart) across navigation within this tab until it saves.
let unsaved=null
export const newMatch=(seed=Math.floor(Math.random()*1e8),length=120)=>({
  seed,q:1,length,seconds:length,home:0,away:0,over:false,tryPlay:false,
  ...resetSeries(false),records:[]
})
function validRecord(r){
  return r&&typeof r.title==='string'&&typeof r.call==='string'&&
    (r.scheme==null||typeof r.scheme==='string')&&
    (r.target==null||(typeof r.target==='string'&&Number.isFinite(r.release)))&&
    (r.pressure==null||Number.isFinite(r.pressure))&&
    (!r.kick||r.call!=='Punt'||Number.isFinite(r.net))&&
    [r.q,r.time,r.spot,r.down,r.distance,r.gain,r.scored,r.seconds,r.huddle].every(Number.isFinite)&&
    [r.creditedAway,r.awayBall,r.tryPlay,r.kick].every(v=>typeof v==='boolean')
}
export function loadMatch(){
  if(unsaved)return unsaved
  try{
    const m=JSON.parse(localStorage.getItem(key))
    if(m&&(m.opponent==null||/^[A-Z]{2,3}$/.test(m.opponent))&&Array.isArray(m.records)&&m.records.length<=1800&&m.records.every(validRecord)&&
      typeof m.over==='boolean'&&typeof m.tryPlay==='boolean'&&
      Number.isInteger(m.seed)&&[60,120,180].includes(m.length)&&
      Number.isInteger(m.seconds)&&m.seconds>=0&&m.seconds<=m.length&&[1,2,3,4].includes(m.q)&&
      [1,2,3,4].includes(m.down)&&[m.away,m.home,m.spot,m.distance].every(Number.isFinite)&&
      m.spot>0&&m.spot<100&&m.distance>0&&m.distance<=100&&typeof m.awayBall==='boolean')return m
  }catch{}
  return null
}
export function saveMatch(m){
  try{
    localStorage.setItem(key,JSON.stringify(m))
    unsaved=null
    return true
  }catch{
    unsaved=m
    return false
  }
}
export function retryMatchSave(){
  return !unsaved||saveMatch(unsaved)
}
function noise(x){
  let y=Math.imul(x^(x>>>16),0x7feb352d)
  y=Math.imul(y^(y>>>15),0x846ca68b)
  return ((y^(y>>>16))>>>0)/4294967296
}

// All choices are locked before the user selects a call. No peeking at
// live input or at a future outcome. The defense learns only from past snaps.
export function plan(m,model,scout){
  const {down,awayBall:defend}=m
  const seed=Math.floor(noise(m.seed+31*m.records.length)*1000000)
  const margin=m.away-m.home
  const goForTwo=m.tryPlay&&defend&&m.q===4&&margin===-2
  const spot=goForTwo?98:m.spot,distance=goForTwo?2:m.distance
  const end=m.q%2===0&&m.seconds<=12
  const mustScore=m.q===4&&m.seconds<45&&margin<0
  // Risk a long miss only as the half expires. In the fourth quarter
  // the kick must be able to tie the game or put Harbor ahead.
  const extendRange=end&&(m.q===2||(margin>=-3&&margin<=0))
  const kickable=fgLength(spot)<=(extendRange?66:56)
  let kick=null
  if(m.tryPlay)kick=goForTwo?null:'PAT'
  else if(defend){
    if(kickable&&(down===4||end)&&!(mustScore&&margin< -3))kick='FG'
    else if(down===4&&!mustScore&&!end&&(distance>2||spot<45))kick='Punt'
  }
  const base=down>=3?(distance<3?.52:.11):distance>10?.19:.36
  const tendency=model?.estimate({...m,spot,distance,seconds:Math.ceil(m.seconds*900/m.length)})??base
  const runRate=mustScore&&distance>2?Math.min(.13,tendency):tendency
  const user=m.records.filter(r=>!r.awayBall&&!r.kick&&!r.tryPlay).slice(-8)
  const attempts=user.filter(r=>!r.run).length
  const repeated=user.filter(r=>r.call==='Verticals').length
  const draw=noise(seed+117)
  const profile=!defend&&!m.tryPlay&&scout?scout({down,distance,spot}):null
  const rushRate=profile?adjustedRush(profile,attempts,user.length):null
  const baseShell=profile?defensiveDraw(profile,noise(seed+281),noise(seed+823),rushRate):
    Math.floor(noise(seed+823)*(m.records.length?shells.length:4))
  // Change coverage on a four-man rush without overriding the scout draw.
  const scheme=defend?0:baseShell===3||baseShell===5?baseShell:
    repeated>=3&&draw<.62?2:user.length-attempts>attempts&&user.length>=3&&draw<.6?1:
    !profile&&attempts>user.length-attempts&&attempts>=3&&draw<.27?3:baseShell
  const source=defend?model?.direct?.({down,distance}):null
  const concept=defend?(source?.choose||selectConcept)(noise(seed+97)<runRate,noise(seed+19)):0
  const attack=source?{n:source.n,runs:source.runs,scope:source.scope}:null
  return {down,distance,spot,seed,defend,scheme,concept,defender:19,kick,tryPlay:m.tryPlay,runRate,profile,rushRate,attack,
    read:user.length>=3?{attempts,total:user.length,deep:repeated}:null}
}

function endClock(m){
  if(m.seconds||m.tryPlay)return m
  if(m.q===4)return {...m,over:true}
  return {...m,q:m.q+1,seconds:m.length,...(m.q===2?resetSeries(true):{})}
}

export function settlePlay(m,s,quick=false){
  if(m.over||!s.verdict)return m
  const {verdict:v,kick,defend}=s
  const owner=defend?'away':'home',other=defend?'home':'away'
  const pickSix=v.turnover&&v.spot<=0
  const next={...m,tryPlay:false}
  if(m.tryPlay){
    next[owner]+=kick?(kick.good?1:0):v.touch?2:0
    Object.assign(next,resetSeries(!defend))
  }else if(kick){
    if(kick.good)next[owner]+=3
    Object.assign(next,resetSeries(!defend,kick.receiving))
  }else if(v.touch||pickSix){
    next[pickSix?other:owner]+=6
    Object.assign(next,resetSeries(pickSix?!defend:defend,85),{tryPlay:true})
  }else if(v.safety){
    next[other]+=2
    Object.assign(next,resetSeries(!defend,40))
  }else if(v.turnover||v.downs){
    const flipped=v.spot>=100?20:clamp(100-v.spot,.1,99.9)
    Object.assign(next,resetSeries(!defend,flipped))
  }else Object.assign(next,{down:v.down,spot:v.spot,distance:v.distance})
  const inbounds=!m.tryPlay&&!kick&&!v.over&&!v.outOfBounds&&!['Incomplete','Broken up','Out of bounds'].includes(v.play)
  const huddle=inbounds?(quick?3:13):0
  const sec=m.tryPlay?0:Math.max(1,Math.ceil(v.time))
  next.seconds=Math.max(0,m.seconds-sec-huddle)
  const scored=next.home+next.away-m.home-m.away
  const record={seed:s.seed,defender:s.startDefender,q:m.q,time:m.seconds,awayBall:defend,spot:s.spot,down:s.down,distance:s.distance,
    call:kick?.kind||calls[s.concept].name,scheme:kick?null:shells[s.scheme],
    kick:!!kick,run:!kick&&!!calls[s.concept].run,tryPlay:m.tryPlay,
    title:m.tryPlay&&!kick?(scored?'Two points':'Try failed'):v.title,
    play:v.play,gain:kick||v.turnover?0:v.gain,net:kick?.net,first:!!v.first,turnover:!!v.turnover,
    target:s.releaseInfo?names[s.target]:null,completed:!!s.releaseInfo&&s.catchTime!=null,
    pressure:s.releaseInfo?.pressure,release:s.releaseInfo?.time,creditedAway:v.safety||pickSix?!defend:defend,
    scored,home:next.home,away:next.away,seconds:Math.min(sec,m.seconds),
    huddle:Math.min(huddle,Math.max(0,m.seconds-sec))}
  if(!kick&&!defend&&s.adjustment)record.adjustment=s.adjustment
  next.records=m.records.concat(record)
  return endClock(next)
}

export function boxScore(m,awayBall){
  const all=m.records.filter(r=>r.awayBall===awayBall&&!r.tryPlay)
  const plays=all.filter(r=>!r.kick)
  const count=fn=>plays.filter(fn).length
  const downs=d=>[count(r=>r.down===d&&r.first),count(r=>r.down===d)].join(' / ')
  const yards=plays.reduce((n,r)=>n+r.gain,0)
  const completions=count(r=>r.completed),attempts=count(r=>r.target)
  const drives=possessions(m).filter(d=>d.away===awayBall)
  return {
    'Points':awayBall?m.away:m.home,
    'Total yards':Math.round(yards),'Plays':plays.length,'Yards per play':plays.length?(yards/plays.length).toFixed(1):'—',
    'Completions':completions+' / '+attempts,'Rush calls':count(r=>r.run),'Sacks taken':count(r=>r.play==='Sack'),
    'Interceptions':count(r=>r.turnover),'Third down':downs(3),'Fourth down':downs(4),
    'Possessions':drives.length,'Possession time':minutes(all.reduce((n,r)=>n+r.seconds+r.huddle,0))
  }
}
