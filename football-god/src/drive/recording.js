import {makeSnap,snap,tick,TICK,recordMoment,throwTo,skillMove,capture,calls,compareThrows,compareCoverages} from './engine.js'
import {shells,isDefender} from './defense.js'
import {atMesh,readFront,compareLanes} from './laneRead.js'
import {compareMoves} from './branches.js'
import {compareRoutes} from './restore.js'
import {recordDrop} from './timing.js'
import {hasDecisions} from './decisions.js'

// Save the simulated field input only. Never save a key, screen coordinate,
// logged-in account, source film, archive event ID or physical player name.
const KEY='football-god.replays.v1'
const limit=16
let memory=[],temporary=false
export function recordControl(g,input){
 const {s}=g
 if(s.kick)return
 const prev=g.controls.at(-1),x=input.x??null,z=input.z??null
 if(prev&&prev[1]===x&&prev[2]===z&&prev[3]===s.defender&&prev[4]===s.burst)return
 g.controls.push([s.step,x,z,s.defender,s.burst,s.chaser])
}
// Detect an incompatible change in the physics before showing a historic
// clip. Match the path as well as the score, down and end of possession.
function trajectory(frames){
 let h=2166136261
 const mix=x=>{h=Math.imul(h^Math.round(x*10000),16777619)}
 for(const s of frames){
  for(const p of s.players){mix(p.x);mix(p.z);mix(p.heading)}
  mix(s.carrier);mix(s.ball.x);mix(s.ball.y);mix(s.ball.z)
 }
 return h>>>0
}
// The first library release saved only a trajectory. Keep those playable.
function inputDigest({cfg,controls,move,command,mode}){
 const value=JSON.stringify([cfg,controls,move,command,mode])
 let h=2166136261
 for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619)
 return h>>>0
}
export function encodeSnap(g,mode,now=Date.now()){
 const {s}=g
 if(!hasDecisions(g,mode==='Drill')||!g.actual?.length||!g.controls?.length)return null
 const {seed,concept,scheme,down,spot,distance,defend,startDefender,adjustment,game,tryPlay}=s
 const cfg={seed,concept,scheme,down,spot,distance,defend,defender:startDefender,adjustment,game,tryPlay:!!tryPlay,finish:s.legacyGaps?2:s.legacyEdge?3:4}
 if(g.lanes&&Number.isInteger(g.laneChoice)){
  cfg.laneChoice=g.laneChoice
  if(g.read?.version===2)cfg.guide=2
 }
 const checksum=trajectory(g.actual)
 const clip={id:now+'-'+checksum,now,mode,cfg,checksum,controls:g.controls,
  move:s.skill?[Math.round(s.skill.from/TICK),s.skill.kind]:null,
  command:!defend&&Number.isFinite(s.throwAt)?[Math.round((s.throwAt-.18)/TICK),s.commandTarget]:null,
  end:s.step,title:s.verdict.title,gain:s.verdict.gain}
 return {...clip,inputs:inputDigest(clip)}
}
const between=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b
const index=(x,a,b)=>Number.isInteger(x)&&between(x,a,b)
export function validClip(data){
 if(!data||typeof data.id!=='string'||!['Game','Practice','Drill'].includes(data.mode)||!Number.isSafeInteger(data.now))return false
 const {cfg:s,controls,move,command}=data
 if(!s||!index(s.seed,0,Number.MAX_SAFE_INTEGER)||!index(s.down,1,4)||!between(s.spot,.00001,99.99999)||!between(s.distance,.00001,100)||
   !isDefender(s.defender)||!index(s.concept,0,calls.length-1)||!index(s.scheme,0,shells.length-1)||!['defend','game','tryPlay'].every(k=>typeof s[k]==='boolean'))return false
 if(s.guide!==undefined&&(s.guide!==2||s.laneChoice===undefined))return false
 if(s.laneChoice!==undefined&&(!index(s.laneChoice,0,2)||!calls[s.concept].run||s.defend||s.game||data.mode!=='Practice'))return false
 if(!index(data.end,1,2400)||!index(data.checksum,0,4294967295)||!between(data.gain,-100,100)||typeof data.title!=='string')return false
 if(command&&(!Array.isArray(command)||!index(command[0],0,data.end-1)||!index(command[1],1,5)))return false
 if(move&&(!Array.isArray(move)||!index(move[0],0,data.end-1)||!['burst','left','right'].includes(move[1])))return false
 return Array.isArray(controls)&&controls[0]?.[0]===0&&controls.length<=data.end&&controls.every((row,i)=>
  Array.isArray(row)&&row.length===6&&index(row[0],0,data.end-1)&&(!i||row[0]>controls[i-1][0])&&
  row.slice(1,3).every(n=>n===null||between(n,-1.01,1.01))&&isDefender(row[3])&&between(row[4],0,22)&&(row[5]===-1||isDefender(row[5])))
}
// This path never commits a result to the match, drill or practice history.
export function reconstruct(data,example=false){
 if(!example&&(!validClip(data)||('inputs' in data&&inputDigest(data)!==data.inputs)))return null
 const {cfg,controls,move,command}=data
 // Finish 3 added backfield collisions. Finish 4 extends those
 // constraints to the perimeter on designed runs.
 const s=makeSnap({...cfg,legacyGaps:!example&&![3,4].includes(cfg.finish),legacyEdge:!example&&cfg.finish!==4})
 // Archived clips from the first two releases used a two-body finish.
 if(!example&&!cfg.finish)s.classicWrap=true
 if(cfg.tryPlay)s.tryPlay=true
 snap(s)
 const g={s,record:[capture(s)],actual:[capture(s)],controls,example}
 if(!s.defend&&!calls[s.concept].run)g.drop={start:capture(s),inputs:[]}
 let i=0
 while(!s.verdict&&s.step<2400){
  if(controls[i+1]?.[0]===s.step)i++
  const [,x,z,defender,burst,chaser]=controls[i]
  const input={x:x??undefined,z:z??undefined}
  if(s.defend){
   s.defender=defender
   if(s.burst!==burst){s.burst=burst;s.chaser=chaser;s.cooldown=s.time+1.85}
  }
  if(command?.[0]===s.step&&!throwTo(s,command[1]))return null
  if(move?.[0]===s.step){
   g.cutPoint=capture(s)
   if(!skillMove(s,move[1]))return null
   if(g.record.at(-1)?.step===s.step)g.record.pop()
   g.actual[s.step]=capture(s)
   g.record.push(g.actual[s.step])
  }
  if(g.drop)recordDrop(g.drop,s,input)
  tick(s,input)
  const frame=capture(s)
  g.actual.push(frame)
  if(recordMoment(s))g.record.push(frame)
  if(s.throw?.t===s.time)g.release=frame
 }
 if(!s.verdict||!example&&(s.step!==data.end||s.verdict.title!==data.title||s.verdict.gain!==data.gain||trajectory(g.actual)!==data.checksum))return null
 if(cfg.laneChoice!==undefined){
  const origin=atMesh(g.cutPoint)?g.cutPoint:g.actual.find(atMesh)
  if(!origin)return null
  g.laneChoice=cfg.laneChoice;g.read=readFront(origin,cfg.guide??1);g.lanes=compareLanes(origin,g.read)
 }
 if(s.defend)g.choices=compareCoverages(s)
 else if(g.release)g.choices=compareThrows(g.release)
 if(s.adjustment&&g.release)g.routeChoices=compareRoutes(s)
 if(g.cutPoint)g.moves=compareMoves(g.cutPoint)
 return hasDecisions(g,data.mode==='Drill')?g:null
}
export function recordings(){
 if(!temporary)try{
  const arr=JSON.parse(localStorage.getItem(KEY)||'[]')
  if(Array.isArray(arr))memory=arr.filter(validClip).slice(0,limit)
 }catch{temporary=true}
 return {clips:memory,temporary}
}
function persist(clips){
 memory=clips.slice(0,limit)
 try{
  localStorage.setItem(KEY,JSON.stringify(memory));temporary=false
 }catch{temporary=true}
 return !temporary
}
export function keepSnap(g,mode){
 const clip=encodeSnap(g,mode)
 if(!clip||!validClip(clip))return false
 const saved=recordings().clips
 return persist([clip,...saved.filter(v=>v.id!==clip.id)])
}
export function removeClip(id){
 return persist(recordings().clips.filter(c=>c.id!==id))
}
export function clearPracticeClips(){
 return persist(recordings().clips.filter(c=>c.mode!=='Practice'))
}
