import {useLayoutEffect} from 'react'

// Restore the filters of this specific history entry. Keep them out of
// the public link and leave the browser's Back stack at one entry per view.
export function useReportHistory(route,row,filters,results){
 const serialized=JSON.stringify(filters)
 useLayoutEffect(()=>{
   if(location.hash!==route)return
   const snapshot=JSON.parse(serialized)
   if(results?.current)snapshot.offset=results.current.scrollTop
   const prev=history.state?.route===route?history.state:{}
   const event=row?.event
   if(prev.event===event&&JSON.stringify(prev.filters)===JSON.stringify(snapshot))return
   try{
     history.replaceState({...prev,route,event,filters:snapshot},'')
   }catch{
     // Browsers can throttle rapid history updates. The live filters still work.
   }
 },[route,row?.event,serialized,results])
}
