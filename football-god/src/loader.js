import {unzipSync,strFromU8} from 'fflate'
function local(op,arg){
 return new Promise((resolve,reject)=>{
  const request=indexedDB.open('football-god',1)
  request.onupgradeneeded=()=>request.result.createObjectStore('data')
  request.onerror=()=>reject(request.error)
  request.onsuccess=()=>{
   const db=request.result,tx=db.transaction('data','readwrite'),dbStore=tx.objectStore('data')
   const q=op==='put'?dbStore.put(arg,'archive'):dbStore[op]('archive')
   tx.oncomplete=()=>{db.close();resolve(q.result)}
   tx.onabort=()=>{db.close();reject(tx.error)}
  }
 })
}
export async function replaceStudy(file){
 if(!file)return
 try{
  const data=check(new Uint8Array(await file.arrayBuffer()))
  await local('put',data)
  if(location.hash.startsWith('#DEMO-'))history.replaceState(null,'',location.pathname)
  location.reload()
 }catch{alert('Choose a valid two-season SF-Charting.zip and enable browser storage. Your previous study is unchanged.')}
}
export async function forgetStudy(){
 if(!confirm('Remove the saved copy from this browser? Your original study file will stay on disk.'))return
 try{await local('delete');location.reload()}catch{alert('Browser storage is unavailable.')}
}
function check(bytes){
 let sum=0
 if(bytes.length>48*1024*1024)throw Error('Archive too large')
 const parts=unzipSync(bytes,{filter:f=>{
  sum+=f.originalSize
  if(sum>135*1024*1024)throw Error('Expanded data exceeds the local limit')
  return /\.(csv|json|md)$/i.test(f.name)
 }})
 const s=JSON.parse(strFromU8(parts['season.json']))
 if(!s.history?.['2025']?.rows.length||!s.rows?.[0]?.event||!parts['Angles.csv']||!parts['2025/Participation.csv'])throw Error('Use the two-season archive')
 return bytes
}
export async function pickArchive(){
 const cached=await local('get').catch(()=>null)
 if(cached)try{return check(cached)}catch{}
 return null
}
