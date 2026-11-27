// Chunky 32px containers: caps, rims, handles and toppings give each drink a
// readable silhouette. Shared canvas helpers keep shading and outlines consistent.
export function beverageDrawing(a, product) {
    const { rect, line, poly, oval, shine, star } = a;
    const { color, shape, detail } = product;
    const ink = '#20263e', cream = '#fff0d1', glass = '#b9e0e7', dark = '#574454';
    const straw = () => { line(20, 15, 24, 3, ink, 3); line(21, 14, 25, 3, '#eee0b7'); };
    const handle = () => {
        poly([[23, 12], [29, 12], [31, 15], [31, 21], [27, 25], [23, 24]], cream);
        rect(26, 16, 3, 5, ink);
    };
    const label = (x = 9, y = 16, w = 14) => {
        rect(x, y, w, 7, cream); rect(x + 1, y + 1, 2, 5, '#dfd6bc');
    };
    switch (shape) {
        case 'bottle':
            poly([[12, 5], [20, 5], [20, 10], [24, 14], [25, 27], [22, 30], [10, 30], [7, 27], [8, 14], [12, 10]], color);
            poly([[11, 2], [21, 2], [22, 5], [10, 5]], detail === 'root' ? '#d7b773' : glass);
            rect(12, 3, 6, 1, cream); label(); shine(10, 11); break;
        case 'carton':
            poly([[8, 8], [12, 2], [21, 2], [25, 9], [25, 29], [7, 29], [7, 9]], color);
            poly([[8, 9], [12, 3], [16, 9]], cream); line(16, 9, 24, 9, ink);
            rect(12, 1, 9, 2, glass); line(21, 10, 21, 27, cream); label(9, 15, 11); break;
        case 'glass':
            straw(); poly([[5, 9], [27, 9], [24, 29], [9, 29]], glass);
            poly([[8, 13], [24, 13], [22, 27], [11, 27]], color);
            line(6, 9, 26, 9, cream); rect(10, 14, 4, 4, '#e3edf0'); rect(18, 17, 4, 4, '#d5e8e8');
            line(9, 12, 10, 24, cream); break;
        case 'can':
            poly([[8, 5], [11, 2], [22, 2], [25, 5], [25, 27], [22, 30], [11, 30], [8, 27]], color);
            oval(16, 5, 8, 3, '#cad7da'); rect(14, 4, 6, 2, ink); rect(15, 4, 3, 1, cream);
            label(10, 12, 13); line(10, 8, 10, 24, cream); line(11, 28, 22, 28, glass); break;
        case 'mug': case 'teacup': case 'espresso':
            handle(); oval(15, 28, 13, 2, glass);
            poly(shape === 'espresso' ? [[5, 15], [24, 15], [22, 26], [18, 28], [9, 27]]
                : shape === 'teacup' ? [[3, 12], [26, 12], [23, 24], [18, 28], [10, 28], [5, 23]]
                    : [[5, 11], [25, 11], [25, 25], [21, 28], [9, 28], [5, 25]], color);
            oval(15, shape === 'espresso' ? 15 : 12, shape === 'teacup' ? 11 : 9, 3, dark);
            line(7, 17, 8, 23, cream, 2);
            for (const x of [11, 18]) { line(x, 8, x - 1, 5, glass); line(x - 1, 5, x + 1, 2, glass); }
            break;
        case 'cup':
            poly([[6, 10], [26, 10], [23, 29], [10, 29]], color);
            poly([[5, 7], [27, 7], [28, 11], [4, 11]], cream); rect(8, 4, 16, 3, ink); rect(10, 5, 12, 2, glass);
            label(9, 16, 15); break;
        case 'smoothie': case 'boba': case 'shake': case 'slush':
            poly([[5, 12], [27, 12], [24, 29], [9, 29]], glass);
            poly([[7, 13], [25, 13], [22, 27], [11, 27]], color);
            if (shape === 'shake') {
                oval(16, 12, 10, 4, cream); oval(16, 8, 7, 4, cream); oval(17, 4, 3, 3, cream);
                oval(18, 2, 2, 2, '#de7d91'); line(20, 2, 22, 0, '#6b995d');
            } else if (shape === 'slush') {
                poly([[5, 12], [7, 8], [12, 9], [16, 5], [21, 8], [24, 6], [27, 12]], color);
                line(9, 10, 12, 8, cream); line(19, 9, 23, 10, cream);
            } else { oval(16, 11, 11, 6, color); line(7, 12, 25, 12, cream); }
            straw(); line(8, 16, 10, 24, cream);
            if (shape === 'boba') for (const [x,y] of [[12,25],[17,24],[21,25],[14,20],[20,20]]) oval(x,y,2,2,ink);
            break;
        case 'coconut':
            poly([[6, 10], [11, 6], [21, 6], [27, 11], [29, 21], [24, 28], [12, 30], [4, 24], [2, 16]], color);
            poly([[6, 11], [11, 6], [21, 6], [26, 11], [20, 15], [11, 15]], cream);
            oval(16, 11, 6, 2, dark); line(6, 18, 9, 25, dark); line(22, 19, 21, 27, dark); straw(); break;
        case 'pitcher':
            handle(); poly([[6, 6], [26, 6], [23, 12], [24, 28], [5, 28], [7, 13], [3, 8]], glass);
            poly([[9, 14], [21, 14], [22, 26], [8, 26]], color);
            line(8, 8, 22, 8, cream); line(9, 15, 9, 23, cream); rect(12, 16, 4, 3, '#e4e9d4'); break;
        case 'flask':
            poly([[12, 5], [21, 5], [21, 11], [26, 15], [29, 23], [25, 29], [8, 29], [3, 23], [7, 15], [12, 11]], color);
            poly([[11, 2], [22, 2], [23, 6], [10, 6]], '#b6a4da'); line(13, 3, 20, 3, cream);
            line(10, 14, 7, 22, cream, 2); label(11, 18, 12); break;
    }
    // Clear, intentional emblems and garnishes separate related container shapes.
    if (['lemon', 'orange', 'rose', 'tropical', 'fruit'].includes(detail)) {
        oval(24, 11, 5, 5, cream); oval(24, 11, 3, 3, detail === 'rose' ? '#df91ac' : '#f3bd58');
        line(24, 8, 24, 14, cream); line(21, 11, 27, 11, cream);
    } else if (detail === 'apple') { oval(14, 19, 3, 3, '#d77d74'); rect(14, 15, 1, 2, '#66895d'); }
    else if (['milk', 'water', 'mineral'].includes(detail)) poly([[16, 16], [19, 21], [17, 24], [14, 23], [13, 21]], '#74b2d2');
    else if (detail === 'chocolate' || detail === 'coffee') { oval(16, 20, 4, 3, '#88604f'); line(15, 18, 17, 22, cream); }
    else if (['leaf', 'tea', 'lavender'].includes(detail)) { a.leaf(11, 17); if(detail === 'lavender') line(14, 19, 15, 24, '#c9a2db', 2); }
    else if (['berry', 'blueberry', 'dragon', 'mango', 'ruby'].includes(detail)) {
        oval(15, 20, 4, 4, detail === 'blueberry' ? '#646bad' : detail === 'mango' ? '#f3c563' : '#da718e');
        rect(14, 18, 2, 2, cream); a.leaf(13, 14);
    } else if (detail === 'cream') { oval(14, 12, 6, 2, cream); rect(11, 10, 3, 3, '#e5e2da'); }
    else if (detail === 'caramel') { line(9, 11, 23, 12, '#a2764f'); line(12, 7, 21, 9, '#a2764f'); }
    else if (['moon', 'eclipse'].includes(detail)) { oval(16, 21, 5, 5, '#f5df9e'); oval(18, 19, 4, 4, detail === 'eclipse' ? ink : color); }
    else if (detail === 'sun' || detail === 'gold') { star(16, 20, '#f6dc8f'); oval(16, 20, 3, 3, '#f5bf64'); }
    else if (detail === 'bolt') poly([[17, 12], [12, 20], [16, 20], [14, 26], [22, 17], [18, 17]], '#f5df9e');
    else if (detail === 'rainbow' || detail === 'prism' || detail === 'aurora') {
        for (const [i,c] of ['#e99aa9','#e8cd83','#8ccfba','#9eacdc'].entries()) rect(11, 16 + i * 3, 11, 2, c);
    } else if (detail === 'frostfire') { line(13, 18, 12, 25, '#e9f0e8', 2); poly([[18, 25], [18, 17], [23, 22], [22, 25]], '#eb9a7c'); }
    else if (['meteor', 'comet'].includes(detail)) { line(21, 15, 13, 23, '#f1c883', 2); oval(13, 23, 3, 3, '#f5deb4'); }
    else if (detail === 'cloud' || detail === 'candy') { oval(14, 20, 4, 3, cream); oval(18, 18, 4, 3, cream); oval(21, 21, 3, 2, cream); }
    else if (['nebula', 'galaxy', 'celestial'].includes(detail)) { oval(16, 20, 6, 3, '#80bfcf'); line(12, 22, 21, 18, '#dda3d1'); star(17, 20); }
    else if (['cola', 'root'].includes(detail)) { rect(14, 18, 5, 2, color); rect(14, 20, 2, 3, color); }
    else if (['bubbles', 'crystal', 'star', 'glitter'].includes(detail)) { star(16, 20); rect(21, 15, 2, 2, cream); }
    if (product.sparkle) { star(4, 5, '#f9e2aa'); star(28, 26, '#c2e9ea'); }
}
