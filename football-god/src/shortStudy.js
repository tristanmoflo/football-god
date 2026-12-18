import {interval} from './analysis.js'
import {forecastPoint} from './forecast.js'

const club=t=>({LA:'LAR',ARZ:'ARI'})[t]||t
const answer=v=>v==='TRUE'?'Yes':v==='FALSE'?'No':'Unknown'
const hashName={L:'Left',R:'Right',M:'Middle'}
const yard=v=>v>0&&v<=3&&Number.isInteger(v)
function aligned(r,tag){
 if(!r.pid||!tag||tag.play_id!==r.pid)return false
 const [year,week,...sides]=String(tag.game_id).split('_')
 return +year===r.season&&+week===+r.w&&sides.length===2&&sides.includes('SF')&&
   sides.map(club).includes(club(r.opp))
}
// The drill inherits the field situation. No player, result or chart
// information is passed to the game engine.
export function shortSpot(r){
 if(!r||!yard(+r.dist)||!['3','4'].includes(String(r.down))||!forecastPoint(r,'convert'))return
 const distance=+r.dist
 const match=/^([A-Z]{2,3}) ([1-9]|[1-4]\d|50)$/.exec(r.spot)
 if(r.spot!=='50'&&(!match||![club(r.t),club(r.t==='SF'?r.opp:'SF')].includes(club(match[1]))))return
 const spot=r.spot==='50'?50:club(match[1])===club(r.t)?+match[2]:100-match[2]
 if(spot+distance>100)return
 return {down:+r.down,distance,spot}
}
export function collectShort(rows,charts){
 const chart=new Map()
 for(const c of charts)chart.set(c.event,chart.has(c.event)?null:c)
 const items=[]
 for(const r of rows){
   if(!yard(+r.dist)||!['3','4'].includes(String(r.down)))continue
   const point=forecastPoint(r,'convert')
   if(!point)continue
   const raw=chart.get(r.event)
   const c=aligned(r,raw)?raw:null
   const fake=answer(c?.is_play_action)
   const box=Number(c?.n_defense_box)
   items.push({r,season:String(r.season),unit:r.t==='SF'?'SF':'OPP',down:String(r.down),yards:String(+r.dist),
    made:r.converted,formation:point.formation||'Unknown',hash:Object.hasOwn(hashName,c?.starting_hash)?hashName[c.starting_hash]:'Unknown',
    motion:answer(c?.is_motion),box:Number.isInteger(box)&&box>0&&box<=11?String(box):'Unknown',
    mapped:r.frames?.length>0,call:r.k==='Run'?'Run':fake==='Yes'?'Play action':fake==='No'?'Other dropback':'Untagged dropback'})
 }
 return items
}

export function aggregate(items){
 const n=items.length,hits=items.filter(v=>v.made).length
 const games=new Set(items.map(v=>v.r.game_id)).size
 const mapped=items.filter(v=>v.mapped).length
 return {n,hits,games,mapped,rate:n?hits/n:null,range:interval(hits,n)}
}
export const initial={unit:'SF',season:'',down:'',yards:'',formation:'',box:'',motion:'',hash:'',call:'',only3d:false,stopped:false}
export function splitShort(data,query){
 const base=data.filter(v=>['unit','season','formation','box','motion','hash'].every(k=>!query[k]||v[k]===query[k]))
 const matrix=[]
 for(const down of ['3','4'])for(const yards of ['1','2','3']){
   matrix.push({down,yards,...aggregate(base.filter(v=>v.down===down&&v.yards===yards))})
 }
 const spot=base.filter(v=>(!query.yards||query.yards===v.yards)&&(!query.down||query.down===v.down))
 const calls=['Run','Play action','Other dropback','Untagged dropback'].map(name=>({
   name,...aggregate(spot.filter(v=>v.call===name))
 })).filter(v=>v.n||query.call===v.name)
 const selected=spot.filter(v=>!query.call||query.call===v.call)
 const list=selected.filter(v=>(!query.only3d||v.mapped)&&(!query.stopped||!v.made))
 return {summary:aggregate(selected),matrix,calls,list}
}
