import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {strFromU8,unzipSync} from 'fflate'
import {pairedFrames,pairedTimes} from './src/pairing.js'

const play=(names,frame_times)=>({frames:names.split(' ').map(n=>[n]),frame_times})
const indices=sequence=>sequence.map(p=>p.indices)
const snap=play('Snap Pocket Catch Tackle',[0,2,4,5])
const setup=play('Setup Snap Pocket Contact Tackle',[-6,0,2,5,8])
assert.deepEqual(indices(pairedFrames(snap,setup)),[[-1,0],[0,1],[1,2],[2,3],[3,4]])
assert.deepEqual(indices(pairedTimes(snap,setup)),[[-1,0],[0,1],[1,2],[2,-1],[3,3],[-1,4]])
assert.deepEqual(pairedTimes(snap,setup).map(v=>v.phase),['−6 s','0 s','+2 s','+4 s','+5 s','+8 s'])
const kick=pairedFrames(play('Setup Snap Kick Return Down'),play('Setup Snap Kick'))
assert.deepEqual(indices(kick),[[0,0],[1,1],[2,2],[3,-1],[4,-1]])
const crossing=pairedFrames(play('Setup Motion Pocket'),play('Motion Setup Pocket'))
assert.deepEqual(indices(crossing),[[0,-1],[1,0],[-1,1],[2,2]])
const duplicate=play('Setup Snap Snap Pocket',[-.5,0,0,1])
assert.deepEqual(indices(pairedTimes(duplicate,snap)),[[0,-1],[1,0],[2,-1],[3,-1],[-1,1],[-1,2],[-1,3]])
assert.deepEqual(indices(pairedFrames(duplicate,duplicate)),[[0,0],[1,1],[2,2],[3,3]])
for(const malformed of [undefined,[],[1,0],[0,null]]){
 const row=play('Snap Pocket',malformed)
 assert.deepEqual(pairedTimes(row,snap),pairedFrames(row,snap))
}
assert.deepEqual(pairedFrames({},{}),[{phase:'Lineups',indices:[-1,-1]}])

const archive=new URL('../SF-Codex/SF-Charting.zip',import.meta.url)
if(existsSync(archive)){
 const data=JSON.parse(strFromU8(unzipSync(readFileSync(archive))['season.json']))
 const mapped=[...data.rows,...data.history[2025].rows].filter(r=>r.frames?.length)
 for(const a of mapped)for(const b of mapped){
   for(const align of [pairedFrames,pairedTimes]){
     const sequence=align(a,b)
     for(const [side,r] of [a,b].entries()){
       assert.deepEqual(sequence.map(p=>p.indices[side]).filter(i=>i>=0),r.frames.map((_,i)=>i))
     }
     for(const {indices:[i,j]} of sequence){
       assert(i>=0||j>=0)
       if(align===pairedTimes&&i>=0&&j>=0)assert.equal(a.frame_times[i],b.frame_times[j])
     }
   }
 }
 console.log('Phase and time alignment checked across',mapped.length**2,'ordered pairs')
}
