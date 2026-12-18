import {zip,extras} from 'virtual:study'
import {unzipSync,strFromU8} from 'fflate'
import Papa from 'papaparse'
import {lineupsFor} from './lineups'
import {pickArchive} from './loader'
export const hosted=!zip
import {preview} from './preview'
const saved=hosted?await pickArchive():Uint8Array.from(atob(zip),c=>c.charCodeAt(0))
export const demo=!saved
export const bytes=saved||preview()
const archive=unzipSync(bytes)
export const files=Object.keys(archive).sort().concat(Object.keys(extras).filter(f=>!Object.hasOwn(archive,f)))
export const readFile=name=>archive[name]?strFromU8(archive[name]):extras[name]||''
export function readTable(name){return Papa.parse(readFile(name),{header:true,skipEmptyLines:true}).data}
export function download(name,content,type='application/octet-stream'){
 const url=URL.createObjectURL(new Blob([content],{type}))
 const link=document.createElement('a')
 link.href=url
 link.download=name.replaceAll('/','-')
 link.click()
 setTimeout(()=>URL.revokeObjectURL(url),5000)
}
const current=JSON.parse(readFile('season.json'))
export const seasons={2026:current,...current.history}
export const rows=[...current.rows,...(current.history?.[2025]?.rows||[])]
export const byID=new Map(rows.map(r=>[r.event,r]))
export const club=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
export const startAt=r=>{
 if(!r.spot||r.exclude||r.k==='Timeout')return null
 if(r.spot==='50')return 50
 const [side,y]=r.spot.split(' ')
 return isFinite(+y)?club(side)===club(r.t)?+y:100-y:null
}
export const downText=r=>r.down?r.down+(['','st','nd','rd','th'][+r.down]||'')+' & '+(r.dist||'G'):r.k
export const num=r=>String(r.id).padStart(3,'0')
export const gain=r=>r.y==null?'—':(r.y>0?'+':'')+r.y
export const seasonWeek=r=>r.phase==='POST'?(+r.w===19?'Wild Card':'Divisional'):'Week '+r.w
export const defensiveScore=r=>r.td&&club(r.t)!==club(r.scoring_team)
export function result(r){
 if(r.exclude)return 'Disputed'
 if(r.points===2&&r.k==='No play')return 'Safety · penalty'
 if(defensiveScore(r)){
  const what=({Run:'Fumble recovery',FG:'Blocked kick return',INT:'Interception return',Punt:'Punt return',Kickoff:'Kickoff return'})[r.k]||'Return'
  return club(r.scoring_team)+' '+what+' TD'
 }
 return r.td?r.k+' TD':({INT:'Interception',Incomplete:'Incomplete',FG:'Field goal',XP:'Extra point'})[r.k]||r.k
}
const interception=r=>r.mentions?.find(m=>m[3].split('|').includes('interception'))?.[2]?.split(' ').at(-1)
export const label=r=>demo?'Practice · '+r.chart:defensiveScore(r)?result(r)+(r.scorer?' · '+r.scorer:''):r.k==='INT'&&interception(r)&&r.names.length?r.names[0].split('.').at(-1)+' intercepted by '+interception(r):result(r)+(r.names.length?' · '+r.names.slice(0,2).join(' / '):'')
export const mapped=rows.filter(r=>r.frames?.length)
export const games=new Map()
export const participation=new Map(readTable('2025/Participation.csv').map(x=>[x.event,x]))
const pro=new Map()
if(files.includes('NFL-Pro-Lineups.csv'))for(const v of readTable('NFL-Pro-Lineups.csv')){
 if(!pro.has(v.event))pro.set(v.event,[])
 pro.get(v.event).push({...v,provider:'NFL Pro'})
}
export const lineup=r=>lineupsFor(r.event,participation,pro)
export const sidelineWindows=new Map()
for(const x of readTable('Sideline-observations.csv')){
 if(!sidelineWindows.has(x.event))sidelineWindows.set(x.event,[])
 sidelineWindows.get(x.event).push(x)
}
const search=new Map()
for(const r of rows){
 if(!games.has(r.game_id))games.set(r.game_id,[])
 games.get(r.game_id).push(r)
 const p=participation.get(r.event)
 search.set(r.event,[r.event,r.season,r.t,club(r.opp),r.clock,r.k,r.dir,r.flag,r.chart,r.note,r.scorer,r.names,sidelineWindows.get(r.event)?.map(w=>[w.team,w.stage,w.observation,w.limits]),r.observations,r.mentions,r.views,r.segments,r.film,result(r),pro.get(r.event)?.map(v=>v.full_name),p?.offense_names,p?.defense_names,p?.defense_coverage_type].join(' ').toLowerCase())
}
export const matches=(r,s)=>!s||s.trim().toLowerCase().split(/\s+/).every(w=>search.get(r.event).includes(w))
import {timedSource,mediaTime} from './sources'
export {mediaTime}
export const sourceFor=r=>{
 const s=seasons[r.season]
 const book=s.books[r.game_id]
 const clip=r.replay&&r.replay!==s.replays[r.game_id]?r.replay:r.clip
 const start=r.views?.find(([cam])=>r.view_sources?.[cam]===clip)?.[1]
 return {book:book&&book+(r.page?'#page='+r.page:''),replay:s.replays[r.game_id],clip:timedSource(clip,start),coach:r.coach}
}
export const angles=new Map([...readTable('Angles.csv'),...readTable('2025/Angles.csv')].map(a=>[a.event,a]))
export const summary=r=>(r.views||[]).length+' sampled segments'
export const alignmentReviews=new Map(readTable('Alignment-review.csv').map(v=>[v.event,v]))
export const broadcastGaps=new Map(readTable('Broadcast-gaps.csv').map(v=>[v.event,v]))
export const stops=readTable('PDF-Stoppages.csv')
const rosterByGame=new Map()
for(const file of ['Gamebook-Rosters.csv','2025/Gamebook-Rosters.csv']){
 for(const v of readTable(file))rosterByGame.set([v.game_id,club(v.team),v.number].join('/'),v)
}
export const positionOf=(r,t,n)=>rosterByGame.get([r.game_id,club(t),n].join('/'))?.position||''

export function viewAt(r,i){
 const f=r.frames?.[i]
 if(!f)return r.views?.[i]
 const matches=r.views?.filter(([camera,start,end])=>camera===f[1]&&mediaTime(start)<=mediaTime(f[2])&&mediaTime(end)>=mediaTime(f[2]))
 if (!matches?.length) return
 const [camera,start]=matches[0]
 return [camera,start,matches.at(-1)[2],matches.map(v=>v[3]).join(' ')]
}
