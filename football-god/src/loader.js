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
export async function newStudy(){
 if(!confirm('Close this study and remove its saved copy from this browser? Your original file will stay on disk.'))return
 await local('delete').catch(()=>{})
 location.replace(location.href.split('#')[0]);location.reload()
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
 const root=document.getElementById('root')
 root.innerHTML='<div class="gate"><div class="gateField"></div><section><svg viewBox="0 0 58 36" fill="currentColor" width="74"><path d="M0 34 14 2h28l-3.4 7H20l-2.5 6H30l-3.2 7H14.5L9 34zM33 12h24l-3 7H38l-4 9h8l1.5-3H39l2-4.5h12L46.5 35H21.8z"/></svg><h1>Football God</h1><p>Open your film study</p><div class="drop">Drop SF-Charting.zip here or <label>choose a file<input type="file" accept=".zip" hidden></label></div><label><input type="checkbox"/> Remember on this device</label><small role="status">Your archive opens in this browser. It stays on your device.</small></section></div>'
 return new Promise(resolve=>{
  const box=root.querySelector('.gate'),status=box.querySelector('small')
  async function read(file){
   if(!file)return
   status.textContent='Checking the archive…'
   try{
    const data=check(new Uint8Array(await file.arrayBuffer()))
    if(box.querySelector('[type=checkbox]').checked)await local('put',data).catch(()=>alert('Storage unavailable. This study will close when the tab closes.'))
    resolve(data)
   }catch{status.textContent='Could not read this file. Choose the two-season SF-Charting.zip.'}
  }
  box.querySelector('[type=file]').onchange=e=>read(e.target.files[0])
  box.ondragover=e=>{e.preventDefault();box.classList.add('over')}
  box.ondragleave=e=>box.classList.remove('over')
  box.ondrop=e=>{e.preventDefault();box.classList.remove('over');read(e.dataTransfer.files[0])}
 })
}
