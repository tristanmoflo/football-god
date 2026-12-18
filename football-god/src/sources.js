export const mediaTime=value=>String(value).split(':').reduce((sum,part)=>sum*60+Number(part),0)
export function validSource(value){
  if(typeof value!=='string'||!/^https:\/\/[^/\\\s]/i.test(value)||/[\s\\]/.test(value))return false
  try{
    const url=new URL(value)
    return url.protocol==='https:'&&!!url.hostname&&!url.username&&!url.password
  }catch{return false}
}
export function clipLabel(url){
  if(!validSource(url))return ''
  const {hostname,pathname}=new URL(url)
  if(/(^|\.)nfl\.com$/.test(hostname)&&pathname.startsWith('/videos/'))return 'NFL clip'
  if(/(^|\.)youtube\.com$/.test(hostname)&&pathname==='/watch')return 'NFL highlights'
  return 'Team clip'
}
export function timedSource(url,stamp){
  if(!validSource(url))return
  if(!url.startsWith('https://www.youtube.com/watch?')||!stamp)return url
  const sec=mediaTime(stamp)
  if(!Number.isFinite(sec)||sec<0)return url
  const link=new URL(url)
  link.searchParams.set('t',Math.floor(sec)+'s')
  return link.toString()
}
