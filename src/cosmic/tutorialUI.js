import {TUTORIALS,pendingTutorials,tutorialPlacement} from './tutorialProgress.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
export function createTutorialUI(sim,{host,resolveTarget,defer=()=>false,onChange=()=>{}}){
    const root=el('div','feature-tutorial'),highlight=el('div','tutorial-highlight'),arrow=el('div','tutorial-arrow');
    const card=el('section','tutorial-textbox'),eyebrow=el('small','','NEW FEATURE'),title=el('h2'),text=el('p'),actions=el('div','tutorial-actions');
    const next=el('button','','Got it'),skip=el('button','tutorial-skip','Skip tutorials');next.type=skip.type='button';
    title.id='feature-tutorial-title';card.setAttribute('role','dialog');card.setAttribute('aria-modal','true');card.setAttribute('aria-labelledby',title.id);
    highlight.setAttribute('aria-hidden','true');arrow.setAttribute('aria-hidden','true');
    actions.append(skip,next);card.append(eyebrow,title,text,actions);root.append(highlight,arrow,card);root.hidden=true;
    (document.body??host).append(root);
    let current=null,frame=0,destroyed=false,previousFocus,previousInert=false;
    function close(){
        current=null;root.hidden=true;host.classList.remove('tutorial-active');host.inert=previousInert;cancelAnimationFrame(frame);frame=0;
        if(previousFocus?.isConnected!==false)previousFocus?.focus?.();
    }
    function acknowledge(){
        if(!current)return;const id=current.id;if(!sim.tutorial.seen.includes(id))sim.tutorial.seen.push(id);
        close();onChange();update();
    }
    next.addEventListener('click',acknowledge);
    skip.addEventListener('click',()=>{sim.tutorial.enabled=false;close();onChange();});
    function position(){
        frame=0;if(destroyed||!current)return;
        const r=resolveTarget(current.target);
        if(r){
            const width=globalThis.innerWidth??document.documentElement?.clientWidth??1000,height=globalThis.innerHeight??800;
            const box=card.getBoundingClientRect?.(),layout=tutorialPlacement(r,width,height,Math.min(350,width-28),box?.height||220);
            const left=Math.min(width-12,Math.max(4,r.x-5)),top=Math.min(height-12,Math.max(4,r.y-5));
            const right=Math.min(width-4,r.x+r.width+5),bottom=Math.min(height-4,r.y+r.height+5);
            Object.assign(highlight.style,{left:`${left}px`,top:`${top}px`,width:`${Math.max(8,right-left)}px`,height:`${Math.max(8,bottom-top)}px`});
            Object.assign(card.style,{left:`${layout.x}px`,top:`${layout.y}px`,width:`${layout.width}px`});
            Object.assign(arrow.style,{left:`${layout.arrow.x}px`,top:`${layout.arrow.y}px`,width:`${layout.arrow.length}px`,transform:`rotate(${layout.arrow.angle}rad)`});
            arrow.hidden=layout.arrow.length<12;
        }
        frame=requestAnimationFrame(position);
    }
    function show(step){
        if(current||destroyed)return;
        current=step;resolveTarget(step.target,true,step);previousFocus=document.activeElement;previousInert=host.inert??false;host.inert=true;host.classList.add('tutorial-active');
        title.textContent=step.title;text.textContent=step.text;root.hidden=false;next.focus();position();
    }
    function update(){
        if(current||frame||destroyed||defer())return;
        // Wait until DOM layout and the Phaser scene have had a frame to settle.
        frame=requestAnimationFrame(()=>{frame=0;if(!destroyed&&!current&&!defer()){const step=pendingTutorials(sim)[0];if(step)show(step);}});
    }
    function key(e){
        if(!current)return;
        if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation?.();acknowledge();}
        if(e.key==='Tab'){e.preventDefault();(document.activeElement===next?skip:next).focus();}
    }
    document.addEventListener('keydown',key,true);
    return {update,get active(){return !!current;},dismiss(){if(current)close();else{cancelAnimationFrame(frame);frame=0;}},
        replay(){if(current)close();sim.tutorial.enabled=true;sim.tutorial.seen=[];onChange();update();},
        destroy(){destroyed=true;if(current)close();cancelAnimationFrame(frame);root.remove();document.removeEventListener('keydown',key,true);},
        show(id){const step=TUTORIALS.find(s=>s.id===id);if(step)show(step);}
    };
}
