// Relative to the ball. Positive depth goes downfield, positive width goes right.
// Keep the original four call indices stable across saved games and practice.
const sets={
  Doubles:[[-5,0],[-.35,-16],[-1,-8],[-1,4],[-.35,16],[-5.5,2.4]],
  Trips:[[-5,0],[-.35,-15],[-1,10],[-1,5],[-.35,16],[-5.5,-2.4]],
  Bunch:[[-5,0],[-.35,-15],[-1.95,6.8],[-1.85,3.8],[-.35,5.3],[-5.5,-2.4]],
  Wing:[[-1.42,0],[-.35,-15],[-3.4,2.1],[-1,-4.65],[-.35,15],[-6.65,0]],
  Pistol:[[-4,0],[-.35,-14],[-1,-7],[-1,4],[-.35,15],[-7.6,0]]
}
export const lineup=call=>sets[call.set||'Doubles']
export const calls=[
  {name:'Mesh',time:1.25,read:[2,3,2,1,3],note:'Two underneath crossers. Look for an open runner past the opposite hash.',
    routes:[[[7,-15],[15,-21],[34,-22]],[[4,-7],[6,14],[9,23]],[[3,4],[4,-16],[7,-22]],[[9,14],[12,18],[12,23]],[[-2,5],[1,11],[9,11]]]},
  {name:'Flood',time:1.52,read:[3,5,4,3,1],note:'Read the right sideline from deep to shallow. Take the flat against soft coverage.',
    routes:[[[8,-15],[16,-6],[27,6]],[[6,-7],[8,-13],[9,-22]],[[8,5],[11,12],[12,23]],[[6,16],[32,19]],[[-1,8],[2,14],[3,23]]]},
  {name:'Verticals',time:1.84,read:[2,3,1,4,5],note:'Watch the safeties. Attack the seam or check down to the back.',
    routes:[[[8,-17],[38,-17]],[[10,-7],[24,-5],[38,-4]],[[6,5],[36,8]],[[7,16],[38,16]],[[-2,7],[4,9],[5,4]]]},
  {name:'Inside zone',note:'Follow the handoff. Cut through the crease with the arrow keys or steer by dragging.',
    run:true,routes:[[[6,-16],[10,-12]],[[4,-8],[9,-5]],[[3,4],[7,4]],[[6,16],[10,12]],[[-5,1.05],[-1,-1.3],[6,-2],[18,-3]]]},
  {name:'Slant flat',set:'Trips',time:1.04,read:[2,3,4,2,1],
    note:'Read the flat defender. Hit the slant behind him or lead the tight end outside.',
    routes:[[[4,-16],[11,-8],[17,0]],[[3.5,10],[9,4],[17,-3]],[[1,8],[2,17],[4,23]],[[5,16],[11,10],[16,5]],[[-2,-6],[2,-14],[5,-20]]]},
  {name:'Dagger',set:'Trips',time:1.96,read:[4,3,4,1,2],
    note:'The slot clears the seam. Throw the dig as Z breaks inside or check down to the back.',
    routes:[[[9,-15],[13,-20],[14,-22]],[[8,10],[21,8],[36,9]],[[4,3],[6,-8],[7,-16]],[[13,16],[15,11],[15,-8]],[[-2,-6],[2,-10],[3,-7]]]},
  {name:'Bench',set:'Bunch',time:1.48,read:[2,4,3,2,1],
    note:'The bunch opens to the sideline. Read the corner over the flat, then look back across the middle.',
    routes:[[[10,-14],[14,-7],[17,1]],[[8,9],[15,18],[19,22]],[[1.1,5.25],[4,1],[6,-12],[7,-21]],[[2,7],[3,15],[3,21]],[[-1,-6],[3,-13],[9,-19]]]},
  {name:'Boot left',set:'Pistol',time:1.92,read:[3,2,1,3,5],fake:true,
    note:'Fake the handoff right and roll left. Find the crossing tight end under the deep corner.',
    routes:[[[9,-14],[14,-20],[18,-23]],[[2,-10],[3,-18],[5,-23]],[[6,2],[9,-10],[11,-19]],[[12,14],[18,5],[25,-9]],[[-4,.9],[-1,5],[4,9],[7,14]]]},
  {name:'Wide zone',set:'Trips',run:true,lane:1,
    note:'Press the right edge behind the tackle. Cut upfield when the end widens.',
    routes:[[[6,-14],[9,-13]],[[5,9],[10,10]],[[4,6],[9,8]],[[7,16],[10,14]],[[-5,-.4],[-3,3],[1,7],[14,9]]]},
  {name:'Counter',set:'Pistol',run:true,lane:-1,
    note:'Take a short step right, then follow the pulling right guard through the left side.',
    routes:[[[6,-14],[9,-13]],[[4,-7],[9,-8]],[[4,6],[9,8]],[[6,15],[10,15]],[[-4.7,.8],[-3,-1],[1,-4],[14,-5]]]},
  {name:'Spot',set:'Bunch',time:1.26,read:[4,3,2,4,3],
    note:'Read the flat to the right. Hit Z settling inside, throw to the tight end outside or take the corner over both.',
    routes:[[[7,-15],[12,-9],[16,5]],[[7,8],[13,16],[19,22]],[[.8,7],[1.6,13],[3,22]],[[3.5,4],[5,1.3],[4.5,1.7]],[[-2,-6],[2,-10],[5,-10]]]},
  {name:'Lead right',set:'Wing',under:true,run:true,lane:1,
    note:'Follow the slot through the right edge. Plant and turn upfield once the lead block clears.',
    routes:[[[6,-14],[10,-12]],[[-1,5],[2,8],[9,9]],[[2,-4],[6,-4]],[[6,15],[9,13]],[[-3.7,1],[-1,6],[4,10],[13,11]]]},
  {name:'Fake flat',set:'Wing',under:true,time:1.55,read:[3,3,1,3,2],fake:true,
    note:'Show the same handoff to the right. Look left for the tight end slipping into the flat or X breaking inside.',
    routes:[[[5,-16],[9,-12],[12,-5]],[[-1,5],[2,8],[12,12]],[[0,-7],[1.8,-13],[4,-23]],[[8,15],[14,9],[17,-6]],[[-3.7,1],[-1,6],[2,12]]]}
]
const runs=[],passes=[]
calls.forEach((c,i)=>(c.run?runs:passes).push(i))
export function selectConcept(run,draw){
  const pool=run?runs:passes
  return pool[Math.min(pool.length-1,Math.floor(draw*pool.length))]
}
