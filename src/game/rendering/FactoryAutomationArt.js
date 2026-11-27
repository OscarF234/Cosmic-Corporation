import { shipDeck, shipDisplay, departmentShip, spaceship } from '../data/spaceship.js';
import { buildingPoint as point, departmentStyles } from '../data/headquarters.js';

// Decorative conveyor/cargo animation. Numerical inventory and revenue come
// exclusively from BusinessNetwork; there are no people or humanoid robots.
export function drawFactoryAutomation(renderer, simulation, time) {
    const g = renderer.effects, lift = renderer.lift; g.clear(); lift.clear();
    for (const body of renderer.people.values()) body.destroy(); renderer.people.clear();
    simulation.stalls.forEach((shop,index)=>{
        if(departmentShip(index)!==simulation.selectedShip)return;
        const deck=shipDeck(index), floor=point({x:0,y:deck.walkY}).y, theme=departmentStyles[index];
        for(let i=0;i<shop.displaysBuilt;i++){
            const at=point(shipDisplay(index,i)),w=108;
            g.fillStyle(0x354453).fillRoundedRect(at.x-2,floor+1,w+4,11,3);
            g.fillStyle(0x859b9c).fillRect(at.x+1,floor+3,w-2,5);
            for(let r=0;r<6;r++){g.fillStyle(0xc2d0c8).fillCircle(at.x+8+r*18,floor+6,2);}
            const phase=(time*(.16+shop.displayLevels[i].servers*.035)+i*.25)%1;
            const x=at.x+phase*90;
            g.fillStyle(0x947854).fillRoundedRect(x,floor-13,19,17,2);
            g.fillStyle(0xe3bd7e).fillRect(x+2,floor-11,15,10);
            g.fillStyle(0xf2dbab).fillRect(x+8,floor-11,3,11);
            // A rigid processing indicator below the display.
            g.fillStyle(0x324e58).fillRect(at.x+3,floor+16,w-6,5);
            g.fillStyle(theme.accent).fillRect(at.x+4,floor+17,(w-8)*phase,3);
        }
        const scanner=point({x:deck.x+28,y:deck.walkY});
        g.fillStyle(0x8bddd1,.65).fillRect(scanner.x+4,scanner.y-58,3,35);
        g.fillStyle(0xe7c47b).fillCircle(scanner.x+20,scanner.y-50,3+Math.sin(time*4)*.5);
    });
    const x=point({x:spaceship.liftX-22,y:0}).x, top=simulation.selectedShip?1245:705;
    const levels=simulation.selectedShip?simulation.wingLiftLevels:simulation.liftLevels;
    const y=top+(1632-top)*(Math.sin(time*.24*(1+levels.speed*.3))*.5+.5);
    const width=(42+levels.capacity*20)*.9;
    lift.fillStyle(0x354453).fillRoundedRect(x,y-85,width,89,3);
    lift.fillStyle(0xd6ad5d).fillRect(x+3,y-81,width-6,82);
    lift.fillStyle(0x4f6c76).fillRect(x+5,y-71,width-10,64);
    for(let i=0;i<1+levels.capacity;i++){
        lift.fillStyle(0xd4ae75).fillRoundedRect(x+7+i*17,y-26,15,18,2);
        lift.fillStyle(0xf1d79f).fillRect(x+13+i*17,y-25,3,16);
    }
    // Low autonomous pallet shuttle in the logistics floor: wheels + cargo only.
    const handling=simulation.stalls.filter((shop,i)=>departmentShip(i)===simulation.selectedShip).reduce((sum,shop)=>sum+shop.operations.stockers[0].speedLevel,0);
    const shuttleX=310+(time*(45+handling*4))%650, shuttleY=1632;
    g.fillStyle(0x3c6471).fillRoundedRect(shuttleX,shuttleY-14,47,12,4);
    g.fillStyle(0x354453).fillCircle(shuttleX+9,shuttleY-1,5);g.fillCircle(shuttleX+38,shuttleY-1,5);
    g.fillStyle(0xdcb87a).fillRect(shuttleX+11,shuttleY-33,26,20);
    g.fillStyle(0xf0d8a8).fillRect(shuttleX+22,shuttleY-32,4,18);
}
