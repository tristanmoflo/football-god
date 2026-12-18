import {unzipSync,strFromU8} from 'fflate'
import {validSource} from './sources.js'

// An opaque invalidation marker lets suspended tabs catch up even when
// their storage event arrives after they become visible. Keep study bytes,
// play IDs and filenames in the original IndexedDB store.
export const revisionKey='football-god.study-revision'
function revision(){
 try{return localStorage.getItem(revisionKey)}catch{return null}
}
let loadedRevision
export function studyChanged(){
 const current=revision()
 return current!==null&&current!==loadedRevision
}
function announceStudy(){
 try{localStorage.setItem(revisionKey,Math.random().toString(36).slice(2))}
 catch{
  // The quota for localStorage can be exhausted independently of IndexedDB.
  try{
   const channel=new BroadcastChannel(revisionKey)
   channel.postMessage('refresh')
   channel.close()
  }catch{} // A notification failure cannot undo the committed change.
 }
}
function local(op,arg){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('football-god',1)
  let db,done=false
  function finish(settle,value){
   if(done)return
   done=true
   clearTimeout(timer)
   db?.close()
   settle(value)
  }
  // A locked browser profile must not leave the entire app waiting to start.
  const timer=setTimeout(()=>finish(reject,Error('Storage timed out')),4000)
  request.onupgradeneeded=()=>request.result.createObjectStore('data')
  request.onblocked=()=>finish(reject,Error('Storage blocked'))
  request.onerror=()=>finish(reject,request.error)
  request.onsuccess=()=>{
   db=request.result
   if(done)return db.close()
   try{
    const tx=db.transaction('data',op==='get'?'readonly':'readwrite')
    const store=tx.objectStore('data')
    const q=op==='put'?store.put(arg,'archive'):store[op]('archive')
    // Once a write starts, report its actual commit or abort status.
    if(op!=='get')clearTimeout(timer)
    tx.oncomplete=()=>finish(resolve,q.result)
    tx.onabort=()=>finish(reject,tx.error)
   }catch(error){finish(reject,error)}
  }
 })
}
export async function replaceStudy(file){
 if(!file)return
 try{
  const data=check(new Uint8Array(await file.arrayBuffer()))
  await local('put',data)
  announceStudy()
  if(location.hash.startsWith('#DEMO-'))history.replaceState(null,'',location.pathname)
  location.reload()
 }catch{alert('Choose a valid two-season SF-Charting.zip and enable browser storage. Your previous study is unchanged.')}
}
export async function forgetStudy(){
 if(!confirm('Remove the saved copy from this browser? Your original study file will stay on disk.'))return
 try{await local('delete');announceStudy();location.reload()}catch{alert('Browser storage is unavailable.')}
}
const strings=value=>Array.isArray(value)&&value.every(v=>typeof v==='string')
const optionalSource=value=>value==null||value===''||validSource(value)
const sources=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.values(value).every(v=>typeof v==='string'&&optionalSource(v))
const list=(value,test)=>value===undefined||Array.isArray(value)&&value.every(test)
// Check fields rendered directly as text or numbers before committing a
// replacement. Preserve unknown metadata for newer versions of the study.
const labels=['chart','t','sourceLine','pid','scoring_team','kick','dir','exception','scorer','note','review','identity','angle_note','flag','goal']
const numeric=['q','d','page','sf_before','opp_before','sf_after','opp_after','points','y','sequence']
function scalars(r){
 return labels.every(k=>r[k]==null||typeof r[k]==='string')&&
  numeric.every(k=>r[k]==null||Number.isFinite(r[k]))&&
  ['down','dist','id'].every(k=>r[k]==null||typeof r[k]==='string'||Number.isFinite(r[k]))&&
  ['gun','td','nh','converted','sideline_review','exclude'].every(k=>r[k]==null||typeof r[k]==='boolean')
}
function frameValid(frame){
 return Array.isArray(frame)&&frame.length===4&&strings(frame.slice(0,3))&&
  Array.isArray(frame[3])&&frame[3].every(p=>Array.isArray(p)&&p.length===4&&
   typeof p[0]==='string'&&p.slice(1).every(Number.isFinite))
}
// A zip can unpack cleanly yet be missing fields the film room needs on
// first render. Check both season indexes before replacing a working copy.
function checkSeason(s,year,events){
 if(s?.year!==year||!sources(s.books)||!sources(s.replays)||
    !Array.isArray(s.games)||!s.games.length||!s.games.every(strings)||
    !Array.isArray(s.rows)||!s.rows.length)throw Error('Missing season index')
 for(const r of s.rows){
  if(r?.season!==year||!r.event||!r.game_id||events.has(r.event)||
    !strings([r.event,r.game_id,r.k,r.film,r.opp,r.phase,r.clock,r.w,r.spot])||!strings(r.names)||
    !scalars(r)||
    (r.view_sources!=null&&!sources(r.view_sources))||![r.replay,r.clip,r.coach].every(optionalSource)||
    !list(r.frames,frameValid)||!list(r.views,strings)||!list(r.mentions,m=>strings(m)&&m.length>=4)||!list(r.segments,strings)||
    !list(r.observations,o=>Array.isArray(o)&&Number.isFinite(o[1])&&strings([o[0],o[2],o[3]]))||
    !list(r.frame_times,Number.isFinite))throw Error('Invalid event in '+year)
  events.add(r.event)
 }
}
function check(bytes){
 let sum=0
 if(bytes.length>48*1024*1024)throw Error('Archive too large')
 const parts=unzipSync(bytes,{filter:f=>{
  sum+=f.originalSize
  if(sum>135*1024*1024)throw Error('Expanded data exceeds the local limit')
  return /\.(csv|json|md)$/i.test(f.name)
 }})
 const s=JSON.parse(strFromU8(parts['season.json']))
 if(!parts['Angles.csv']?.length||!parts['2025/Participation.csv']?.length)throw Error('Use the two-season archive')
 const events=new Set()
 checkSeason(s,2026,events)
 checkSeason(s.history?.['2025'],2025,events)
 return bytes
}
export async function pickArchive(){
 loadedRevision=revision()
 const cached=await local('get').catch(()=>null)
 if(cached)try{return check(cached)}catch{}
 return null
}
