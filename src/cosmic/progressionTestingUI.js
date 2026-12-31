import {TEST_MILESTONES} from './progressionTesting.js';

const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const button=(text,fn)=>{const n=el('button','',text);n.type='button';n.addEventListener('click',fn);return n;};
export function createProgressionTestingUI(host,tester,{afterChange,replay,notify}){
    const root=el('section','progression-test-tools'),title=el('strong'),actions=el('div');root.hidden=true;
    root.setAttribute('aria-label','Temporary progression test controls');
    function run(action){try{action();afterChange();refresh();}catch(error){notify(error.message,true);}}
    const previous=button('Previous milestone',()=>run(()=>tester.move(tester.index-1)));
    const next=button('Next milestone',()=>run(()=>tester.move(tester.index+1)));
    const again=button('Replay tutorial',replay),restore=button('Return to my save',()=>run(()=>tester.finish()));
    actions.append(previous,next,again,restore);root.append(title,actions,el('p','','Temporary test run. Your normal save is protected; refreshing returns to it.'));host.append(root);
    function refresh(){root.hidden=!tester.active;title.textContent=`TEST MODE ${tester.index+1}/${TEST_MILESTONES.length} / ${TEST_MILESTONES[tester.index].name}`;previous.disabled=tester.index===0;next.disabled=tester.index===TEST_MILESTONES.length-1;}
    return {refresh,start(){run(()=>tester.start());},destroy(){root.remove();}};
}
