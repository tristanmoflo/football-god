import {unzipSync,strFromU8} from 'fflate'
function local(op,arg){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('football-god',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('data')
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction('data','readwrite'),dbStore=tx.objectStore('data')
   const q=op==='put'?dbStore.put(arg,'archive'):dbStore[op]('archive')
   tx.oncomplete=()=>{db.close();resolve(q.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
export async function replaceStudy(file){
 if(!file)return
 try{
  const data=check(new Uint8Array(await file.arrayBuffer()))
  await local('put',data)
  if(location.hash.startsWith('#DEMO-'))history.replaceState(null,'',location.pathname)
  location.reload()
 }catch{alert('Choose a valid two-season SF-Charting.zip and enable browser storage. Your previous study is unchanged.')}
}
export async function forgetStudy(){
 if(!confirm('Remove the saved copy from this browser? Your original study file will stay on disk.'))return
 try{await local('delete');location.reload()}catch{alert('Browser storage is unavailable.')}
}
const strings=value=>Array.isArray(value)&&value.every(v=>typeof v==='string')
const sources=value=>value&&typeof value==='object'&&!Array.isArray(value)&&Object.values(value).every(v=>typeof v==='string')
const list=(value,test)=>value===undefined||Array.isArray(value)&&value.every(test)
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
    !list(r.frames,frameValid)||!list(r.views,strings)||!list(r.mentions,strings)||!list(r.segments,strings)||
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
 const cached=await local('get').catch(()=>null)
 if(cached)try{return check(cached)}catch{}
 return null
}
