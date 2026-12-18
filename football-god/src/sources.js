export const mediaTime=value=>String(value).split(':').reduce((sum,part)=>sum*60+Number(part),0)
export function timedSource(url,stamp){
  if(!url?.startsWith('https://www.youtube.com/watch?')||!stamp)return url
  const sec=mediaTime(stamp)
  if(!Number.isFinite(sec)||sec<0)return url
  const link=new URL(url)
  link.searchParams.set('t',Math.floor(sec)+'s')
  return link.toString()
}
