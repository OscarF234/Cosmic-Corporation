// Bakery silhouettes use the same 32px canvas, outlines and cel shading as fruit
// and meat. Large folds, fillings and toppings stay readable in tiny display bins.
export function bakeryDrawing(a, product) {
    const { rect, line, poly, oval, shine, star } = a;
    const color = product.color, cream = '#fff0d1', crust = '#ba814c', chocolate = '#6b4547', ink = '#20263e';
    const hole = (cx, cy, rx, ry) => {
        for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
            if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 < 1) a.put(x, y, null);
        }
    };
    const crumbs = (dark = chocolate) => {
        for (const [x, y] of [[9, 13], [18, 9], [23, 16], [12, 23], [20, 24]]) rect(x, y, 2, 2, dark);
    };
    const slice = (filling = cream) => {
        poly([[4, 13], [22, 6], [28, 11], [28, 25], [8, 29], [4, 25]], color);
        poly([[5, 14], [27, 11], [27, 16], [8, 21], [5, 19]], filling);
        poly([[6, 23], [27, 19], [27, 22], [8, 26]], filling, false);
        line(7, 28, 27, 24, crust, 2);
    };
    switch (product.shape) {
        case 'loaf':
            poly([[7, 14], [4, 10], [6, 5], [13, 3], [22, 5], [27, 9], [26, 15], [25, 28], [7, 29]], color);
            poly([[9, 14], [7, 10], [10, 7], [17, 6], [23, 10], [22, 15], [22, 25], [10, 26]], cream);
            rect(11, 15, 2, 2, '#e9ce9d'); rect(19, 21, 2, 2, '#e9ce9d'); break;
        case 'baguette':
            poly([[3, 24], [5, 19], [20, 4], [25, 2], [29, 6], [28, 11], [12, 28], [7, 30]], color);
            for (const [x,y] of [[8, 21], [13, 16], [18, 11], [23, 6]]) line(x, y, x + 4, y + 3, cream, 2);
            break;
        case 'roll':
            oval(16, 20, 13, 9, color); oval(16, 14, 11, 9, color);
            line(11, 9, 16, 13, cream, 2); line(20, 9, 16, 13, cream, 2); line(16, 13, 16, 19, crust); break;
        case 'bagel':
            oval(16, 17, 13, 12, color); oval(16, 17, 5, 5, crust); hole(16, 16, 4, 4);
            for (const [x, y] of [[8, 10], [20, 9], [7, 19], [23, 20], [15, 26]]) rect(x,y,2,1,cream); break;
        case 'croissant':
            poly([[2, 21], [5, 17], [7, 10], [13, 6], [20, 6], [26, 11], [28, 18], [30, 23], [24, 24], [21, 18], [16, 15], [11, 18], [8, 25], [3, 25]], color);
            for (const [x,y] of [[8, 12], [13, 8], [19, 9], [24, 14]]) line(x,y,x + 1,y + 7,crust,2);
            line(11, 10, 15, 8, cream, 2); break;
        case 'breadstick':
            poly([[4, 25], [20, 4], [23, 3], [27, 6], [25, 11], [10, 29], [6, 29]], color);
            poly([[3, 19], [16, 3], [19, 4], [19, 8], [6, 24], [3, 23]], '#e9c48a');
            line(8, 22, 22, 6, cream); break;
        case 'pretzel':
            oval(10, 12, 8, 8, color); oval(23, 12, 7, 8, color); oval(16, 23, 12, 7, color);
            hole(10,11,4,4); hole(23,11,3,4); hole(16,24,5,2);
            line(7, 14, 22, 26, color, 4); line(25, 15, 10, 26, color, 4);
            for(const [x,y] of [[6,7],[25,8],[12,18],[22,22]])rect(x,y,2,1,cream); break;
        case 'sourdough':
            oval(16, 18, 14, 11, color); poly([[5,17],[9,8],[17,4],[25,9],[29,17]], color);
            for(const x of [9,15,21])line(x,12,x + 3,21,cream,2); break;
        case 'garlic':
            poly([[3,20],[6,11],[23,5],[28,9],[29,20],[11,28],[5,27]],color);
            for(const x of [7,13,19,25])line(x,12,x + 1,23,cream,2);
            for(const [x,y]of [[8,15],[16,11],[22,17],[13,23]])rect(x,y,2,2,'#69915a'); break;
        case 'cinnamon':
            oval(16, 20, 13, 10, color); oval(16, 15, 12, 9, '#edc294');
            for(const [x,y,ex,ey]of [[8,16,9,10],[9,10,20,8],[20,8,25,13],[25,13,23,20],[23,20,13,22],[13,22,9,18],[9,18,12,14],[12,14,19,13],[19,13,21,17],[21,17,16,18]])line(x,y,ex,ey,chocolate,2);
            line(5,18,8,23,cream,2); break;
        case 'muffin': case 'cupcake':
            poly([[6,17],[27,17],[24,29],[10,29]],color);
            for(const x of [11,16,21])line(x,20,x + 1,27,'#806980');
            if(product.shape === 'cupcake') {
                oval(16,17,13,5,'#e3c7df');oval(17,12,9,5,color);oval(17,7,5,4,'#eff0ca');
                rect(16,2,3,3,'#e8a4b2');
            } else {
                oval(9,15,7,6,color);oval(17,10,9,7,'#e6c28f');oval(25,15,5,5,color);
                for(const[x,y]of [[8,13],[16,7],[24,13]])oval(x,y,2,2,'#66668f');
            } break;
        case 'cookie':
            poly([[5,7],[12,3],[22,4],[28,10],[29,21],[23,28],[11,29],[4,23],[2,14]],color);crumbs();shine(7,9);break;
        case 'donut':
            oval(16,18,14,11,crust);oval(16,14,13,10,color);oval(16,15,5,4,chocolate);hole(16,14,4,3);
            for(const[x,y]of [[6,11],[21,8],[25,17],[10,22]])rect(x,y,3,1,cream);break;
        case 'danish': case 'fruit-danish':
            poly([[3,8],[23,4],[29,10],[27,26],[8,29],[3,24]],color);
            poly([[7,11],[22,8],[25,12],[23,23],[10,25],[7,21]],cream);
            oval(16,17,6,6,product.shape==='danish'?'#d89653':'#ce7794');
            if(product.shape==='fruit-danish'){oval(13,15,3,3,'#7774a2');oval(20,18,3,3,'#b55f7d');}break;
        case 'banana-loaf':
            poly([[5,12],[12,7],[25,8],[29,15],[27,28],[7,29]],color);
            poly([[7,13],[12,10],[24,11],[26,16],[24,25],[9,25]],'#e3cc9d');crumbs('#907457');line(7,11,24,9,crust,2);break;
        case 'pie': case 'tart': case 'lava-tart':
            poly([[3,15],[29,15],[26,27],[8,29],[4,24]],crust);oval(16,14,13,8,color);
            if(product.shape==='pie'){
                for(const x of [7,13,19,25])line(x,10,x + 1,19,cream,2);line(7,12,25,16,cream,2);
            }else if(product.shape==='lava-tart'){
                oval(16,14,10,5,chocolate);line(13,10,20,13,'#f2a368',3);rect(18,15,3,7,'#b95f4e');
            }else for(const[x,y]of [[9,12],[16,9],[23,12],[13,17],[20,17]])oval(x,y,3,3,'#df8093');
            break;
        case 'brownie':
            poly([[3,12],[22,5],[29,10],[28,25],[10,30],[3,25]],color);poly([[4,12],[22,7],[27,11],[10,17]],chocolate);
            for(const[x,y]of [[9,12],[19,10],[17,23]])rect(x,y,3,2,'#d7b88d');break;
        case 'cheesecake': slice('#fff0ca');line(7,14,25,9,'#e5bbc8',2);break;
        case 'layer-cake': case 'crown-cake': case 'eclipse':
            slice(cream);oval(19,8,9,4,cream);oval(19,4,3,3,product.shape==='eclipse'?'#65577d':'#d3748b');
            if(product.shape==='crown-cake')poly([[9,8],[7,2],[13,5],[17,1],[22,5],[28,2],[26,9]],'#edc66c');
            if(product.shape==='eclipse'){oval(20,14,5,5,'#f2d5a1');oval(22,13,4,4,'#65577d');}break;
        case 'eclair':
            poly([[3,14],[7,10],[25,8],[29,12],[29,22],[24,26],[6,28],[3,24]],crust);
            line(5,21,26,18,cream,3);poly([[4,14],[8,10],[25,9],[28,13],[25,18],[7,21],[3,19]],color);line(9,13,22,11,cream);break;
        case 'macaron':
            oval(16,22,13,7,color);rect(4,15,24,7,ink);rect(5,16,22,5,cream);oval(16,12,13,8,color);line(7,12,13,7,cream,2);break;
        case 'puff':
            oval(16,23,12,7,crust);oval(16,18,13,6,cream);oval(16,13,12,8,color);line(11,9,19,7,cream,2);line(8,15,11,11,crust);break;
        case 'tiramisu': case 'mille-feuille':
            slice(product.shape==='tiramisu'?'#eed6b7':'#fff0d1');
            line(5,12,22,7,chocolate,2);line(11,10,25,11,cream);line(9,25,26,21,chocolate);break;
        case 'baklava':
            poly([[4,15],[17,4],[29,10],[17,28],[5,25]],color);line(6,18,23,10,cream,2);line(7,23,25,14,crust,2);
            for(const[x,y]of [[13,11],[19,10],[16,17]])rect(x,y,3,2,'#7b9a61');break;
        case 'souffle':
            poly([[5,16],[27,16],[25,29],[8,29]],'#c2a3a3');for(const x of [10,15,20,24])line(x,20,x,26,cream);
            oval(16,14,13,7,color);oval(16,9,10,6,color);line(9,9,14,5,cream,2);break;
        case 'tower':
            for(const[x,y]of [[16,6],[11,13],[22,13],[7,22],[16,22],[26,22]])oval(x,y,5,5,color);
            line(11,11,25,20,cream);line(6,21,23,25,cream);rect(3,28,27,2,crust);break;
        case 'honeycomb':
            slice('#ffe6a5');for(const[x,y]of [[11,11],[18,9],[24,12]])poly([[x,y-2],[x+3,y],[x+3,y+3],[x,y+5],[x-3,y+3],[x-3,y]],'#bd873e');break;
        case 'mooncake':
            poly([[5,8],[12,4],[22,4],[28,10],[28,22],[23,28],[10,28],[4,22]],color);oval(16,16,9,9,'#e5d6b6');line(10,12,22,12,color,2);line(11,19,21,19,color,2);line(16,9,16,23,color,2);break;
        case 'cloud':
            oval(9,19,7,8,color);oval(17,13,9,10,color);oval(25,20,6,7,color);rect(8,20,18,7,color);line(8,13,12,11,cream,2);break;
        case 'swiss-roll':
            poly([[5,9],[23,6],[29,12],[28,25],[11,29],[5,23]],color);oval(12,19,9,10,cream);oval(12,19,6,7,color);oval(12,19,3,4,cream);rect(11,18,3,2,chocolate);break;
        case 'strudel':
            poly([[3,14],[22,5],[29,11],[27,24],[10,29],[3,24]],color);for(const x of [8,14,20])line(x,12,x+4,21,cream,2);line(6,24,25,17,'#bf7c91',2);break;
    }
    // Bakery-specific finishes preserve the base pastry silhouette.
    if(product.sparkle){
        if(/rainbow|prismatic|aurora/.test(product.id)){
            const colors=['#ecacb9','#ead58b','#9ed3b5','#a2c8df','#c3ade1'];
            for(let x=7;x<26;x++)for(let y=8;y<24;y++){
                const i=y*32+x;if(a.pixels[i]&&a.pixels[i]!==ink&&(x+y)%8<2)a.put(x,y,colors[Math.floor(x/4)%5]);
            }
        }
        if(/meteor|comet|starfall/.test(product.id)){line(2,4,8,7,'#f1d08a');line(3,8,6,9,'#b3dbe2');}
        if(/solar|molten/.test(product.id))star(23,8,'#fff0af');
        if(/nebula|galaxy|cosmic|eclipse/.test(product.id)){star(11,12,'#e9e8ff');rect(23,21,2,2,'#bee4ee');}
    }
}
