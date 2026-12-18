import {canSlide,protectionName} from './protection.js'
import {calls,lineup} from './playbook.js'

// Choices apply only to the huddle's formation. The playbook can still
// change formation when the user explicitly picks a new play.
export function checks(concept){
 const set=calls[concept]?.set
 return calls.flatMap((c,i)=>c.set===set?[i]:[])
}
export const hotRoutes=[
 ['go','Go','G'],['slant','Slant','T'],['out','Out','O'],['in','In','I'],
 ['curl','Curl','U'],['corner','Corner','R'],['flat','Flat','F']
]
const valid=(value)=>hotRoutes.some(([code])=>code===value)
export const routeName=k=>hotRoutes.find(([name])=>name===k)?.[1]||'Original'
export function normalize(concept,mod){
 if(!mod||concept!==mod.concept||!Number.isInteger(mod.base)||!checks(concept).includes(mod.base))return null
 const routes={}
 if(!calls[concept].run)for(let i=1;i<=5;i++){
   const k=mod.routes?.[i]
   if(valid(k))routes[i]=k
 }
 const slide=canSlide(concept)&&['left','right'].includes(mod.slide)?mod.slide:null
 return mod.base===concept&&!Object.keys(routes).length&&!slide?null:
   Object.freeze({base:mod.base,concept,routes:Object.freeze(routes),...(slide&&{slide})})
}
const ready=s=>s.phase==='ready'&&!s.defend&&!s.kick
export function audible(s,concept){
 if(!ready(s)||!checks(s.concept).includes(concept))return null
 const base=s.adjustment?.base??s.concept
 return {...s,concept,adjustment:normalize(concept,{base,concept})}
}
export function hot(s,i,route){
 if(!ready(s)||calls[s.concept].run||!Number.isInteger(i)||i<1||i>5||(route!==null&&!valid(route)))return null
 const base=s.adjustment?.base??s.concept
 return {...s,adjustment:normalize(s.concept,{base,concept:s.concept,slide:s.adjustment?.slide,routes:{...s.adjustment?.routes,[i]:route}})}
}
export function protect(s,side){
 if(!ready(s)||!canSlide(s.concept)||!['base','left','right'].includes(side))return null
 const {base=s.concept,routes={}}=s.adjustment||{}
 return {...s,adjustment:normalize(s.concept,{base,concept:s.concept,routes,slide:side})}
}
export function routePoints(call,index,kind,spot){
 if(!kind)return call.routes[index-1]
 const [,z0]=lineup(call)[index]
 // On a boot the back must still meet the QB before the new route starts.
 const back=index===5,boot=back&&call.fake
 const sign=boot?1:z0<0?-1:1
 const z=back?sign*5:z0
 const stem=back?(boot?[[-4,.9],[-1,5]]:[[-2,z]]):[]
 const to=shift=>Math.max(-24.4,Math.min(24.4,z+sign*shift))
 const depth=Math.min(8,(107-spot)*.61)
 const bend=Math.max(2,depth*.52)
 const end=Math.min(107-spot,34)
 const path={
   go:[[bend,z],[end,to(1)]],
   slant:[[Math.min(3,bend),z],[Math.min(12,end),to(-11)],[Math.min(20,end),to(-20)]],
   out:[[depth,z],[depth+.7,to(10)]],
   in:[[depth,z],[depth+.4,to(-17)]],
   curl:[[Math.min(depth+2,end-.3),z],[depth-1.6,to(-1.6)]],
   corner:[[depth,z],[Math.min(end,depth+10),to(9)]],
   flat:[[back?-1.5:1.6,to(4)],[2.5,to(15)]]
 }[kind]
 return stem.concat(path)
}

export function adjustmentText(mod,names){
 if(!mod)return ''
 const tags=Object.entries(mod.routes).map(([i,k])=>names[i]+' '+routeName(k))
 if(mod.slide)tags.unshift(protectionName(mod.slide))
 if(mod.base!==mod.concept)tags.unshift(calls[mod.base].name+' → '+calls[mod.concept].name)
 return tags.join(' · ')
}

// These are alignment counts. The reads do not inspect the defense's
// scheme, pressure assignment, or the actions it will take after the snap.
export function look(s){
 const defense=s.players.slice(11)
 const box=defense.filter(p=>Math.abs(p.homeZ)<=5.3&&p.homeX-s.spot<=5).length
 const deep=defense.filter(p=>p.homeX-s.spot>=10).length
 return {box,deep}
}
