import React from 'react'
import {names} from './engine'
import {spacingAt} from './spacing'
import './spacing.css'

export function SpacingBar({s,focus,choose}){
 const {player,defender,distance}=spacingAt(s,focus)
 return <div className="spacingBar">
  <div role="group" aria-label="Measure defender distance">{names.map((name,i)=>{
    const measure=spacingAt(s,i)
    return <button key={i} aria-label={'Measure '+name} aria-pressed={i===focus} onClick={()=>choose(i)}>
     <b>{name}</b><span>{measure.distance.toFixed(1)}</span>
    </button>
  })}</div>
  <div className="gapRead">
   <b>#{player.number} {names[focus]}</b>
   <span>{distance.toFixed(1)} yd</span>
   <b>#{defender.number}</b>
  </div>
 </div>
}
