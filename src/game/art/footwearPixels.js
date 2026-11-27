// Side-on shoes on the shared 32px canvas. Soles, laces and hardware keep small
// products recognizable; fantasy details grow from the original shoe shapes.
export function footwearDrawing(a, product) {
    const { poly, rect, line, oval, shine, star } = a;
    const { shape, color, id } = product;
    const cream = '#fff0d1', ink = '#20263e', sole = '#d6d8d5';
    const tall = ['boot','cowboy','snow','steel','jet','space','dragon','high-top','roller','skate'].includes(shape);
    if (shape === 'sandal') {
        poly([[3,22],[8,17],[19,16],[28,20],[29,25],[23,28],[7,28],[2,25]],color);
        poly([[6,21],[10,19],[23,19],[26,22],[22,25],[7,25]],cream);
        line(10,19,16,24,ink,3);line(16,24,22,19,ink,3);
        line(11,19,16,23,color,2);line(16,23,21,19,color,2);
    } else if (shape === 'heel') {
        poly([[4,10],[9,9],[14,18],[22,19],[29,23],[28,26],[17,26],[10,22],[7,26],[5,26]],color);
        line(6,13,7,23,cream);line(15,24,27,24,sole,2);
        for(const [x,y]of [[8,12],[13,19],[22,22]])star(x,y,'#e3eaf0');
    } else if (shape === 'slipper' || shape === 'ballet') {
        poly([[3,22],[7,15],[13,13],[17,19],[23,19],[29,23],[29,27],[5,28],[2,25]],color);
        oval(10,19,4,3,ink);line(4,26,28,26,sole,2);shine(20,21);
        if(shape === 'ballet') { line(11,15,17,7,color,2);line(17,7,22,12,color,2);line(13,14,19,10,cream); }
    } else {
        poly(tall ? [[4,4],[17,4],[18,14],[21,19],[28,21],[30,25],[28,28],[4,28]]
            : [[3,14],[10,12],[16,16],[19,19],[27,20],[30,24],[28,28],[4,28],[2,24]],color);
        poly([[4,24],[14,24],[20,23],[29,24],[29,28],[4,28]],sole);
        line(5,26,27,26,'#9da6b0');
        if(tall)line(5,6,16,6,cream,2);
        else line(5,15,9,14,cream,2);
        for(let i=0;i<3;i++)line(13 + i,15 + i * 2,18 + i,15 + i * 2,cream);
        if(shape === 'dress') { line(18,19,22,23,ink); rect(6,27,5,3,ink); }
        if(shape === 'runner') { poly([[8,19],[12,17],[16,20],[24,20],[19,23],[12,22]],cream); }
        if(shape === 'platform') { rect(4,25,25,6,ink);rect(5,25,23,4,cream);line(6,27,26,27,'#afa7c3'); }
        if(shape === 'cowboy') { poly([[6,6],[11,9],[15,6],[15,13],[10,17],[7,13]],'#e4c795');rect(4,27,5,3,ink); }
        if(shape === 'snow') { rect(3,4,15,5,cream);line(6,11,7,20,'#e3e8df',2); }
        if(shape === 'steel') { poly([[20,21],[27,22],[29,25],[21,25]],'#bfcbd0');rect(7,17,4,2,'#ddc17c'); }
        if(shape === 'space') { poly([[4,5],[17,5],[17,13],[4,14]],'#d9dfdc');rect(8,8,6,4,'#83b8c8');rect(7,19,8,3,'#bfa4d6'); }
        if(shape === 'jet') { poly([[2,12],[7,12],[8,23],[2,23]],'#8fabc0');poly([[3,24],[6,24],[8,30],[4,28],[2,31]],'#efbc7e'); }
        if(shape === 'smart') { rect(6,19,6,3,'#8ed7d5');rect(23,25,3,1,'#8ed7d5'); }
        if(shape === 'dragon') { for(const [x,y]of [[8,11],[12,15],[19,21]])poly([[x,y],[x + 3,y - 2],[x + 5,y],[x + 2,y + 3]],'#d7d291'); }
        if(shape === 'roller') for(const x of [7,17,26]) { oval(x,29,3,3,'#9bbad0');rect(x - 1,28,2,2,cream); }
        if(shape === 'skate') { line(8,28,8,30,ink,2);line(23,28,23,30,ink,2);line(4,31,28,31,'#a8ccdf',2); }
        if(shape === 'cleat') for(const x of [6,13,20,27])rect(x,28,2,3,ink);
    }
    if(/rocket/.test(id))poly([[3,20],[1,16],[1,27],[5,25]],'#e7a575');
    if(/magnetic/.test(id))rect(5,25,22,2,'#8fd4c0');
    if(/temperature/.test(id)) { rect(9,10,2,8,'#df9ca8');rect(12,10,2,8,'#94d3de'); }
    if(/holographic|nebula|dimension/.test(id)) { line(20,19,27,21,'#8dd8c1',2);line(7,21,13,22,'#dea5cf'); }
    if(/phoenix/.test(id))poly([[4,18],[5,10],[10,13],[12,8],[14,17]],'#eebd7f');
    if(/thunder|plasma/.test(id))poly([[10,8],[7,16],[11,15],[9,21],[16,12],[12,13]],'#e8db8c');
    if(/shadow|void/.test(id))line(6,24,25,24,'#a49bcc');
    if(/lunar|starlight|celestial/.test(id))star(12,12,cream);
    if(/time-skip/.test(id)) { oval(11,19,4,4,'#d7e4d6');line(11,16,11,20,ink);line(11,20,14,20,ink); }
    if(product.sparkle) { star(25,5,'#e8d6a6');star(2,8,'#b6d9e5'); }
}
