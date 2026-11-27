// Smooth scalable portraits for the new building. Product data and discovery
// order are unchanged. Large contours remain readable in a 16px display tray.
const cache = new Map();
export function cartoonProductIcon(product) {
    const key = `${product.id}:${product.shape}:${product.color}`;
    if (cache.has(key)) return cache.get(key);
    const color = product.color || '#e8b563', shape = product.shape, category = product.category || 'fruit';
    const ellipse = (x, y, rx, ry, fill = color) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
    const path = (d, fill = color) => `<path d="${d}" fill="${fill}"/>`;
    const rect = (x, y, w, h, fill = color, r = 6) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
    const leaf = `<path d="M49 29Q48 13 56 10M52 23Q65 8 78 17Q73 31 52 23" fill="#70ad58"/>`;
    let body = '';
    if (category === 'fruit') {
        if (shape === 'banana') body = path('M20 18Q12 64 57 76Q76 80 85 52Q71 67 51 54Q30 42 29 19Z', color);
        else if (shape === 'grape' || shape === 'berry') body = [[36,37],[56,34],[69,48],[44,54],[59,65],[48,79]].map(([x,y]) => ellipse(x,y,15,14)).join('') + leaf;
        else if (shape === 'cherry') body = path('M28 55Q43 14 57 20Q65 25 72 52', 'none') + ellipse(29,65,20,21) + ellipse(70,64,20,22) + leaf;
        else if (shape === 'strawberry') body = path('M19 42Q20 20 49 33Q80 20 82 43Q78 67 51 89Q25 71 19 42') + path('M25 31L39 24L48 12L56 26L76 28L63 39L50 35L38 41Z','#69a65a') + '<g fill="#ffe6a0" stroke="none"><ellipse cx="34" cy="51" rx="2" ry="4"/><ellipse cx="58" cy="55" rx="2" ry="4"/><ellipse cx="47" cy="72" rx="2" ry="4"/></g>';
        else if (shape === 'melon') body = ellipse(49,54,36,32,'#4e9b66') + path('M33 26Q18 52 33 81M49 23Q39 52 50 85M65 28Q58 53 67 79','none');
        else if (shape === 'star') body = path('M50 12L61 37L89 40L68 59L75 86L50 71L25 86L32 59L11 40L39 37Z');
        else if (shape === 'pineapple' || shape === 'dragon' || shape === 'durian') body = ellipse(50,62,28,30) + path('M30 34L22 13L42 24L50 6L59 25L78 14L69 35Z','#68a75c') + path('M32 55L68 73M30 69L65 84M35 85L69 55','none');
        else if (shape === 'pear' || shape === 'mango') body = path('M40 24Q57 18 62 39Q86 61 75 80Q60 96 33 83Q12 71 32 43Q31 30 40 24') + leaf;
        else if (shape === 'orange' || shape === 'lemon' || shape === 'kiwi') body = ellipse(48,54,33,33) + ellipse(66,68,24,23,'#fff0b5') + ellipse(66,68,18,17) + '<path d="M66 51V85M49 68H83M54 56L78 80M54 80L78 56" stroke="#fff0b5" stroke-width="3"/>' + leaf;
        else body = path('M51 30Q29 14 17 38Q7 62 29 83Q41 93 51 85Q66 94 82 73Q97 48 79 31Q66 20 51 30') + leaf;
    } else if (category === 'meat') {
        if (/ribs/.test(shape)) body = rect(18,29,64,50) + [29,44,59,74].map(x=>path(`M${x} 21V84`,'none')).join('');
        else if (shape === 'bacon') body = [18,40,62].map(x=>path(`M${x} 22Q${x+16} 28 ${x+5} 49Q${x-2} 67 ${x+14} 78L${x+27} 74Q${x+10} 60 ${x+20} 40L${x+23} 25Z`)).join('');
        else if (/drumstick|wings|tail/.test(shape)) body = path('M56 55L76 76Q89 69 90 81Q89 93 79 88Q74 96 67 87L49 67','#f8e6c4') + path('M25 19Q50 8 65 32Q78 55 53 69Q29 78 16 53Q6 31 25 19');
        else if (/ground|nuggets|rings/.test(shape)) body = [[30,50],[56,35],[72,59],[48,73]].map(([x,y])=>ellipse(x,y,20,16)).join('');
        else body = path('M26 21Q55 8 75 28Q95 54 77 73Q67 90 35 84Q10 80 12 58Q13 34 26 21') + path('M32 32Q59 24 67 45Q75 63 52 73Q31 81 25 62Q19 45 32 32','#f7d5b9') + ellipse(48,53,15,19);
    } else if (category === 'beverage') {
        if (/bottle|flask/.test(shape)) body = rect(36,13,28,15,'#d9e4dd',3) + path('M37 29L29 44V83Q50 94 71 83V44L63 29Z') + rect(33,51,34,22,'#fff0d3',3);
        else if (/can|carton/.test(shape)) body = rect(27,19,46,67) + rect(27,16,46,10,'#dce6e5',4) + ellipse(50,51,12,14,'#fff0d3');
        else if (/mug|teacup|espresso/.test(shape)) body = ellipse(74,52,17,19,'#e8ece5') + rect(18,29,52,49) + ellipse(44,29,26,9,'#694b3c');
        else body = path('M25 29H76L67 87H34Z') + ellipse(50,29,26,9,'#fff2dc') + path('M53 33L66 8L82 8','none') + (shape === 'boba' ? '<g fill="#493f49"><circle cx="44" cy="72" r="5"/><circle cx="58" cy="76" r="5"/><circle cx="52" cy="61" r="5"/></g>' : '');
    } else if (category === 'footwear') {
        body = path(/boot|cowboy|snow|jet|space/.test(shape) ? 'M28 17H60L58 56Q84 54 88 72V83H17V65L28 57Z' : 'M16 47L36 33L57 56Q80 52 89 71V83H13V64Z') + rect(13,77,76,10,'#f5ecd9',3) + path('M33 49L49 51M31 58L54 61','none');
    } else if (category === 'clothing') {
        if (/pants|shorts/.test(shape)) body = path('M27 20H74L80 85H55L50 47L45 85H20Z');
        else body = path(/dress|gown|cloak|robe|royal|celestial/.test(shape) ? 'M35 17L50 26L65 17L80 42L67 49L64 53L83 88H17L36 53L33 49L20 42Z' : 'M33 19L50 28L67 19L88 40L73 56L65 46V85H35V46L27 56L12 40Z') + path('M50 29V80','none');
    } else if (category === 'snack') {
        if (/bar|chocolate|nougat|wafer/.test(shape)) body = rect(12,31,76,43) + [35,61].map(x=>path(`M${x} 32V73`,'none')).join('');
        else if (/popcorn|puffs/.test(shape)) body = path('M24 44H78L70 89H32Z','#f0b45c') + [[28,40],[45,29],[65,31],[78,44],[52,48]].map(([x,y])=>ellipse(x,y,14,13,'#f7df9b')).join('');
        else body = path('M23 18L77 18L82 85H18Z') + ellipse(50,53,20,22,'#fff0ce') + ellipse(50,53,12,14);
    } else {
        if (/donut|bagel|pretzel/.test(shape)) body = ellipse(50,55,36,31) + ellipse(50,55,12,10,'#fff4dc') + path('M25 35Q46 20 75 38','none');
        else if (/cake|brownie|tart|pie|tiramisu|mille|baklava/.test(shape)) body = rect(16,33,68,49) + rect(16,27,68,18,'#fff0cf') + path('M19 61H81','none') + ellipse(50,24,8,8,'#d45c65');
        else if (/croissant/.test(shape)) body = path('M13 74Q14 27 50 26Q85 26 88 74L68 62L58 72L48 59L37 72L29 60Z') + path('M34 39L37 63M50 33L53 59M64 40L64 59','none');
        else if (/muffin|cupcake|souffle|puff/.test(shape)) body = path('M25 51H76L69 87H32Z','#d6b58b') + path('M17 52Q11 31 33 27Q38 9 57 22Q79 17 82 34Q96 48 80 58H24Z');
        else body = path('M13 50Q15 27 42 26H68Q88 29 88 51V81H13Z') + path('M32 37L25 53M51 35L44 53M70 38L63 54','none');
    }
    const shine = '<path d="M26 40Q23 47 24 53" fill="none" stroke="#fff8df" stroke-width="5" opacity=".65"/>';
    const spark = product.sparkle ? '<path d="M83 12V26M76 19H90M15 77V87M10 82H20" stroke="#e9b74e" stroke-width="3" fill="none"/>' : '';
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="100" height="100" viewBox="0 0 100 100"><g stroke="#354453" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">${body}</g>${shine}${spark}</svg>`;
    const url = `data:image/svg+xml,${encodeURIComponent(svg)}`; cache.set(key, url); return url;
}
