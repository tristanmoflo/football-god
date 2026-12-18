import assert from 'node:assert/strict'
import {isSnap,pairedFrames,pairedTimes,phaseAddress,bookmarkedPhase} from './src/pairing.js'

const row=(labels,frame_times)=>({frames:labels.map(label=>[label]),frame_times})
const at=(a,b)=>pairedFrames(a,b).map(s=>s.indices)
const short=row(['Set','Snap','Drop','Out'],[-1,0,1,7])
const deep=row(['Set','Cross','Snap and drop','Pocket','Pursuit','Tackle'],[-4,-1,0,1,5,6])
const before=structuredClone([short,deep])
const pairs=[[0,0],[-1,1],[1,2],[2,3],[-1,4],[3,5]]
assert.deepEqual(at(short,deep),pairs)
assert.deepEqual(at(deep,short),pairs.map(([i,j])=>[j,i]))
assert.equal(pairedFrames(deep,short)[2].phase,'Snap')
assert.deepEqual([short,deep],before)
assert.deepEqual(pairedTimes(short,deep).map(s=>s.indices),
  [[-1,0],[0,1],[1,2],[2,3],[-1,4],[-1,5],[3,-1]])

// Only an explicit snap label supplies a snap in phase mode.
for(const name of ['Setup','Exchange','Drop','Motion at snap']){
  assert.equal(isSnap(name),false)
  const missing=row([name,'Tackle'],[0,5])
  assert.deepEqual(pairedFrames(missing,deep).find(s=>s.phase==='Snap').indices,[-1,2])
}

// The last live actions align even if only one cut carries on afterward.
for(const [a,b,tail] of [
  ['Sack','Incomplete','After play'],
  ['Landing','Out','Spot'],
  ['Stop','Down','Rise'],
  ['Boundary','Pile','After tackle']
]){
  const left=row(['Snap','Run',a])
  const right=row(['Snap','Drop','Step',b,tail])
  assert.deepEqual(at(left,right),[[0,0],[1,1],[-1,2],[2,3],[-1,4]])
  assert.equal(pairedFrames(left,right).at(-1).phase,'After play')
}

// A landing with a run still ahead belongs to the developing play.
assert.deepEqual(at(
  row(['Snap','Throw','Catch','Landing','Run','Out']),
  row(['Snap','Pocket','Catch','Turn','Run','Tackle'])
),[[0,0],[1,1],[2,2],[3,3],[4,4],[5,5]])
const updated=pairedFrames(short,deep)
for(const [i,p] of updated.entries()){
 const [,value,key]=phaseAddress(updated,i).split('/')
 assert.equal(bookmarkedPhase(short,deep,updated,value,key),p)
}
assert.equal(bookmarkedPhase(short,deep,updated,'99999'),updated.at(-1))
assert.equal(bookmarkedPhase(short,deep,updated,'NaN'),updated[0])
assert.equal(bookmarkedPhase(short,deep,updated,'1','1,2'),updated[2])
for(const [i,p] of pairedFrames(short,deep,true).entries()){
 const now=bookmarkedPhase(short,deep,updated,String(i))
 assert(now.indices.some((n,k)=>n>=0&&n===p.indices[k]))
}
