import {useReportHistory} from './reportHistory'
import React,{useMemo,useState,useRef,useLayoutEffect} from 'react'
import {ChevronRight,Gamepad2,Download,ArrowUpRight} from 'lucide-react'
import {rows,club,downText,seasonWeek,label,download} from './data'
import {sources} from './dropbacks'
import {distanceBand} from './pocket'
import {opponents,directions,targets,area,leading,offense,rushKey} from './opponent'
import {loadMatch} from './drive/match'
import './Opponent.css'

const ratio=(n,total)=>total?Math.round(100*n/total)+'%':'—'
const tally=(list,test)=>list.filter(test).length
const empty={down:'',band:'',score:'',game:'',subset:'',mapped:false}
const rushes=['Under 4','4','5','6+','Unknown']
const labels=['Left end','LT','LG','Middle','RG','RT','Right end']
const days=['All downs','1st down','2nd down','3rd down','4th down']
const bands=['1–2','3–6','7–10','11+']
const isRun=r=>r.k==='Run'
const gain=r=>['INT','Incomplete'].includes(r.k)?0:Number.isFinite(r.y)?r.y:null
function Tile({items,denom,name,code,select,chosen}){
 const n=items.length
 const known=items.map(gain).filter(Number.isFinite)
 const yards=known.length?known.reduce((sum,y)=>sum+y,0)/known.length:null
 return <button className="oppTile" disabled={!n} aria-pressed={chosen===code} onClick={()=>select(code)}
   style={{'--share':denom?Math.sqrt(n/denom):0}}>
   <small>{name}</small><b>{n||'—'}</b><span>{ratio(n,denom)}</span>
   <em>{yards==null?'—':yards.toFixed(1)+' yd'}</em>
 </button>
}

export default function Opponent({row,go,resume={},launch}){
 const book=useMemo(()=>opponents(rows,sources()),[])
 const current=book.has(resume.team)?resume.team:club(row.opp)
 const [team,setTeam]=useState(book.has(current)?current:book.keys().next().value)
 const [defense,swap]=useState(!!resume.defense)
 const [state,set]=useState({...empty,...resume.filters})
 const results=useRef(),box=useRef()
 const {game,band,down,score,subset,mapped}=state
 const setup=book.get(team)
 const saved=loadMatch()
 useLayoutEffect(()=>{if(results.current)results.current.scrollTop=resume.offset||0},[])
 useReportHistory('#scout',row,{team,defense,filters:state},results)
 if(!setup)return <main className="oppPage">No comparable snaps available.</main>
 const source=defense?setup.front.map(v=>v.r):setup.attack
 const tags=new Map(setup.front.map(x=>[x.r.event,x]))
 const all=source.filter(r=>(!game||r.game_id===game)&&(!band||distanceBand(+r.dist)===band)&&(!down||+r.down===+down)&&
  (!score||leading(r)===+score))
 const runs=all.filter(isRun),throws=all.filter(r=>offense(r)==='Throw')
 const group=r=>defense?rushKey(tags.get(r.event)?.rush):area(r)
 const other=['Scramble','Sack','Unlocated throw','Unlocated run']
 const list=all.filter(r=>(!subset||group(r)===subset)&&(!mapped||r.frames?.length))
 const extra=tally(all,r=>tags.get(r.event)?.rush>=5),four=tally(all,r=>tags.get(r.event)?.rush===4)
 const sacks=tally(all,r=>r.k==='Sack')
 const aimed=throws.filter(r=>targets.includes(r.dir)),deep=tally(aimed,r=>r.dir.startsWith('deep'))
 const info=defense?
   [['SF dropbacks',all.length],['Sent 5+',ratio(extra,extra+four),extra+' / '+(extra+four)+' with 4+ rushers'],['Sacks',sacks],['Mapped',tally(all,r=>r.frames?.length)]]:
   [['Snaps',all.length],['Runs',ratio(runs.length,all.length),runs.length+' / '+all.length],['Deep throws',ratio(deep,aimed.length),deep+' / '+aimed.length],['Mapped',tally(all,r=>r.frames?.length)]]
 function choose(diff){set({...state,subset:'',...diff});if(results.current)results.current.scrollTop=0}
 function select(code){
  choose({subset:subset===code?'':code})
  if(innerWidth<901)box.current?.scrollIntoView({block:'start'})
 }
 function tile(choices,denom,names){
  return choices.map((d,i)=><Tile key={d} items={all.filter(r=>group(r)===d)} denom={denom} name={names?.[i]||d} code={d} chosen={subset} select={select}/>)
 }
 function save(){
  const data=list.map(r=>({event:r.event,team:club(r.t),sourceTeam:r.t,game:r.game_id,q:r.q,clock:r.clock,down:r.down,distance:r.dist,
    offenseLead:r.t==='SF'?r.sf_before-r.opp_before:r.opp_before-r.sf_before,spot:r.spot,type:r.k,
    direction:r.dir,yards:r.y??null,averageYardsInput:gain(r),rush:tags.get(r.event)?.rush,coverage:tags.get(r.event)?.coverage,moments:r.frames?.length||0}))
  download(team+'-'+(defense?'defense':'offense')+'.json',JSON.stringify({team,defense,filters:state,credit:'FTN Data via nflverse · CC BY-SA 4.0',plays:data},null,2),'application/json')
 }
 return <main className="oppPage">
  <div className="oppTitle">
   <h1>Opponent scout</h1>
   <select aria-label="Scout opponent" value={team} onChange={e=>{setTeam(e.target.value);choose(empty)}}>
    {[...book].map(([key,v])=><option key={key} value={key}>{key} · {v.games.length} {v.games.length===1?'game':'games'}</option>)}
   </select>
   <div className="oppTabs">{['Offense','Pass rush'].map((name,i)=><button key={i} aria-pressed={defense===!!i} onClick={()=>{swap(!!i);choose({})}}>{team} {name}</button>)}</div>
   <button className="playGame" onClick={()=>launch(saved?.records.length?null:team,{team,defense,filters:state,offset:results.current.scrollTop})}><Gamepad2 size={17}/>{saved?.records.length?saved.over?'Final score':'Resume game':'Play vs '+team+' profile'}</button>
  </div>
  <div className="oppFilter">
   <select aria-label="Meeting" value={game} onChange={e=>choose({game:e.target.value})}><option value="">All meetings</option>
    {setup.games.map(g=><option key={g.id} value={g.id}>{g.year} · {seasonWeek(g.info)}</option>)}
   </select>
   <select aria-label="Scout down" value={down} onChange={e=>choose({down:e.target.value})}><option value="">All downs</option>
    {days.slice(1).map((v,i)=><option key={v} value={i+1}>{v}</option>)}</select>
   <select aria-label="Yards to go" value={band} onChange={e=>choose({band:e.target.value})}><option value="">Any distance</option>
    {bands.map(v=><option key={v} value={v}>{v} yards</option>)}</select>
   <select aria-label="Offense score" value={score} onChange={e=>choose({score:e.target.value})}><option value="">Any score</option>
    <option value="1">{defense?'SF':team} leading</option><option value="0">Tied</option><option value="-1">{defense?'SF':team} trailing</option></select>
   <button className="link" onClick={()=>choose(empty)}>Reset filters</button>
  </div>
  <div className="oppStats">{info.map(([k,v,detail])=><div key={k}><small>{k}</small><b>{v}</b>{detail&&<span>{detail}</span>}</div>)}</div>
  <div className="oppBoard">
   <section>
   {defense?<><h2>Rushers against San Francisco</h2>
    <p>Rush counts come from FTN charting. Shares use all filtered SF dropbacks. Select a rush size to inspect its plays.</p>
    <div className="oppTiles rush">{tile(rushes,all.length)}</div>
    <h3>Coverage on selected plays · {list.length}</h3>
    <div className="oppCover">{Object.entries(list.reduce((a,r)=>{
     const k=tags.get(r.event).coverage||'Not tagged';a[k]=(a[k]||0)+1;return a
    },{})).sort((a,b)=>b[1]-a[1]).map(([k,n])=><div key={k}><span>{k.replaceAll('_',' ')}</span><i><em style={{width:ratio(n,list.length)}}/></i><b>{n}</b></div>)}</div>
    <p>Coverage comes from 2025 participation tags where available. Harbor uses four-man Cover 1, 2 and 3 counts only with at least eight matching tags. Its rush profile needs 24 eligible plays with four or more rushers. Smaller samples use a wider pool.</p></>:
    <><h2>Throw locations</h2>
     <p>Where {team} threw against SF, seen from the offense. Select a zone to open its snaps.</p>
     <div className="oppTiles throws">{tile(targets,aimed.length)}</div>
     <div className="oppLine"><span>Line of scrimmage</span></div>
     <h3>Run lanes</h3>
     <div className="oppTiles runs">{tile(directions,runs.length,labels)}</div>
     <div className="oppExtras">{other.map(k=>{
       const n=tally(all,r=>area(r)===k)
       return n>0&&<button key={k} className="oppOther" aria-pressed={subset===k} onClick={()=>select(k)}>{k}{n>1?'s':''} · {n}<ChevronRight size={15}/></button>
     })}</div>
     <p>Shares use located throws and designed runs separately. Sacks and scrambles count as dropbacks. Short and deep use the recorded direction labels. They describe location and leave the exact route unspecified.</p></>}
    <p>Average yards count incompletions and interceptions as zero. Plays with unknown gains are excluded from the average.</p>
    <p>Excludes penalties, disputed events and plays without a valid down and distance. Charting by FTN Data via nflverse · CC BY-SA 4.0.</p>
    <details><summary>How the game uses this profile</summary>
     <p>Harbor draws from all {setup.games.length} meetings with {team}. Filters change the report only. The game combines this opponent’s runs with 16 plays at the estimated rate for other opponents. It looks for eight examples at the same down and distance band, then widens to the down or the whole profile.</p>
     <p>Outside runs influence the left and right calls. Inside runs favor Inside zone. Deep throws favor Dagger and Verticals. Two starting observations per call keep every option available. All decisions and athletes in the game are simulated.</p>
    </details>
   </section>
   <section ref={box}>
    <div className="oppListHead"><h2>{subset?(defense?subset+' rushers':subset):'All plays'} · {list.length}</h2>
     <button className="link" disabled={!list.length} onClick={save}><Download size={15}/>Export</button></div>
    <div className="oppListHead"><label><input type="checkbox" checked={mapped} onChange={e=>choose({subset,mapped:e.target.checked})}/> Mapped only</label>
     {subset&&<button className="link" onClick={()=>choose({})}>Clear selection</button>}</div>
    <div className="oppSnaps" ref={results}>
     {!list.length&&<p>No plays match. Clear a filter to widen the sample.</p>}
     {list.map(r=><button key={r.event} onClick={()=>go(r.event,'#scout',{team,defense,filters:state,offset:results.current.scrollTop})}>
      <span><small>{r.event} · Q{r.q} {r.clock} · {downText(r)} · {r.spot}</small><b>{label(r)}</b>
       <small>{defense?[tags.get(r.event).coverage?.replaceAll('_',' ')||'No coverage tag',group(r)+' rushers'].join(' · '):r.k==='Scramble'?'Scramble · '+(r.dir||'Direction unknown'):r.dir||r.k}{r.frames?.length?' · 3D':''}</small></span>
       <strong>{r.y==null?'—':(r.y>0?'+':'')+r.y}</strong><ArrowUpRight size={15}/></button>)}
    </div>
   </section>
  </div>
  <p>Includes unflagged runs and dropbacks with a recorded down and distance. Excludes disputed entries. The study covers meetings with SF only.</p>
 </main>
}
