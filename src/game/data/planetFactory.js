import { departments } from './departments.js';

// Rendering addresses are independent of legacy queue/save coordinates.
export function planetFactoryLayout(simulation) {
    const wing=simulation.selectedShip===1,indices=wing?[5,6]:[0,1,2,3,4];
    const count=column=>Math.max(1,...indices.filter(i=>i%2===column).map(i=>simulation.stalls[i]?.displaysBuilt??1));
    // Fashion indices 5/6 retain left/right order within the same factory's wing.
    const columns=wing?[5,6].map(i=>130+190*(simulation.stalls[i]?.displaysBuilt??1)):[130+190*count(0),130+190*count(1)];
    const x=[80,80+columns[0]+96],lift={x:80+columns[0],y:0,width:96,height:0};
    const highest=wing?0:Math.max(0,...indices.filter(i=>simulation.stalls[i]).map(i=>Math.floor(i/2)));
    const rooms=[];
    for(let row=0;row<=highest;row++)for(let column=0;column<2;column++){
        const slot=wing?5+column:row*2+column;
        const index=!wing&&slot===5?7:slot;
        rooms.push({index,shop:simulation.stalls[index],x:x[column],y:900-row*240,width:columns[column],height:220,name:departments[index]?.name??'Utilities'});
    }
    const top=900-highest*240,width=columns[0]+columns[1]+96;
    Object.assign(lift,{y:top,height:1420-top});
    const shipping={x:80,y:1140,width,height:110},logistics={x:80,y:1270,width:columns[0],height:150},control={x:x[1],y:1270,width:columns[1],height:150};
    return {rooms,lift,shipping,logistics,control,top,width,bounds:{x:20,y:top-100,width:width+120,height:1520-top}};
}
export const factoryView=simulation=>planetFactoryLayout(simulation).bounds;
export function factoryFocus(index,simulation) {
    const room=planetFactoryLayout(simulation).rooms.find(r=>r.index===index)??planetFactoryLayout(simulation).rooms[0];
    return{x:room.x+room.width/2,y:room.y+210};
}
export const productionFixture=(room,line)=>({x:room.x+114+190*line,y:room.y+104,width:180,height:112});
