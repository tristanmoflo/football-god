import React,{useEffect,useRef,useState} from 'react'
import {RefreshCw} from 'lucide-react'
import {revisionKey,studyChanged} from './loader'

// An update in another tab must never interrupt a snap, a replay or a
// dialog. Keep the existing URL and history entry when refreshing.
export default function StudySync({busy=false}){
 const [pending,notify]=useState(false)
 const changed=useRef(false)
 useEffect(()=>{
  const flag=()=>{changed.current=true;notify(true)}
  const storage=e=>{if(e.key===revisionKey&&studyChanged())flag()}
  const resume=()=>{
   if(document.visibilityState!=='visible'||(!changed.current&&!studyChanged()))return
   if(busy||document.fullscreenElement||document.querySelector('dialog[open],.viewer.expanded,.play .lucide-pause,.duoPlay .lucide-pause')||
      document.activeElement?.matches('input,textarea,[contenteditable=true]')){
    flag()
    return
   }
   location.reload()
  }
  const restored=e=>{if(e.persisted)resume()}
  let channel
  try{
   channel=new BroadcastChannel(revisionKey)
   channel.onmessage=e=>{if(e.data==='refresh')flag()}
  }catch{}
  window.addEventListener('storage',storage)
  window.addEventListener('pageshow',restored)
  document.addEventListener('visibilitychange',resume)
  if(studyChanged())flag()
  return ()=>{
   channel?.close()
   window.removeEventListener('storage',storage)
   window.removeEventListener('pageshow',restored)
   document.removeEventListener('visibilitychange',resume)
  }
 },[busy])
 if(!pending)return null
 return <div role="status" style={{display:'flex',alignItems:'center',justifyContent:'center',gap:12,padding:'6px 12px',fontSize:12,background:'#202a1e'}}>
  <span>Study changed in another tab.</span>
  <button className="link" style={{flexShrink:0,minHeight:32}} onClick={()=>location.reload()}><RefreshCw size={14}/>Refresh study</button>
 </div>
}
