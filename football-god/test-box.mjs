import {readFileSync,existsSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import csv from 'papaparse'
import assert from 'node:assert/strict'
import {boxStudy,bucket,pairedLoss,splitBox} from './src/box.js'
const zip='../SF-Codex/SF-Charting.zip'
const fake=Array.from({length:100},(_,i)=>({event:'k'+i,t:'SF',game_id:'g'+Math.floor(i/20),w:1+Math.floor(i/20),down:1,dist:10,spot:'SF 25',q:1,clock:'13:12',sf_before:0,opp_before:0,season:2026,chart:'Shotgun',k:i%2?'Run':'Catch'}))
const tags=fake.map((v,i)=>({event:v.event,n_defense_box:i%2?'7':'5'}))
const first=boxStudy(fake,tags)
assert.equal(first.length,100)
assert.equal(first[60].n,60)
assert(first[60].adjusted<first[60].base&&first[61].adjusted>first[61].base)
const altered=boxStudy(fake.map((r,i)=>i>=60?{...r,k:'Sack'}:r),tags)
assert.deepEqual(first.slice(60,80).map(x=>x.adjusted),altered.slice(60,80).map(x=>x.adjusted))
assert.notEqual(first[80].adjusted,altered[80].adjusted)
assert.equal(pairedLoss(first).n,40)
assert(pairedLoss(first).stable&&pairedLoss(first).lift>0)
assert.equal(pairedLoss(first.slice(0,60)).n,0)
assert.equal(splitBox(first).rate,.5)
assert.equal(splitBox([]).rate,null)
assert.deepEqual([2,5,6,7,8,11].map(bucket),[0,0,1,2,3,3])
for(const value of ['0','',undefined,NaN,'5.6',-1,12]){
 assert.equal(boxStudy(fake,[{event:'k1',n_defense_box:value}]).length,0)
}
if(existsSync(zip)){
 const files=unzipSync(readFileSync(zip))
 const data=JSON.parse(strFromU8(files['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 const charts=['Charting-2026.csv','2025/Charting-2025.csv'].flatMap(f=>csv.parse(strFromU8(files[f]),{header:true,skipEmptyLines:true}).data)
 const book=boxStudy(rows,charts)
 assert.equal(new Set(book.map(p=>p.r.event)).size,book.length)
 for(const year of [2025,2026])for(const unit of ['SF','OPP']){
  const sample=book.filter(p=>+p.r.season===year&&p.unit===unit)
  assert(sample.length>500)
  const {n,base,adjusted,wins,breakdown,stable}=pairedLoss(sample)
  for(const p of sample){
   assert.equal(p.n,sample.filter(x=>+x.r.w<+p.r.w).length)
   if(p.lift!=null)assert(p.prior>=3&&p.base>0&&p.base<1&&p.adjusted>0&&p.adjusted<1)
  }
  console.log('Box count',year,unit,sample.length,n,base.toFixed(5),adjusted.toFixed(5),wins,breakdown.length,stable)
 }
}
