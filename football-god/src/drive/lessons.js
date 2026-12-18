const base={seed:2,scheme:2,spot:36,distance:7,down:3}
export const lessons=[
 {id:'protection',label:'Pick up the slot blitz',cfg:{...base,scheme:3,concept:1,spot:54,down:1,distance:10,
    adjustment:{base:1,concept:1,routes:{1:'go'},slide:'left'}},command:[197,3],group:'Protection',target:'Base',
    camera:'Pass rush',name:'Slide left',cue:'Track #24 inside the left tackle. Which call buys enough time for the throw?'},
 {id:'targets',label:'Find the open receiver',cfg:{...base,concept:1},command:[194,2],group:'Target',target:'Throw to X',
    name:'Throw to Slot',cue:'Watch the safety close on X while the slot receiver crosses underneath.'},
 {id:'timing',label:'Beat the closing window',cfg:{...base,concept:5},command:[194,2],group:'Throw timing',target:'Slot · 1.50s',
    name:'Slot · 1.80s',cue:'Compare the same throw 0.30 seconds apart. Check the defender at each release.'},
 {id:'run',label:'Cut or accelerate',cfg:{...base,seed:3,scheme:3,concept:3,distance:3},move:[99,'left'],group:'Run after possession',target:'Burst',
    name:'Cut left',cue:'Watch the inside gap at the handoff. Which path reaches the line to gain?'},
 {id:'finish',label:'Beat the second tackler',cfg:{...base,concept:9,seed:6,scheme:0,spot:41,distance:5},move:[99,'left'],
    group:'Run after possession',target:'Burst',camera:'Tackle cam',name:'Cut left',
    cue:'Third and five. Watch #54 join #31 on the cut. Where is the ball when the runner goes down?'},
 {id:'coverage',label:'Defend the seam',cfg:{...base,concept:2,defend:true},group:'Coverage',target:'Cover 3',
    name:'Two deep',cue:'Follow the middle safety. The quarterback makes a new read against each coverage.'},
 {id:'short',label:'Third and one',cfg:{...base,concept:11,distance:1},group:'Play call',target:'Fake flat',mode:'Drill',
    name:'Lead right',cue:'Both plays start in Wing. Watch the edge defender as the back crosses.'}
]
export const lessonSource=lesson=>({...lesson,controls:[[0,null,null,19,0,-1]]})
export const lessonRoute=hash=>hash==='#decisions'||lessons.some(v=>'#decisions/'+v.id===hash)
