import assert from 'node:assert/strict'
import {driveInput} from './src/drive/input.js'
import {makeSnap,snap,tick,steering} from './src/drive/engine.js'
import {defenseStick} from './src/drive/defense.js'

const near=(a,b)=>assert(Math.abs(a-b)<1e-9,`${a} vs ${b}`)
for(const defend of [false,true]){
  const s=makeSnap({defend})
  const dir=defend?-1:1
  for(const [view,dx,dz,explicit] of [
    ['Map',0,-1],['Field level',dir*4.15,-dir*5.45],['Sideline',7,-23],
    ['Field level',dir*.4,-dir*7,true],['Sideline',7,-41,true]
  ]){
    const facing=explicit?{x:dx,z:dz}:undefined
    const stick=(x,z,touch={})=>driveInput(s,view,x,z,touch,facing)
    assert.deepEqual(stick(0,0),{})
    for(const [up,right] of [[1,0],[0,1],[-1,0],[0,-1],[.3,.4]]){
      const {x,z}=stick(up,right,{x:-1,z:-1})
      near((x*dx+z*dz)/Math.hypot(dx,dz),up)
      near((z*dx-x*dz)/Math.hypot(dx,dz),right)
      assert.deepEqual(stick(0,0,{x:up,z:right}),{x,z})
    }
    // Verify actual motion of the controlled athlete in the simulation.
    const play=makeSnap({defend,defender:21})
    const actor=play.players[defend?21:0]
    snap(play)
    for(let i=0;i<20;i++)tick(play,stick(1,0))
    assert((actor.x-actor.homeX)*dx+(actor.z-actor.homeZ)*dz>0)
  }
  for(const view of ['Wide','Pocket','Sky']){
    for(const phase of ['read','carry']){
      s.phase=phase
      for(const args of [[0,0,{}],[0,1,{}],[1,-1,{}],[0,0,{x:0,z:.6}]]){
        const old=defend?defenseStick(view,...args):steering(s,...args)
        assert.deepEqual(driveInput(s,view,...args),old)
      }
    }
  }
  const held={x:1,z:0}
  const field=driveInput(s,'Field level',0,0,held)
  const map=driveInput(s,'Map',0,0,held)
  assert(field.x*dir>0&&field.z*dir<0)
  near(map.x,0)
  near(map.z,-1)
  assert.deepEqual(held,{x:1,z:0})
}
console.log('Camera-relative movement, held drags, idle assistance and map controls passed')
