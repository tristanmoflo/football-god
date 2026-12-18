import assert from 'node:assert/strict'
import {changedPlayers} from './src/substitutions.js'

const player=(id,jersey)=>({gsis_id:'00-'+String(9000000+id),team:'LA',side:'defense',jersey})
const left=Object.freeze(Array.from({length:11},(_,i)=>player(i,String(95-i))))
const same=left.map(p=>({...p,team:'LAR',jersey:''})).reverse()
assert.deepEqual(changedPlayers(left,same),{out:[],in:[]})

const right=Object.freeze([...same.slice(4),player(13,null),player(11,'10'),player(12,'2'),player(14,'0')])
const diff=changedPlayers(left,right)
assert.deepEqual(diff.out,left.slice(7).reverse())
assert.deepEqual(diff.in.map(p=>p.jersey),['0','2','10',null])
assert.equal(diff.in.at(-1),right[7])
assert.deepEqual(changedPlayers(right,left),{out:diff.in,in:diff.out})
const invalid=[null,{},[],Array(11),same.slice(1),[...same,same[0]]]
for(const row of [null,same[1],{...same[0],team:'SF'},{...same[0],side:'offense'},
  {...same[0],gsis_id:''},{...same[0],gsis_id:'00-0000000'}]){
 invalid.push([row,...same.slice(1)])
}
for(const bad of invalid){
 assert.equal(changedPlayers(left,bad),null)
 assert.equal(changedPlayers(bad,left),null)
}
console.log('Verified lineup differences, jersey ordering and invalid participant lists')
