import {readTable,lineup} from './data'
import {sources} from './dropbacks'
import {lineRecords} from './lineStudy.js'

let cache,index
export function lineDrops(){
 return cache??=lineRecords(sources(),lineup,[...readTable('Gamebook-Rosters.csv'),...readTable('2025/Gamebook-Rosters.csv')])
}
export function lineFor(row){
 index??=new Map(lineDrops().filter(d=>d.unit).map(d=>[d.r.event,d]))
 const record=index.get(row.event)
 if(record?.r.pid===row.pid&&record?.r.game_id===row.game_id)return record
}
