export class ResearchTreeCamera{
    constructor(width,height){this.width=width;this.height=height;this.zoom=1;this.x=0;this.y=0;this.viewWidth=1000;this.viewHeight=400;}
    resize(width,height){this.viewWidth=width;this.viewHeight=height;this.constrain();}
    constrain(){
        const axis=(offset,size,view)=>size*this.zoom<view?(view-size*this.zoom)/2:Math.max(view/2-size*this.zoom,Math.min(view/2,offset));
        this.x=axis(this.x,this.width,this.viewWidth);this.y=axis(this.y,this.height,this.viewHeight);
    }
    pan(dx,dy){this.x+=dx;this.y+=dy;this.constrain();}
    zoomAt(next,x=this.viewWidth/2,y=this.viewHeight/2){
        next=Math.max(.2,Math.min(1.5,next));const ratio=next/this.zoom;
        this.x=x-(x-this.x)*ratio;this.y=y-(y-this.y)*ratio;this.zoom=next;this.constrain();
    }
    focus(box){this.x=this.viewWidth/2-(box.x+box.width/2)*this.zoom;this.y=this.viewHeight/2-(box.y+box.height/2)*this.zoom;this.constrain();}
    get transform(){return `translate(${this.x}px,${this.y}px) scale(${this.zoom})`;}
}

export function bindResearchTreeCamera(viewport,camera,render,onFocus){
    const listeners=[],pointers=new Map();let drag=null,suppressUntil=0;
    const listen=(name,fn,options)=>{viewport.addEventListener(name,fn,options);listeners.push(()=>viewport.removeEventListener(name,fn,options));};
    const local=e=>{const r=viewport.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top};};
    listen('wheel',e=>{e.preventDefault();const p=local(e);camera.zoomAt(camera.zoom*Math.exp(-Math.max(-200,Math.min(200,e.deltaY))*.002),p.x,p.y);render();},{passive:false});
    listen('pointerdown',e=>{
        if(e.button!==0)return;
        pointers.set(e.pointerId,local(e));drag={id:e.pointerId,x:e.clientX,y:e.clientY,moving:false};
    });
    listen('pointermove',e=>{
        if(!pointers.has(e.pointerId))return;
        const previous=pointers.get(e.pointerId),next=local(e);
        if(pointers.size===2){
            const other=[...pointers.entries()].find(([id])=>id!==e.pointerId)[1];
            const before=Math.hypot(previous.x-other.x,previous.y-other.y),after=Math.hypot(next.x-other.x,next.y-other.y);
            if(before>1){camera.zoomAt(camera.zoom*after/before,(other.x+previous.x)/2,(other.y+previous.y)/2);camera.pan((next.x-previous.x)/2,(next.y-previous.y)/2);}
            drag.moving=true;
        }else{
            if(!drag.moving&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<5)return;
            camera.pan(next.x-previous.x,next.y-previous.y);drag.moving=true;
        }
        pointers.set(e.pointerId,next);viewport.setPointerCapture?.(e.pointerId);viewport.classList.add('dragging');e.preventDefault();render();
    });
    const release=e=>{
        if(drag?.moving)suppressUntil=Date.now()+250;
        pointers.delete(e.pointerId);viewport.classList.remove('dragging');
        if(pointers.size){const [id,p]=pointers.entries().next().value,r=viewport.getBoundingClientRect();drag={id,x:p.x+r.left,y:p.y+r.top,moving:false};}else drag=null;
    };
    listen('pointerup',release);listen('pointercancel',release);
    listen('click',e=>{if(Date.now()<suppressUntil&&e.detail!==0){e.preventDefault();e.stopImmediatePropagation();}},true);
    listen('keydown',e=>{
        if(e.target!==viewport)return;
        const directions={ArrowLeft:[60,0],ArrowRight:[-60,0],ArrowUp:[0,60],ArrowDown:[0,-60]};
        if(directions[e.key])camera.pan(...directions[e.key]);
        else if(e.key==='+'||e.key==='=')camera.zoomAt(camera.zoom*1.2);
        else if(e.key==='-')camera.zoomAt(camera.zoom/1.2);
        else if(e.key==='Home')onFocus();else return;
        e.preventDefault();render();
    });
    return ()=>{listeners.forEach(remove=>remove());pointers.clear();};
}
