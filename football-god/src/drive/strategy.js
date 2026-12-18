import {fgLength} from './match.js'

// Use only the score, clock and field position visible before the snap.
// The kick button's distance limit says nothing about a kick's success.
export function sideline(m,quick=false){
 const {q,seconds,down,spot}=m
 if(m.over||m.awayBall)return null
 const deficit=m.away-m.home
 if(m.tryPlay){
  if(q!==4)return null
  if(deficit===2)return {heading:'Go for two to tie',detail:'The try from the 2 is untimed. An extra point leaves Forge one behind.'}
  if(deficit===1)return {heading:'Tie or take the lead',detail:'An extra point ties it. Converting from the 2 puts Forge ahead by one.'}
  if(deficit===0)return {heading:'Extra point for the lead',detail:'A successful kick puts Forge up one. Ties stand after four quarters.'}
  if(deficit===-2&&seconds>0)return {heading:'Protect a two-point lead',detail:'Going for two can put Forge up four. A kick leaves Harbor a field goal from a tie.'}
  return null
 }
 if((q!==2&&q!==4)||seconds>30||seconds<=0)return null
 const fourth=down===4
 const huddle=quick?3:13
 // At least one second is charged for a live play. A change of possession
 // stops the clock, even when the runner was tackled inbounds.
 if(q===4&&deficit<0){
  if(seconds===1)return {heading:'Last snap',detail:'Protect the ball and avoid a safety. The clock expires on this play.'}
  if(fourth)return {heading:'Protect the lead',detail:'A stop gives Harbor the ball immediately. Only a conversion inbounds can drain the huddle clock.'}
  return {heading:quick?'Turn off hurry-up':'Keep the clock moving',
   detail:seconds<=14?'Stay inbounds and keep possession. A 13s huddle runs out the clock.':'Stay inbounds and keep possession to burn 13s between snaps.'}
 }
 const kick=fgLength(spot)
 const half=q===2
 const canKick=half||deficit<=3
 const goal=half?'before halftime':deficit===3?'to tie':'for the lead'
 if(canKick&&kick<=66&&(fourth||seconds<=8)){
  return {heading:'Field goal '+goal,detail:`A ${Math.round(kick)}-yard attempt is available. `+
   (fourth?'A failed fourth down gives Harbor the ball.':'The play can finish after the clock hits zero.')}
 }
 if(!half&&deficit>8){
  if(seconds===1)return {heading:'Last snap',detail:'A touchdown and two-point conversion can close the gap by at most eight.'}
  return {heading:'Multiple scores needed',
   detail:deficit<=11&&kick<=66?'A field goal cuts the gap to one score. Harbor gets the next possession.':'Target the end zone quickly. Harbor gets the next possession after the try.'}
 }
 const needTD=!half&&deficit>3
 if(seconds===1)return {heading:'Last snap',detail:'Target the end zone. A touchdown still earns an untimed try.'}
 if(fourth&&spot+m.distance>=100)return {heading:'Fourth and goal',detail:'Target the end zone. A field goal leaves Forge behind.'}
 if(fourth)return {heading:'Fourth down',detail:`Gain ${Math.ceil(m.distance)} yd to keep possession. `+
  (needTD?'A field goal leaves Forge behind.':'A punt gives Harbor the ball.')}
 const heading=needTD?'Touchdown needed':kick>66?`Gain ${Math.ceil(kick-66)} yd to unlock a kick`:'Set up the kick'
 if(seconds<=4)return {heading,detail:'Even a 3s huddle uses the remaining clock. Score or get out of bounds with time left.'}
 if(!quick&&seconds<=14)return {heading,detail:`Switch to hurry-up. An inbounds play of ${seconds-4}s or less leaves time for another snap.`}
 return {heading,detail:`Keep an inbounds play to ${seconds-huddle-1}s or less to leave time after the ${huddle}s huddle.`}
}
