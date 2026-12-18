import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import csv from 'papaparse'
import {lineupsFor} from './src/lineups.js'
import {collectDropbacks} from './src/pocket.js'
import {lineRecords,groupLines,linePeers,matchedLines,lineSensitivity,lineFilm} from './src/lineStudy.js'

const positions=['LT','LG','C','RG','RT','TE','WR','WR','WR','QB','RB']
const offense=positions.map((position,i)=>({gsis_id:'p'+i,full_name:'Player '+i,jersey:String(50+i),side:'offense',team:'LAR',position}))
const book=offense.map(p=>({team:'LA',game_id:'g',gsis_id:p.gsis_id,number:p.jersey}))
const play={r:{t:'LA',game_id:'g',season:2025,down:2,k:'Catch'},team:'LAR',passer:'Q',band:'3–6',rush:4,action:false,pressure:true}
const record=(players=offense,roster=book,d=play)=>lineRecords([d],()=>players,roster)[0]
const change=(i,patch)=>offense.map((p,j)=>i===j?{...p,...patch}:p)
const five=record()
assert.equal(five.unit,'LAR/p0/p1/p2/p3/p4')
assert.equal(record([...offense].reverse().concat({...offense[0],side:'defense'})).unit,five.unit)
assert.equal(record([]).reason,'No lineup')
for(const players of [
 offense.slice(1),offense.concat(offense[0]),change(10,{gsis_id:'p4'}),change(9,{gsis_id:''}),
 change(0,{position:'TE'}),change(3,{jersey:'99'}),change(4,{team:'SF'}),change(6,{position:''}),change(8,{full_name:''})
])assert.equal(record(players).reason,'Incomplete or conflicting')
for(const roster of [
 book.slice(1),book.concat(book[0]),[{...book[0],game_id:'h'},...book.slice(1)],
 [{...book[0],team:'SF'},...book.slice(1)]
])assert(!record(offense,roster).unit)

// The same five IDs stay together even if a number changes between games.
const next=record(change(1,{jersey:'99'}),book.map((p,i)=>({...p,game_id:'h',number:i===1?'99':p.number})),
 {...play,r:{...play.r,game_id:'h'},pressure:null})
const swap=record(change(4,{gsis_id:'other'}),book.concat({...book[4],gsis_id:'other'}))
const six=record(change(5,{position:'OL'}))
const seven=record(change(5,{position:'G'}).map((p,i)=>i===6?{...p,position:'T'}:p))
const groups=groupLines([record([]),five,next,{...five,pressure:false},swap,six,seven])
assert.equal(groups.length,4)
const [first]=groups
const {n,tags,pressures,pressure}=first.stats
assert.deepEqual([first.games,n,tags,pressures,pressure],[2,3,2,1,.5])
const peer=groups.find(g=>g.unit===swap.unit)
const twoChanges={...peer,line:peer.line.map((p,i)=>i===1?{...p,gsis_id:'another'}:p)}
assert.deepEqual(linePeers(first,[...groups,twoChanges,{...peer,team:'SF'}]),[peer])
assert.deepEqual(linePeers(groups.find(g=>g.unit===six.unit),groups),[])
assert.deepEqual(linePeers(undefined,groups),[])

// One shared situation is weighted once, another twice. A game with no
// known pressure tags contributes neither to the rate nor to omissions.
const drop=(game_id,rush,pressure)=>({...play,r:{...play.r,game_id},rush,pressure})
const a={rows:[drop('a',4,true),drop('a',4,false),drop('b',5,false),drop('b',5,false),drop('x',5,null)]}
const b={rows:[drop('c',4,false),...Array.from({length:4},()=>drop('c',5,true))]}
const m=matchedLines(a,b)
assert.deepEqual(m.n,[4,5])
assert.deepEqual(m.cells.map(c=>[c.w,c.hits]),[[1,[1,0]],[2,[0,4]]])
assert.equal(m.weight,3)
assert.deepEqual(m.rates,[1/6,2/3])
assert.equal(m.delta,-.5)
assert.equal(matchedLines(b,a).delta,.5)
assert.equal(matchedLines(a,b,'c').delta,null)
assert.deepEqual(lineSensitivity(a,b),{games:3,valid:2,lo:-1,hi:.5})
const one={rows:[play]}
assert.deepEqual(lineSensitivity(one,one),{games:1,valid:0,lo:null,hi:null})
for(const patch of [{pressure:null},{rush:null},{rush:0},{action:null},{passer:'Unknown'},{band:''}]){
 const missing={rows:[{...play,...patch}]}
 assert.deepEqual(matchedLines(missing,missing).rates,[null,null])
}
for(const patch of [{passer:'R'},{team:'SF'},{action:true},{band:'1–2'},{rush:5},
 {r:{...play.r,season:2026}},{r:{...play.r,down:3}}]){
 assert.equal(matchedLines(one,{rows:[{...play,...patch}]}).weight,0)
}

const zip=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(zip)){
 const files=unzipSync(readFileSync(zip))
 const table=name=>csv.parse(strFromU8(files[name]),{header:true,skipEmptyLines:true}).data
 const both=name=>[name,'2025/'+name].flatMap(table)
 const data=JSON.parse(strFromU8(files['season.json']))
 const rows=data.rows.concat(data.history['2025'].rows)
 const rosters=both('Gamebook-Rosters.csv')
 const ftn=new Map(table('2025/Participation.csv').map(p=>[p.event,p]))
 const pro=new Map()
 for(const p of table('NFL-Pro-Lineups.csv')){
  if(!pro.has(p.event))pro.set(p.event,[])
  pro.get(p.event).push({...p,provider:'NFL Pro'})
 }
 const drops=collectDropbacks(rows,both('Events.csv'),table('Charting-2026.csv').concat(table('2025/Charting-2025.csv')),ftn)
 const records=lineRecords(drops,r=>lineupsFor(r.event,ftn,pro),rosters)
 const units=groupLines(records)
 const byEvent=new Map(units.flatMap(g=>g.rows.map(d=>[d.r.event,g])))
 assert.equal(records.length,drops.length)
 assert.equal(byEvent.size,records.filter(d=>d.unit).length)
 assert(byEvent.size>0&&byEvent.size<drops.length)
 // Check jerseys in the opposite direction, from gamebook numbers to IDs.
 const club=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
 const jerseys=new Map(rosters.map(p=>[[p.game_id,club(p.team),p.number].join('/'),p.gsis_id]))
 const positions=new Set(['OL','LT','RT','T','LG','RG','G','C'])
 for(const d of records){
  const offense=lineupsFor(d.r.event,ftn,pro).filter(p=>p.side==='offense')
  const ids=offense.filter(p=>positions.has(p.position)).map(p=>p.gsis_id).sort()
  const g=byEvent.get(d.r.event)
  if(!offense.length){assert(!g);continue}
  assert.equal(new Set(offense.map(p=>p.gsis_id)).size,11)
  assert.deepEqual(g.line.map(p=>p.gsis_id),ids)
  assert.equal(g.team,club(d.r.t))
  for(const p of d.line)assert.equal(jerseys.get([d.r.game_id,g.team,p.jersey].join('/')),p.gsis_id)
  assert.equal(d.pressure,({TRUE:true,FALSE:false})[ftn.get(d.r.event)?.was_pressure]??null)
 }
 let paired=0
 for(const g of units){
  assert.equal(g.stats.tags,g.rows.filter(d=>d.pressure!==null).length)
  assert.equal(g.stats.pressures,g.rows.filter(d=>d.pressure===true).length)
  assert.equal(g.stats.sacks,g.rows.filter(d=>d.r.k==='Sack').length)
  const ids=new Set(g.line.map(p=>p.gsis_id))
  const peers=units.filter(h=>h.team===g.team&&ids.size===5&&h.line.length===5&&h.line.filter(p=>!ids.has(p.gsis_id)).length===1)
  assert.deepEqual(linePeers(g,units),peers)
  for(const h of peers){
   const match=matchedLines(g,h)
   const clips=lineFilm(match)
   assert.equal(clips.length,match.cells.reduce((n,{rows})=>n+rows.reduce((prod,list)=>prod*list.filter(d=>d.r.frames?.length).length,1),0))
   for(const [i,pair] of clips.entries()){
    const {left,right,contrast,index}=pair
    assert(left.r.frames?.length&&right.r.frames?.length)
    assert(match.cells[index].rows[0].includes(left)&&match.cells[index].rows[1].includes(right))
    assert.equal(contrast,left.pressure!==right.pressure)
    if(i&&contrast)assert(clips[i-1].contrast)
   }
   if(!match.weight)continue
   paired++
   // Verify each play contributes min(1, other count / own count) to its unit.
   const usable=d=>d.pressure!=null&&d.rush>0&&d.action!=null&&d.passer!=='Unknown'&&d.band
   const inputs=[g,h].map(v=>v.rows.filter(usable))
   for(const [i,input] of inputs.entries()){
    let weight=0,hits=0,n=0
    for(const d of input){
     const similar=e=>e.r.season===d.r.season&&e.passer===d.passer&&e.r.down===d.r.down&&e.band===d.band&&e.rush===d.rush&&e.action===d.action
     const w=Math.min(1,inputs[1-i].filter(similar).length/input.filter(similar).length)
     if(w>0)n++
     weight+=w
     if(d.pressure)hits+=w
    }
    assert.equal(n,match.n[i])
    assert(Math.abs(weight-match.weight)<1e-9)
    assert(Math.abs(hits/weight-match.rates[i])<1e-9)
   }
  }
 }
 assert(paired>0)
 console.log('Verified',byEvent.size,'linked dropbacks in',units.length,'offensive line groups and',paired/2,'matched comparisons')
}
