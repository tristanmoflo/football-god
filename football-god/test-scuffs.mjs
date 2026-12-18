import assert from 'node:assert/strict'
import {Group,Mesh,PerspectiveCamera,Vector3} from 'three'
import {createAthlete} from './src/athlete.js'
import {capture,makeSnap,skillMove,snap,tick} from './src/drive/engine.js'
import {atMesh,laneInput,readFront} from './src/drive/laneRead.js'
import {movement,visualBall} from './src/drive/motion.js'
import {createTurf} from './src/drive/turf.js'

const field=new Mesh(),scene=new Group(),camera=new PerspectiveCamera()
field.name='Turf'
const turf=createTurf(scene,field),spray=scene.getObjectByName('Turf spray')
const actors=Array.from({length:5},()=>new Group())
const runner=createAthlete({pose:'live',number:28,seed:5})
actors.push(runner)
const shoes=runner.getObjectsByProperty('name','Cleat')
const point=new Vector3()
const frames=[]
function draw(s){
  camera.position.set(s.players[5].x-6,3,s.players[5].z)
  turf.draw(camera,actors,s)
  assert(spray.count<=32)
  if(!s.contact){
    assert(spray.count<=8)
    for(let i=0;i<spray.count;i++){
      const m=spray.instanceMatrix.array.subarray(i*16,i*16+16)
      assert(m.every(Number.isFinite))
      assert(m[13]>0&&m[13]<.065)
      assert(Math.hypot(m[12]-s.scuff.x,m[14]-s.scuff.z)<.57)
    }
  }
  return [spray.instanceMatrix.array.slice(0,16*spray.count),
    spray.count?spray.instanceColor.array.slice(0,3*spray.count):null]
}
let launches=0,maxError=0
for(const concept of [3,8,9,11])for(let scheme=0;scheme<6;scheme++){
  for(const choice of [0,1,2,'left','right','burst']){
    const s=makeSnap({concept,scheme,seed:2,spot:41,down:3,distance:4})
    snap(s)
    let gate
    while(!s.verdict){
      if(atMesh(s)){
        if(typeof choice==='string')skillMove(s,choice)
        else gate=readFront(s).gates[choice]
      }
      tick(s,laneInput(s,gate))
      const a=s.scuff
      if(!a)continue
      if(a.from===s.time){
        assert(Object.isFrozen(a)&&s.phase==='carry')
        const p=s.players[5],i=a.step%2
        runner.position.set(p.x,0,p.z)
        runner.rotation.y=p.heading
        runner.userData.move(movement(s,p,visualBall(s,point)))
        runner.updateMatrixWorld()
        point.set(.15,-.094,i?.022:-.022).applyMatrix4(shoes[i].matrixWorld)
        maxError=Math.max(maxError,Math.hypot(point.x-a.x,point.z-a.z))
        launches++
      }
      if(s.step%5||s.time-a.from>.25)continue
      if(!s.contact&&s.time-a.from>.22)assert.equal(draw(s)[0].length,0)
      else if(scheme===2)frames.push([capture(s),draw(s)])
    }
  }
}
assert(launches>150&&maxError<.05)
const sample=frames.find(([s,[m]])=>!s.contact&&m.length)[0]
for(const [s,expected] of frames.reverse())assert.deepEqual(draw(s),expected)
runner.visible=false
assert.equal(draw(sample)[0].length,0)
runner.visible=true
camera.position.set(sample.scuff.x-24,3,sample.scuff.z)
turf.draw(camera,actors,sample)
assert(!spray.visible)
turf.dispose()
assert.equal(scene.children.length,0)
console.log('Cleat scuffs',launches,'pushes, max toe gap',maxError.toFixed(3),'yd and',frames.length,'backward seeks')
