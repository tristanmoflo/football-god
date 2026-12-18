import assert from 'node:assert/strict'
import * as T from 'three'
import {sidelines} from './src/drive/sideline.js'
import {makeSnap,snap,tick,capture} from './src/drive/engine.js'

const parent=new T.Group()
const place=sidelines(parent,[{primary:'#c51a37',secondary:'#fff5da',helmet:'#bda064',pants:'#e5bf74'},
 {primary:'#f7f8ff',secondary:'#102842',helmet:'#192b4b',pants:'#162d53'}],new T.MeshBasicMaterial())
const meshes=parent.children[0].children
assert.equal(meshes.length,4)
function inspect(s,cam){
 place(s,cam)
 const [box,posts,heads,shadows]=meshes
 for(const m of meshes){
   const buffer=m.instanceMatrix.array
   for(let i=0;i<16*m.count;i+=16){
    const x=buffer[i+12],y=buffer[i+13],z=buffer[i+14]
    if(y===-10)continue
    assert(Number.isFinite(x+y+z)&&y>=0&&y<3.1)
    assert(Math.abs(z)>80/3||x< -10||x>110)
   }
 }
 assert(shadows.count>=95&&shadows.count<=104)
 return meshes.map(m=>m.instanceMatrix.array.slice(0,16*m.count))
}
const s=makeSnap({concept:8}),cam={x:18,y:3,z:-2}
snap(s)
while(s.time<.9)tick(s)
const point=capture(s),a=inspect(s,cam)
while(!s.verdict)tick(s)
const b=inspect(s,cam)
assert.notDeepEqual(a,b)
assert.deepEqual(inspect(point,cam),a)
for(const spot of [1,25,97,99.9])for(const down of [1,2,3,4]){
 const state=makeSnap({spot,down})
 inspect(state,{x:spot,y:2,z:29})
 inspect({...state,kick:{kind:'Punt'}},cam)
}
console.log('Verified four sideline batches, field clearance and deterministic reverse seek')
