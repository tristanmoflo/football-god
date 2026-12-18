import assert from 'node:assert/strict'
import {newMatch,plan,settlePlay} from './src/drive/match.js'
import {sideline} from './src/drive/strategy.js'

const m=Object.freeze({...newMatch(7),q:4,seconds:10,away:3,spot:63})
const tip=(props,quick)=>sideline({...m,...props},quick)
for(const props of [{over:true},{awayBall:true},{q:1},{q:3},{seconds:31},{seconds:0}])
 assert.equal(tip(props),null)
assert.equal(tip({seconds:8}).heading,'Field goal to tie')
assert.equal(tip({seconds:1,away:2}).heading,'Field goal for the lead')
assert.equal(tip({seconds:1,spot:51}).detail.startsWith('A 66-yard'),true)
assert.equal(tip({seconds:1,spot:50.99}).heading,'Last snap')
assert.equal(tip({spot:49.9}).heading,'Gain 2 yd to unlock a kick')
assert.equal(tip({q:2,away:8,seconds:4}).heading,'Field goal before halftime')
assert.equal(tip({away:4,seconds:4}).heading,'Touchdown needed')
assert.equal(tip({away:4,down:4}).heading,'Fourth down')
assert.equal(tip({away:7,spot:99,distance:1,down:4}).heading,'Fourth and goal')
assert.equal(tip({down:4}).heading,'Field goal to tie')
assert.equal(tip({away:9}).heading,'Multiple scores needed')
assert.equal(tip({home:4},true).heading,'Turn off hurry-up')
assert.equal(tip({home:4,down:4}).heading,'Protect the lead')

// Verify the huddle recommendation against the same transitions used in play.
const run=(state,time,quick,verdict={})=>settlePlay(state,{
 ...plan(state),verdict:{play:'Run',title:'Run',time,down:2,distance:7,spot:66,gain:3,...verdict}
},quick)
for(const seconds of [5,8,14,15,30])for(const quick of [false,true]){
 const state={...m,seconds,away:7}
 const detail=sideline(state,quick).detail
 const switchNow=detail.startsWith('Switch')
 assert.equal(switchNow,!quick&&seconds<=14)
 const limit=Number(detail.match(/(\d+)s or less/)[1])
 assert.equal(run(state,limit,switchNow||quick).seconds,1)
 assert.equal(run(state,limit+.01,switchNow||quick).over,true)
}
assert.match(tip({seconds:4,away:7},true).detail,/out of bounds/)
assert.equal(run({...m,seconds:4},1,true).over,true)
assert.equal(run({...m,seconds:4},1,true,{outOfBounds:true}).seconds,3)

// The scoreboard can read zero while an untimed conversion is pending.
for(const [away,heading] of [[6,'Extra point for the lead'],[7,'Tie or take the lead'],[8,'Go for two to tie']]){
 const td=run({...m,away,seconds:1},2,false,{touch:true,over:true,title:'Touchdown',spot:100})
 assert(td.tryPlay&&!td.over&&td.seconds===0)
 assert.equal(sideline(td).heading,heading)
}
console.log('Verified late-game advice for kick distance, score, down, huddle runoff and untimed conversions')
