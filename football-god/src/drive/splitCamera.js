const {min,max,hypot,sqrt}=Math
function follow(s){
 const p=s.carrier>=0?s.players[s.carrier]:s.ball
 const y=s.carrier<0?max(1,s.ball.y):1
 return {x:p.x,y,z:p.z}
}
// Both eyes use the same coordinates in Locked mode. Keep the two
// points of action framed even when the throws go to opposite sidelines.
export function splitCamera(s,other,aspect,eye,target){
 const a=follow(s),b=other?follow(other):a
 const gap=hypot(a.x-b.x,a.z-b.z,a.y-b.y)
 const spread=max(0,1.05/aspect-1)
 const flight=s.phase==='flight'||other?.phase==='flight'
 const cx=(a.x+b.x)/2,cz=(a.z+b.z)/2
 const pr=!!(s.carrier===0&&(!other||other.carrier===0))
 const lead=flight?1:pr?1.6:.85
 const base=pr?11.2:flight?9.8:8.8
 const dist=base*(1+spread*.64)+gap*max(1.7,1.62/aspect)
 const tx=min(102,cx+lead),ty=max(.85,(a.y+b.y)*.5)
 target.set(tx,ty,cz)
 const back=min(dist*.79,tx+9.1),side=min(dist*.38,28.5-cz)
 eye.set(tx-back,ty+sqrt(max(1,dist*dist-back*back-side*side)),cz+side)
}
