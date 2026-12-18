// Isolated practice formations for an unpaired browser. No game records.
import {zipSync,strToU8} from 'fflate'
import Papa from 'papaparse'
export function preview(){
 const roster=[
 ['SF',12,'Quarterback','QB'],['SF',28,'Halfback','RB'],['SF',61,'Center','C'],
 ['SF',63,'Left guard','G'],['SF',75,'Left tackle','T'],['SF',70,'Right guard','G'],['SF',79,'Right tackle','T'],
 ['SF',87,'Tight end','TE'],['SF',16,'Slot','WR'],['SF',11,'Outside left','WR'],['SF',4,'Outside right','WR'],
 ['LAR',92,'Left edge','DE'],['LAR',98,'Inside left','DT'],['LAR',91,'Inside right','DT'],['LAR',99,'Right edge','DE'],
 ['LAR',54,'Inside linebacker','LB'],['LAR',57,'Outside linebacker','LB'],['LAR',24,'Left corner','CB'],
 ['LAR',27,'Right corner','CB'],['LAR',31,'Strong safety','S'],['LAR',22,'Free safety','S'],['LAR',3,'Nickel','DB']]
 const setups=[
 [[-5,26],[-5,23.5],[0,26],[0,24],[0,22],[0,28],[0,30],[-.5,32],[-1,36],[0,11],[0,42],
 [1,21],[1,24],[1,27],[1,31],[5,25],[5,30],[3,11],[2,42],[11,34],[12,19],[4,36]],
 [[-1,26],[-7,26],[0,26],[0,24],[0,22],[0,28],[0,30],[0,20],[-2,34],[0,10],[0,40],
 [1,19],[1,23],[1,27],[1,31],[4,23],[4,29],[6,10],[7,40],[7,32],[13,26],[5,35]],
 [[-5,26],[-5,29],[0,26],[0,24],[0,22],[0,28],[0,30],[-1,34],[-1,17],[0,11],[0,40],
 [1,21],[1,24],[1,28],[1,31],[5,23],[5,31],[3,12],[4,40],[11,35],[10,18],[4,17]]
 ]
 const points=i=>roster.map(([team,no],j)=>[team,no,...setups[i][j]])
 const game_id='PRACTICE'
 const rows=setups.map((_,i)=>({
  event:'DEMO-0'+(i+1),game_id,w:'1',q:1,t:'SF',opp:'LAR',season:2026,phase:'LAB',id:i+1,
  k:'Practice',spot:'SF 45',clock:'—',sf_before:0,opp_before:0,names:[],down:'1',dist:'10',
  film:'Illustration',chart:i===1?'Under center':'Shotgun',
  observations:roster.map(([t,n,name,role])=>[t,n,name,role+' · Example alignment']),
  frames:[['Setup','Practice','A',points(i)],['Front','Practice','B',points(i).filter(([t,n,d])=>d>=0&&d<=5)],['Depth','Practice','C',points(i).filter(([t,n,d])=>d>5||d<0)]],
  note:'Fictional practice set. No personal study is stored in this browser. Use the folder in the header to add one.'
 }))
 const csv=arr=>strToU8(Papa.unparse(arr))
 const season={rows,books:{},replays:{},games:[['1','—','—','Practice']],year:2026}
 return zipSync({
  'season.json':strToU8(JSON.stringify(season)),
  'Gamebook-Rosters.csv':csv(roster.map(([team,number,full_name,position])=>({team,number,full_name,position,game_id,listed:'Illustrative'}))),
  'Events.csv':csv(rows.map(({event,spot,chart})=>({event,spot,chart}))),
  'READ-FIRST.md':strToU8('# Practice mode\nThese three illustrative formations contain no game observations or personal records. Use the folder in the header to connect a study on this device.')
 })
}
