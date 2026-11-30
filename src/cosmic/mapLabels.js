// Screen-space placement keeps labels readable while the camera and planets move.
// Lower-priority labels hide only when every nearby placement is occupied.
export const overlaps=(a,b,gap=4)=>a.x<b.x+b.width+gap&&a.x+a.width+gap>b.x
    &&a.y<b.y+b.height+gap&&a.y+a.height+gap>b.y;

export function layoutPlanetLabels(items,{width,height,topInset=0}) {
    const result=new Map(),placed=[];
    const bodies=items.map(item=>({x:item.x-item.radius,y:item.y-item.radius,width:item.radius*2,height:item.radius*2}));
    for(const item of [...items].sort((a,b)=>b.priority-a.priority||a.id.localeCompare(b.id))) {
        const {x,y,radius:r,width:w,height:h}=item;
        const candidates=[];
        for(const gap of [8,24,44]) candidates.push(
            {x:x-w/2,y:y+r+gap,width:w,height:h},
            {x:x-w/2,y:y-r-gap-h,width:w,height:h},
            {x:x+r+gap,y:y-h/2,width:w,height:h},
            {x:x-r-gap-w,y:y-h/2,width:w,height:h});
        const box=candidates.find(box=>box.x>=8&&box.x+box.width<=width-8&&box.y>=topInset
            &&box.y+box.height<=height-8&&!placed.some(other=>overlaps(box,other))
            &&!bodies.some(body=>overlaps(box,body,2)));
        if(box){result.set(item.id,box);placed.push(box);}
    }
    return result;
}
