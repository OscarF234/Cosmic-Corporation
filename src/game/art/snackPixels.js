// Shared 32px canvas and palette treatment, with recognizable snack silhouettes.
export function snackDrawing(a, product) {
    const { rect, line, poly, oval, shine, star, put } = a;
    const { color, shape, id } = product;
    const cream = '#fff0d1', ink = '#20263e', chocolate = '#72505a', gold = '#ddb66b';
    const hole = (cx, cy, rx, ry) => {
        for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++)
            if (((x + 0.5 - cx) / rx) ** 2 + ((y + 0.5 - cy) / ry) ** 2 < 1) put(x, y, null);
    };
    const chip = (x, y, c = color) => {
        poly([[x, y + 3], [x + 4, y], [x + 9, y + 1], [x + 12, y + 6], [x + 9, y + 12], [x + 4, y + 13], [x, y + 9]], c);
        for (let dx = 3; dx < 10; dx += 3) line(x + dx, y + 4, x + dx, y + 9, cream);
    };
    const nut = (x, y, c = color) => { oval(x, y, 3, 5, c); line(x - 1, y - 3, x, y + 2, cream); };
    const cube = (x, y, c = color) => {
        poly([[x, y + 3], [x + 7, y], [x + 13, y + 3], [x + 13, y + 12], [x + 5, y + 15], [x, y + 11]], c);
        line(x + 1, y + 4, x + 6, y + 6, cream); line(x + 6, y + 6, x + 12, y + 3, cream);
        line(x + 6, y + 7, x + 6, y + 13, '#8e91ad');
    };
    switch (shape) {
        case 'chips':
            chip(3, 5); chip(16, 6); chip(10, 16);
            if (/pepper|fire|plasma/.test(id)) {
                poly([[24, 5], [20, 13], [23, 16], [28, 14], [29, 9], [26, 10]], '#e37e71');
                rect(26, 17, 2, 2, '#b96471');
            } break;
        case 'pretzels':
            for (const [x,y] of [[10,12],[22,22]]) {
                oval(x - 3,y - 2,5,5,color); oval(x + 3,y - 2,5,5,color); oval(x,y + 4,6,4,color);
                hole(x - 3,y - 3,2,2); hole(x + 3,y - 3,2,2); hole(x,y + 5,2,1);
                line(x - 5,y,x + 4,y + 6,color,2); line(x + 5,y,x - 4,y + 6,color,2);
                rect(x - 5,y - 5,2,1,cream); rect(x + 3,y + 5,2,1,cream);
            } break;
        case 'popcorn': {
            poly([[5, 15], [27, 15], [24, 30], [9, 30]], '#d78087');
            for (const x of [10,17,24]) line(x,18,x - 1,28,cream,2);
            const rainbow = /rainbow|supernova/.test(id), colors = ['#e5a0bb','#a4c5d6','#b9d09c','#e9ce91'];
            for (const [i,[x,y]] of [[7,13],[13,9],[21,9],[26,14],[15,15],[20,17]].entries()) {
                const c = rainbow ? colors[i % 4] : color;
                oval(x,y,4,4,c); oval(x - 2,y - 2,2,3,c); rect(x,y + 1,2,2,'#bc9569');
            }
            rect(7,17,20,2,cream); break;
        }
        case 'puffs':
            for (const [x,y] of [[7,10],[18,9],[26,17],[8,23],[18,24]]) {
                poly([[x - 4,y - 2],[x,y - 5],[x + 5,y - 2],[x + 4,y + 3],[x,y + 5],[x - 4,y + 2]],color);
                rect(x - 1,y - 2,2,2,cream);
            } break;
        case 'triangles': case 'nachos':
            for (const [x,y] of [[3,3],[17,8],[7,16]]) {
                poly([[x + 6,y],[x + 13,y + 12],[x,y + 11]],color);
                for (const [dx,dy] of [[5,5],[8,9],[3,9]]) rect(x + dx,y + dy,1,1,'#9e784f');
            }
            if (shape === 'nachos') { line(8,14,24,18,'#f0c765',3); line(16,18,16,25,'#f0c765',3); oval(20,20,2,2,'#659d68'); }
            break;
        case 'mix':
            poly([[2,14],[29,14],[26,27],[20,30],[10,30],[4,26]],'#8eafbc');
            for (const [i,[x,y]] of [[7,13],[14,10],[23,12],[19,17],[10,20]].entries()) nut(x,y,i % 2 ? '#bd9166' : color);
            oval(17,15,3,3,'#8a7493'); oval(25,19,2,3,'#8a7493'); break;
        case 'crackers':
            for (const [x,y] of [[11,12],[22,21]]) {
                oval(x,y,9,8,color); oval(x,y,6,5,color);
                for(const [dx,dy] of [[-3,-2],[2,-2],[-1,2],[4,2]])rect(x + dx,y + dy,1,1,'#9f8b70');
                line(x - 5,y - 5,x - 1,y - 6,cream,2);
            } break;
        case 'bar': case 'nougat':
            poly([[3,12],[24,5],[29,10],[29,23],[8,30],[3,25]],color);
            poly([[3,20],[13,17],[17,27],[8,30],[3,25]],shape === 'bar' ? '#a4bdcc' : cream);
            for(const [x,y]of [[10,12],[17,10],[23,13],[18,19],[25,20]]) {
                rect(x,y,3,2,shape === 'nougat' ? '#9f84aa' : '#8f705b'); rect(x,y,1,1,cream);
            } break;
        case 'chocolate':
            poly([[3,10],[23,3],[29,9],[29,25],[9,30],[3,25]],color);
            for(const [x,y]of [[6,10],[15,7],[7,19],[16,16]]) {
                poly([[x,y],[x + 7,y - 2],[x + 7,y + 5],[x,y + 7]],color); line(x + 1,y + 1,x + 6,y - 1,cream);
            } break;
        case 'bears':
            for(const [x,y,c] of [[10,10,color],[23,19,'#cfa7cb']]) {
                oval(x - 3,y - 4,2,2,c); oval(x + 3,y - 4,2,2,c); oval(x,y,5,5,c);
                oval(x,y + 8,5,6,c); oval(x - 5,y + 6,2,3,c); oval(x + 5,y + 6,2,3,c);
                rect(x - 4,y + 12,3,3,c); rect(x + 1,y + 12,3,3,c);
                rect(x - 2,y - 1,1,1,ink); rect(x + 2,y - 1,1,1,ink); shine(x - 2,y + 4);
            } break;
        case 'marshmallows': case 'mochi':
            for(const [x,y,c] of [[10,12,color],[22,20,shape === 'mochi' ? '#d2aec2' : '#f0d9c8']]) {
                poly([[x - 6,y - 4],[x - 3,y - 7],[x + 4,y - 6],[x + 7,y - 2],[x + 6,y + 6],[x + 1,y + 8],[x - 6,y + 5]],c);
                oval(x,y - 3,6,3,c); line(x - 4,y,x - 4,y + 3,cream,2);
                if(shape === 'mochi') { oval(x + 1,y + 2,3,3,'#a18db6'); rect(x,y + 1,2,2,cream); }
            } break;
        case 'brittle':
            poly([[3,7],[14,3],[17,9],[27,6],[29,21],[21,29],[14,25],[7,29],[2,19]],color);
            for(const [x,y]of [[8,10],[16,15],[24,17],[10,23]])nut(x,y,'#e3c590'); break;
        case 'worms':
            for(const [dx,dy,c]of [[0,0,color],[6,9,'#dea0ba']]) {
                for(const [x,y]of [[4,12],[7,7],[12,7],[16,12],[21,14]])oval(x + dx,y + dy,3,4,c);
                rect(3 + dx,10 + dy,1,1,ink); line(6 + dx,5 + dy,10 + dx,5 + dy,cream);
            } break;
        case 'beans':
            for(const [x,y,c]of [[6,9,color],[18,6,'#efc779'],[25,17,'#a6c997'],[16,20,'#d887a0'],[7,25,'#9abbd6']]) {
                poly([[x - 3,y - 3],[x,y - 4],[x + 4,y - 2],[x + 3,y + 3],[x,y + 5],[x - 4,y + 3]],c); rect(x - 1,y - 2,2,2,cream);
            } break;
        case 'truffles': case 'bonbons':
            for(const [x,y]of [[10,11],[23,22],[8,26]]) {
                poly([[x - 6,y],[x - 3,y - 6],[x + 3,y - 6],[x + 6,y - 1],[x + 4,y + 4],[x - 4,y + 4]],color);
                if(shape === 'bonbons') { oval(x,y - 1,3,3,ink); rect(x - 2,y - 4,3,1,cream); }
                else { line(x - 4,y - 2,x + 3,y - 3,chocolate); rect(x - 2,y - 4,2,1,cream); }
            } break;
        case 'sticks': case 'wafers':
            for(const [x,y]of [[3,22],[10,25],[16,24]]) {
                poly([[x,y],[x + 8,y - 20],[x + 12,y - 19],[x + 5,y + 4]],color);
                line(x + 3,y - 1,x + 9,y - 17,cream);
                if(shape === 'wafers') line(x + 3,y - 2,x + 5,y - 7,'#d6c59b',2);
            } break;
        case 'almonds':
            for(const [x,y]of [[8,10],[21,8],[25,22],[13,25],[6,22]])nut(x,y); break;
        case 'peas':
            for(const [x,y]of [[7,9],[19,7],[25,17],[16,23],[6,23]]) { oval(x,y,5,5,color); rect(x - 2,y - 2,2,2,cream); } break;
        case 'berries':
            for(const [x,y]of [[3,5],[16,12],[4,20]]) {
                poly([[x,y + 2],[x + 4,y],[x + 10,y + 1],[x + 12,y + 5],[x + 6,y + 11],[x + 1,y + 8]],color);
                for(const [dx,dy]of [[3,3],[7,3],[5,7]])rect(x + dx,y + dy,1,2,cream);
            } break;
        case 'honeycomb':
            for(const [x,y]of [[3,7],[15,12],[5,20]]) {
                poly([[x,y + 3],[x + 4,y],[x + 10,y + 1],[x + 13,y + 6],[x + 10,y + 10],[x + 3,y + 10]],color);
                oval(x + 4,y + 4,2,2,'#9d784e'); oval(x + 9,y + 7,2,2,'#b48c51');
            } break;
        case 'slices':
            for(const [x,y]of [[3,9],[13,19]]) {
                poly([[x,y],[x + 6,y + 2],[x + 13,y],[x + 14,y + 5],[x + 8,y + 10],[x + 1,y + 8]],color);
                line(x + 3,y + 5,x + 10,y + 5,cream,2); rect(x + 7,y + 8,2,1,'#bd765b');
            } break;
        case 'crystals':
            line(10,25,19,8,gold,2);
            for(const [x,y]of [[7,19],[13,12],[19,5]])poly([[x,y],[x + 6,y - 2],[x + 10,y + 4],[x + 5,y + 9],[x,y + 7]],color);
            line(21,5,24,8,cream,2); break;
        case 'clusters':
            for(const [x,y]of [[8,12],[23,20],[10,25]]) {
                oval(x,y,6,5,color); oval(x - 3,y - 2,3,3,color); oval(x + 3,y - 3,3,3,color);
                rect(x - 2,y - 2,3,2,cream);
            } break;
        case 'cubes': cube(3,7);cube(16,16); break;
        case 'strips':
            for(const [x,y]of [[3,8],[10,16],[19,7]]) {
                poly([[x,y],[x + 5,y - 3],[x + 7,y + 3],[x + 5,y + 9],[x + 8,y + 13],[x + 3,y + 17],[x,y + 10],[x + 2,y + 4]],color);
                line(x + 2,y + 1,x + 3,y + 6,cream); rect(x + 4,y + 11,1,1,'#e6a6c7');
            } break;
        case 'comet':
            poly([[5,24],[7,12],[13,5],[15,12],[25,2],[23,15],[29,13],[23,26]],'#e7bd83');
            oval(13,23,9,7,color); line(8,22,18,24,cream,2); break;
        case 'quantum':
            line(5,24,27,7,'#b7a1d1'); line(4,12,26,24,'#8abec8'); cube(3,5);cube(17,17,'#bea3d3'); star(26,5); break;
        case 'infinity':
            oval(9,17,8,9,color); oval(23,17,8,9,color);hole(9,17,4,5);hole(23,17,4,5);
            line(12,12,20,22,color,4);line(12,22,20,12,color,4);line(4,14,6,10,cream,2);star(16,17);break;
    }
    if (product.sparkle) { star(3,3,'#f5dca4'); star(28,28,'#bde1e9'); }
}
