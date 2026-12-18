import React,{useState,useMemo,useLayoutEffect} from 'react'
import {sources} from '../dropbacks'
import {opponents,gameProfile} from '../opponent'
import {demo,rows} from '../data'
import Drive from './Drive.jsx'
import {ShortSeries} from './Short.jsx'
import {Final} from './Match.jsx'
import {loadMatch,newMatch,plan,retryMatchSave,saveMatch,settlePlay} from './match.js'
export default function GameRoom(props){
 const active=props.game&&!props.retry
 const [m,change]=useState(()=>loadMatch()||newMatch())
 const [after,resolve]=useState(null),[quick,hurry]=useState(false),[storage,ok]=useState(true)
 useLayoutEffect(()=>{
   const retrySave=()=>ok(retryMatchSave())
   retrySave()
   window.addEventListener('focus',retrySave)
   window.addEventListener('pagehide',retrySave)
   return ()=>{
     window.removeEventListener('focus',retrySave)
     window.removeEventListener('pagehide',retrySave)
   }
 },[])
 const dossiers=useMemo(()=>!active||demo?new Map():opponents(rows,sources()),[active])
 const profile=useMemo(()=>!active||demo?{}:gameProfile(rows,sources(),dossiers.get(m.opponent)),[active,dossiers,m.opponent])
 const {model,scout}=profile
 const config=plan(m,model,scout)
 function commit(next){ok(saveMatch(next))}
 function leave(){if(after)change(after);resolve(null);props.setGame(false)}
 function start(){props.setGame(true)}
 function restart(){const next={...newMatch(undefined,m.length),opponent:m.opponent??null};commit(next);change(next);resolve(null);hurry(false)}
 if(props.short)return <ShortSeries source={props.scenario}>{(drill,key)=><Drive key={key} {...props} drill={drill}/>}</ShortSeries>
 if(!active)return <Drive key="lab" {...props} startGame={start} saved={m.records.length>0} final={m.over}/>
 if(m.over)return <>
   {!storage&&<p role="status">Browser storage unavailable. Keep this tab open to retain your final score.</p>}
   <Final m={m} restart={restart} leave={leave} practice={index=>props.trial(m,index)}/>
 </>
 const match={m,after,config,model,quick,hurry,leave,storage,dossiers,profile,
   select(team){
     if(m.records.length||after)return
     const next={...m,opponent:dossiers.has(team)?team:null}
     change(next);commit(next)
   },
   reset(){if(confirm('Start a new game and replace this score and game log? Your study and practice history will stay saved.')){restart();return true}return false},
   length(n){const next={...m,length:n,seconds:n};change(next);commit(next)},
   finish(s){
     const hurry=s.defend?m.q%2===0&&m.seconds<=45&&m.away<=m.home:quick
     const next=settlePlay(m,s,hurry)
     resolve(next);commit(next)
   },
   advance(){
     if(!after)return null
     change(after);resolve(null)
     if(after.awayBall!==m.awayBall)hurry(false)
     return after.over?null:plan(after,model,scout)
   }}
 return <Drive key={m.seed+'/'+(m.opponent||'')} {...props} retry={null} match={match}/>
}
