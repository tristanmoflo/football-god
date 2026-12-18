import assert from 'node:assert/strict'
import {calls,makeSnap,snap,tick,throwTo,skillMove,capture,recordMoment,compareThrows,compareCoverages} from './src/drive/engine.js'
import {changeDefender,breakOnBall} from './src/drive/defense.js'
import {protect,hot} from './src/drive/audible.js'
import {canSlide} from './src/drive/protection.js'
import {recordDrop} from './src/drive/timing.js'
import {lessons,lessonSource} from './src/drive/lessons.js'
import {recordControl,reconstruct,encodeSnap,validClip,recordings,keepSnap,removeClip,clearPracticeClips} from './src/drive/recording.js'
import {decisionList,materialize} from './src/drive/decisions.js'

const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
const store=new Map()
Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:key=>store.get(key),setItem:(k,v)=>store.set(k,v)}})
try{
 let count=0,ticks=0,defense=0,cuts=0,g
 for(const [concept,c] of calls.entries())for(let n=0;n<4;n++){
  let cfg=makeSnap({concept,seed:n*89+concept,scheme:(concept+n)%6,defend:n===2,spot:23+5*n,distance:5,down:2,game:n===3})
  if(canSlide(concept)&&n===1)cfg=makeSnap(protect(hot(cfg,2,'go'),'right'))
  const s=cfg
  snap(s)
  g={s,record:[capture(s)],actual:[capture(s)],controls:[]}
  if(!s.defend&&!c.run)g.drop={start:capture(s),inputs:[]}
  while(!s.verdict){
   if(s.defend){
    if(s.step===53)changeDefender(s,15)
    if(s.step===66)breakOnBall(s)
    if(s.step===122)changeDefender(s)
   }else if(s.step===173&&n!==3)throwTo(s,2)
   if(!s.defend&&s.phase==='carry'&&!s.skill&&!s.contact){
    g.cutPoint=capture(s)
    if(skillMove(s,'right')){
     g.actual[s.step]=capture(s)
     cuts++
    }
   }
   const input=s.step<25?{}:s.step<100?{x:0,z:-.46}:{x:.6,z:.4*Math.sin(s.time*3)}
   recordControl(g,input)
   if(g.drop)recordDrop(g.drop,s,input)
   tick(s,input)
   const frame=capture(s)
   g.actual.push(frame)
   if(recordMoment(s))g.record.push(frame)
   if(s.throw?.t===s.time)g.release=frame
  }
  if(s.defend)g.choices=compareCoverages(s)
  else if(g.release)g.choices=compareThrows(g.release)
  const data=encodeSnap(g,n===3?'Game':'Practice')
  if(!data)continue
  assert(validClip(data))
  const copy=reconstruct(JSON.parse(JSON.stringify(data)))
  assert(copy,concept+' '+n)
  assert.deepEqual(copy.s.verdict,s.verdict)
  assert.equal(copy.actual.length,g.actual.length)
  for(const [j,frame] of g.actual.entries()){
   const f=copy.actual[j]
   assert.equal(f.step,j)
   assert.equal(frame.defender,f.defender)
   assert.equal(frame.chaser,f.chaser)
   assert.deepEqual(frame.ball,f.ball)
   for(const p of frame.players){
    assert.equal(p.x,f.players[p.i].x)
    assert.equal(p.z,f.players[p.i].z)
   }
   ticks++
  }
  assert.equal(reconstruct({...data,checksum:data.checksum^1}),null)
  assert(!validClip({...data,controls:[]}))
  assert.equal(reconstruct({...data,cfg:{...data.cfg,down:1}}),null)
  assert.equal(reconstruct({...data,cfg:{...data.cfg,distance:7}}),null)
  const altered=structuredClone(data)
  altered.controls[0][1]=.7
  assert.equal(reconstruct(altered),null)
  if(count===1){
   const legacy={...data}
   delete legacy.inputs
   assert(reconstruct(legacy))
  }
  assert(!validClip({...data,command:[-10,15]}))
  assert(!validClip({...data,cfg:{...data.cfg,scheme:-1}}))
  assert(keepSnap(g,data.mode))
  count++;defense+=+s.defend
 }
 assert(count>=45&&cuts>0&&defense>=10)
 const saved=recordings().clips
 assert.equal(saved.length,16)
 removeClip(saved[0].id)
 assert.equal(recordings().clips.length,15)
 clearPracticeClips()
 assert(recordings().clips.length&&recordings().clips.every(c=>c.mode!=='Practice'))
 const prior=JSON.stringify(recordings())
 for(const lesson of lessons){
  const game=reconstruct(lessonSource(lesson),true)
  const item=decisionList(game,lesson.mode==='Drill').find(t=>t.group===lesson.group&&t.name.startsWith(lesson.target))
  assert(item,lesson.id)
  const other=materialize(game,item)
  assert.notDeepEqual(other.verdict,game.s.verdict)
 }
 assert.equal(JSON.stringify(recordings()),prior)
 globalThis.localStorage.setItem=()=>{throw Error('Storage unavailable')}
 assert(!keepSnap(g,'Game'))
 assert(recordings().temporary)
 console.log('Reproduced',count,'recorded snaps across',ticks,'ticks,',defense,'defensive reps,',cuts,'cuts and',lessons.length,'examples')
}finally{
 if(previous)Object.defineProperty(globalThis,'localStorage',previous)
 else delete globalThis.localStorage
}
