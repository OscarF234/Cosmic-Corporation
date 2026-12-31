import {PREVIOUS_RESEARCH_REQUIREMENTS,CRAFTING_RESEARCH_BY_ID} from './craftingResearch.js';
import {RESEARCH_PACING} from './researchProgression.js';

// Retain paid nodes without granting their newly added parents or bonuses.
// A malformed historical graph is not repaired into free research.
export function migrateResearchTree(state){
    if(!state||state.researchTreeVersion!==undefined)return;
    const researched=state.researched??[],legacy=state.legacyRecipes??[];
    if(!Array.isArray(researched)||!Array.isArray(legacy)||!researched.every(id=>
        PREVIOUS_RESEARCH_REQUIREMENTS[id]?.every(parent=>researched.includes(parent)||legacy.includes(CRAFTING_RESEARCH_BY_ID[parent]?.recipe))))return;
    state.researchTreeVersion=RESEARCH_PACING.treeVersion;
    state.retainedResearch=[...researched];
}
