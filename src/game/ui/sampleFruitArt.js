// The approved three samples also supply the silhouettes for their fantasy relatives.
const templates = {
    grape: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <defs>
    <clipPath id="berry-shade"><circle r="19"/></clipPath>
    <g id="berry">
      <circle r="20" fill="#9850e2"/>
      <path d="M-24 2Q-7 23 11 4Q20-5 17-22H29V29H-29Z" fill="#6434ad" clip-path="url(#berry-shade)"/>
      <path d="M-12-3Q-12-12-4-13" stroke="#d5a2ff" stroke-width="5" stroke-linecap="round"/>
      <circle r="20" stroke="#302941" stroke-width="6.5"/>
    </g>
  </defs>
  <path d="M78 57C67 44 67 29 78 17" stroke="#302941" stroke-width="11" stroke-linecap="round"/>
  <path d="M78 57C67 44 67 29 78 17" stroke="#68ad42" stroke-width="5" stroke-linecap="round"/>
  <use href="#berry" transform="translate(55 58) scale(.94)"/>
  <use href="#berry" transform="translate(101 57) scale(.94)"/>
  <use href="#berry" transform="translate(34 83) scale(.9)"/>
  <use href="#berry" transform="translate(122 82) scale(.9)"/>
  <use href="#berry" transform="translate(78 81)"/>
  <use href="#berry" transform="translate(53 107) scale(.97)"/>
  <use href="#berry" transform="translate(101 107) scale(.97)"/>
  <use href="#berry" transform="translate(77 132) scale(.85)"/>
  <path d="M77 43C82 23 104 10 127 15L123 23 140 27 130 35 135 43C113 56 94 55 77 43Z" fill="#77d64b" stroke="#302941" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M81 43Q106 49 129 35Q118 50 104 51Q91 51 81 43Z" fill="#42a642"/>
  <path d="M84 41Q102 31 122 27M103 33l1-9M104 33l12 7" stroke="#39733e" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M91 29Q103 20 115 20" stroke="#bcf47d" stroke-width="4" stroke-linecap="round"/>
</svg>`,
    watermelon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <defs>
    <path id="melon-body" d="M18 72C16 40 45 17 79 17C117 15 144 42 143 76L137 102C128 132 106 148 78 147C44 149 18 123 18 91Z"/>
    <path id="cut" d="M29 80Q77 67 129 88C123 114 106 134 80 135C52 136 33 116 29 80Z"/>
    <clipPath id="skin"><use href="#melon-body"/></clipPath>
    <clipPath id="flesh"><use href="#cut"/></clipPath>
  </defs>
  <use href="#melon-body" fill="#5fc943"/>
  <g clip-path="url(#skin)">
    <path d="M105 12Q144 47 126 90L106 126 151 123V12Z" fill="#2c9841"/>
    <g stroke="#23783b" stroke-width="9" stroke-linecap="round">
      <path d="M44 24Q27 40 34 68M77 16Q58 37 67 69M108 22Q94 43 104 77M134 39Q124 57 135 86"/>
    </g>
    <path d="M39 45Q49 30 65 29" stroke="#b1ed6b" stroke-width="6" stroke-linecap="round"/>
  </g>
  <use href="#melon-body" stroke="#302941" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M18 72Q75 57 141 82C134 119 109 148 78 147C44 149 22 120 18 85Z" fill="#359d43" stroke="#302941" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M24 76Q77 62 135 85C128 116 107 140 79 141C49 143 28 118 24 76Z" fill="#d3ef86"/>
  <use href="#cut" fill="#ff5364"/>
  <path d="M44 116Q89 139 125 96L141 146H37Z" fill="#dc3356" clip-path="url(#flesh)"/>
  <use href="#cut" stroke="#302941" stroke-width="3.5" stroke-linejoin="round"/>
  <path d="M40 83Q57 79 72 82" stroke="#ffb1ac" stroke-width="6" stroke-linecap="round"/>
  <g fill="#302941">
    <path d="M51 91Q43 101 50 104Q58 104 51 91Z"/>
    <path d="M77 88Q69 99 76 102Q84 101 77 88Z"/>
    <path d="M103 96Q95 105 101 109Q109 109 103 96Z"/>
    <path d="M67 109Q59 120 67 122Q75 120 67 109Z"/>
    <path d="M88 112Q80 122 87 124Q95 123 88 112Z"/>
  </g>
</svg>`,
    cherry: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 160" fill="none">
  <defs>
    <path id="left-cherry" d="M54 83C41 70 22 78 20 100C16 124 34 143 53 143C75 145 89 123 79 102C74 83 65 76 54 83Z"/>
    <path id="right-cherry" d="M109 87C97 73 78 80 76 102C72 126 90 145 111 144C134 144 147 121 139 102C134 83 121 78 109 87Z"/>
    <clipPath id="left-cut"><use href="#left-cherry"/></clipPath>
    <clipPath id="right-cut"><use href="#right-cherry"/></clipPath>
  </defs>
  <path d="M54 86C53 55 76 42 80 18C81 48 108 61 109 89" stroke="#302941" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M54 86C53 55 76 42 80 18C81 48 108 61 109 89" stroke="#69ad44" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round"/>
  <path d="M83 29C96 13 122 13 136 26C126 44 103 44 83 29Z" fill="#7bd849" stroke="#302941" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M86 30Q113 37 132 27Q116 43 101 36Z" fill="#42a443"/>
  <path d="m91 29 30-4" stroke="#39723e" stroke-width="3" stroke-linecap="round"/>
  <use href="#left-cherry" fill="#fb435b"/>
  <path d="M13 107Q38 138 62 114Q78 99 73 86L97 99V154H9Z" fill="#ca2854" clip-path="url(#left-cut)"/>
  <use href="#left-cherry" stroke="#302941" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M32 103Q31 90 42 88" stroke="#ffb4ba" stroke-width="7" stroke-linecap="round"/>
  <path d="M32 99Q33 94 36 92" stroke="#fff4e6" stroke-width="3" stroke-linecap="round"/>
  <path d="M47 88Q54 92 60 86" stroke="#a7244c" stroke-width="3" stroke-linecap="round"/>
  <use href="#right-cherry" fill="#ff4a60"/>
  <path d="M70 113Q97 139 122 115Q138 98 133 89L154 97V154H69Z" fill="#cf2a53" clip-path="url(#right-cut)"/>
  <use href="#right-cherry" stroke="#302941" stroke-width="6.5" stroke-linejoin="round"/>
  <path d="M89 105Q88 93 98 90" stroke="#ffb6be" stroke-width="7" stroke-linecap="round"/>
  <path d="M89 101Q90 97 93 95" stroke="#fff4e6" stroke-width="3" stroke-linecap="round"/>
  <path d="M102 92Q109 95 116 90" stroke="#ab254b" stroke-width="3" stroke-linecap="round"/>
</svg>`,
};
export function sampleFamilyIcon(fruit, colors) {
    const key = { grape: 'grape', melon: 'watermelon', cherry: 'cherry' }[fruit.shape];
    if (!key) return null;
    let svg = templates[key];
    const replacements = {
        '#9850e2': colors.base, '#6434ad': colors.shadow, '#d5a2ff': colors.light,
        '#ff5364': colors.base, '#dc3356': colors.shadow, '#ffb1ac': colors.light,
        '#fb435b': colors.base, '#ff4a60': colors.base, '#ca2854': colors.shadow,
        '#cf2a53': colors.shadow, '#ffb4ba': colors.light, '#ffb6be': colors.light
    };
    for (const [from, to] of Object.entries(replacements)) svg = svg.replaceAll(from, to);
    if (/Crystal|Ruby/.test(fruit.name)) {
        const facets = '<path d="m76 82 12 13-12 14-10-14Z" fill="#e6f6ff" stroke="#302941" stroke-width="3"/>';
        svg = svg.replace('</svg>', facets + '</svg>');
    }
    return svg;
}
