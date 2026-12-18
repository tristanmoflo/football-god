const known=new Set(['Under center','Pistol','Shotgun'])
const tag=r=>r.chart?.split(' · ',1)[0]
// Only a positive shotgun marker is evidence. A blank is not confirmation
// of an under-center snap. Pistol can also carry a shotgun marker.
export const disputedAlignment=r=>r.gun===true && tag(r)==='Under center'
export const alignment=r=>known.has(tag(r))&&!disputedAlignment(r)?tag(r):''
