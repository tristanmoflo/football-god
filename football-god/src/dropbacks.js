import {rows,readTable,participation} from './data'
import {collectDropbacks} from './pocket.js'

let data
export function sources(){
 if(!data)data=collectDropbacks(rows,readTable('Events.csv').concat(readTable('2025/Events.csv')),
  readTable('Charting-2026.csv').concat(readTable('2025/Charting-2025.csv')),participation)
 return data
}
