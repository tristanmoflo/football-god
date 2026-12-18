import {rows,readTable} from './data'
import {boxStudy} from './box'
let book
export function fronts(){
 if(!book)book=boxStudy(rows,readTable('Charting-2026.csv').concat(readTable('2025/Charting-2025.csv')))
 return book
}
