import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {zipSync,strToU8} from 'fflate'
import {replaceStudy,pickArchive} from './src/loader.js'

function season(year){
 const play={season:year,event:'sample-'+year,game_id:year+'-game',k:'Run',
  film:'Partial',opp:'TEST',phase:'REG',clock:'12:00',w:'1',spot:'50',names:[],
  frames:[['Setup','Broadcast','00:01',[['SF',12,0,20]]]]}
 return {year,rows:[play],books:{},replays:{},games:[['1','TEST','TEST','TEST']]}
}
function fixture(edit=()=>{}){
 const study={...season(2026),history:{2025:season(2025)}}
 edit(study)
 return zipSync({'season.json':strToU8(JSON.stringify(study)),
  'Angles.csv':strToU8('event,wide'),'2025/Participation.csv':strToU8('event,game')})
}

// Keep the test in memory. An invalid replacement must never issue a put,
// request a reload or prevent reading the original study on the next visit.
let saved,puts=0,reloads=0,alerts=0
const browser={
 location:{hash:'',reload(){reloads++}},
 alert(){alerts++},
 indexedDB:{open(){
  const store={
   put(data){saved=data;puts++;return {}},
   get(){return {result:saved}}
  }
  const req={result:{close(){},transaction(){
   const tx={objectStore:()=>store}
   queueMicrotask(()=>tx.oncomplete())
   return tx
  }}}
  queueMicrotask(()=>req.onsuccess())
  return req
 }}
}
const original=Object.getOwnPropertyDescriptors(globalThis)
try{
 Object.assign(globalThis,browser)
 assert.equal(await pickArchive(),null)
 const working=fixture()
 await replaceStudy(new Blob([working]))
 assert.deepEqual(await pickArchive(),working)
 const broken=[
  new Uint8Array([0,1,2]),
  fixture(s=>delete s.books),
  fixture(s=>delete s.history[2025].replays),
  fixture(s=>s.games=[]),
  fixture(s=>s.rows[0].season=2025),
  fixture(s=>delete s.history[2025].rows[0].names),
  fixture(s=>s.rows.push(s.rows[0])),
  fixture(s=>s.rows[0].frames[0][3]=null)
 ]
 for(const candidate of broken){
  await replaceStudy(new Blob([candidate]))
  assert.equal(puts,1)
  assert.equal(reloads,1)
  assert.deepEqual(await pickArchive(),working)
 }
 assert.equal(alerts,broken.length)
 saved=broken[1]
 assert.equal(await pickArchive(),null)
 const path=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
 if(existsSync(path)){
  saved=readFileSync(path)
  assert.equal(await pickArchive(),saved)
 }
 console.log('Study restore and rejected archive replacement checks passed')
}finally{
 for(const k of Object.keys(browser)){
  if(original[k])Object.defineProperty(globalThis,k,original[k])
  else delete globalThis[k]
 }
}
