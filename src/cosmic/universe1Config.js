// Universe 1 only. Catalog IDs and normal-world economics stay unchanged.
export const UNIVERSE1 = {
    version:1,
    normalWorlds:['venus','aurora','mars','elysium','europa','vegetable'],
    completion:{products:50,requireMaximumLevel:true},
    hidden:[
        {id:'alien',name:'Xenara',department:'alien',tokens:30,orders:5,crafted:10,normalWorlds:2,factor:1e6,system:'veiled',template:0,
            palette:['#75cbb2','#3f3269','#c5ff88'],accent:'#baff88',kind:'garden',revealRank:1},
        {id:'mineral',name:'Prismora',department:'mineral',tokens:120,orders:15,crafted:50,normalWorlds:3,previousLevel:300,recipe:'crafted:alien-welcome-box',recipeName:'Alien Welcome Box',factor:1e12,system:'veiled',template:2,
            palette:['#a797f4','#354f7e','#e2d3ff'],accent:'#d6beff',kind:'ice',revealRank:2},
        {id:'vitarion',name:'Vitarion',department:'living',tokens:300,orders:35,crafted:150,normalWorlds:5,previousLevel:750,recipe:'crafted:crystal-keepsake',recipeName:'Crystal Keepsake Set',factor:1e21,system:'celestial',template:0,
            palette:['#67d5c1','#20494f','#e3de83'],accent:'#8cffdd',kind:'garden',revealRank:3},
        {id:'asterelle',name:'Asterelle',department:'celestial',tokens:600,orders:70,crafted:400,normalWorlds:6,previousLevel:1500,recipe:'crafted:living-power-cell',recipeName:'Living Power Cell',factor:1e30,system:'celestial',template:2,
            palette:['#f4beed','#494283','#fff0be'],accent:'#ffdfa8',kind:'ice',revealRank:4}
    ]
};
