import assert from 'node:assert/strict'
import {Group} from 'three'
import {createBoards} from './src/drive/board.js'
import {newMatch} from './src/drive/match.js'

// Keep the Three.js meshes and real texture version counter. Record only
// the canvas labels and possession marks, without a browser or GPU.
const labels=[],marks=[],parent=new Group()
const ctx={
  save(){},restore(){},translate(){},scale(){},transform(){},fillRect(){},
  beginPath(){},lineTo(){},closePath(){},fill(){},
  createLinearGradient(){return {addColorStop(){}}},
  fillText(value){labels.push(value)},
  ellipse(x){marks.push(x)}
}
const original=Object.getOwnPropertyDescriptor(globalThis,'document')
let update
try{
  globalThis.document={createElement(tag){
    assert.equal(tag,'canvas')
    return {getContext(){return ctx}}
  }}
  update=createBoards(parent)
}finally{
  if(original)Object.defineProperty(globalThis,'document',original)
  else delete globalThis.document
}
const screens=parent.children.find(mesh=>mesh.material.map)
assert.equal(screens.count,2)
const map=screens.material.map
function draw(state,cached=false){
  labels.length=marks.length=0
  const before=map.version
  update(state)
  assert.equal(map.version,before+(cached?0:1))
  if(cached)assert.deepEqual([labels,marks],[[],[]])
  return {labels:[...labels],marks:[...marks]}
}

const snap={phase:'ready',time:0,spot:50,down:3,distance:2.1}
assert.deepEqual(draw(snap),{
  labels:['FORGE','HARBOR','DRIVE LAB','3RD & 3','FOOTBALL GOD','OFFENSE','MIDFIELD'],marks:[]
})
assert.deepEqual(draw({...snap,defend:true,spot:98,distance:2}).labels.slice(-4),
  ['3RD & GOAL','FOOTBALL GOD','DEFENSE','OPP 2'])

const game={...newMatch(1),q:4,seconds:61,home:7,away:3}
const live={...snap,phase:'read',spot:42.5,scoreboard:game,time:1.2}
const first=draw(live)
assert.deepEqual(first.labels,['FORGE','7','HARBOR','3','Q4','1:00','FOOTBALL GOD','3RD & 3','OWN 42.5'])
assert.equal(first.marks.length,1)
draw(live,true)
draw({...live,time:1.9},true)
assert.equal(draw({...live,time:2}).labels[5],'0:59')
assert.equal(draw({...live,time:62}).labels[5],'0:00')
assert.deepEqual(draw(live),first)
const away=draw({...live,scoreboard:{...game,awayBall:true}})
assert.equal(away.marks.length,1)
assert(away.marks[0]>first.marks[0])

const attempt={...live,tryPlay:true,spot:85,scoreboard:{...game,home:13,tryPlay:true}}
assert.deepEqual(draw({...attempt,pendingTry:true}).labels.slice(4),['TRY','1:01','FOOTBALL GOD','TRY PENDING',''])
assert.deepEqual(draw({...attempt,kick:{kind:'PAT'}}).labels.slice(-2),['EXTRA POINT','OPP 15'])
assert.deepEqual(draw({...attempt,spot:98}).labels.slice(-2),['TWO POINTS','OPP 2'])
for(const [home,away,result] of [[7,3,'FORGE WINS'],[7,10,'HARBOR WINS'],[7,7,'TIE GAME']]){
  const scoreboard={...game,over:true,seconds:0,home,away}
  assert.deepEqual(draw({...live,scoreboard}),{
    labels:['FORGE',String(home),'HARBOR',String(away),'FINAL','0:00','FOOTBALL GOD',result,''],marks:[]
  })
}
assert.deepEqual(draw(live),first)
console.log('Verified end-zone displays in practice, live play, tries, final scores and reverse seek')
