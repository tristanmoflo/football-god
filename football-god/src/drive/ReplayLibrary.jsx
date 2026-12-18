import React,{useState,useMemo} from 'react'
import {Gamepad2,Trash2} from 'lucide-react'
import {calls} from './engine'
import {DecisionSplit} from './DecisionSplit'
import {lessons,lessonSource} from './lessons'
import {recordings,removeClip,reconstruct} from './recording'

function clipTitle(c){
 return [c.mode,calls[c.cfg.concept].name,c.title,new Date(c.now).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})].join(' · ')
}
const asPractice=data=>({...data.cfg,readBlocks:Number.isInteger(data.cfg.laneChoice),game:false,tryPlay:false})
// Keep only the source ID in this history entry. A deleted or incompatible
// recording must not be used to seed a new practice attempt after refresh.
export function replayTrial(id){
 const lesson=lessons.find(v=>v.id===id)
 if(lesson)return asPractice(lesson)
 const clip=recordings().clips.find(c=>c.id===id)
 return clip&&reconstruct(clip)?asPractice(clip):null
}
export default function ReplayLibrary({start,choice,choose}){
 const [{clips,temporary},set]=useState(recordings)
 const [notice,report]=useState('')
 const clip=choice?clips.find(c=>c.id===choice):clips[0]
 const lesson=clip?null:lessons.find(v=>v.id===choice)||lessons[0]
 const data=useMemo(()=>clip||lessonSource(lesson),[clip,lesson])
 const game=useMemo(()=>reconstruct(data,!!lesson),[data,lesson])
 const select=key=>{
  const local=clips.some(c=>c.id===key)
  const route=local?'#decisions':'#decisions/'+key
  history.replaceState({route,...(local?{clip:key}:{})},'',route)
  choose(key)
 }
 const leave=()=>start()
 const remove=()=>{
  if(!confirm('Remove this replay on this device? Your scores and practice results will stay saved.'))return
  const kept=removeClip(clip.id)
  const next=recordings()
  report(kept?'':'The browser could not save this change. It applies to this session only.')
  set(next);select(next.clips[0]?.id||lessons[0].id)
 }
 const head=<div className="dsSource">
   <select aria-label="Replay library" value={data.id} onChange={e=>select(e.target.value)}>
    {clips.length>0&&<optgroup label="Recent on this device">{clips.map(c=><option key={c.id} value={c.id}>{clipTitle(c)}</option>)}</optgroup>}
    <optgroup label="Illustrated decisions">{lessons.map(c=><option value={c.id} key={c.id}>{c.label}</option>)}</optgroup>
   </select>
   {game&&<button className="basic dsTry" onClick={()=>start(asPractice(data),{replay:data.id})} aria-label="Practice this snap" title="Practice this snap"><Gamepad2 size={17}/><span>Try it</span></button>}
   {clip&&<button className="basic" onClick={remove} aria-label="Remove this replay"><Trash2 size={16}/></button>}
 </div>
 if(!game)return <section className="dsMissing"><h2>Replay unavailable</h2><p>The saved inputs no longer reproduce the same play. Choose a different replay or start a new snap.</p>{head}<button className="basic" onClick={leave}>Drive Lab</button></section>
 const cue=lesson?.cue||[clip.mode,'Down '+clip.cfg.down+' · '+Math.ceil(clip.cfg.distance)+' to go',temporary?'Session only':'Saved on this device'].join(' · ')
 return <DecisionSplit key={data.id} {...{game,head,lesson}} night={true} drill={data.mode==='Drill'} close={leave} cue={notice||cue}/>
}
