import assert from 'node:assert/strict'
import {similarDowns} from './src/downs.js'

const row=(event,props={})=>({event,game_id:'one',t:'OPP',down:'3',dist:'8',gun:true,k:'Catch',
 converted:true,box:6,rush:4,...props})
const pair=[row('left',{k:'Scramble'}),row('right',{dist:'9',k:'Incomplete',converted:false})]
const rows=[...pair,row('penalty',{flag:'accepted',frames:[1]}),row('open',{rush:3}),
 row('no tag',{rush:undefined}),row('sack',{k:'Sack',converted:false}),row('other',{t:'SF'}),
 row('void',{exclude:true}),row('unofficial',{converted:undefined}),row('short',{dist:'6'}),
 row('run',{k:'Run'}),row('punt',{k:'Punt'}),row('other down',{down:'4'}),
 row('conflict',{chart:'Under center'}),row('pistol',{chart:'Pistol'}),row('blank',{gun:false})]
const chart=r=>r
const sample=similarDowns(rows,pair,chart)
assert.deepEqual(sample.group,{n:6,made:4})
assert.equal(sample.untagged,1)
assert.deepEqual(sample.match,{n:4,made:2})
assert.deepEqual(sample.film.map(r=>r.event),['penalty'])
assert.deepEqual(sample.splits.map(x=>[x.n,x.made]),[[2,1],[1,0],[1,1]])
assert.deepEqual(sample.distances.map(x=>[x.d,x.n,x.made]),[[8,3,2],[9,1,0]])
const rest=similarDowns(rows,pair,chart,true)
assert.deepEqual(rest.match,{n:2,made:1})
assert.equal(rest.splits.at(-1).n,0)
assert.equal(similarDowns(pair,pair,chart,true).match.n,0)
for(const other of rows.slice(6))assert.equal(similarDowns(rows,[pair[0],other],chart),undefined)
assert.equal(similarDowns(rows,[pair[0],pair[0]],chart),undefined)
assert.deepEqual(similarDowns(rows,[pair[0],rows[3]],chart).filters,['6 in the box'])
assert.deepEqual(similarDowns(rows,[pair[0],rows[3]],chart).match,sample.group)
const runs=[row('one',{k:'Run'}),row('two',{k:'Run'})]
assert.equal(similarDowns(runs,runs,chart).splits.length,0)
assert.deepEqual(similarDowns(runs,runs,chart).filters,['6 in the box'])
console.log('Late-down comparisons, missing charts, flags and pair exclusions verified')
