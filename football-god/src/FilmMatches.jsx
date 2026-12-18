import React,{useMemo,useRef} from 'react'
import {ArrowRight,Columns2} from 'lucide-react'
import {demo,mapped,club,downText,gain,result} from './data'
import {pairedFrames,phaseAddress} from './pairing'
import {similarPlays} from './similar.js'
import './filmMatches.css'

function pairURL(a,b){
 const items=pairedFrames(a,b)
 const overlap=items.findIndex(p=>p.indices.every(i=>i>=0))
 return '#compare/'+a.event+'/'+b.event+'/'+phaseAddress(items,Math.max(0,overlap))
}
export default function FilmMatches({source,other,compare,frame}){
 function remember(e,id){
  if(e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return
  const route='#'+source.event
  const matches={id,panel:menu.current.closest('.analysis')?.scrollTop,
    list:menu.current.closest('.sideBody')?.scrollTop}
  history.replaceState({route,event:source.event,frame,matches,scroll:window.scrollY},'',route)
 }
 const shown=useMemo(()=>demo?[]:similarPlays(source,other?mapped.filter(r=>r.event!==other.event):mapped),[source,other])
 const menu=useRef(null)
 if(!shown.length)return null
 const pair=!!source.frames?.length
 return <details className={'filmMatches'+(other?' pairedMatches':'')} ref={menu}>
  <summary><Columns2 size={15}/>{other?'Find plays like A':'Similar situations'}<span>{shown.length} in 3D</span></summary>
  <div>
   <p>Same down and SF unit. Ranked by yards to go, field position, alignment and opponent. Mapped plays can come from later games or another season.</p>
   <div className="matchChoices">
    {shown.map(({row:r,reasons,differences})=>{
     const title=r.event+' · '+club(r.t)+' vs '+(r.t==='SF'?club(r.opp):'SF')
     const content=<>
      <span>{title}</span>
      <b>{downText(r)} at {r.spot} · {result(r)}{r.y!=null?' '+gain(r):''}</b>
      <small>{reasons.join(' · ')}</small>
      {!!differences.length&&<small className="matchDiff">{differences.join(' · ')}</small>}
      <em>{other?'Set as B':pair?'Compare in 3D':'Open mapped play'} <ArrowRight size={13}/></em>
     </>
     if(other)return <button key={r.event} onClick={()=>{
       compare(source,r)
       menu.current.open=false
       menu.current.querySelector('summary').focus({preventScroll:true})
     }}>{content}</button>
     return <a key={r.event} data-match={r.event} onClick={e=>remember(e,r.event)} href={pair?pairURL(source,r):'#'+r.event}>{content}</a>
    })}
   </div>
  </div>
 </details>
}
