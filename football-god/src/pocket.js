const types=new Set(['Catch','Incomplete','INT','Scramble','Sack'])
const flag=value=>value==='TRUE'?true:value==='FALSE'?false:null
const numeric=v=>v!=null&&v!==''&&Number.isFinite(+v)?+v:null
const sum=(list,fn)=>list.reduce((v,r)=>v+fn(r),0)
const average=(list,fn)=>list.length?sum(list,fn)/list.length:null
const fraction=(rows,fn)=>average(rows,r=>Number(!!fn(r)))
const index=table=>new Map(table.map(r=>[r.event,r]))
const zone=r=>{
 if(r.spot==='50')return 'middle'
 const [side,v]=r.spot.split(' ')
 if(!side||!Number.isFinite(+v))return 'unknown'
 const team=code=>({LA:'LAR',ARZ:'ARI'})[code]||code
 return +v>20?'middle':team(side)===team(r.t)?'own20':'red'
}
export const distanceBand=distance=>distance<=2?'1–2':distance<=6?'3–6':distance<=10?'7–10':'11+'
export function collectDropbacks(rows,events,chart,participation){
 const source=index(events),ch=index(chart)
 return rows.filter(r=>!r.exclude&&!r.flag&&types.has(r.k)&&r.t&&+r.down>=1&&+r.down<=4&&+r.dist>0).map(r=>{
  const c=ch.get(r.event),e=source.get(r.event),p=participation.get(r.event)
  const passer=e?.passer_player_name||(r.k==='Scramble'?e?.rusher_player_name:'')||r.names[0]||'Unknown'
  const rush=numeric(c?.n_pass_rushers),blitz=numeric(c?.n_blitzers)
  const pressure=flag(p?.was_pressure)
  const pass=['Catch','Incomplete','INT'].includes(r.k)
  const yards=['Incomplete','INT'].includes(r.k)?0:numeric(r.y)
  const distance=+r.dist
  const band=distanceBand(distance)
  return {r,passer,rush,blitz,pressure,pass,yards,band,zone:zone(r),
   motion:flag(c?.is_motion),action:flag(c?.is_play_action),screen:flag(c?.is_screen_pass),
   throwTime:pass?numeric(p?.time_to_throw):null,read:c?.read_thrown||'',coverage:p?.defense_coverage_type||'',
   side:r.t==='SF'?'SF':'OPP',taken:r.k==='Sack',caught:r.k==='Catch'}
 })
}

export function pocketStats(rows){
 const passes=rows.filter(x=>x.pass),measured=passes.filter(x=>x.throwTime>0)
 const late=rows.filter(x=>+x.r.down>=3&&typeof x.r.converted==='boolean')
 const tagged=rows.filter(x=>x.pressure!=null)
 const yardage=rows.filter(x=>x.yards!=null)
 const counts=key=>rows.filter(x=>x.r.k===key).length
 return {n:rows.length,attempts:passes.length,complete:counts('Catch'),interceptions:counts('INT'),
   completions:fraction(passes,x=>x.caught),sacks:counts('Sack'),sackRate:fraction(rows,x=>x.taken),
   pressure:fraction(tagged,x=>x.pressure),tags:tagged.length,pressures:tagged.filter(x=>x.pressure).length,
   conversions:late.filter(x=>x.r.converted).length,tries:late.length,
   net:average(yardage,x=>x.yards),netN:yardage.length,seconds:average(measured,x=>x.throwTime),clockN:measured.length}
}

const coverTags=['COVER_0','COVER_1','COVER_2','2_MAN','COVER_3','COVER_4','COVER_6','COVER_9','COMBO']
export const dimensions={
 coverage:{name:'Coverage',labels:['Cover 0','Cover 1','Cover 2','2 Man','Cover 3','Cover 4','Cover 6','Cover 9','Combo','Other','Not tagged'],
   group:x=>!x.coverage?10:coverTags.includes(x.coverage)?coverTags.indexOf(x.coverage):9},
 rush:{name:'Rush count',labels:['1–3','Four','Five','Six or more','Zero listed','Missing'],
   group:x=>x.rush==null?5:x.rush===0?4:x.rush<4?0:x.rush===4?1:x.rush===5?2:3},
 blitz:{name:'Blitzers',labels:['None','One','Two or more','Missing'],group:x=>x.blitz==null?3:Math.min(2,x.blitz)},
 pressure:{name:'Pressure tag',labels:['Pressure','No pressure','Not tagged'],group:x=>x.pressure==null?2:x.pressure?0:1},
 action:{name:'Play action',labels:['Play action','No play action','Missing'],group:x=>x.action==null?2:x.action?0:1},
 motion:{name:'Motion',labels:['In motion','No motion','Missing'],group:x=>x.motion==null?2:x.motion?0:1}
}
const usable=x=>x.rush>0&&x.yards!=null&&x.passer!=='Unknown'&&x.zone!=='unknown'
const matchKey=(x,exact)=>[x.r.season,x.r.t,x.passer,x.r.down,exact?+x.r.dist:x.band,x.zone].join('|')

// Standardize the four-man comparison to the mix of situations faced with
// five or more. An eligible play only gets peers that share all six inputs.
export function matchRush(rows,exact=false){
 const groups=new Map()
 for(const x of rows){
  if(!usable(x)||x.rush<4)continue
  const k=matchKey(x,exact)
  if(!groups.has(k))groups.set(k,{four:[],extra:[]})
  groups.get(k)[x.rush===4?'four':'extra'].push(x)
 }
 let possible=0
 const pairs=[],controls=[],references=new Map()
 for(const {four,extra} of groups.values()){
  possible+=extra.length
  if(four.length<2||!extra.length)continue
  controls.push(...four)
  const base=average(four,x=>x.yards)
  for(const x of extra){
   const pair={x,four,base,delta:x.yards-base}
   pairs.push(pair)
   references.set(x,pair)
  }
  for(const x of four)references.set(x,{extra,base,weight:extra.length/four.length})
 }
 for(const x of controls)references.get(x).weight/=pairs.length
 return {possible,pairs,controls,references,extra:average(pairs,p=>p.x.yards),baseline:average(pairs,p=>p.base),
  diff:average(pairs,p=>p.delta),games:new Set(pairs.map(p=>p.x.r.game_id)).size}
}

// Rebuild the eligible strata after dropping each game. These are sensitivity
// bounds, not a confidence interval. A small subset can lose all matches.
export function gameSensitivity(rows,exact=false){
 const ids=new Set(rows.filter(usable).map(x=>x.r.game_id))
 if(ids.size<4)return null
 const estimates=[]
 for(const id of ids){
  const reduced=matchRush(rows.filter(x=>x.r.game_id!==id),exact)
  if(reduced.diff==null)return null
  estimates.push(reduced.diff)
 }
 return {min:Math.min(...estimates),max:Math.max(...estimates),n:ids.size}
}
