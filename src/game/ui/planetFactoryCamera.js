import { planetFactoryLayout, factoryFocus } from '../data/planetFactory.js';
import { clampShipCenter } from './shipCamera.js';
export function initialPlanetFactoryCamera(width,height,displayScale,simulation) {
    const layout=planetFactoryLayout(simulation),phone=width*displayScale<650;
    const focus=factoryFocus(simulation.selectedShip?5:0,simulation);
    return{zoom:Math.min(1.25,Math.max(.85,height*displayScale/880))/displayScale,
        center:{x:phone?focus.x-30:80+layout.width/2,y:focus.y+65}};
}
export const planetFactoryCameraLimits=(view,width,height,displayScale=1)=>({minZoom:.65/displayScale,maxZoom:1.8/displayScale});
export const clampPlanetFactoryCenter=clampShipCenter;
