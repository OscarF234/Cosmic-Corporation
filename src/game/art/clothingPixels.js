// Chunky garment silhouettes on the same 32px pixel canvas as the other catalogs.
export function clothingDrawing(a, product) {
    const { rect, line, poly, oval, star } = a;
    const { shape, color, id } = product;
    const ink = '#20263e', cream = '#fff0d1', gold = '#e3c079', trim = '#8a789c';
    const long = ['coat','robe','wizard','cloak','mantle','royal','celestial'].includes(shape);
    const collar = () => { poly([[11,5],[16,9],[21,5],[19,10],[16,12],[13,10]],cream); };
    const buttons = () => { for (const y of [13,18,23]) rect(16,y,1,1,gold); };
    const pocket = (x,y) => { rect(x,y,4,3,trim);line(x,y,x + 3,y,cream); };
    const legs = (short = false, c = color) => {
        poly([[6,4],[25,4],[27,short ? 22 : 29],[18,short ? 23 : 29],[16,13],[14,short ? 23 : 29],[5,short ? 23 : 29]],c);
        line(7,7,24,7,cream);line(16,8,16,12,trim);rect(8,5,2,2,gold);
    };
    if (shape === 'pants' || shape === 'shorts') {
        legs(shape === 'shorts');pocket(8,10);pocket(21,10);
        if(shape === 'shorts') { pocket(6,16);pocket(22,16); }
        else { line(8,17,8,26,cream);line(23,17,23,26,cream); }
    } else if (shape === 'dress' || shape === 'gown') {
        poly([[10,3],[13,3],[16,7],[19,3],[22,3],[22,11],[19,15],[23,23],[28,shape === 'gown' ? 30 : 27],[4,shape === 'gown' ? 30 : 27],[9,23],[13,15],[10,11]],color);
        line(13,15,19,15,gold,2);line(12,20,9,26,cream);line(21,21,23,27,trim);
        if(shape === 'gown') { poly([[5,28],[11,26],[16,29],[23,27],[27,30],[5,30]],color); }
    } else if (shape === 'tank') {
        poly([[8,3],[12,3],[12,8],[20,8],[20,3],[24,3],[24,14],[22,15],[23,29],[8,29],[9,15],[7,14]],color);
        line(10,5,10,10,cream);line(10,10,21,10,cream);line(10,26,21,26,trim);
    } else if (shape === 'jumpsuit' || shape === 'flight' || shape === 'space' || shape === 'pajamas' || shape === 'streetwear') {
        poly([[9,4],[22,4],[28,10],[27,19],[23,17],[25,30],[18,30],[16,22],[13,30],[6,30],[8,17],[4,19],[3,10]],color);
        collar();line(16,11,16,21,cream);line(8,19,23,19,trim,2);pocket(8,13);pocket(20,13);
        if(shape === 'pajamas') { for(const [x,y]of [[11,16],[20,24],[9,26]])star(x,y,gold); }
        if(shape === 'streetwear') { rect(10,11,12,5,cream);rect(12,13,8,1,trim); }
        if(shape === 'flight') { rect(9,21,3,6,gold);rect(21,21,3,6,gold); }
        if(shape === 'space') { oval(16,6,7,5,cream);poly([[11,4],[21,4],[21,8],[11,8]],'#8cb8ce');rect(12,14,8,5,trim);rect(13,15,3,2,'#9ad2cf'); }
    } else {
        poly(long ? [[10,4],[21,4],[28,9],[29,20],[24,18],[27,30],[5,30],[8,18],[3,20],[4,10]]
            : [[10,5],[21,5],[28,10],[29,17],[23,18],[23,29],[8,29],[8,18],[2,17],[3,10]],color);
        if(shape === 'hoodie' || shape === 'cloak') {
            oval(16,6,7,5,color);oval(16,6,4,3,ink);
            line(13,11,13,17,cream);line(19,11,19,17,cream);
        } else if(shape === 'sweater') {
            line(12,6,16,10,cream,2);line(16,10,20,6,cream,2);
            for(const y of [15,21,26])line(9,y,22,y,trim);
        } else if(shape === 'kimono') {
            poly([[4,10],[10,5],[15,12],[20,5],[28,10],[29,23],[22,21],[24,30],[7,30],[9,21],[2,23]],color);
            line(11,7,21,20,cream,2);line(20,7,13,16,cream,2);rect(8,18,16,4,gold);
        } else if(shape === 'wizard' || shape === 'royal' || shape === 'celestial' || shape === 'robe' || shape === 'mantle') {
            collar();poly([[12,10],[16,15],[20,10],[23,28],[9,28]],trim);
            line(9,28,23,28,gold,2);line(12,11,10,26,gold);line(20,11,22,26,gold);
        } else { collar(); }
        if (['polo','flannel','jacket','coat','suit','blazer','tuxedo','uniform'].includes(shape)) {
            line(16,11,16,28,trim);buttons();
            if(['suit','blazer','tuxedo'].includes(shape)) { poly([[10,6],[15,12],[13,20],[8,13]],cream);poly([[21,6],[17,12],[19,20],[24,13]],cream); }
            if(shape === 'tuxedo') { poly([[12,10],[16,12],[20,10],[20,14],[16,12],[12,14]],ink); }
            pocket(9,17);pocket(20,17);
        }
        if(shape === 'flannel') {
            for(const x of [9,21])line(x,11,x,27,cream);
            for(const y of [13,21])line(7,y,24,y,cream);
        }
        if(shape === 'armor') {
            poly([[6,8],[12,5],[20,5],[26,8],[24,21],[16,27],[8,21]],color);
            for(const [x,y]of [[10,12],[17,12],[13,18]])poly([[x,y],[x + 4,y - 2],[x + 7,y],[x + 3,y + 4]],'#d6d1a0');
            rect(4,9,4,6,gold);rect(24,9,4,6,gold);
        }
        if(shape === 'coat') { line(9,22,7,29,cream);line(23,22,25,29,cream);rect(8,20,16,2,gold); }
        if(shape === 'hoodie') { poly([[12,21],[20,21],[22,26],[10,26]],trim); }
    }
    if(/sequin|diamond/.test(id))for(const [x,y]of [[10,13],[20,17],[14,24]])star(x,y,cream);
    if(/embroidered|starlight|phoenix/.test(id)) { star(10,14,gold);line(20,17,22,25,gold);star(21,22,cream); }
    if(/carbon/.test(id))for(const y of [14,20,26])line(9,y,14,y + 2,'#c0c9cc');
    if(/temperature/.test(id)) { rect(10,12,2,7,'#e9abb8');rect(20,12,2,7,'#a2d5dd'); }
    if(/color-changing|holographic|nebula|dimensional|mermaid/.test(id))for(const [i,c]of ['#91cbbb','#e0a1c6','#a9bee0'].entries())line(10,15 + i * 3,21,17 + i * 3,c,2);
    if(/smart|self-cleaning|plasma/.test(id)) { rect(11,12,4,3,'#91d5ce');line(11,25,21,25,'#a8deea'); }
    if(/crystal|frost/.test(id)) { poly([[16,16],[19,21],[16,27],[13,21]],'#d8eef0');line(16,18,16,24,cream); }
    if(/thunder/.test(id))poly([[16,13],[11,22],[16,21],[14,27],[22,17],[17,18]],gold);
    if(/shadow|void/.test(id))line(9,26,23,26,'#aca0cf');
    if(/timeweaver/.test(id)) { oval(16,21,4,4,'#d8e7d6');line(16,18,16,22,ink);line(16,22,19,22,ink); }
    if(/royal|emperor|sovereign/.test(id)) { poly([[10,4],[10,0],[14,3],[16,0],[19,3],[22,0],[22,5]],gold);rect(15,3,2,2,'#dc9ab4'); }
    if(product.sparkle) { star(3,3,'#f0dba8');star(28,27,'#bde0e6'); }
}
