import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {createServer} from 'vite'
import {preview} from './src/preview.js'

// Render the real JSX and data loader in memory. Keep the optional local ZIP
// out of transformed module source, error messages and build outputs.
const archive=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
const study=existsSync(archive)&&!process.env.VERCEL
const server=await createServer({
 root:import.meta.dirname,configFile:false,server:{middlewareMode:true,hmr:false,ws:false,watch:null},
 optimizeDeps:{noDiscovery:true},plugins:[{
  name:'pair-report-fixture',enforce:'pre',
  resolveId(id,from){
   if(id==='virtual:study'||id==='virtual:pair-data')return '\0'+id
   if(id==='./data'&&from?.endsWith('/src/PairReport.jsx'))return '\0virtual:pair-data'
  },
  load(id){
   // Add fixture rows to the report's chart lookup only. The real loader
   // still handles all available archive rows, without changing its ZIP.
   if(id==='\0virtual:pair-data')return `
    export * from '/src/data.js'
    import {readTable as table} from '/src/data.js'
    export const extraCharts=[]
    export const readTable=file=>file==='2025/Charting-2025.csv'?table(file).concat(extraCharts):table(file)
   `
   if(id!=='\0virtual:study')return
   return study?
    `import {readFileSync} from 'node:fs';export const extras={},zip=readFileSync(new URL(${JSON.stringify(archive.href)}),'base64')`:
    `export const extras={},zip="${Buffer.from(preview()).toString('base64')}"`
  }
 }]
})
try{
 const {default:PairReport,DownReport}=await server.ssrLoadModule('/src/PairReport.jsx')
 const {participation,mapped,club}=await server.ssrLoadModule('/src/data.js')
 const {extraCharts}=await server.ssrLoadModule('virtual:pair-data')
 const report=(...pair)=>renderToStaticMarkup(createElement(PairReport,{pair}))
 function chart(id,starting_hash,n_offense_backfield,is_motion,is_play_action){
  const event='fixture-chart-'+id
  extraCharts.push({event,game_id:'2025_01_SF_ABC',play_id:id,starting_hash,
   n_offense_backfield,is_motion,is_play_action,n_defense_box:'6'})
  return {event,season:2025,w:'1',game_id:'2025-REG-01',pid:id,k:'Catch',t:'SF',opp:'ABC'}
 }
 const left=chart('101','L','0','TRUE','FALSE')
 const right=chart('102','R','2','FALSE','TRUE')
 const middle=chart('103','M','1','TRUE','TRUE')
 const blank=chart('104','','','','')
 const split=report(left,right)
 assert.match(split,/Hash<\/th><td>Left<\/td><td>Right<\/td>/)
 assert.match(report(middle,left),/Hash<\/th><td>Middle<\/td><td>Left<\/td>/)
 assert.match(split,/In backfield<\/th><td>0<\/td><td>2<\/td>/)
 assert.match(split,/Motion<\/th><td>Yes<\/td><td>No<\/td>/)
 assert.match(split,/Play action<\/th><td>No<\/td><td>Yes<\/td>/)
 for(const partial of [report(left,blank),report(blank,right)]){
  assert.match(partial,/In the box/)
  assert.doesNotMatch(partial,/Hash|In backfield|Motion|Play action/)
 }
 for(const mismatch of [{w:'2'},{opp:'XYZ'},{pid:'999'}]){
  assert.equal(report(left,{...right,...mismatch}),'')
 }
 const [a,b]=['fixture-a','fixture-b'].map(event=>({event,season:2025,game_id:'test',pid:event,k:'Catch',t:'SF',opp:'ABC'}))
 assert.equal(report(a,b),'')
 assert.equal(report({...a,chart:'Shotgun'},b),'')
 assert.equal(report({...a,chart:'Shotgun'},{...b,chart:'Under center',gun:true}),'')
 const ids=offset=>Array.from({length:11},(_,i)=>'00-'+(9000000+offset+i))
 function set(r,overrides={}){
  participation.set(r.event,{game_id:r.game_id,play_id:r.pid,offense_team:'SF',defense_team:'ABC',
   n_offense:'11',n_defense:'11',offense_players:ids(0).join(';'),defense_players:ids(20).join(';'),
   route:'GO',...overrides})
 }
 set(a)
 set(b,{offense_players:ids(0).reverse().join(';'),defense_players:ids(21).join(';'),route:'SLANT'})
 const both=report(a,b)
 assert.match(both,/Same 11 on SF offense/)
 assert.equal(both.match(/<li>/g)?.length,2)
 assert.doesNotMatch(report(a,a),/pairDelta/)
 assert.match(both,/ABC defense · 10 of 11 in common/)
 assert.match(both,/class="different".*Route.*Go.*Slant/)
 assert.equal(report(a,{...b,exclude:true}),'')
 assert.equal(report(a,{...b,k:'Timeout'}),'')
 assert.doesNotMatch(report(a,{...b,k:'Run'}),/Route/)
 set(b,{offense_players:ids(1).join(';'),route:''})
 assert.match(report(a,b),/SF offense · 10 of 11 in common/)
 assert.doesNotMatch(report(a,b),/Route/)
 for(const overrides of [{n_offense:'10'},{offense_players:ids(0).slice(1).join(';')},
   {offense_players:ids(0).fill(ids(0)[0],1,2).join(';')},{offense_players:ids(20).join(';')}]){
  set(b,overrides)
  assert.doesNotMatch(report(a,b),/SF offense/)
 }
 set(b,{play_id:'wrong'})
 assert.equal(report(a,b),'')
 set(b,{game_id:'wrong'})
 assert.equal(report(a,b),'')

 if(study){
  const late=mapped.find(r=>r.k==='Run'&&+r.down===3&&r.gun&&!r.exclude&&typeof r.converted==='boolean'&&r.chart?.startsWith('Shotgun'))
  if(late){
   const other={...late,event:'fixture-other'}
   const html=renderToStaticMarkup(createElement(DownReport,{pair:[late,other]}))
   assert.match(html,/Similar downs/)
   assert.match(html,/Exclude these two plays/)
   assert.equal(renderToStaticMarkup(createElement(DownReport,{pair:[late,late]})),'')
  }
  // Find repeated personnel independently of event IDs or preset labels.
  const seen=new Map()
  let matches=0,charted=0
  for(const r of mapped){
   const p=participation.get(r.event)
   if(!p||r.exclude||!['Run','Catch'].includes(r.k)||+p.n_offense!==11)continue
   const ids=p.offense_players.split(';').sort()
   if(ids.length!==11||new Set(ids).size!==11||ids.includes(''))continue
   const key=club(r.t)+'/'+ids.join(';')
   if(seen.has(key)){
    const first=seen.get(key),html=report(first,r)
    assert(html.includes('Same 11 on '+club(r.t)+' offense'))
    if(html.includes('In the box')){
     assert.doesNotMatch(report(first,{...r,w:0}),/In the box/)
     charted++
    }
    matches++
   }
   seen.set(key,r)
  }
  assert(charted>0)
  console.log('Verified repeated offensive personnel across',matches,'mapped pairs and',charted,'paired box counts')
 }
 console.log('Verified paired report omissions, joins, shared tags and lineup changes')
}finally{await server.close()}
