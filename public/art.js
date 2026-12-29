// Every picture in the game, drawn on a 24 by 24 grid in the same outlined style as the villagers.
const { pic, leaderHome, seasonal, stamp, outfit, worn, wear, fire, limb, hand, HOSE, SLEEVES } = (() => {
const INK = '#10302f';
const p = (d, f = 'none', x = '') => `<path d="${d}" fill="${f}" ${x}/>`;
const c = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const o = (x, y, rx, ry, f, t = 0) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}" transform="rotate(${t} ${x} ${y})"/>`;
const b = (x, y, w, h, f, r = 1.5) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const thin = (d, f = INK, w = 1) => `<path d="${d}" fill="none" stroke="${f}" stroke-width="${w}"/>`;      // a plain line
const bar = (d, f, w = 2) => thin(d, INK, w + 2) + thin(d, f, w);                                          // an outlined line
const dot = (x, y, r, f) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" stroke="none"/>`;
const flat = (d, f) => `<path d="${d}" fill="${f}" stroke="none"/>`;
const WOOD = '#a8743f', DARK = '#7a5230', STRAW = '#dcb964', GREEN = '#5c9a4c', LEAF = '#3f7d43', CLAY = '#bf6f45', GREY = '#a9b0ac', IRON = '#8d9aa3', STEEL = '#c3d0d8', BRONZE = '#cf9040', COPPER = '#d5793f', TIN = '#d5dbdc', BONE = '#f3ecd8', HIDE = '#b88455', RED = '#c9453b', FIRE = '#f08a2c', GOLD = '#f3c74c', BLUE = '#5fa8c7', SKY = '#bfe0ea', CREAM = '#f8f1df', COAL = '#3d4446', PURPLE = '#7c5a96';

// shapes that several things share
const rock = f => p('M4 17 5 10 10 5 16 6 20 12 19 18 12 20Z', f) + thin('M10 5 11 11 5 13M11 11 17 14', '#0003');
const ore = f => rock('#9aa09a') + [[9, 9, 1.7], [14, 10, 1.5], [8, 15, 1.4], [13, 16, 1.8], [17, 14, 1.2]].map(a => dot(...a, f)).join('');
const heap = f => p('M3 19Q6 10 12 7Q18 10 21 19Z', f) + [[9, 14], [13, 11], [15, 16], [11, 17]].map(([x, y]) => dot(x, y, .8, '#0002')).join('');
const ingot = f => p('M3 17 6 10H18L21 17Z', f) + thin('M6 10 8 13H16L18 10M8 13 6.5 17M16 13 17.5 17', '#0004');
const bricks = f => b(3, 13, 8.5, 6, f, .8) + b(12.5, 13, 8.5, 6, f, .8) + b(7.5, 6, 9, 6, f, .8);
const axe = f => bar('M7 21 15 5', WOOD) + p('M12 4Q18 1 21 6Q21 11 17 13L11.5 9Z', f);
const pick = f => bar('M6 21 14 8', WOOD) + p('M5 7Q13 1 21 11Q14 7 5 7Z', f);
const knife = f => p('M10 14 18 3Q21 8 13 16Z', f) + bar('M11 15 6 20', DARK, 2.4);
const spear = (f, barbs = '') => bar('M4 21 16 8', WOOD, 1.6) + p('M14 7 21 2 18 10Z', f) + barbs;
const coil = f => [9, 6, 3].map(r => `<circle cx="12" cy="12" r="${r}" fill="none" stroke="${INK}" stroke-width="3.4"/><circle cx="12" cy="12" r="${r}" fill="none" stroke="${f}" stroke-width="1.8"/>`).join('') + bar('M20 14 21 20', f, 1.8);
const pot = f => p('M8 4H16L15 8Q20 11 19 16Q17 21 12 21Q7 21 5 16Q4 11 9 8Z', f) + thin('M6 13Q12 16 18 13', '#0004', 1.2);
const bottle = (glass, f) => p('M10 3H14V9L19 18Q19 21 16 21H8Q5 21 5 18L10 9Z', glass) + flat('M8 14H16L18 18Q18 20 16 20H8Q6 20 6 18Z', f) + b(9, 2, 6, 2.5, WOOD, 1);
const tunic = f => p('M8 4 3 8 5 12 7 11V20H17V11L19 12 21 8 16 4Q12 8 8 4Z', f);
const bed = f => b(2, 12, 20, 6, f, 2) + b(3, 9, 6, 4, CREAM, 1.5) + thin('M4 18V21M20 18V21', INK, 2);
const house = (wall, roof) => b(5, 11, 14, 10, wall, 0) + p('M2 12 12 3 22 12Z', roof) + b(10, 14, 4, 7, DARK, 0);
const wheel = (x, y, r, f = WOOD) => c(x, y, r, f) + thin(`M${x - r} ${y}H${x + r}M${x} ${y - r}V${y + r}`) + dot(x, y, r * .3, INK);
const scroll = p('M6 4H18V17Q18 20 15 20H5Q8 19 6 16Z', CREAM) + thin('M9 8H15M9 11H15M9 14H13', '#8a7a5c');
const bookArt = f => p('M3 6Q8 4 12 7Q16 4 21 6V18Q16 16 12 19Q8 16 3 18Z', CREAM) + thin('M12 7V19') + thin('M3 19Q8 17 12 20Q16 17 21 19', f, 2) + thin('M6 9 9 9.5M6 12 9 12.5M15 9.5 18 9M15 12.5 18 12', '#8a7a5c');
const flame = p('M12 2Q18 8 17 14Q16 19 12 19Q7 19 7 14Q7 10 10 8Q10 10 11 10Q13 7 12 2Z', FIRE) + flat('M12 10Q15 13 14 16Q13 18 12 18Q10 18 10 15Q10 13 12 10Z', GOLD);
const bolt = p('M13 2 5 13H11L9 22 19 10H13L16 2Z', GOLD);
const bulb = p('M12 2Q19 3 18 10Q17 13 15 15V17H9V15Q7 13 6 10Q5 3 12 2Z', '#ffe995') + b(9, 17, 6, 4, IRON, 1) + thin('M10 10 11 13H13L14 10', '#b5762a');
const gear = (x, y, r, f) => [0, 45, 90, 135].map(t => `<rect x="${x - r * 1.25}" y="${y - r * .28}" width="${r * 2.5}" height="${r * .56}" fill="${f}" transform="rotate(${t} ${x} ${y})"/>`).join('') + c(x, y, r, f) + c(x, y, r * .35, INK);
const canoe = p('M2.4 10.4Q12 12.6 21.6 10.4Q18 14.4 12 14.4 6 14.4 2.4 10.4Z', '#4a2c19') + bar('M6 3.4 16.5 20.6', '#d2a067', 1.3) + p('M15.2 18.6 17.2 17.4 19.6 21.4Q19 23 17.4 22.6Z', '#b8793f') + p('M.6 6.4Q3 11.4 7.4 12.2 12 12.9 16.6 12.2 21 11.4 23.4 6.4 24.8 14.8 18 17.8 12 18.8 6 17.8-.8 14.8 .6 6.4Z', '#9a643a') + thin('M2.4 10.4Q4.8 13.4 8 13.9 12 14.5 16 13.9 19.2 13.4 21.6 10.4', '#d8a870', 1.3) + thin('M2 13.4 3.8 13.2 4 15.2 5.8 15.2M22 13.4 20.2 13.2 20 15.2 18.2 15.2', CREAM, 1);
const ship = bar('M11.4 1.4V16', DARK, 1.3) + p('M12.8 2Q20.6 6.4 20.2 14H12.8Z', CREAM) + flat('M13.4 5.4H17.6Q18.6 6.8 19 7.8H13.4ZM13.4 10.4H19.6L19.7 12.6H13.4Z', '#b8433a') + p('M10 3.6Q5 8 2.6 14H10Z', '#efe2c4') + p('M.8 14.6Q8 17 14 16.6 20 16.2 23.6 13.2 23 21.6 17 22.4H7Q1.4 22 .8 14.6Z', '#a06a3e') + thin('M2.4 18.2Q12 20.4 21.8 17.6', '#7a4b2a', 1);
const speedboat = b(.2, 8.4, 4, 5.4, '#39434a', 1) + p('M13.6 11.6 16.4 6.4 18.6 7 19.4 11.2Z', '#a9dcea') + p('M2.4 11.6Q13 13.4 23.8 9.6 22.4 18.6 16.4 19.2H5Q2.6 18.6 2.4 11.6Z', '#f4f1e8') + p('M2.8 14.8Q13 15.6 22.8 12.8 21 18.6 16.4 19.2H5Q3.2 18.6 2.8 14.8Z', '#cf3f35') + thin('M1.4 22Q4 20.6 6.6 22T12 22T17.4 22T22.6 22', '#7cc3d6', 1.3);
const basket = p('M4 10H20L18 20H6Z', STRAW) + thin('M5 14H19M6 17H18M9 10V20M15 10V20', '#9a7630') + thin('M6 10Q12 0 18 10', INK, 3.4) + thin('M6 10Q12 0 18 10', STRAW, 1.6);
const speech = p('M3 4H21V15H12L7 20V15H3Z', '#fff') + [8, 12, 16].map(x => dot(x, 9.5, 1.2, INK)).join('');
const thought = p('M7 14Q2 13 4 9Q3 5 8 5Q11 1 15 4Q21 4 20 9Q22 14 16 14Q12 17 7 14Z', '#fff') + c(7, 18, 1.8, '#fff') + c(4, 21, 1.1, '#fff');
const thermometer = b(10, 2, 4, 14, '#fff', 2) + c(12, 18, 4, RED) + flat('M11 7H13V16H11Z', RED);
const mill = p('M8 21 10 9H14L16 21Z', CREAM) + [0, 90, 180, 270].map(t => `<g transform="rotate(${t + 20} 12 9)">${b(12, 7.8, 9, 3, STRAW, .5)}</g>`).join('') + c(12, 9, 1.5, DARK);
const factory = (f, smoke) => p('M3 21V11L9 14V11L15 14V5H20V21Z', f) + (smoke ? c(18, 3, 1.8, '#d9dedc') : '') + b(6, 16, 3, 3, GOLD, 0) + b(12, 16, 3, 3, GOLD, 0);
const furnace = f => p('M5 21Q5 8 9 4H15Q19 8 19 21Z', f) + p('M9 21V16Q12 12 15 16V21Z', COAL) + flat('M10 20Q10 16 12 15Q14 17 14 20Z', FIRE);
const ball = f => c(12, 13, 7.5, f) + thin('M6 10Q12 15 18 9M7 17Q12 13 19 15', '#0004', 1.2);
const lens = bar('M15 15 21 21', DARK, 2.4) + c(10, 10, 7, SKY) + thin('M6 9Q7 6 10 6', '#fff', 1.6);
const reeds = thin('M6 21Q7 12 5 6M12 21V4M18 21Q17 13 19 7', LEAF, 1.8) + o(5, 6, 1.6, 3, DARK) + o(12, 5, 1.6, 3.2, DARK) + o(19, 7, 1.6, 3, DARK);
const wheat = thin('M12 22V6M6 22Q8 16 7 9M18 22Q16 16 17 9', '#b08a35', 1.5) + [[12, 4], [12, 8], [6.5, 8], [7, 12], [17.5, 8], [17, 12]].map(([x, y]) => o(x, y, 1.9, 2.5, GOLD)).join('');
const herb = thin('M12 21V9', LEAF, 1.8) + o(8, 14, 4, 2, GREEN, 30) + o(16, 14, 4, 2, GREEN, -30) + o(9, 8, 3.6, 1.9, GREEN, 50) + o(15, 8, 3.6, 1.9, GREEN, -50) + o(12, 5, 1.8, 3.2, GREEN);
const bush = p('M3 17Q1 11 6 10Q7 4 13 6Q19 4 19 10Q24 12 20 18Q12 22 3 17Z', LEAF) + [[7, 14], [11, 10], [15, 14], [17, 10], [11, 17]].map(([x, y]) => c(x, y, 1.7, '#4c63b8')).join('');
const palm = bar('M12 22Q14 15 12 9', WOOD, 2) + ['M12 9Q6 3 1 9Q7 8 12 9Z', 'M12 9Q18 3 23 9Q17 8 12 9Z', 'M12 9Q5 9 4 16Q8 11 12 9Z', 'M12 9Q19 9 20 16Q16 11 12 9Z', 'M12 9Q9 3 13 1Q15 5 12 9Z'].map(d => p(d, GREEN)).join('') + c(10, 11, 1.7, DARK) + c(14, 11, 1.7, DARK);
const gum = b(10, 11, 4, 11, WOOD, 1) + c(12, 8, 7, LEAF) + dot(9, 6, 2.6, GREEN) + thin('M10 15 14 17', CREAM, 1.4) + p('M14 17H18L17 20H15Z', CREAM);
const drops = f => p('M9 3Q15 11 13 15Q9 19 5 15Q3 11 9 3Z', f) + p('M17 10Q21 16 19 19Q17 21 15 19Q13 16 17 10Z', f);
const fishArt = p('M8 12 2 7V17Z', BLUE) + o(13.5, 12, 7.5, 4.6, BLUE) + dot(17.5, 10.8, 1, INK) + thin('M13 9Q11 12 13 15', '#0004');
const meatArt = f => p('M5 14Q3 6 12 5Q21 5 20 12Q19 19 12 18Q8 21 5 14Z', f) + p('M10 12Q11 8 14 9Q17 10 15 13Q12 15 10 12Z', BONE);
const loaf = f => p('M3 16Q2 8 12 8Q22 8 21 16Q21 18 19 18H5Q3 18 3 16Z', f) + thin('M8 10 9 14M12 9 13 13M16 10 17 14', '#0004', 1.4);
const bowl = f => p('M3 11H21Q20 20 12 20Q4 20 3 11Z', CLAY) + o(12, 11, 9, 2.6, f);
const cog = gear(9, 10, 5, IRON) + gear(17, 17, 3.2, BRONZE);
const wire = f => b(8, 3, 8, 3, WOOD, 1) + b(9, 6, 6, 12, f, 0) + thin('M9 8H15M9 10H15M9 12H15M9 14H15M9 16H15', '#0004') + b(8, 18, 8, 3, WOOD, 1);
const box = (f, x = '') => b(3, 7, 18, 13, f, 2) + x;

const ART = {
  // raw materials
  stick: bar('M4 20 19 5M12 12 11 6', WOOD, 1.8), stone: rock(GREY), berries: c(8, 14, 4.4, '#4c63b8') + c(15.5, 15, 4.4, '#5a73c9') + c(12, 8.5, 4.4, '#4c63b8') + o(14, 4, 3, 1.5, GREEN, -25),
  coconut: c(12, 13, 8, DARK) + p('M5 11Q12 16 19 11Q17 5 12 5Q7 5 5 11Z', CREAM), 'plant fibre': thin('M7 21Q4 12 8 3M12 21V2M17 21Q20 12 16 3', GREEN, 2) + thin('M10 21Q8 12 11 5M14 21Q16 12 13 5', LEAF, 1.4) + bar('M7 14H17', STRAW, 1.6),
  herbs: herb, 'wild grain': wheat, latex: drops(CREAM), log: b(2, 8, 17, 9, WOOD, 4) + o(18, 12.5, 3.4, 4.5, '#e0b983') + thin('M18 10.5V14.5') + thin('M5 11H12M7 14H13', '#0003'),
  clay: heap(CLAY), sand: heap('#e9d49a'), salt: heap('#fbfbf7'), fish: fishArt, meat: meatArt('#d0584e'), hide: p('M5 4 9 6H15L19 4 18 9 20 14 17 20 12 18 7 20 4 14 6 9Z', HIDE), bone: p('M5 16Q2 15 4 13Q5 12 7 14L14 7Q12 5 14 4Q16 3 17 5Q19 5 19 7Q19 9 17 9L10 16Q12 18 10 19Q8 21 7 18Q5 18 5 16Z', BONE),
  water: drops(BLUE), limestone: rock('#ece8d8'), 'copper ore': ore('#3c9c80'), 'tin ore': ore('#eef2f2'), sulphur: rock('#eed44e'), saltpetre: heap('#eae6f2'), 'iron ore': ore('#b2452f'), coal: rock(COAL),
  milk: p('M8 3H16V7L18 11V20Q18 21 17 21H7Q6 21 6 20V11L8 7Z', '#fff') + flat('M6.7 13H17.3V20H6.7Z', '#e8eef4'), eggs: o(8.5, 14, 4.6, 6, CREAM) + o(16, 15, 4.4, 5.6, '#e9c9a0'), wool: p('M6 18Q1 16 4 12Q3 7 8 7Q11 3 15 6Q21 6 20 11Q23 16 18 18Q12 21 6 18Z', '#fbf8ee') + thin('M8 11Q11 9 12 12M14 14Q17 12 18 14', '#0003', 1.3),
  'crude oil': b(5, 3, 14, 18, COAL, 2) + thin('M5 8H19M5 16H19', '#8a9492', 1.4) + p('M12 9Q15 13 12 15Q9 13 12 9Z', GOLD), lodestone: rock('#59626a') + thin('M6 4 4 2M12 3V1M18 5 20 3', RED, 1.6),
  // stone age and village
  'sharp flake': p('M12 2 18 12 13 22 7 13Z', '#b9c1be') + thin('M12 2 12 13 13 22M7 13 12 13 18 12', '#0004'), campfire: bar('M4 20 20 17M4 17 20 20', DARK, 2) + flame, 'digging stick': bar('M7 3 13 15', WOOD, 2) + p('M11 14 15 13 16 22Z', DARK) + heap('#8a5f3a').replace('M3 19', 'M9 22').replace('Q6 10 12 7Q18 10 21 19Z', 'Q15 17 22 22Z').replace(/<circle.*$/, ''),
  'fishing spear': bar('M4 21 14 10', WOOD, 1.6) + bar('M12 7 14 10 17 12M14 10 20 4M12 7 15 2M17 12 22 9', BONE, 1), cordage: coil(STRAW), 'stone axe': axe(GREY) + thin('M11 8 14 11M12 7 15 10', STRAW, 1.4), 'hunting spear': spear(GREY), basket, 'reed bed': bed(STRAW) + thin('M10 14H20M10 16H20', '#9a7630'),
  'lean-to': p('M10 20.5 19.5 5.5V20.5Z', DARK) + p('M13.4 20.5Q15 17 19.5 17.4V20.5Z', STRAW) + bar('M20.3 20.8V4', WOOD, 1.5) + p('M1 18 7 5H18.2L9.6 20.2 8 18.7 6.2 19.9 4.2 18.3 2.4 19.2Z', GREEN) + flat('M5.6 9.6 7.3 5.8H16.8L14.9 9.2 13 10.6 11 9.3 9.2 10.7 7.4 9.4Z', '#7cb65e') + flat('M3.6 13.9 5.4 15.2 7.2 13.9 9 15.3 11.6 13.9 9.3 18.9 8 17.8 6.2 19 4.2 17.4 2.4 18.3 1.8 17.8Z', LEAF) + bar('M10.4 20.6 19 5.4', WOOD, 1) + bar('M5 4.6H22', WOOD, 1.4) + thin('M19.4 3.4 21.2 5.8M21.2 3.4 19.4 5.8', STRAW, .9),
  'grilled food': bar('M3 21 21 3', WOOD, 1.2) + `<g transform="rotate(-45 12 12)">${o(7, 12, 2.8, 3.6, '#9a5a33')}${o(13, 12, 2.8, 3.6, '#b06a3a')}${o(18.5, 12, 2.2, 3, '#9a5a33')}</g>`,
  'bone needle': p('M4 21 17 5Q20 2 21 4Q21 6 19 8Z', BONE) + thin('M18 5 19 6', INK, 1.2) + thin('M18 6Q24 12 16 15Q10 18 14 22', RED, 1.2), 'hide clothes': tunic(HIDE) + thin('M7 17 9 20 11 17 13 20 15 17 17 20', '#0004'), waterskin: p('M9 4H13L14 8Q21 12 18 18Q14 23 8 20Q3 16 8 9Z', HIDE) + b(9, 2, 4, 3, BONE, 1) + thin('M8 6Q2 8 4 14', INK, 1.4),
  'bone flute': bar('M4 19 20 5', BONE, 3) + [[9, 14.6], [12, 12], [15, 9.4]].map(a => dot(...a, 1, INK)).join(''), 'carved figurine': c(12, 6, 3.8, WOOD) + p('M8 10H16L18 17 15 21H9L6 17Z', WOOD) + dot(10.7, 5.6, .8, INK) + dot(13.3, 5.6, .8, INK) + thin('M9 14H15', '#0005'), 'bone pick': pick(BONE),
  'garden plot': b(2, 13, 20, 8, '#7a5532', 1.5) + thin('M6 13V8M12 13V6M18 13V8', LEAF, 1.8) + [[6, 7], [12, 5], [18, 7]].map(([x, y]) => o(x - 2, y, 2.2, 1.3, GREEN, 25) + o(x + 2, y, 2.2, 1.3, GREEN, -25)).join(''), 'clay pot': pot(CLAY), charcoal: rock(COAL) + thin('M8 14 11 15M13 9 16 11', '#e07a3a', 1.3), drum: p('M4 8V17Q12 23 20 17V8Z', CLAY) + o(12, 8, 8, 3.2, CREAM) + thin('M4 10 8 19 12 11 16 19 20 10', CREAM, 1.2),
  bow: thin('M7 3Q21 5 19 20', INK, 4) + thin('M7 3Q21 5 19 20', WOOD, 2) + thin('M7 3 19 20', CREAM, 1.3) + bar('M4 19 17 8', DARK, 1) + p('M16 5 21 4 19 9Z', GREY), 'fishing net': p('M4 5H20L17 19Q12 23 7 19Z', '#e8dfc4') + thin('M8 5 9 20M12 5V21M16 5 15 20M5 10H19M6 15H18', '#8a7a5c', 1.1), canoe, hut: b(5, 11, 14, 10, '#c99a5f', 1) + p('M2 12Q9 9 12 2Q15 9 22 12Z', STRAW) + p('M10 21V16Q12 13 14 16V21Z', DARK), kiln: furnace(CLAY), brick: bricks('#c4603f'),
  loom: bar('M4 3V21M20 3V21M4 5H20M4 19H20', WOOD, 1.6) + b(7, 7, 10, 7, RED, 0) + thin('M8 14V18M11 14V18M14 14V18M16.5 14V18', CREAM, 1), cloth: b(3, 7, 18, 11, '#5b86b8', 3) + c(18, 12.5, 4, '#7fa6d3') + thin('M18 10.5Q20 12.5 18 14.5'), 'woven clothes': tunic('#5b86b8') + thin('M7 14H17M7 17H17', CREAM, 1.3), flour: p('M6 7Q4 4 8 5H16Q20 4 18 7Q22 15 18 20H6Q2 15 6 7Z', CREAM) + thin('M6 7H18', '#a88b55', 1.6) + wheatMark(), bread: loaf('#d79a4e'),
  'herbal medicine': p('M4 11H20Q19 20 12 20Q5 20 4 11Z', GREY) + bar('M13 12 19 3', WOOD, 2) + o(8, 10, 3.6, 1.8, GREEN, -20) + o(12, 9, 3, 1.6, LEAF, 30), bridge: flat('M1 15H23V22H1Z', BLUE) + bar('M5 14V20M19 14V20', DARK, 2) + p('M1 15Q12 7 23 15L22 18Q12 11 2 18Z', WOOD) + thin('M7 12.5 7.6 15M12 11V13.5M17 12.5 16.4 15', DARK) + bar('M2 11Q12 3 22 11', DARK, 1.2), river: p('M2 7Q7 2 12 7T22 7V18Q17 22 12 18T2 18Z', BLUE) + thin('M4 11Q8 8 12 11T20 11M4 15.5Q8 12.5 12 15.5T20 15.5', '#fff', 1.4),
  'work yard': b(2, 5, 20, 15, '#b99a68', 1) + [[5, 16], [9.5, 16], [7.2, 12]].map(([x, y]) => c(x, y, 2.3, WOOD) + dot(x, y, .9, CREAM)).join('') + p('M13 18 14 13 18 12 20.5 15 20 18Z', GREY) + thin('M2 9H22', DARK, 1.6),
 workshop: b(3, 10, 18, 11, '#b98a55', 0) + p('M1 11 5 4H19L23 11Z', '#8a5a3a') + b(6, 14, 12, 3, CREAM, .5) + bar('M8 21V17M16 21V17', DARK, 1) + thin('M10 14V11.8M9 11.8H11.4', INK, 1.6),
 cookhouse: b(4, 10, 16, 11, '#d0a878', 0) + p('M2 11 12 4 22 11Z', CLAY) + b(15, 2, 3.4, 6, GREY, .5) + p('M8 21V17Q12 12 16 17V21Z', DARK) + flat('M10 21Q9 18 12 16Q15 18 14 21Z', FIRE),
 'healing hut': b(5, 11, 14, 10, '#e6dcc3', 1) + p('M2 12Q9 9 12 3Q15 9 22 12Z', GREEN) + p('M10 21V17Q12 15 14 17V21Z', DARK) + thin('M12 12V6M12 9Q9 9 8.5 7M12 8Q15 8 15.5 6', CREAM, 1.4),
 market: b(3, 13, 18, 6, WOOD, 1) + bar('M4 21V8M20 21V8', DARK, 1) + p('M1 9 4 3H20L23 9Z', CREAM) + flat('M4.6 3H8L7 9H2Z', '#c4603f') + flat('M10.6 3H13.4L14 9H10Z', '#c4603f') + flat('M16 3H19.4L22 9H17Z', '#c4603f') + dot(8, 13, 1.7, '#d2523f') + dot(12, 13, 1.7, GREEN) + dot(16, 13, 1.7, STRAW),
 pile: b(3, 11, 9, 9, WOOD, 1) + thin('M3 15.5H12M7.5 11V20', '#0004') + p('M13 20Q11 14 14 12H19Q22 14 20 20Z', '#d8c7a0') + thin('M14.5 12H18.5', DARK, 1.6) + b(7, 4, 8, 7, STRAW, 1) + thin('M7 7.5H15', '#0004'),
 'boiled water': bar('M4 21 20 19M4 19 20 21', DARK, 1.2) + flat('M8 19Q7 15 10 16Q12 13 14 16Q17 15 16 19Z', FIRE) + p('M5 8H19Q20 15 16 16H8Q4 15 5 8Z', CLAY) + o(12, 8, 7, 2, BLUE) + thin('M8.5 5Q7.5 3.5 8.5 1.5M12 5Q11 3.5 12 1.5M15.5 5Q14.5 3.5 15.5 1.5', '#8b9b96', 1.3), 'preserved food': p('M4 6Q8 3 11 6T18 6L20 17Q16 20 13 17T6 18Z', '#b9473d') + thin('M6 9Q9 7 12 9T18 9M7 14Q10 12 13 14T19 14', '#f3cbb5', 1.7), well: p('M4 13H20V21H4Z', GREY) + thin('M4 17H20M9 13V17M15 13V17M12 17V21') + bar('M5 13V6M19 13V6', DARK, 1.4) + p('M2 7 12 2 22 7Z', CLAY),
  ale: b(4, 7, 12, 14, WOOD, 2) + thin('M8 8V21M12 8V21', '#0004') + thin('M16 10Q22 10 21 14Q20 17 16 17', INK, 2.4) + p('M3 8Q3 4 7 5Q10 2 13 5Q18 4 17 8Z', '#fff'), writing: scroll, lasso: thin('M9 13Q2 12 4 7Q8 2 15 5Q21 8 17 12Q13 14 9 13Q9 19 17 21', INK, 3.4) + thin('M9 13Q2 12 4 7Q8 2 15 5Q21 8 17 12Q13 14 9 13Q9 19 17 21', STRAW, 1.7), 'animal pen': bar('M4 6V20M12 5V20M20 6V20M2 10H22M2 15H22', WOOD, 1.7), cheese: p('M2 14 16 5Q21 7 22 14V19H2Z', GOLD) + thin('M2 14H22') + dot(8, 16.5, 1.3, '#c99a2e') + dot(15, 17, 1.1, '#c99a2e') + dot(15, 10, 1.3, '#c99a2e'), bridle: thin('M6 3Q4 12 9 16M6 5H16Q18 10 16 14M9 16 16 14', INK, 3.6) + thin('M6 3Q4 12 9 16M6 5H16Q18 10 16 14M9 16 16 14', HIDE, 1.8) + c(9, 17, 2.4, IRON) + c(17, 15, 2.4, IRON) + thin('M10 19Q14 23 20 17', DARK, 1.6),
  // metals and craft
  coin: c(12, 12, 8.5, GOLD) + thin('M12 7V17M8.5 10H15.5M8.5 14H15.5', '#a87c1f', 1.6), 'copper ingot': ingot(COPPER), 'tin ingot': ingot(TIN), 'bronze ingot': ingot(BRONZE), 'bronze pick': pick(BRONZE), 'bronze axe': axe(BRONZE), 'bronze knife': knife(BRONZE), wheel: wheel(12, 12, 9) + thin('M5.6 5.6 18.4 18.4M18.4 5.6 5.6 18.4'), cart: p('M2 8H18L16 15H4Z', WOOD) + thin('M3 11H17', '#0004') + bar('M18 9 23 7', DARK, 1.3) + wheel(10, 17, 4, '#caa06a'), plough: bar('M2 5Q9 6 12 15M8 8 21 9', WOOD, 1.8) + p('M9 13 18 15 11 21Z', IRON),
  bellows: p('M3 12Q3 5 10 7L17 11V13L10 17Q3 19 3 12Z', HIDE) + bar('M17 12H22', IRON, 1.6) + thin('M4 9 14 11M4 15 14 13', '#0004'), quicklime: heap('#f4f3ee') + rockChip(), mortar: p('M3 9H21L18 20H6Z', WOOD) + o(12, 9, 9, 2.6, '#c9c9c0') + bar('M14 8 19 2', IRON, 1.6), 'stone house': house('#b7bdb8', CLAY) + thin('M5 15H9M15 15H19M7 11V15M17 15V19', '#0004'), bloomery: furnace('#8d6b52'), 'iron bar': `<g transform="rotate(-25 12 12)">${b(2, 9, 20, 6, IRON, 1)}${thin('M3 11H21', '#fff8')}</g>`,
  forge: p('M3 8H17Q21 8 22 6V10Q19 13 15 13V16H18V20H6V16H9V13Q4 13 3 8Z', IRON) + flat('M10 8Q9 4 12 2Q14 5 14 8Z', FIRE), 'iron pick': pick(IRON), 'iron axe': axe(IRON), 'iron saw': p('M2 9 17 6V13L15 11.5 13 14 11 12 9 14.5 7 12.5 5 15 2 13Z', STEEL) + p('M16 5H22V15H16Z', WOOD) + flat('M18 8H20V12H18Z', INK), plank: `<g transform="rotate(-12 12 12)">${b(2, 6, 20, 5, '#cf9b60', .8)}${b(2, 13, 20, 5, WOOD, .8)}${thin('M5 8.5H15M8 15.5H18', '#0003')}</g>`, gears: cog, glass: p('M7 3H17L16 14Q15 17 13 17V20H16V21.5H8V20H11V17Q9 17 8 14Z', SKY) + thin('M9.5 6 10 12', '#fff', 1.6), soap: b(3, 9, 18, 10, '#e7b8cf', 4) + c(8, 6, 2.4, '#fff') + c(14, 5, 1.8, '#fff') + c(18, 7, 1.3, '#fff') + thin('M8 14H16', '#b67f9b', 1.5),
  paper: p('M5 3H15L19 7V21H5Z', '#fff') + thin('M15 3V7H19') + thin('M8 11H16M8 14H16M8 17H13', '#a9b5b0'), ink: p('M5 12H15L17 15V21H3V15Z', '#2d4358') + bar('M11 12 20 2', CREAM, 1.8), book: bookArt(RED), 'printing press': b(4, 17, 16, 4, WOOD, 1) + bar('M6 17V4M18 17V4M5 4H19', DARK, 1.6) + bar('M12 4V10', IRON, 1.8) + b(8, 10, 8, 3, IRON, 1) + b(8, 14.5, 8, 2.5, '#fff', 0), school: house('#d98d5f', '#5b86b8') + bar('M12 4V1', DARK, 1) + p('M12 1H17V4H12Z', RED), lens, telescope: bar('M8 14 5 22M9 14 14 22', DARK, 1.4) + p('M2 12 17 4 20 9 5 16Z', BRONZE) + p('M16 4 20 2 23 8 20 10Z', SKY), compass: c(12, 12, 9, CREAM) + p('M12 5 14.5 12H9.5Z', RED) + p('M12 19 9.5 12H14.5Z', IRON) + dot(12, 12, 1, INK), mill, clock: b(5, 2, 14, 20, WOOD, 3) + c(12, 9, 5, CREAM) + thin('M12 6V9L14 10.5', INK, 1.3) + thin('M12 15V18') + dot(12, 18.5, 1.6, GOLD),
  // industry
  'sailing ship': ship, motorboat: speedboat, gunpowder: b(5, 6, 14, 15, WOOD, 3) + thin('M5 10H19M5 17H19', IRON, 1.6) + thin('M12 6Q12 2 17 3', INK, 1.4) + flat('M17 0 18 2 20.5 3 18 4 17 6 16 4 13.8 3 16 2Z', FIRE), fireworks: [0, 45, 90, 135, 180, 225, 270, 315].map((t, i) => `<g transform="rotate(${t} 12 12)">${thin('M12 8V4', [RED, GOLD, '#4f9fd0', '#d06fb0'][i % 4], 2)}${dot(12, 2, 1.3, [RED, GOLD, '#4f9fd0', '#d06fb0'][i % 4])}</g>`).join('') + dot(12, 12, 2, GOLD), rubber: ball('#4a4f52'), 'blast furnace': b(3, 12, 6, 9, IRON, 0) + p('M9 21 10 5H18L20 21Z', '#8a5a48') + p('M12 21V16H16V21Z', FIRE) + c(14, 3, 2, '#d9dedc'), steel: ingot(STEEL) + thin('M9 11.5H14', '#fff', 1.4), 'steam engine': p('M2 9H14V17H2Z', LEAF) + b(14, 4, 6, 13, RED, 1) + b(4, 4, 3.4, 5, COAL, .5) + c(6, 2.4, 1.6, '#d9dedc') + b(15.6, 6.5, 3, 4, SKY, .5) + wheel(6, 18.5, 3, IRON) + wheel(16, 18.5, 3, IRON), petrol: b(4, 7, 14, 14, RED, 2) + thin('M7 11 15 18M15 11 7 18', '#fff', 1.4) + thin('M7 7V4H13V7', INK, 1.8) + bar('M17 8 21 4', IRON, 1.6),
  'combustion engine': b(4, 10, 14, 10, IRON, 1.5) + b(6, 5, 4, 5, STEEL, .8) + b(12, 5, 4, 5, STEEL, .8) + gear(19, 16, 3, BRONZE) + thin('M7 13V17M10 13V17M13 13V17'), 'motor car': p('M1 13 5 12 8 6H16L19 12 23 13V18H1Z', RED) + p('M8.5 7.5H11.5V12H6.5Z', SKY) + p('M13 7.5H15.5L17.5 12H13Z', SKY) + wheel(6.5, 18, 3, COAL) + wheel(17.5, 18, 3, COAL), 'copper wire': wire(COPPER), battery: b(4, 7, 16, 13, '#46705a', 1.5) + b(6, 4, 3, 3, IRON, .5) + b(15, 4, 3, 3, COPPER, .5) + thin('M6 12H10M14 12H18M16 10V14', '#fff', 1.6), dynamo: c(12, 11, 8, COPPER) + c(12, 11, 3, IRON) + thin('M6 6 9 9M18 6 15 9M6 16 9 13M18 16 15 13', '#7d3f1c', 1.6) + b(5, 19, 14, 2.5, COAL, .8), 'light bulb': bulb, 'power station': factory('#b7bdb8', true) + `<g transform="translate(1 1) scale(.42)">${bolt}</g>`,
  'electric lights': bar('M12 9V21M8 21H16', COAL, 1.6) + p('M7 3H17L15 11H9Z', '#ffe995') + thin('M4 4 2 3M4 9 2 10M20 4 22 3M20 9 22 10', GOLD, 1.5), telegraph: bar('M12 3V21M5 6H19M7 10H17', WOOD, 1.6) + thin('M0 7Q3 9 5 6M19 6Q22 9 24 7', INK, 1) + [5, 19].map(x => dot(x, 4.6, 1.4, SKY)).join(''), penicillin: `<g transform="rotate(45 12 12)">${b(9, 6, 6, 11, SKY, 1)}${flat('M10 10H14V16H10Z', '#7fc4a0')}${thin('M12 17V23M12 6V2M8 2H16M8 6H16', INK, 1.6)}</g>`, radio: b(3, 8, 18, 12, WOOD, 2.5) + c(9, 14, 3.6, CREAM) + thin('M7 14H11M9 12V16', '#8a7a5c') + b(14.5, 11, 4.5, 2.4, GOLD, .5) + dot(16.8, 16.5, 1.4, INK) + thin('M16 8 20 2', INK, 1.4),
  // things villagers invent for themselves, matched by name or kind
  bead: thin('M4 6Q12 24 20 6', DARK, 1.4) + [[5.5, 10, RED], [8.5, 14.4, GOLD], [12, 16.4, '#4f9fd0'], [15.5, 14.4, GOLD], [18.5, 10, RED]].map(([x, y, f]) => c(x, y, 2.2, f)).join(''), pendant: thin('M5 3Q12 15 19 3', DARK, 1.4) + p('M12 9 17 14 12 21 7 14Z', CLAY) + dot(12, 14.5, 1.6, GOLD), windbreak: [3, 8, 13, 18].map(x => b(x, 5 + (x % 2), 4, 14, x % 2 ? WOOD : '#bd8850', 1.5)).join('') + bar('M2 10H22M2 16H22', STRAW, 1), rattle: bar('M9 14 5 21', WOOD, 2) + c(13, 9, 6.4, CLAY) + thin('M8 7Q13 11 18 7', CREAM, 1.4) + dot(12, 12, 1, INK) + dot(15, 11.4, 1, INK), cushion: p('M4 6Q12 9 20 6Q18 12 20 18Q12 15 4 18Q6 12 4 6Z', '#c98a5b') + thin('M9 11 15 13M15 11 9 13', CREAM, 1.3), glue: pot(CLAY) + flat('M8 4H16L15.5 7Q14 12 13 8Q11 13 10 8L8.4 7Z', CREAM), torch: bar('M12 13 12 22', WOOD, 2.2) + `<g transform="translate(2 -2) scale(.85)">${flame}</g>`, hammer: bar('M6 21 13 9', WOOD, 2) + `<g transform="rotate(30 14 7)">${b(7, 4, 14, 6, GREY, 1.5)}</g>`, food: bowl('#d9913f') + thin('M8 7Q7 5 8 3M12 6Q11 4 12 2M16 7Q15 5 16 3', '#8b9b96', 1.3), gem: p('M7 4H17L22 10 12 21 2 10Z', '#6fc0cf') + thin('M2 10H22M7 4 9 10 12 21 15 10 17 4', '#0004'), medicine: bottle('#e7f2ef', '#69a86a'), sack: p('M9 6Q3 12 5 19Q12 23 19 19Q21 12 15 6Z', HIDE) + p('M8 3H16L15 7H9Z', HIDE) + thin('M8.5 7H15.5', STRAW, 1.8), block: box('#c79a68', thin('M3 12H21M9 7V12M15 12V20', '#0004')), rug: b(3, 6, 18, 12, '#b5653f', 0) + thin('M6 6V18M18 6V18', GOLD, 1.5) + thin('M3 7H1M3 10H1M3 14H1M3 17H1M21 7H23M21 10H23M21 14H23M21 17H23', INK, 1.1) + p('M12 8 15 12 12 16 9 12Z', CREAM),
  // plants on the map
  bush, palm, reeds, herb, grain: wheat, gum, crop: wheat,
  // trades
  forager: basket + c(9, 10, 1.8, RED) + c(13, 9.5, 1.8, '#4c63b8'), fisher: thin('M4 21 17 3', INK, 3.6) + thin('M4 21 17 3', WOOD, 1.8) + thin('M17 3Q22 8 20 14') + `<g transform="translate(12 13) scale(.48)">${fishArt}</g>`, farmer: wheat, cook: p('M3 10H21V16Q21 21 16 21H8Q3 21 3 16Z', COAL) + o(12, 10, 9, 2.6, '#d9913f') + thin('M8 6Q7 4 8 2M12 6Q11 4 12 2M16 6Q15 4 16 2', '#8b9b96', 1.3), crafter: c(11, 12, 8, RED) + thin('M4 9Q11 11 18 8M4 14Q11 17 19 12M8 5Q13 11 10 19', '#f0b3a6', 1.3) + thin('M18 16Q23 18 20 22', RED, 1.6), builder: `<g transform="translate(0 6) scale(.75)">${bricks('#c4603f')}</g>` + `<g transform="translate(7 -1) scale(.72)">${bar('M6 21 13 9', WOOD, 2)}<g transform="rotate(30 14 7)">${b(7, 4, 14, 6, IRON, 1.5)}</g></g>`, storyteller: p('M3 5Q8 7 13 5V12Q12 18 8 18Q4 18 3 12Z', GOLD) + p('M11 8Q16 10 21 8V15Q20 21 16 21Q12 21 11 15Z', PURPLE) + thin('M6 10H7M9 10H10M6 14Q8 16 10 14M14 13H15M17 13H18M14 18Q16 16 18 18', INK, 1.4),
  // where people come from
  'Ember Isle': bar('M5 22V2', DARK, 1.6) + p('M6 3H22L18 9 22 15H6Z', '#e08a3c') + flat('M8 13.5 12 6 14 9 15.2 7.5 18 13.5Z', '#7d3218'),
  'Tide Isle': bar('M5 22V2', DARK, 1.6) + p('M6 3H22L18 9 22 15H6Z', '#3f86c4') + thin('M8 7.5Q10 5.5 12 7.5T16 7.5M8 11.5Q10 9.5 12 11.5T16 11.5', '#fff', 1.5),
  // marks and chronicle
  war: spear(GREY) + `<g transform="matrix(-1 0 0 1 24 0)">${spear(GREY)}</g>`, crime: p('M2 8Q7 5 12 8Q17 5 22 8Q22 17 16 16Q13 15.5 12 13Q11 15.5 8 16Q2 17 2 8Z', COAL) + o(7.5, 11, 2.2, 1.6, '#fff') + o(16.5, 11, 2.2, 1.6, '#fff'),
  justice: bar('M12 3V20M7 21H17M4 6H20', WOOD, 1.4) + p('M1 13H8Q7.5 17 4.5 17Q1.5 17 1 13Z', GOLD) + p('M16 13H23Q22.5 17 19.5 17Q16.5 17 16 13Z', GOLD) + thin('M4.5 6.5 1.8 13M4.5 6.5 7.2 13M19.5 6.5 16.8 13M19.5 6.5 22.2 13'),
  peace: thin('M4 21Q9 14 20 4', INK, 3) + thin('M4 21Q9 14 20 4', LEAF, 1.6) + [[8, 12, 60], [12, 8.4, 50], [16, 5, 40]].map(a => o(a[0], a[1], 3, 1.6, GREEN, a[2])).join('') + [[12, 17, 10], [16, 12.6, 5], [20, 8, 0]].map(a => o(a[0], a[1], 3, 1.6, GREEN, a[2])).join(''),
  move: bar('M3 21 19 5', WOOD, 1.6) + c(17.5, 8, 5.5, RED) + thin('M14 5Q17.5 8 21 5', CREAM, 1.4) + dot(16, 10, .9, CREAM) + dot(19.4, 9.6, .9, CREAM),
  voice: p('M6 12Q1 11 3 7Q3 3 8 4Q11 0 15 3Q21 2 21 7Q23 12 17 12Z', '#fff') + thin('M7 15.5 5.5 21M12 15.5V22M17 15.5 18.5 21', GOLD, 2),
  sleep: thin('M3 13H10L3 21H10M13 3H20L13 11H20', INK, 4) + thin('M3 13H10L3 21H10M13 3H20L13 11H20', '#8fc3ff', 2.2), ill: thermometer, test: bottle(SKY, '#c26fb5'), think: thought, talk: speech, contact: c(12, 12, 9, BLUE) + flat('M6 7Q9 4 13 5L12 9 8 12 5 11ZM13 12 18 11 19 15 15 19 13 16Z', GREEN), word: speech.replace(/<circle.*$/, '') + thin('M8 13 11 6 14 13M9 11H13M16 9V13', INK, 1.4), arrival: p('M1 19Q2 7 11 6Q18 6 18 12Q17 9 13 11Q10 14 14 17Q18 19 23 18V21H1Z', BLUE) + thin('M4 16Q5 10 10 9', '#fff', 1.4), trade: b(3, 9, 18, 11, RED, 1.5) + thin('M8 9V5H16V9', INK, 1.8) + thin('M3 14H21') + b(10, 12.5, 4, 3, GOLD, .5), fail: [[8, 14, 5], [15, 15, 4.6], [12, 9, 5]].map(([x, y, r]) => c(x, y, r, '#cdd4d1')).join('') + flat('M8 10H16V17H8Z', '#cdd4d1'), discovery: p('M12 1 14.8 9.2 23 12 14.8 14.8 12 23 9.2 14.8 1 12 9.2 9.2Z', GOLD), era: b(3, 18, 18, 3.5, CREAM, .5) + p('M2 8 12 2 22 8Z', CREAM) + [5, 10.5, 16].map(x => b(x, 8, 3, 10, CREAM, 0)).join(''), love: p('M12 21Q1 13 3 7Q5 2 9.5 4Q12 5 12 8Q12 5 14.5 4Q19 2 21 7Q23 13 12 21Z', '#d94f63'), bond: `<circle cx="9" cy="12" r="5.5" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="15" cy="12" r="5.5" fill="none" stroke="${INK}" stroke-width="4"/><circle cx="9" cy="12" r="5.5" fill="none" stroke="${GOLD}" stroke-width="2"/><circle cx="15" cy="12" r="5.5" fill="none" stroke="${GOLD}" stroke-width="2"/>`, strife: bolt, birth: p('M5 13Q5 6 12 6Q19 6 19 13Q19 22 12 22Q5 22 5 13Z', '#f2d9a8') + c(12, 9.5, 5, '#e2ab7e') + dot(10.3, 9.5, .8, INK) + dot(13.7, 9.5, .8, INK) + thin('M10.5 11.8Q12 13 13.5 11.8M12 4.5Q14 3 12.5 2', INK, 1.1) + thin('M6 16 18 19', '#c9a562', 1.5), death: p('M5 21V10Q5 3 12 3Q19 3 19 10V21Z', GREY) + thin('M12 7V14M9 9.5H15', INK, 1.6) + thin('M3 21H21', LEAF, 2.4), isle: o(12, 18, 11, 4.5, BLUE) + o(12, 17, 8, 3, '#ecd9a0') + `<g transform="translate(4 -1) scale(.8)">${palm}</g>`,
};
// Things found on one island only, and what is made of them.
const cane = (x, f = '#9cc25a') => bar(`M${x} 21V3`, f, 2.2) + thin(`M${x - 1.6} 8.5H${x + 1.6}M${x - 1.6} 14.5H${x + 1.6}`, '#4f7a2c', 1), blob = (x, y) => p(`M${x - 4} ${y + 1}Q${x - 5} ${y - 3} ${x - 1.4} ${y - 3.4}Q${x + 1} ${y - 5.4} ${x + 3} ${y - 2.6}Q${x + 5.4} ${y - 1} ${x + 3.4} ${y + 1.8}Q${x} ${y + 4} ${x - 4} ${y + 1}Z`, '#fff');
const JADE = '#3fae84', HONEY = '#f0a92e', PEARL = '#f7f1f4', comb = [[8, 8], [14, 8], [11, 13], [17, 13], [5, 13], [8, 18], [14, 18]].map(([x, y]) => p(`M${x} ${y - 3}L${x + 2.7} ${y - 1.5}V${y + 1.5}L${x} ${y + 3}L${x - 2.7} ${y + 1.5}V${y - 1.5}Z`, HONEY)).join('');
const beads = (f, r) => [[4, 6], [5.4, 11], [8.4, 15], [12, 16.6], [15.6, 15], [18.6, 11], [20, 6]].map(([x, y]) => c(x, y, r, f)).join('');
Object.assign(ART, {
  'gold nugget': p('M4 14Q3 9 8 7Q12 3 16 7Q21 9 20 14Q19 20 12 19Q5 20 4 14Z', GOLD) + flat('M7 11Q9 7.5 13 7.4Q10.6 10 10 13Z', '#fff3b8') + dot(15, 14, 1.2, '#c8922a'), jade: p('M4 15 7 7 13 4 19 8 20 15 14 20 7 19Z', JADE) + flat('M8 8.6 13 5.8 13 11 9 14Z', '#9be3c6') + thin('M13 11 18 9M13 11 14 18', '#1f6b50', 1),
  bamboo: cane(6) + cane(12, '#b3d36c') + cane(18) + p('M13 5Q18 2 21 4Q18 7 13 5Z', GREEN), cotton: thin('M12 22V14M12 17Q8 17 6 14', DARK, 1.8) + blob(12, 8) + blob(6.4, 13) + blob(17, 13), honey: p('M6 7H18V18Q18 21.4 12 21.4 6 21.4 6 18Z', HONEY) + flat('M8 10Q9.6 12 9 18H8Z', '#ffe09a') + b(5, 3, 14, 4.4, '#e8d9b0', 1.4), spice: p('M3 12H21Q20 20.6 12 20.6 4 20.6 3 12Z', DARK) + p('M4.6 12Q8 4 12 5.4 16 4 19.4 12Z', '#d4552b') + [[9, 9], [13, 8], [15.4, 10.6]].map(([x, y]) => dot(x, y, .8, GOLD)).join(''),
  pearl: p('M2 13Q4 21 12 21 20 21 22 13Q17 15.6 12 15.6T2 13Z', '#b9a6b8') + p('M2.4 11Q4 3 12 3 20 3 21.6 11Q17 8 12 8T2.4 11Z', '#d9c9d6') + c(12, 12.6, 3.6, PEARL) + dot(11, 11.4, 1, '#fff'),
  'bamboo rod': bar('M3 21 19 4', '#b3d36c', 1.6) + thin('M19 4Q22 10 20.6 17', '#8a9a94', 1) + thin('M20.6 17Q20.6 20 18.4 19', INK, 1.4), 'bamboo pack': p('M5 7H19L18 21H6Z', '#b3d36c') + thin('M5.6 11H18.4M5.8 15.6H18.2M9 7V21M15 7V21', '#4f7a2c', 1.1) + bar('M8 7Q8 2 12 2T16 7', DARK, 1.4),
  'bamboo house': b(5, 11, 14, 8, '#c6d989', 0) + thin('M8 11V19M16 11V19', '#6f8f35', 1) + p('M1.5 12.4Q8 9.6 12 3Q16 9.6 22.5 12.4Z', STRAW) + b(10, 13, 4, 6, DARK, 0) + thin('M6 19V22M12 19V22M18 19V22', INK, 2.6) + thin('M6 19V22M12 19V22M18 19V22', '#9cc25a', 1.2),
  'jade axe': axe(JADE) + thin('M11 8 14 11M12 7 15 10', STRAW, 1.4), 'jade carving': thin('M12 1V7', DARK, 1.4) + c(12, 14, 7.4, JADE) + c(12, 14, 2.4, '#e9f4ec') + thin('M7 12Q8 8.6 11 8.4', '#b6f0d8', 1.4), 'gold jewellery': c(9, 14.6, 6.4, GOLD) + c(9, 14.6, 3.6, '#e9f4ec') + p('M15 3 18.6 1.6 22 4 21 8 17 8.6 14.6 6.4Z', GOLD) + flat('M7 9.8 9 6.4 11 9.8Z', '#6fc0cf'),
  'cotton quilt': bed('#f2ede2') + thin('M10 12.4V17.6M14 12.4V17.6M18 12.4V17.6M9 15H22', '#c98a9c', 1), 'padded coat': tunic('#e7ddc6') + thin('M7.4 11H16.6M7.4 14H16.6M7.4 17H16.6M12 7V20', '#a8946a', 1), 'honey salve': b(4, 9, 16, 11, CLAY, 3) + o(12, 9, 8, 2.6, HONEY) + flat('M12 19Q8.6 16.6 12 13Q15.4 16.6 12 19Z', GREEN),
  'honey cake': p('M3 13Q3 8 12 8T21 13V19Q12 21.6 3 19Z', '#d99a4a') + p('M3 13Q3 8 12 8T21 13Q19 16 17 14.4 15 18 12.6 14.8 10 17 8 14.6 5 16 3 13Z', HONEY), mead: b(5, 6, 11, 15, WOOD, 2) + bar('M16 10Q21 10 21 14T16 17', DARK, 1.4) + p('M4 7Q4 3 8 4 11 1 14 4 17.6 4 17 8 13 9.6 11 7.8 7 10 4 7Z', '#fff3cf') + thin('M8.6 11V19M12.4 11V19', DARK, 1), 'spiced stew': bowl('#c9532b') + dot(9, 11, 1.2, GOLD) + dot(14, 10.6, 1.2, GREEN) + thin('M8 6Q6.6 4.4 8 3M13 6Q11.6 4 13 2M17 6Q15.6 4.4 17 3', '#e0662f', 1.5),
  'pearl necklace': thin('M3 3Q5 17 12 17T21 3', INK, 1.2) + beads(PEARL, 2.2) + c(12, 19.4, 2.8, PEARL),
  'Broad Isle': bar('M5 22V2', DARK, 1.6) + p('M6 3H22L18 9 22 15H6Z', '#6aa84f') + flat('M7.6 13.4 11 6.6 13 10 14.6 8 17.6 13.4Z', '#fdf6dc'), 'Raven Isle': bar('M5 22V2', DARK, 1.6) + p('M6 3H22L18 9 22 15H6Z', '#4c4a5e') + flat('M8 12.4Q8.6 7.4 13 6.4L16.6 7.4 13.8 8.4Q13.6 12 9.6 12.6L8 14Z', GOLD),
  'Bloom Isle': bar('M5 22V2', DARK, 1.6) + p('M6 3H22L18 9 22 15H6Z', '#e58fb0') + [[12, 6.4], [14.5, 8.2], [13.5, 11.1], [10.5, 11.1], [9.5, 8.2]].map(([x, y]) => dot(x, y, 1.8, '#fff')).join('') + dot(12, 9, 1.5, GOLD), 'Pearl Isle': bar('M5 22V2', DARK, 1.6) + p('M6 3H22L18 9 22 15H6Z', '#5bb8b0') + dot(12, 9, 3.6, '#fff') + dot(11, 7.9, 1.1, '#d9c9d6'),
  mend: bar('M5 21 14 11', WOOD, 2.2) + p('M9.4 7 14 2.4 21.6 9.6 17.4 14 14.6 11.4 12.4 12Z', IRON) + thin('M3 6 6 8M3.6 11 6.4 11M8 2.6 8.8 5.6', GOLD, 1.8),
});
// Resources on the map. Each has four pictures, from used up (0) to full (3), so a deposit visibly shrinks as it's worked.
const lump = (x, y, k, f, extra = '') => `<g transform="translate(${x} ${y}) scale(${k})">${p('M-7 4Q-8 -1 -5 -4L-1 -7 4 -6 7 -2 7 4Q0 6.5 -7 4Z', f)}${flat('M-4.5 -3.5 -1 -6 3.5 -5.2 0 -2.5Z', '#fff6')}${flat('M0 -2.5 4 -5 6.3 -1.7V3.6Q3 4.8 1 4.8Z', '#0002')}${extra}</g>`;
const spike = (x, y, h, w, f, t = 0) => `<g transform="translate(${x} ${y}) rotate(${t})">${p(`M${-w} 0V${-h * .65}L0 ${-h} ${w} ${-h * .65}V0Z`, f)}${flat(`M0 ${-h + 1.2} ${w - .6} ${-h * .62}V-.6H0Z`, '#0002')}${thin(`M${-w * .4} -1.5V${-h * .6}`, '#fff9', .9)}</g>`;
const three = (n, make) => [[12, 9.5, .85], [6.5, 16, .85], [16.5, 16.5, 1]].slice(3 - n).map(([x, y, k], i) => make(x, y, k, i)).join('');
const rubble = f => [[5, 18, 1.7], [10, 20, 1.3], [15, 18, 1.9], [19, 20, 1.2]].map(([x, y, k]) => o(x, y, k * 1.3, k, f)).join('');
const veined = (stone, vein, shine) => n => n ? three(n, (x, y, k) => lump(x, y, k, stone, p('M-5 1 -2.5 -2 0 0 -1.5 3 -4 3Z', vein, 'stroke-width=".8"') + p('M2 -4 4.5 -3 4 -.5 1.5 -1Z', vein, 'stroke-width=".8"') + dot(3.5, 2.5, 1.2, vein) + dot(-3, .8, .7, shine))) : rubble(stone);
const crystals = (rockColour, f) => n => n ? lump(12, 17.5, 1.25, rockColour) + [[12, 14, 12, 2.8, 0], [7, 15.5, 9, 2.3, -22], [17, 15.5, 9.5, 2.3, 20]].slice(0, n).map(([x, y, h, w, t]) => spike(x, y, h, w, f, t)).join('') : rubble(rockColour);
const mound = (f, dark, extra) => n => { const h = [3, 6.5, 10.5, 14.5][n]; return p(`M1.5 20Q4 ${20 - h * .6} 9 ${20 - h}Q12 ${18.5 - h} 15 ${20 - h}Q20 ${20 - h * .6} 22.5 20Q12 23 1.5 20Z`, f) + flat(`M13 ${20.3 - h}Q19 ${20 - h * .55} 21.5 19.7Q18 21 13.5 21.2Q17 ${20 - h * .4} 13 ${20.3 - h}Z`, dark) + extra(n, 20 - h); };
const DEPOSITS = {
  rock: n => n ? three(n, (x, y, k, i) => lump(x, y, k, ['#b3bab6', '#9fa7a3', '#aab2ae'][i])) + thin('M3 21 4 18.5M5 21V19M20 21.5 21 19', LEAF, 1.2) : rubble('#aab2ae'),
  limestone: n => n ? [[3, 16, 18], [5, 11, 15], [7, 6, 10]].slice(0, n).map(([x, y, w], i) => b(x, y, w, 5, ['#e4dfc9', '#f1edda', '#fbf8ea'][i], 1.5) + thin(`M${x + 3} ${y + 2.5}H${x + 7}M${x + w - 6} ${y + 3}H${x + w - 3}`, '#b9b08d', 1)).join('') : rubble('#ece8d8'),
  copper: veined('#8f8577', '#35b08c', '#f29a5b'), tin: veined('#6f7683', '#e6edf2', '#fff'), iron: veined('#b9593c', '#7c2f22', '#f0a98a'),
  coal: n => n ? three(n, (x, y, k) => lump(x, y, k, '#343a40', thin('M-4 0 -1.5 -2.5 1 0M2 2 4 -1', '#9fb4c4', .9))) : rubble('#343a40'),
  lodestone: n => (n ? three(n, (x, y, k) => lump(x, y, k, '#54506e')) : rubble('#54506e')) + (n ? thin('M3 7Q1.5 4.5 4 2.5M21 7Q22.5 4.5 20 2.5M6.5 7.5Q6 6 7 5M17.5 7.5Q18 6 17 5', '#e05548', 1.5) : ''),
  flint: n => n ? three(n, (x, y, k) => lump(x, y, k, '#4b525c', flat('M-3 -1 0 -3.5 .8 0 -1.8 2Z', '#9aa6b3'))) : rubble('#4b525c'), chunk: n => n ? lump(12, 15, 1 + n * .12, '#8a5a48', dot(-2, -1, 1.3, '#d08a45') + dot(2.5, 1.5, 1.5, '#d08a45') + dot(1, -2.6, .8, '#f0b888')) : rubble('#8a5a48'),
  gold: veined('#8f8a80', '#f3c74c', '#fff3b8'), jade: crystals('#6f7f78', JADE),
  bamboo: n => [[12, 3], [6.5, 6], [17.5, 5]].slice(0, n || 1).map(([x, y]) => n ? bar(`M${x} 21.5V${y}`, '#9cc25a', 1.9) + thin(`M${x - 1.3} ${y + 5}H${x + 1.3}M${x - 1.3} ${y + 10}H${x + 1.3}`, '#4f7a2c', .9) + p(`M${x} ${y + 1}Q${x + 4} ${y - 2.6} ${x + 5.4} ${y + 1}Q${x + 3} ${y + 3} ${x} ${y + 1}Z`, GREEN) : bar('M7 21V18M12 21V17M17 21V18.4', '#9cc25a', 1.9)).join(''),
  cotton: n => thin('M12 22V8M12 17Q7 16 6 12M12 15Q17 15 18 11', DARK, 1.6) + o(8.4, 18, 3.4, 1.7, GREEN, 25) + o(15.8, 18, 3.4, 1.7, GREEN, -25) + [[12, 6.6], [6, 11], [18, 10.6]].slice(0, n).map(([x, y]) => blob(x, y)).join(''),
  hive: n => b(10.4, 14, 3.2, 8, WOOD, .8) + p('M5 15Q4 5 12 3Q20 5 19 15Z', '#d9973a') + thin('M6 7.6Q12 9.6 18 7.6M5 11.4Q12 13.6 19 11.4', '#8f5a1c', 1.2) + c(12, 13, 1.7, '#3b2412') + [[4, 5], [20.6, 7], [21, 15]].slice(0, n).map(([x, y]) => o(x, y, 1.7, 1.2, GOLD) + thin(`M${x} ${y - 1}V${y + 1}`, INK, .9)).join(''),
  spice: n => p('M3 18Q2 11 7 10Q8 5 13 7Q19 5 19 11Q23 13 20 18Q12 22 3 18Z', '#4f8f4a') + [[7, 14], [15, 13], [11, 10.4], [18, 15], [11.4, 17]].slice(0, [0, 2, 3, 5][n]).map(([x, y]) => p(`M${x} ${y - 2.4}Q${x + 2.4} ${y} ${x} ${y + 3}Q${x - 2.4} ${y} ${x} ${y - 2.4}Z`, '#d4552b')).join(''),
  oyster: n => o(12, 19, 10, 3, '#8fc6c488').replace('/>', ' stroke="none"/>') + (n ? three(n, (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${p('M-6 0Q-5 5 0 5T6 0Q3 1.6 0 1.6T-6 0Z', '#a08ea2') + p('M-6 -1Q-5 -6.4 0 -6.4T6 -1Q3 -2.6 0 -2.6T-6 -1Z', '#cfbccb') + dot(0, -.4, 1.7, PEARL)}</g>`) : rubble('#cfbccb')),
  sulphur: crystals('#a89a6a', '#f4d93d'), saltpetre: crystals('#8e8a94', '#efe6fa'),
  salt: n => n ? [[8, 13.5, 8.5, 8], [2, 16, 6.5, 5.5], [15.5, 15.5, 7, 6]].slice(0, n).map(([x, y, w, h]) => b(x, y, w, h, '#fff', .8) + flat(`M${x + w * .6} ${y + .7}H${x + w - .7}V${y + h - .7}H${x + w * .6}Z`, '#cfe0ea')).join('') + (n > 2 ? b(9, 8, 6, 5.5, '#fff', .8) : '') : rubble('#f4f7f7'),
  clay: mound('#c06b45', '#0002', (n, top) => n ? thin(`M7 ${top + 4}Q10 ${top + 2.5} 13 ${top + 4}M5 18Q9 16.5 12 18`, '#8c4327', 1.3) + flat(`M8.5 ${top + 1.6}Q11 ${top} 12.5 ${top + 1.3}Q10.5 ${top + 1.6} 9 ${top + 3}Z`, '#f0b08f') : ''),
  sand: mound('#f0d793', '#c9a65055', (n, top) => (n ? thin(`M6 18.5Q9 17 12 18.5T18 18.5M8 ${top + 4.5}Q10 ${top + 3.3} 12 ${top + 4.5}`, '#c79f50', 1.2) : '') + p('M17 20.5Q16.5 17.5 19 17.5Q21.5 17.5 21 20.5Z', '#f7b9a0', 'stroke-width=".9"')),
  oil: n => { const k = [.45, .65, .85, 1][n]; return o(12, 15, 10.5 * k, 6 * k, '#1f1a26') + o(9.5, 13.5, 4 * k, 1.5 * k, '#6a4f9a').replace('/>', ' stroke="none"/>') + o(14.5, 16, 3 * k, 1 * k, '#3f8f94').replace('/>', ' stroke="none"/>') + (n > 1 ? c(14, 11.5, 2.2, '#2c2536') + dot(13.4, 10.8, .7, '#cfc4e6') + c(18, 13, 1.4, '#2c2536') : ''); },
  spring: () => o(12, 14, 10, 6.5, GREY) + o(12, 13.5, 7.5, 4.3, BLUE) + thin('M8 13Q10 11.5 12 13T16 13M10 15.5Q11.5 14.5 13 15.5', '#fff', 1.2),
  tree: n => n ? b(10.3, 14, 3.4, 8, WOOD, .8) + (n > 1 ? c(7.5, 11.5, 4.8, LEAF) : '') + (n > 2 ? c(16.5, 11.5, 4.8, LEAF) : '') + c(12, 7.5, 6, LEAF) + dot(10, 5.5, 2.3, GREEN) + (n > 1 ? dot(6.5, 10.5, 1.5, GREEN) : '') : b(8, 16, 8, 6, WOOD, 1) + o(12, 16, 4, 1.8, '#e0b983') + thin('M11 16H13'),
  bush: n => p('M3 17Q1 11 6 10Q7 4 13 6Q19 4 19 10Q24 12 20 18Q12 22 3 17Z', LEAF) + flat('M6.5 11.5Q8 6.5 12.5 7.5Q9 9 8.5 12Z', GREEN) + [[7, 14.5], [15, 14], [11, 10], [17, 10], [11, 17.5], [19, 15]].slice(0, n * 2).map(([x, y]) => c(x, y, 1.9, '#d24a5c')).join(''),
  palm: n => bar('M12 22Q14 15 12 9', WOOD, 2) + thin('M12 18H14M12.5 14.5H14', DARK, 1) + ['M12 9Q6 3 1 9Q7 8 12 9Z', 'M12 9Q18 3 23 9Q17 8 12 9Z', 'M12 9Q5 9 4 16Q8 11 12 9Z', 'M12 9Q19 9 20 16Q16 11 12 9Z', 'M12 9Q9 3 13 1Q15 5 12 9Z'].map(d => p(d, GREEN)).join('') + [[10, 11], [14, 11], [12, 12.5]].slice(0, n).map(([x, y]) => c(x, y, 1.9, DARK)).join(''),
  reeds: n => thin(['M9 21V17M13 21V18', 'M7 21Q8 13 6 8M15 21Q15 15 16 11', 'M6 21Q7 12 5 6M12 21V6M17 21Q17 13 19 8', 'M6 21Q7 12 5 6M10 21Q9 14 10 8M14 21V4M18 21Q17 13 20 7'][n], INK, 3) + thin(['M9 21V17M13 21V18', 'M7 21Q8 13 6 8M15 21Q15 15 16 11', 'M6 21Q7 12 5 6M12 21V6M17 21Q17 13 19 8', 'M6 21Q7 12 5 6M10 21Q9 14 10 8M14 21V4M18 21Q17 13 20 7'][n], '#6fae54', 1.5) + [[], [[6, 7], [16, 10]], [[5, 6], [12, 5], [19, 7]], [[5, 6], [10, 8], [14, 4], [20, 7]]][n].map(([x, y]) => o(x, y, 1.5, 2.9, DARK)).join(''),
  herb: n => thin('M12 21V' + [17, 13, 9, 7][n], INK, 3) + thin('M12 21V' + [17, 13, 9, 7][n], LEAF, 1.6) + [[8, 16, 30], [16, 16, -30], [8.5, 10.5, 45], [15.5, 10.5, -45]].slice(0, [1, 2, 4, 4][n]).map(([x, y, t]) => o(x, y, 4, 2, '#6fb86a', t)).join('') + (n > 2 ? [[12, 5], [9.5, 6], [14.5, 6]].map(([x, y]) => c(x, y, 1.6, '#c79be0')).join('') : ''),
  grain: n => [[12, 5], [6, 8], [18, 8]].slice(0, n || 1).map(([x, y]) => n ? thin(`M12 22Q${x} 17 ${x} ${y + 3}`, INK, 2.8) + thin(`M12 22Q${x} 17 ${x} ${y + 3}`, '#d3a83e', 1.4) + [[-1.7, 3], [1.7, 3], [-1.7, 0], [1.7, 0], [0, -2.6]].map(([a, q]) => o(x + a, y + q, 1.4, 2, GOLD)).join('') : thin('M9 21V18M12 21V17M15 21V18', '#b08a35', 1.5)).join(''),
  latex: n => b(10, 11, 4, 11, WOOD, 1) + c(12, 7.5, 6.8, '#2f6f5c') + dot(9.5, 5.5, 2.5, '#4f9a82') + thin('M10 14.5 14 16.5', CREAM, 1.5) + p('M13.5 17H18.5L17.5 21H14.5Z', '#c98a5b') + (n ? flat(`M14.2 ${19.5 - n * .7}H17.8L17.2 20.3H14.8Z`, CREAM) : ''),
};
for (const [type, draw] of Object.entries(DEPOSITS)) for (let n = 0; n < 4; n++) ART[`map ${type} ${n}`] = draw(n);
// Plants change with the seasons: [leaf, light leaf] colours, several where neighbours should differ. Summer is the drawing as it is.
const FOLIAGE = { Spring: [['#5a9f48', '#8cc665'], ['#5a9f48', '#8cc665'], ['#e29bb4', '#f7cbd8']], Autumn: [['#c9662b', '#ec9a45'], ['#d59a2b', '#f1c654'], ['#a8432f', '#d9703f']], Winter: [['#71877f', '#93a69e']] };
const SNOW = { tree: n => n ? flat('M6.3 7Q6.5 1.6 12 1.6Q17.5 1.6 17.7 7Q15 5 12.5 6.4Q9.5 4.6 6.3 7Z', '#fff') + (n > 1 ? flat('M3 11Q3.6 7.4 6.4 7.2Q6 10 7 10.6Q5 9.8 3 11Z', '#fff') : '') + (n > 2 ? flat('M21 11Q20.4 7.4 17.6 7.2Q18 10 17 10.6Q19 9.8 21 11Z', '#fff') : '') : '', bush: () => flat('M4 11.5Q5 9.5 7.5 9.8Q8 5.2 13 6.8Q17.5 5.2 18.5 9.5Q15.5 8.6 13 10Q9.5 8.6 8 11.4Q6 10.4 4 11.5Z', '#fff'), latex: () => flat('M5.4 7Q6 1 12 1Q18 1 18.6 7Q15.5 4.8 12.5 6Q9 4.4 5.4 7Z', '#fff'), rock: n => n ? flat('M8 7.5Q10 4.6 13 5.4Q15.5 6 16 8.4Q12 6.8 8 7.5Z', '#fff') : '' };
const EVERGREEN = ['palm'];
for (const [season, tints] of Object.entries(FOLIAGE)) for (const type of ['tree', 'bush', 'herb', 'reeds', 'latex', 'rock', ...EVERGREEN]) for (let n = 0; n < 4; n++) tints.forEach(([leaf, light], i) => {
  const [a, b] = EVERGREEN.includes(type) || (i === 2 && season === 'Spring' && type !== 'tree') ? [LEAF, GREEN] : [leaf, light];
  ART[`${season}${i} map ${type} ${n}`] = ART[`map ${type} ${n}`].replaceAll(LEAF, a).replaceAll('#2f6f5c', a).replaceAll(GREEN, b).replaceAll('#4f9a82', b).replaceAll('#6fae54', season === 'Spring' ? '#8cc665' : season === 'Autumn' ? '#c9a04a' : '#b9ad8c').replaceAll('#6fb86a', season === 'Spring' ? '#8cc665' : season === 'Autumn' ? '#c9a04a' : '#9fae9c') + (season === 'Winter' ? SNOW[type]?.(n) || '' : '');
});
// Which version of a plant to draw. `pick` is any number that stays the same for that plant.
const seasonal = (id, season, pick) => { const k = `${season}${pick % (FOLIAGE[season]?.length || 1)} ${id}`; return Object.hasOwn(ART, k) ? k : id; };
ART.dock = b(0, 14, 24, 9, '#4fa3b5', 2) + bar('M6 9V20M18 9V20', DARK, 2.2) + b(1, 6, 22, 7, WOOD, 1.5) + thin('M5.4 6.5V12.5M9.8 6.5V12.5M14.2 6.5V12.5M18.6 6.5V12.5', INK, .9) + thin('M2 20Q5 18.4 8 20T14 20T20 20', '#c9eef2', 1.2);
ART['one heart'] = thin('M12 20C5 14.5 3 11.5 3 8.4A4.6 4.6 0 0 1 12 6.6A4.6 4.6 0 0 1 21 8.4C21 11.5 19 14.5 12 20Z', INK, 5) + '<path d="M12 20C5 14.5 3 11.5 3 8.4A4.6 4.6 0 0 1 12 6.6A4.6 4.6 0 0 1 21 8.4C21 11.5 19 14.5 12 20Z" fill="#f0607c"/><path d="M6.6 8.6A2 2 0 0 1 8.4 6.6" stroke="#ffd0d8" stroke-width="1.8" stroke-linecap="round" fill="none"/>';
ART['one z'] = thin('M6 5H18L6 19H18', INK, 6) + thin('M6 5H18L6 19H18', '#8fc3ff', 3.2);
function wheatMark() { return thin('M12 18V11M12 13 9.5 11M12 13 14.5 11M12 16 9.5 14M12 16 14.5 14', '#b08a35', 1.2); }
function rockChip() { return p('M8 19 10 14 14 13 16 19Z', '#dedbd0'); }
ART['fire logs'] = bar('M4 20 20 17M4 17 20 20', DARK, 2);      // the map draws moving flames on top of these
ART.bow = thin('M8 2.5 5.5 12 8 21.5', '#e8dfc4', 1.2) + p('M7 1.5Q20 5 20 12Q20 19 7 22.5L6.6 20.6Q16.6 17.5 16.6 12Q16.6 6.5 6.6 3.4Z', WOOD) + bar('M2 12H19', STRAW, 1.1) + p('M18.5 9 23.3 12 18.5 15Z', GREY);
Object.assign(ART, { flint: p('M3 16 6 8 12 4 19 7 21 14 16 20 8 20Z', '#4b525c') + flat('M7 9 12 5.5 13 11 8.5 14Z', '#8b96a3') + thin('M13 11 18.5 9M13 11 14 18', '#aab4bf', 1), 'iron chunk': p('M3 15 5 8 10 5 15 6.5 20 9 21 16 16 20 7 19.5Z', '#8a5a48') + [[9, 10, 1.5], [15, 11, 1.8], [11, 15.5, 1.7], [17, 16, 1.1]].map(a => dot(...a, '#c9803f')).join('') + thin('M6 9.5 10 7', '#d8b7a6', 1.2),
  'flint knife': bar('M4 20.5 10 14.5', WOOD, 2.4) + p('M9 12.5 13 5 20 2 19.5 9 12.5 15.5Z', '#4b525c') + flat('M12 11.5 14.3 6.6 18.3 4.3 15 9.5Z', '#8b96a3') + thin('M7.2 14.8 10 17.6M8.8 13.2 11.6 16', STRAW, 1.5),
  'flint axe': axe('#4b525c') + flat('M13 5.6Q16.5 3.8 18.6 6L15 8.2Z', '#8b96a3') + thin('M10.2 9 13.4 12.2M11.8 7.4 15 10.6', STRAW, 1.5),
  'flint and iron': p('M2 19 4 13 9 11 12 15 10 20 5 21.5Z', '#4b525c') + flat('M5 14 8.5 12.5 9 16 6 17.5Z', '#8b96a3') + p('M13 9 16 4 21 5 22 10 18 13Z', '#8a5a48') + thin('M12 8.5 9.5 5.5M10.5 10 6.5 8.5M14.5 14.5 16 18M13 12.5 18 16', GOLD, 1.5) });
Object.assign(ART, { hunter: ART.bow, woodcutter: ART['iron axe'], miner: ART['iron pick'], toolmaker: ART.hammer, healer: ART['herbal medicine'], trader: ART['sailing ship'], thinker: thought, sea: ART['sailing ship'], idea: thought, build: ART.hut, home: ART.hut, sick: thermometer, latexTree: gum });

// Prepared and spoilt food is the same drawing, changed by what was done to it.
const tint = (art, to) => art.replace(/fill="#[0-9a-f]{3,6}"/gi, `fill="${to}"`);
const foodArt = (id, state) => state === 'cooked' ? `<g transform="translate(2.4 6) scale(.8)">${ART[id]}</g>` + thin('M7 5.5Q5.5 4 7 2.5T7 0M12 5.5Q10.5 4 12 2.5T12 0M17 5.5Q15.5 4 17 2.5T17 0', '#e0662f', 1.7)
  : state === 'preserved' ? ART[id] + [[5, 5], [19, 6], [6, 19], [18, 19], [12, 3]].map(([x, y]) => p(`M${x - 1.7} ${y - 1.7}h3.4v3.4h-3.4Z`, '#ffffff')).join('')
  : tint(ART[id], '#8b9a4b') + [[5, 5], [18.5, 4], [20, 17]].map(([x, y]) => c(x, y, 1.5, INK)).join('') + thin('M3.4 3.4 5 5 6.6 3.4M16.9 2.4 18.5 4 20.1 2.4M18.4 15.4 20 17 21.6 15.4', INK, 1);
for (const id of ['fish', 'meat', 'eggs', 'milk', 'berries', 'coconut', 'wild grain', 'bread', 'cheese']) if (ART[id]) for (const state of ['cooked', 'preserved', 'rotten']) ART[`${id} (${state})`] = foodArt(id, state);
// Conditions.
Object.assign(ART, {
  inspired: p('M12 1.6 14.8 8.4 22 9 16.6 13.8 18.2 21 12 17.2 5.8 21 7.4 13.8 2 9 9.2 8.4Z', '#f7b733'),
  wet: p('M9 2Q16 10.5 15.4 15.4 14.6 20.4 9.4 20.4 4 20.2 3.2 15.2 3 10.6 9 2Z', '#5fb4e0') + p('M18.4 9Q22.8 14.4 22 17.4 21 19.8 18.4 19.6 15.6 19.4 15 17 14.8 14 18.4 9Z', '#8fd0ee') + thin('M6.4 14.6Q6.8 17.4 9.2 17.8', '#fff', 1.4),
  cold: thin('M12 2V22M3.4 7 20.6 17M20.6 7 3.4 17M9.4 3.6 12 6 14.6 3.6M9.4 20.4 12 18 14.6 20.4M3 10.4 6.4 8.8 6 5M21 13.6 17.6 15.2 18 19M21 10.4 17.6 8.8 18 5M3 13.6 6.4 15.2 6 19', INK, 3.8) + thin('M12 2V22M3.4 7 20.6 17M20.6 7 3.4 17M9.4 3.6 12 6 14.6 3.6M9.4 20.4 12 18 14.6 20.4M3 10.4 6.4 8.8 6 5M21 13.6 17.6 15.2 18 19M21 10.4 17.6 8.8 18 5M3 13.6 6.4 15.2 6 19', '#9ad7f0', 1.8),
  hot: thin('M12 1V4M12 20V23M1 12H4M20 12H23M4.2 4.2 6.4 6.4M17.6 17.6 19.8 19.8M19.8 4.2 17.6 6.4M6.4 17.6 4.2 19.8', INK, 4) + thin('M12 1V4M12 20V23M1 12H4M20 12H23M4.2 4.2 6.4 6.4M17.6 17.6 19.8 19.8M19.8 4.2 17.6 6.4M6.4 17.6 4.2 19.8', '#f08c2e', 2) + c(12, 12, 5.4, '#f7b733'),
  hungry: p('M2.4 11H21.6Q21 20.6 12 20.6 3 20.6 2.4 11Z', CLAY) + o(12, 11, 9.6, 3, '#4a2c19') + thin('M7 4.4 9 6.4M12 2.6V6M17 4.4 15 6.4', RED, 1.8),
  thirsty: p('M12 2Q20 11.4 19.4 16 18.4 21.6 12 21.6 5.6 21.6 4.6 16 4 11.4 12 2Z', '#dfe5e2') + thin('M12 7 9.6 11.4 13.8 14.4 11 18.6', INK, 1.6),
  weary: ART.sleep, sore: p('M3 15Q3 11.6 6.4 11.8L14 12.4Q15 7.6 18 8 21.6 8.6 20.6 13L19.6 17.4Q18.8 20 16 20H6.4Q3 19.6 3 15Z', '#e2ac7e') + thin('M7.4 8.6 5.6 5.4M11.6 8 11.8 4.4M15 6.4 17 3.4', RED, 1.8),
});
// Two fried eggs, steaming.
ART['eggs (cooked)'] = p('M2 14Q1 9.5 5.4 9.4 8 6.4 11.4 8.4 14.6 6.6 17.4 9 22.6 9 22.4 13.6 23.4 18.4 18.4 19 15 21.8 11.6 19.8 7.4 21.8 5 18.8 .8 18 2 14Z', '#fffdf5') + c(8.2, 14, 3, '#f5b02e') + c(16, 13.8, 3, '#f5b02e') + thin('M6.8 13Q7.4 12 8.4 12M14.6 12.8Q15.2 11.8 16.2 11.8', '#fff3c4', 1) + thin('M7 5.5Q5.5 4 7 2.5T7 0M12 5.5Q10.5 4 12 2.5T12 0M17 5.5Q15.5 4 17 2.5T17 0', '#e0662f', 1.5);
ART.rot = ART['fish (rotten)'];
ART.leader = p('M7 15Q1 10 3 4Q8 7 9 14Z', CREAM) + p('M17 15Q23 10 21 4Q16 7 15 14Z', CREAM) + p('M9 15Q8 6 12 1.5Q16 6 15 15Z', '#fff') + p('M10.2 5.6Q11 3 12 1.5Q13 3 13.8 5.6Z', RED) + p('M4 14Q12 17.5 20 14V19Q12 22.5 4 19Z', GOLD) + c(12, 18.3, 1.8, '#6fc0cf');
// The leader's home wears the leader's feathers and gem, with a string of pennants under the roof.
const crest = (x, y, k) => `<g transform="translate(${x} ${y}) scale(${k})">${p('M-1 0Q-7 -2 -6 -7Q-2 -5 0 -1Z', CREAM)}${p('M1 0Q7 -2 6 -7Q2 -5 0 -1Z', CREAM)}${p('M-1.8 0Q-2.6 -6 0 -9.5Q2.6 -6 1.8 0Z', RED)}${c(0, 1, 3, GOLD)}${dot(0, 1, 1.3, '#6fc0cf')}</g>`;
const pennants = (y, xs) => xs.map((x, i) => p(`M${x - 1.5} ${y}H${x + 1.5}L${x} ${y + 3.4}Z`, i % 2 ? GOLD : RED, 'stroke-width=".8"')).join('');
Object.assign(ART, { 'leader lean-to': ART['lean-to'] + pennants(6, [8.5, 12, 15.5]) + crest(20.3, 5.7, .6), 'leader hut': ART.hut + pennants(12.4, [6.5, 17.5]) + crest(12, 8.6, .75), 'leader bamboo house': ART['bamboo house'] + pennants(12.4, [6.5, 17.5]) + crest(12, 8.6, .75), 'leader stone house': ART['stone house'] + pennants(12.4, [6.5, 17.5]) + crest(12, 8.6, .75) });
// What lets the smoke out of a home: a squat clay chimney, or a slim pipe with a cap.
Object.assign(ART, { 'clay stack': p('M6.5 22 7.5 6H16.5L17.5 22Z', CLAY) + p('M5.5 2.5H18.5V7H5.5Z', CLAY) + thin('M8 12H12M12.5 16.5H16.5', '#0004'), 'pipe stack': bar('M12 22V7', WOOD, 4) + p('M5.5 7.5Q12 -1.5 18.5 7.5Z', STRAW) });
const leaderHome = id => { const k = `leader ${artFor(id, 'structure')}`; return Object.hasOwn(ART, k) ? k : id; };
ART.male = thin('M14.2 9.8 20 4M14.5 4H20V9.5', '#2b6cb0', 2.8) + `<circle cx="9.5" cy="14.5" r="5.8" fill="none" stroke="#2b6cb0" stroke-width="2.8"/>`;
ART.female = thin('M12 14.5V22M8.3 18.4H15.7', '#b0375a', 2.8) + `<circle cx="12" cy="8.5" r="5.8" fill="none" stroke="#b0375a" stroke-width="2.8"/>`;
// Arms. Shields are held in the left hand, and a helmet takes the place of the hat worn for work.
const sword = (f, hilt) => p('M10 15 18.5 3 21 2.5 20.8 5 12.6 16.8Z', f) + thin('M12 15 19.5 4.4', '#0003', .9) + bar('M7.5 12.5 14.5 18.5', hilt, 1.5) + bar('M9.6 17 5.4 21', DARK, 2);
const breast = f => p('M7 3 9.5 5Q12 7 14.5 5L17 3 21 6.5 19 11 18 21H6L5 11 3 6.5Z', f);
const helm = (f, y = 0) => `<g transform="translate(0 ${y})">${p('M5 13Q4 3 12 3Q20 3 19 13V18H15V12H9V18H5Z', f)}</g>`;
Object.assign(ART, {
  arrows: ['M4 20 17 7', 'M8 22 20 10', 'M2 16 14 4'].map(d => bar(d, STRAW, 1)).join('') + p('M15.5 5.5 20 4 18.5 8.5Z', GREY) + p('M18.5 8.5 23 7 21.5 11.5Z', GREY) + p('M12.5 2.5 17 1 15.5 5.5Z', GREY) + thin('M2.5 18.5 5.5 21.5M6.5 20.5 9.5 23.5M.8 14.5 3.8 17.5', RED, 1.6),
  'wooden shield': c(12, 12, 9.5, WOOD) + thin('M8 3.6V20.4M12 2.6V21.4M16 3.6V20.4', '#0004', 1.1) + c(12, 12, 3, GREY),
  'bronze shield': c(12, 12, 9.5, BRONZE) + `<circle cx="12" cy="12" r="6.6" fill="none" stroke="#7d5218" stroke-width="1.2"/>` + p('M12 7.5 13.5 10.7 17 12 13.5 13.3 12 16.5 10.5 13.3 7 12 10.5 10.7Z', GOLD, 'stroke-width=".9"'),
  'iron shield': p('M12 2Q16 4.5 20.5 4.5Q21 16 12 22Q3 16 3.5 4.5Q8 4.5 12 2Z', IRON) + flat('M12 4.2Q15 6 18.6 6.3Q18.6 14.8 12 19.6Z', RED) + thin('M12 3V21M4 10.5H20', INK, 1.2),
  'bronze sword': sword(BRONZE, DARK), 'iron sword': sword(STEEL, GOLD),
  'leather armour': breast(HIDE) + thin('M12 7V20M8 11H10.5M13.5 11H16M8 15H10.5M13.5 15H16', DARK, 1.2) + thin('M6 18.4H18', DARK, 1.8),
  'bronze armour': breast(BRONZE) + thin('M7.5 10Q12 14 16.5 10M12 12V17.5M8.5 17.5Q12 15.5 15.5 17.5', '#7d5218', 1.3) + flat('M8 6.5 10 7.5 8.6 9.5 6.8 8.5Z', '#f0c98a'),
  'plate armour': helm(STEEL) + b(8.5, 11, 7, 6.5, COAL, .8) + thin('M8.5 13H15.5M8.5 15.3H15.5', STEEL, 1.2) + thin('M12 3V10', INK, 1) + p('M12 4Q13 -.5 18 .5Q17 3 13.5 4.2Z', RED) + p('M4 22Q4 18 8 18H16Q20 18 20 22Z', STEEL),
  'modern armour': breast('#5d6b4a') + b(7.3, 13.5, 4, 4.5, '#46523a', .7) + b(12.7, 13.5, 4, 4.5, '#46523a', .7) + thin('M7 10.8H17M12 7V12', '#36402c', 1.3),
  bullets: [5, 12, 19].map(x => p(`M${x - 2.4} 11Q${x - 2} 4.5 ${x} 3Q${x + 2} 4.5 ${x + 2.4} 11Z`, COPPER) + b(x - 2.4, 11, 4.8, 9, GOLD, .6) + thin(`M${x - 2.4} 18H${x + 2.4}`, '#0004')).join(''),
  musket: bar('M9 14.5 22 3.5', IRON, 1.4) + p('M2 18 5 21.5 10.5 16.5 17 9.8 14.8 8 8.5 13Z', WOOD) + thin('M9.5 16.8Q11.5 18.6 12 15.4', INK, 1.3) + p('M9 11.5 10.8 9.5 12 11Z', IRON, 'stroke-width=".9"'),
  rifle: bar('M11 13 22.5 3.5', COAL, 1.3) + p('M1.8 17.5 4.8 21.5 10.8 17 16.5 11 14 8.4 8 13Z', '#5d6b4a') + p('M11.4 15.8 14.6 19 16.4 17 13.6 13.6Z', COAL, 'stroke-width=".9"') + bar('M9.6 9 14.2 5.2', COAL, 1.5),
});
Object.assign(ART, { soldier: `<g transform="translate(-1.5 -1.5) scale(.86)">${ART['iron sword']}</g><g transform="translate(-.5 7) scale(.66)">${ART['bronze shield']}</g>`, guard: ART['iron shield'], weapon: ART['bronze sword'] });
ART.bandages = p('M12 14.5H22.5V19.5Q17 21 12 20Z', '#fff') + c(9.5, 12, 7.6, '#fff') + `<circle cx="9.5" cy="12" r="4.4" fill="none" stroke="#c9d2cd" stroke-width="1.2"/>` + c(9.5, 12, 1.7, CREAM) + flat('M16.3 15.4H18.1V16.7H19.4V18.5H18.1V19.6H16.3V18.5H15V16.7H16.3Z', RED);
const BY_NAME = [[/bandage|dressing/, 'bandages'], [/sword|dagger/, 'bronze sword'], [/shield/, 'wooden shield'], [/armou?r|breastplate|helmet/, 'leather armour'], [/arrow|quiver/, 'arrows'], [/\(rotten\)$/, 'fish (rotten)'], [/chimney|\bflue/, 'clay stack'], [/smoke ?(pipe|vent|hole)/, 'pipe stack'], [/bead|necklace|bracelet/, 'bead'], [/pendant|charm|amulet|jewel/, 'pendant'], [/windbreak|wall|fence|screen/, 'windbreak'], [/rattle|shaker/, 'rattle'], [/cushion|pillow/, 'cushion'], [/mat\b|rug|carpet/, 'rug'], [/glue|adhesive|resin|paste|binding/, 'glue'], [/torch|lamp|lantern|candle/, 'torch'], [/fire|hearth|hood/, 'campfire'], [/axe/, 'stone axe'], [/knife|blade|scraper|cutter/, 'sharp flake'], [/spear|harpoon/, 'hunting spear'], [/needle|awl/, 'bone needle'], [/net|trap/, 'fishing net'], [/basket|carrier|bag|pack/, 'basket'], [/sack|pouch/, 'sack'], [/pot|jar|vase|jug/, 'clay pot'], [/bowl|cup|dish/, 'food'], [/drum/, 'drum'], [/flute|pipe|whistle|horn/, 'bone flute'], [/doll|figur|statue|toy/, 'carved figurine'], [/rope|cord|string|twine/, 'cordage'], [/bed|hammock|bunk/, 'reed bed'], [/cloak|coat|cape|shirt|tunic|dress|hat|shoe|sandal|glove|wrap/, 'hide clothes'], [/hammer|mallet|club/, 'hammer'], [/pick|hoe/, 'bone pick'], [/stew|soup|porridge/, 'food'], [/bread|cake/, 'bread'], [/tea|salve|tonic|balm|remedy/, 'medicine'], [/brick|tile/, 'brick'], [/raft|boat/, 'canoe'], [/cart|sled/, 'cart']];
const BY_KIND = { tool: 'hammer', food: 'food', fun: 'gem', clothing: 'hide clothes', bed: 'cushion', carry: 'basket', container: 'clay pot', medicine: 'medicine', lore: 'writing', material: 'block', structure: 'hut' };
// Chooses the drawing for anything in the game, including things villagers made up.
function artFor(id, kind) {
  if (Object.hasOwn(ART, id)) return id;
  return BY_NAME.find(([test]) => test.test(String(id).toLowerCase()))?.[1] || BY_KIND[kind] || 'sack';
}
const svg = (id, size = 24) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-1 -1 26 26" width="${size}" height="${size}" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round" stroke-linecap="round">${ART[id]}</svg>`;
const artUrls = {};
const artUrl = id => artUrls[id] ||= `data:image/svg+xml,${encodeURIComponent(svg(id, 64))}`;
const pic = (id, kind) => `<img class="pic" src="${artUrl(artFor(id, kind))}" alt="">`;
// On the map each drawing is kept as a bitmap near the size it's shown, which stays sharp and quick.
const stamps = {};
function stamp(g, id, x, y, size, scale) {
  id = artFor(id, 'structure');
  const need = size * scale, px = need <= 32 ? 32 : need <= 64 ? 64 : need <= 128 ? 128 : 256, key = `${id}@${px}`;
  let s = stamps[key];
  if (!s) {
    s = stamps[key] = document.createElement('canvas'); s.width = s.height = px;
    const img = new Image(); img.onload = () => { s.getContext('2d').drawImage(img, 0, 0, px, px); };
    img.src = `data:image/svg+xml,${encodeURIComponent(svg(id, px))}`;
  }
  g.drawImage(s, x - size / 2, y - size / 2, size, size);
}

// What each trade wears, measured from the middle of the villager: head at 0,-9 and body from -4 down to 10.
// Shapes are [path, fill]; plain lines are [path, null, colour, width].
const line = (d, f, w = 1) => [[d, null, f, w]], rod = (d, f, w = 1.4) => [[d, null, INK, w + 1.4], [d, null, f, w]];
const brim = (f, band) => [['M-5 -12.5Q-5 -18 0 -18Q5 -18 5 -12.5Z', f], ...line('M-4.8 -13.6H4.8', band, 1.6), ['M-9 -12Q0 -14.6 9 -12Q0 -9.6 -9 -12Z', f]];
const cap = f => [['M-6.2 -11Q-6.4 -17 0 -17Q6.4 -17 6.2 -11Q0 -13 -6.2 -11Z', f]];
const band = f => rod('M-5.7 -11.6Q0 -13.4 5.7 -11.6', f, 1.5);
const apron = f => [['M-3.4 -3H3.4V1L4.6 8Q0 9.6 -4.6 8L-3.4 1Z', f]];
const belt = f => line('M-5.6 4H5.6', f, 1.8);
const handle = 'M8 9V-7';
// Tools as they look in the hand, in whatever they are made of.
const axeHeld = f => ({ tool: [...rod(handle, WOOD, 1.3), ['M7 -9Q12 -11 12.5 -6Q12 -3 7 -4Z', f]] }), pickHeld = f => ({ tool: [...rod(handle, WOOD, 1.3), ['M3 -5Q8 -12 13 -5Q8 -8 3 -5Z', f]] });
const knifeHeld = (f, grip) => ({ tool: [['M7 1V-4.6Q7.4 -7.6 9.8 -8.4Q10.2 -3 9.6 1Z', f], ...(grip ? rod('M8.3 2V5', grip, 1.4) : [])] });
const OUTFITS = {
  'stone axe': axeHeld(GREY), 'flint axe': axeHeld('#5d6470'), 'bronze axe': axeHeld(BRONZE), 'iron axe': axeHeld(STEEL), 'bone pick': pickHeld(CREAM), 'bronze pick': pickHeld(BRONZE), 'iron pick': pickHeld(STEEL),
  'jade axe': axeHeld(JADE), 'bamboo rod': { tool: [...rod('M7 9 9 -15', '#b3d36c', 1.1), ...line('M9 -15Q13 -9 12 0', '#eef4ee', .7)] }, 'bamboo pack': { body: [...line('M-4.6 -3.4 -1 5', DARK, 1.2), ['M-10.4 -2.6H-4L-4.6 7H-9.8Z', '#b3d36c'], ...line('M-10 .6H-4.4M-9.8 3.8H-4.6', '#4f7a2c', .8)] },
  'padded coat': { body: [['M-6.8 -2.4Q-5.6 -4.4 -3 -4.2Q-1.4 1 -2 9.8H-5.6Q-7.8 4 -6.8 -2.4Z', '#e7ddc6'], ['M6.8 -2.4Q5.6 -4.4 3 -4.2Q1.4 1 2 9.8H5.6Q7.8 4 6.8 -2.4Z', '#e7ddc6'], ...line('M-6.4 .4H-2.4M2.4 .4H6.4M-6.4 3.4H-2.4M2.4 3.4H6.4M-6 6.4H-2.4M2.4 6.4H6', '#a8946a', .9)] },
  'sharp flake': { tool: [['M6.4 3 8 -4.6 10.6 -1.4 10 3.4Z', GREY]] }, 'flint knife': knifeHeld('#5d6470', WOOD), 'bronze knife': knifeHeld(BRONZE, DARK), 'bone needle': { tool: [...rod('M7 4 10.4 -7', CREAM, .7)] },
  'digging stick': { tool: [...rod('M8 -9V6', WOOD, 1.4), ['M6.9 5.4H9.1L8 10Z', DARK]] }, 'fishing spear': { tool: [...rod('M8 10V-12', WOOD, 1.1), ...rod('M8 -17V-12M5.8 -15V-12.4H10.2V-15', CREAM, .7)] },
  'fishing net': { tool: [...rod('M8 9V-3', WOOD, 1.2), ['M4 -4Q8 -16 12 -4Q8 -1.6 4 -4Z', '#eef4ee'], ...line('M5.6 -8H10.4M6.4 -3.6 9 -9.6M9.6 -3.6 7 -9.6', '#7d8f88', .7)] },
  'iron saw': { tool: [['M6.4 -10H9.6L10.6 2 9.2 .8 9 -1.4 8.6 -3.6 8.2 -6Z', STEEL], ...rod('M8 3V6', WOOD, 1.8)] }, lasso: { tool: [...rod('M8 7Q5 0 8 -3', STRAW, 1), ...rod('M4.8 -7A3.6 4 0 1 1 12 -7A3.6 4 0 1 1 4.8 -7', STRAW, 1)] },
  'clay pot': { tool: [['M4.6 1H11.4Q13 4 11.4 7.4H4.6Q3 4 4.6 1Z', '#c8693f'], ...rod('M4.4 .8H11.6', '#a9522d', 1)] },
  bridle: { tool: [...rod('M6 -4H11V2H6ZM6 2 8 8', DARK, 1)] }, 'flint and iron': { tool: [['M6 2 8 -2.6 9.6 2.6Z', '#5d6470'], ['M9.4 -3 12 -4.4 12.6 .6 10.4 1.4Z', IRON]] }, hammer: { tool: [...rod('M8 8V-4', WOOD, 1.4), ['M4.5 -7.5H11.5V-3.5H4.5Z', GREY]] },
  // warm clothes are an open coat, so the marks of their trade still show down the front
  'hide clothes': { body: [['M-6.6 -2.4Q-5.6 -4.4 -3 -4.2Q-1.6 1 -2.2 9.8H-5.4Q-7.4 4 -6.6 -2.4Z', HIDE], ['M6.6 -2.4Q5.6 -4.4 3 -4.2Q1.6 1 2.2 9.8H5.4Q7.4 4 6.6 -2.4Z', HIDE], ...rod('M-2.7 -2.6Q-1.6 2 -2.4 9M2.7 -2.6Q1.6 2 2.4 9', CREAM, 1.3), ...rod('M-5 -3.4Q0 -.6 5 -3.4', CREAM, 2.2)] },
  'woven clothes': { body: [['M-6.6 -2.4Q-5.6 -4.4 -3 -4.2Q-1.6 1 -2.2 9.8H-5.4Q-7.4 4 -6.6 -2.4Z', '#f3ead2'], ['M6.6 -2.4Q5.6 -4.4 3 -4.2Q1.6 1 2.2 9.8H5.4Q7.4 4 6.6 -2.4Z', '#f3ead2'], ...line('M-6.2 1.4H-2.4M2.4 1.4H6.2M-6 4H-2.4M2.4 4H6M-5.6 6.6H-2.6M2.6 6.6H5.6', '#2c7fa3', 1), ...rod('M-4.8 -3.4Q0 -.8 4.8 -3.4', RED, 2)] },
  basket: { body: [...line('M-4.6 -3.4 -1 5', DARK, 1.2), ['M-10 .6H-3.4L-4.4 7Q-6.7 8 -9 7Z', STRAW], ...line('M-9.5 2.8H-3.9M-9.2 5H-4.2', '#a07a2c', .8)] },
  forager: { body: [...line('M-4.5 -3 5 4', DARK, 1.4), ['M2.5 3H9.5L8.5 9H3.5Z', STRAW], ['M4 3A1.3 1.3 0 0 1 6 3ZM6 3A1.3 1.3 0 0 1 8 3Z', RED]], hat: [...band(LEAF), ['M-4 -12.5Q-7 -15 -4.5 -17Q-2 -15 -4 -12.5Z', GREEN], ['M0 -13Q-2 -16.5 0 -18Q2 -16.5 0 -13Z', GREEN], ['M4 -12.5Q7 -15 4.5 -17Q2 -15 4 -12.5Z', GREEN]] },
  fisher: { body: [...line('M-5.5 0H5.5M-5.5 3.5H5.5M-5 7H5', CREAM, 1.3)], hat: brim('#e2d6ae', '#2c7fa3'), tool: [...rod('M7 9 9 -13', WOOD, 1.1), ...line('M9 -13Q12.5 -8 12 -1', '#eef4ee', .7)] },
  hunter: { body: [['M-6 -2 -2 -4 2 -4 6 -2 4 1 2 -1 0 2 -2 -1 -4 1Z', HIDE], ...line('M-5 -2 5 6', DARK, 1.5), ...belt(DARK)], hat: [['M3 -13Q3 -20 7 -20Q7.5 -15 4.5 -12Z', CREAM], ...band(RED)], tool: [...line('M7 -8V8', CREAM, .7), ...rod('M7 -8Q13 0 7 8', WOOD, 1.3)] },
  farmer: { body: [['M-4 1H4V9Q0 10.5 -4 9Z', '#5b7fa6'], ...line('M-3.5 1 -4 -3M3.5 1 4 -3', '#5b7fa6', 1.6)], hat: brim(STRAW, RED), tool: [...rod(handle, WOOD, 1.2), ...rod('M5.5 -11V-8Q8 -5 10.5 -8V-11M8 -11V-7', IRON, .8)] },
  cook: { body: apron('#fff'), hat: [['M-5 -12Q-9 -15 -5.5 -17.5Q-3 -20 0 -18.5Q3 -20 5.5 -17.5Q9 -15 5 -12Z', '#fff'], ...line('M-4.5 -13.3H4.5', '#cfd8d4', 1)], tool: [...rod('M8 8V-3', WOOD, 1.2), ['M5.3 -6H10.7Q10.5 -2.5 8 -2.5Q5.5 -2.5 5.3 -6Z', IRON]] },
  herder: { body: [['M-6 -2Q-7 0 -6 2Q-7 4 -6 6Q-4 8 -2 6V-3Q-4 -5 -6 -2ZM6 -2Q7 0 6 2Q7 4 6 6Q4 8 2 6V-3Q4 -5 6 -2Z', '#fbf8ee']], hat: [['M-6.5 -10.5Q-8 -13 -5.5 -14.5Q-5 -17.5 -2 -16.8Q0 -18.5 2 -16.8Q5 -17.5 5.5 -14.5Q8 -13 6.5 -10.5Q0 -13 -6.5 -10.5Z', '#fbf8ee']], tool: rod('M8 9V-9Q8 -13 10.5 -12.5Q12.5 -11.5 11 -9', WOOD, 1.2) },
  trader: { body: [['M-6 -1 -3 -4 6 5 4 8Z', GOLD], ...belt(DARK), ['M2 4H7Q8.5 8.5 4.5 9Q1 8.5 2 4Z', HIDE]], hat: [['M-6 -11.5Q-8 -18 0 -17.5Q9 -18 7 -12.5Q0 -14 -6 -11.5Z', RED], ['M3 -13Q5 -20 9 -19Q8 -15 5 -12.5Z', GOLD]] },
  woodcutter: { body: [...line('M-3 -3.5V9M0 -4V9.5M3 -3.5V9M-5.5 0H5.5M-5.5 6H5.5', '#1f3f29', 1), ...belt(DARK)], hat: [...cap(RED), ...line('M-5.5 -12Q0 -13.9 5.5 -12', '#fbe9dc', 1.4)], tool: [...rod(handle, WOOD, 1.3), ['M7 -9Q12 -11 12.5 -6Q12 -3 7 -4Z', GREY]] },
  miner: { body: [...line('M-3 -3.5 -3 4M3 -3.5 3 4', DARK, 1.6), ...belt(DARK)], hat: [['M-7 -11.5Q-6.5 -18 0 -18Q6.5 -18 7 -11.5Q0 -13.5 -7 -11.5Z', GOLD], ['M-1.8 -14.5A1.8 1.8 0 1 1 1.8 -14.5A1.8 1.8 0 1 1 -1.8 -14.5Z', '#fffbe0']], tool: [...rod(handle, WOOD, 1.3), ['M3 -5Q8 -12 13 -5Q8 -8 3 -5Z', IRON]] },
  toolmaker: { body: apron(DARK), hat: band(CREAM), tool: [...rod('M8 8V-4', WOOD, 1.4), ['M4.5 -7.5H11.5V-3.5H4.5Z', GREY]] },
  crafter: { body: [...line('M-5 6 -2.5 3 0 6 2.5 3 5 6', GOLD, 1.3), ['M-4 -3Q0 2 4 -3L3 -4Q0 -1 -3 -4Z', '#4f9fd0']], hat: [...cap('#4f9fd0'), ['M5 -12Q10 -13 9.5 -9Q7 -8.5 5 -12Z', '#4f9fd0'], ...line('M-3.5 -14.5H-3.4M0 -15.5H.1M3.5 -14.5H3.6', '#fff', 1.5)], tool: [['M5 4A3.3 3.3 0 1 1 11.6 4A3.3 3.3 0 1 1 5 4Z', RED], ...line('M6 3Q8.5 5 11 2.5M7 6.5Q8 3 10 1.5', '#f0b3a6', .8)] },
  builder: { body: [['M-5.8 -3H-2.5V9H-5.5ZM5.8 -3H2.5V9H5.5Z', FIRE], ...belt(DARK)], hat: [['M-6 -12Q-6 -18.5 0 -18.5Q6 -18.5 6 -12Z', GOLD], ...line('M0 -18V-13', '#c4962a', 1.3), ['M-8 -12.8H8V-11H-8Z', GOLD]], tool: [...rod('M8 8V-4', WOOD, 1.4), ['M4.5 -8.5H11.5V-3.5H4.5Z', WOOD]] },
  healer: { body: [...line('M-4 -3Q0 3 4 -3', LEAF, 1.5), ['M0 8Q-4.5 5 0 1.5Q4.5 5 0 8Z', GREEN]], hat: [['M-6.3 -9Q-7.5 -17.5 0 -17.5Q7.5 -17.5 6.3 -9Q5 -13 0 -13Q-5 -13 -6.3 -9Z', '#f7faf6'], ['M0 -13.5Q-2.5 -15 0 -17Q2.5 -15 0 -13.5Z', GREEN]], tool: [['M5.5 3H11.5Q11.5 8.5 8.5 8.5Q5.5 8.5 5.5 3Z', GREY], ...rod('M9 3 11 -1', WOOD, 1)] },
  storyteller: { body: [['M-6 -3Q-9 4 -8 10H-3.5Q-4 2 -2 -4ZM6 -3Q9 4 8 10H3.5Q4 2 2 -4Z', PURPLE], ...line('M-3 -3Q0 0 3 -3', GOLD, 1.6)], hat: [['M-7.5 -11.5Q-7 -14 -5 -14Q-4 -18.5 1 -18Q6 -17 5.5 -13.5Q7.5 -13 7.5 -11.5Q0 -13.5 -7.5 -11.5Z', PURPLE], ['M4 -14Q6 -20.5 11 -19Q10 -14.5 5 -12.5Z', GOLD]] },
  leader: { body: [...line('M-4.5 -3Q0 3.5 4.5 -3', GOLD, 1.6), ['M0 .2 1.9 2.4 0 5 -1.9 2.4Z', '#6fc0cf'], ...belt(GOLD)], hat: [['M-5.5 -12Q-9.5 -16 -8 -19.5Q-4.5 -17.5 -3.5 -12.5Z', CREAM], ['M5.5 -12Q9.5 -16 8 -19.5Q4.5 -17.5 3.5 -12.5Z', CREAM], ['M-2.6 -12.5Q-3.2 -19 0 -22.5Q3.2 -19 2.6 -12.5Z', '#fff'], ['M-1.6 -18.6Q-1 -21 0 -22.5Q1 -21 1.6 -18.6Z', RED], ...band(GOLD)], tool: [...rod('M8 9V-11', WOOD, 1.4), ['M5.4 -12.5A2.6 2.6 0 1 1 10.6 -12.5A2.6 2.6 0 1 1 5.4 -12.5Z', GOLD]] },
  soldier: { body: [['M-6 -2 -3.4 -4 6 4.5 5.6 7.5Z', RED], ...belt(DARK)], hat: [...band(RED), ['M-1.6 -13Q-3 -20 3.5 -20.5Q2 -17.5 2.4 -13Z', RED]], tool: [...rod('M8 10V-13', WOOD, 1.2), ['M8 -19 10.2 -14 8 -11.8 5.8 -14Z', GREY]] },
  guard: { body: [['M-3.8 -3.6H3.8V8.6H-3.8Z', '#35608c'], ['M0 -.6 2.2 .4Q2.2 4 0 5.4Q-2.2 4 -2.2 .4Z', GOLD], ...belt(DARK)], hat: [['M-6.4 -11.4Q-6.4 -18 0 -18Q6.4 -18 6.4 -11.4Z', '#35608c'], ['M-8 -12.4H8V-10.8H-8Z', DARK]], tool: [...rod('M8 10V-12', DARK, 1.3), ['M5.8 -12H10.2V-16H5.8Z', GOLD]] },
  dressing: { body: [...rod('M-5.4 -1.5 5.4 5', '#fff', 2.2)], hat: [...rod('M-5.8 -11.8Q0 -13.8 5.8 -11.8', '#fff', 2.2), ...line('M2.4 -12.8H4', RED, 1.6)] },
  // what fighters wear and hold, by item
  'leather armour': { body: [['M-6 -3.4Q0 -1 6 -3.4V7Q0 9 -6 7Z', HIDE], ...line('M0 -2V7.6M-3.6 0H-1.6M1.6 0H3.6M-3.6 3H-1.6M1.6 3H3.6', DARK, 1)], hat: [['M-6.3 -10.6Q-6.6 -17.4 0 -17.4Q6.6 -17.4 6.3 -10.6Q0 -13 -6.3 -10.6Z', HIDE], ...line('M0 -17V-12.4', DARK, 1)] },
  'bronze armour': { body: [['M-6.4 -3.6Q0 -1 6.4 -3.6V5Q0 8 -6.4 5Z', BRONZE], ...line('M-3.6 0Q0 2.6 3.6 0M0 1.6V5.4', '#7d5218', 1.1), ['M-5 5.6H5L5.6 9H-5.6Z', HIDE]], hat: [['M-6.6 -9Q-7 -17.8 0 -17.8Q7 -17.8 6.6 -9L4.6 -9 4.4 -12.2H-4.4L-4.6 -9Z', BRONZE], ['M-5 -17Q0 -23.5 5 -17Q0 -18.8 -5 -17Z', RED]] },
  'plate armour': { body: [['M-6.6 -3.6Q0 -1.4 6.6 -3.6V9Q0 10.6 -6.6 9Z', STEEL], ...line('M0 -2V9.4M-6 2.4H6M-6 5.8H6', '#6b7a84', 1), ['M-8.2 -1.2Q-8 -4.4 -4.6 -4.2V-.4ZM8.2 -1.2Q8 -4.4 4.6 -4.2V-.4Z', IRON]], hat: [['M-6.8 -4.6Q-7.6 -18 0 -18Q7.6 -18 6.8 -4.6L3.4 -3.6V-7.4H-3.4V-3.6Z', STEEL], ['M-4.8 -10.6H4.8V-8.4H-4.8Z', COAL], ['M0 -17.6Q1.4 -23 7 -21.8Q5.4 -18.4 1.6 -17.2Z', RED]] },
  'modern armour': { body: [['M-6 -3.4Q0 -1.4 6 -3.4V7Q0 8.6 -6 7Z', '#5d6b4a'], ['M-4.8 2.4H-.8V6H-4.8ZM.8 2.4H4.8V6H.8Z', '#46523a'], ...line('M-4 -.4H4', '#36402c', 1)], hat: [['M-7 -10.4Q-7.4 -18 0 -18Q7.4 -18 7 -10.4Q3 -12.6 0 -12.6Q-3 -12.6 -7 -10.4Z', '#5d6b4a'], ...line('M-5.6 -13.6Q0 -15.6 5.6 -13.6', '#36402c', 1)] },
  'hunting spear': { tool: [...rod('M8 10V-11', WOOD, 1.2), ['M8 -17 10 -12 8 -10.4 6 -12Z', GREY]] },
  bow: { tool: [...line('M7 -9V9', CREAM, .7), ...rod('M7 -9Q14 0 7 9', WOOD, 1.3)] },
  'bronze sword': { tool: [['M7 1V-10.4L8.2 -13 9.4 -10.4V1Z', BRONZE], ...rod('M5.6 1.4H10.8', DARK, 1.1), ...rod('M8.2 2V5', DARK, 1.3)] },
  'iron sword': { tool: [['M6.9 1V-13L8.2 -15.6 9.5 -13V1Z', STEEL], ...rod('M5 1.4H11.4', GOLD, 1.1), ...rod('M8.2 2V5.4', DARK, 1.3)] },
  musket: { tool: [...rod('M8 0V-15', IRON, 1), ['M6.8 -7H9.2V2L10.4 9H6.4L6.8 2Z', WOOD]] },
  rifle: { tool: [...rod('M8 -2V-14', COAL, 1), ['M6.6 -6H9.4V2L10.4 8.4H6.6Z', '#5d6b4a'], ['M4.4 -1H6.8V3H5Z', COAL], ...rod('M10 -7V-3', COAL, .8)] },
  'wooden shield': { tool: [['M-13 3A5.2 5.2 0 1 1 -2.6 3A5.2 5.2 0 1 1 -13 3Z', WOOD], ...line('M-9.8 -1.4V7.4M-5.8 -1.4V7.4', DARK, .9), ['M-9.4 3A1.6 1.6 0 1 1 -6.2 3A1.6 1.6 0 1 1 -9.4 3Z', GREY]] },
  'bronze shield': { tool: [['M-13.2 3A5.4 5.4 0 1 1 -2.4 3A5.4 5.4 0 1 1 -13.2 3Z', BRONZE], ['M-10 3A2.2 2.2 0 1 1 -5.6 3A2.2 2.2 0 1 1 -10 3Z', GOLD]] },
  'iron shield': { tool: [['M-7.8 -4.4Q-5 -2.8 -2.4 -2.8Q-2 6 -7.8 10Q-13.6 6 -13.2 -2.8Q-10.6 -2.8 -7.8 -4.4Z', IRON], ['M-7.8 -2.4Q-5.6 -1.2 -4 -1.2Q-4 5 -7.8 7.8Z', RED]] },
  thinker: { body: [['M-1.5 -4H1.5V10H-1.5Z', CREAM], ...line('M-5.5 7.5H-1.5M1.5 7.5H5.5', GOLD, 1.3)], hat: [...band(GOLD), ['M0 -10.8 -2 -13 0 -15.2 2 -13Z', '#6fc0cf']], tool: [['M5.5 -1H11V7H5.5Z', CREAM], ...line('M7 1.5H9.5M7 4H9.5', '#8a7a5c', .8)] },
};
const partsSvg = parts => parts.map(([d, f, colour, w]) => f ? `<path d="${d}" fill="${f}" stroke="${INK}" stroke-width=".9"/>` : `<path d="${d}" fill="none" stroke="${colour}" stroke-width="${w}"/>`).join('');
const paths = new Map();
// Puts one part of an outfit (body, hat or tool) on a villager on the map.
function wear(g, trade, part, x, y, size) {
  const parts = OUTFITS[trade]?.[part]; if (!parts) return;
  g.save(); g.translate(x, y); g.scale(size, size); g.lineJoin = g.lineCap = 'round';
  for (const [d, f, colour, w] of parts) {
    let path = paths.get(d); if (!path) paths.set(d, path = new Path2D(d));
    if (f) { g.fillStyle = f; g.fill(path); g.strokeStyle = INK; g.lineWidth = .9; } else { g.strokeStyle = colour; g.lineWidth = w; }
    g.stroke(path);
  }
  g.restore();
}
// An arm or a leg: a thick line in the colour of what covers it, ending in a hand or a foot. `at` is where the bend and the end are.
function limb(g, x, y, [bx, by, ex, ey], colour, end, wide = 2.6) {
  g.lineCap = g.lineJoin = 'round';
  for (const [c, w] of [[INK, wide + 1.7], [colour, wide]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(bx, by, ex, ey); g.stroke(); }
  if (end.foot) { g.fillStyle = end.foot; g.strokeStyle = INK; g.lineWidth = .9; g.beginPath(); g.ellipse(ex + (end.toe || 0), ey + .3, 2.5, 1.6, 0, 0, 7); g.fill(); g.stroke(); }
}
function hand(g, x, y, skin) { g.fillStyle = skin; g.strokeStyle = INK; g.lineWidth = .8; g.beginPath(); g.arc(x, y, 1.75, 0, 7); g.fill(); g.stroke(); }
// Trousers go with the trade's coat, only darker. Sleeves are those of whatever is worn over it.
const HOSE = ['#5f4a37', '#4c5561', '#6b5a3c', '#54483f'], SLEEVES = { 'hide clothes': HIDE, 'woven clothes': '#f3ead2', 'padded coat': '#e7ddc6', 'leather armour': HIDE, 'bronze armour': BRONZE, 'plate armour': STEEL, 'modern armour': '#5d6b4a' };
// The figure's version of a thing, or of the thing it is drawn as, for what villagers made up themselves.
const worn = (id, kind) => Object.hasOwn(OUTFITS, id) ? id : artFor(id, kind);
const outfit = (trade, part) => partsSvg(OUTFITS[trade]?.[part] || []);

// A living flame standing on x, y: three layers that sway and leap out of step, with sparks and smoke for open fires.
function fire(g, x, y, size, now, seed = 0, open = true) {
  const t = now / 1000 + seed * 1.7;
  g.save(); g.translate(x, y); g.scale(size, size); g.lineJoin = 'round';
  if (open) for (let i = 0; i < 3; i++) {
    const k = (t * .33 + i / 3) % 1;
    g.fillStyle = `rgba(225,228,224,${.3 * Math.sin(k * Math.PI)})`; g.beginPath(); g.arc(Math.sin(t + i * 2) * 2 + k * 5, -17 - k * 20, 1.6 + k * 3.2, 0, 7); g.fill();
  }
  [[5.4, 16, '#e8612a'], [3.9, 11.5, FIRE], [2.2, 7, '#ffe07a']].forEach(([w, h, f], i) => {
    const tall = h * (1 + Math.sin(t * 9 + i * 2) * .1 + Math.sin(t * 14.3 + i) * .08), sway = Math.sin(t * 5.5 + i * 1.3) * 1.7, lick = Math.sin(t * 7.7 + i * 2.4);
    g.beginPath(); g.moveTo(-w * .55, 0);
    g.bezierCurveTo(-w * 1.5, -tall * .3, -w * .9 + lick, -tall * .5, -w * .55 + sway * .4, -tall * (.66 + lick * .06));
    g.quadraticCurveTo(-w * .25, -tall * .5, sway * .3, -tall * .62);
    g.quadraticCurveTo(w * .1 + sway * .5, -tall * .85, sway, -tall);
    g.bezierCurveTo(w * .9 + sway * .5, -tall * .65, w * 1.55 - lick * .5, -tall * .3, w * .55, 0); g.closePath();
    g.fillStyle = f; g.fill(); if (!i) { g.strokeStyle = INK; g.lineWidth = 1.1; g.stroke(); }
  });
  if (open) for (let i = 0; i < 4; i++) {
    const k = (t * .8 + i * .27) % 1;
    g.fillStyle = `rgba(255,205,96,${1 - k})`; g.beginPath(); g.arc(Math.sin(t * 3 + i * 2.6) * (2 + k * 4), -8 - k * 17, .75, 0, 7); g.fill();
  }
  g.restore();
}
return { pic, leaderHome, seasonal, stamp, outfit, worn, wear, fire, limb, hand, HOSE, SLEEVES };
})();

// Animals and the canoe, drawn on the map itself so they can move.
// The horse: an outline in moving parts, facing right, with its hooves on the ground 11 below the middle.
const beasties = (() => {
  const P = d => new Path2D(d);
  const TRUNK = P('M-8.6-1C-8.8-5-5.2-5.6-2-4.3C.8-3.4 2.8-3.8 4.8-5C8-5.4 9.4-1.6 8.3 1.4C7 4.4 3.6 3.8 .4 4.1C-2.4 4.3-4.6 3.3-6.8 3.7C-8.6 2.8-8.4 1-8.6-1Z');
  const NECK = P('M2.8-4.2C5.2-6.4 6.6-10 8.2-12.4L11.4-10.2C10.6-7 10-3.6 8.5 .8C6.6 1.6 4 .2 2.8-4.2Z');
  const HEAD = P('M8-12.2C9-13.9 11.4-13.4 12.5-11.6C13.7-9.7 15-8.2 15.7-6.9C16.4-5.3 14.9-4.4 13.6-5.2C12.2-6 10.4-6.4 9.4-8Z');
  const MUZZLE = P('M14-8.9C14.7-8.1 15.3-7.5 15.7-6.9C16.4-5.3 14.9-4.4 13.6-5.2C13-5.6 12.7-5.7 12.4-5.9C12.6-7.2 13.2-8.2 14-8.9Z');
  const EAR = P('M8.7-12.6L8.9-16.2C10.2-15.4 10.7-14 10.7-12.9Z');
  const MANE = P('M9.8-14C7.2-13.6 5.8-11.4 5-9.6L3.6-9.2L4-7.4L2.2-6.8L3-5.2L1.4-4.2C3.4-3.2 5.4-4.2 6.4-6.2C7.2-8.2 8-10 9.6-11.6Z');
  const FORELOCK = P('M9.4-13.6C10.8-14.2 12-13 12.3-11.4C11.2-11.8 10-12 9.4-13.6Z');
  const BLAZE = P('M12.2-11.6C13.4-9.8 14.4-8.4 15.1-7.4L14.3-7.4C13.2-8.7 12.2-10 11.5-11.3Z');
  const PATCHES = P('M-6.8-4.6C-3-5.6-1-3.6-2.4-1.2C-3.4 .8-6 .6-7-1.2ZM2.4-3.6C5-4.6 6.4-2 5.4 .6C4.6 2.8 2.2 2.6 1.6 .4C1.2-1.2 1.4-2.8 2.4-3.6Z');
  const BLANKET = P('M-3.4-4.8C-1-3.9 1.4-4 3.6-4.9L4 1.2C1.6 2 -1.4 2-3.8 1.3Z');
  // Body, shaded far legs, lower legs, mane and tail, and any white: b blaze, s socks, p patches.
  const COATS = [
    ['#96592f', '#6f3f20', '#4a2a19', '#2c1b14', 'b'], ['#b5683a', '#8a4b27', '#a35a30', '#c98a52', 'bs'], ['#5a4035', '#3f2c25', '#33231d', '#1e1613', 's'],
    ['#c9c4ba', '#9d988f', '#8b867e', '#6d6963', ''], ['#dcb06a', '#b1874a', '#c79a56', '#f4e6c4', 'bs'], ['#a4653a', '#7a4726', '#f4eee2', '#3a241a', 'bp'],
  ];
  const INK = '#10302f', WHITE = '#f6f1e6';

  // `id` picks the coat, `gait` is where they are in their stride (null standing), `graze` runs from 0, head up, to 1, head down.
  function horse(g, { id = 0, gait = null, graze = 0, now = 0, tame = false, ridden = false } = {}) {
    const [coat, shade, low, hair, white] = COATS[id * 7 % COATS.length], swing = Math.sin(now / 700 + id) * .7, trot = gait != null;
    const fill = (p, c) => { g.fillStyle = c; g.fill(p); }, edge = (...ps) => { g.strokeStyle = INK; g.lineWidth = 1.9; for (const p of ps) g.stroke(p); };
    const line = (c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
    g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(.5, 11.4, 10.5, 2.4, 0, 0, 7); g.fill();
    if (trot) g.translate(0, -Math.abs(Math.sin(gait)) * .7);
    // Opposite legs move together. A leg coming forward bends and lifts; one going back stays straight.
    const leg = (x, phase, hind, far) => {
      const a = trot ? Math.sin(gait + phase) : 0, up = trot ? Math.max(0, Math.cos(gait + phase)) : 0, kx = x + a * 1.7 + (hind ? -.7 : .3) + up * .8, ky = 6.6 - up * .8, fx = x + a * 3.6 + (hind ? .1 : 0) - up * 1.4, fy = 10.6 - up * 2.2;
      line(INK, 4.3, [x, 2, kx, ky]); line(INK, 3.4, [kx, ky, fx, fy]); line(far ? shade : coat, 2.6, [x, 2, kx, ky]); line(far ? shade : low, 1.7, [kx, ky, fx, fy - .4]);
      if (white.includes('s') && !far) line(WHITE, 1.7, [(kx + fx) / 2, (ky + fy) / 2 + .6, fx, fy - .6]);
      line('#2a211c', 2.1, [fx, fy, fx + .7, fy]);
    };
    leg(-4.6, 0, true, true); leg(4.4, Math.PI, false, true);
    const lift = trot ? 2.4 : 0, tail = new Path2D(`M-7.6-3.6C${-11.4 - lift}-4.4 ${-11.8 - lift + swing} ${1 - lift} ${-11 - lift * 1.5 + swing * 1.6} ${7.4 - lift * 2}C${-9.4 - lift + swing} ${5.6 - lift} ${-8.4 - lift * .5} 1-7.6-.6Z`);
    edge(tail); fill(tail, hair);
    leg(-6.6, Math.PI, true, false); leg(6.4, 0, false, false);
    // The neck and head turn as one from the shoulder.
    const bow = () => { g.save(); g.translate(5.4, -1.6); g.rotate(graze * 1.5 + (trot ? Math.sin(gait * 2) * .04 : 0)); g.translate(-5.4, 1.6); };
    edge(TRUNK); bow(); edge(EAR, NECK, HEAD, MANE); g.restore();
    fill(TRUNK, coat); if (white.includes('p')) fill(PATCHES, WHITE);
    g.save(); g.clip(TRUNK); g.globalAlpha = .28; g.fillStyle = shade; g.beginPath(); g.ellipse(-.5, 5.2, 9, 2.8, 0, 0, 7); g.fill(); g.restore();
    bow(); fill(EAR, coat); fill(NECK, coat); fill(HEAD, coat); if (white.includes('b')) fill(BLAZE, WHITE); fill(MUZZLE, shade); fill(MANE, hair); fill(FORELOCK, hair);
    g.fillStyle = INK; g.beginPath(); g.ellipse(11.4, -10, .75, .95, 0, 0, 7); g.fill(); g.beginPath(); g.arc(14.7, -6.4, .45, 0, 7); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(11.65, -10.35, .28, 0, 7); g.fill();
    if (tame || ridden) { line('#d8b483', .9, [12.2, -6, 13.7, -9.3]); line('#d8b483', .9, [12.7, -7.6, 10, -9, 9.4, -12]); }
    if (ridden) line('#d8b483', .8, [12.4, -6.2, 8.4, -5.6, 3, -7]);
    g.restore();
    if (ridden) { g.strokeStyle = INK; g.lineWidth = .9; g.stroke(BLANKET); fill(BLANKET, '#b8433a'); line('#f0d49a', 1, [-3.4, .1, 0, .7, 3.7, 0]); }
  }

  // ── the other animals, built the same way: everything is outlined first and coloured after, so the parts read as one body
  const inked = (g, ps, w = 1.9) => { g.strokeStyle = INK; g.lineWidth = w; for (const p of ps) g.stroke(p); };
  const tint = (g, p, c) => { g.fillStyle = c; g.fill(p); };
  const rod = (g, c, w, pts) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) g.lineTo(pts[i], pts[i + 1]); g.stroke(); };
  const dot = (g, x, y, r, c = INK) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const eye = (g, x, y) => { dot(g, x, y, .8); dot(g, x + .25, y - .3, .27, '#fff'); };
  const balls = l => { const p = new Path2D(); for (const [x, y, r] of l) { p.moveTo(x + r, y); p.arc(x, y, r, 0, 7); } return p; };
  const KINDS = {
    deer: { foot: 12, legs: [-5.4, 5.2], thick: 2, pivot: [5, -1.6], down: 1.55, wide: 8.5,
      trunk: P('M-7.6-1.4C-7.8-4.8-4.8-5.2-2-4.4C1-3.6 3.4-3.8 5-4.6C7.6-4.6 8.2-1.6 7.2 .9C5.8 3.2 3 2.7 .2 2.9C-2.6 3.1-4.4 2.3-6.2 2.7C-7.6 1.9-7.4 .2-7.6-1.4Z'),
      tail: P('M-6.6-4.2C-9.2-5.2-10.2-3-9.2-.8C-8.2-.4-7.2-1.2-6.6-2.2Z'),
      head: [P('M3-3.8C4.9-5.8 6.1-8.8 7.1-11L10-9.4C9.4-6.4 8.8-3 7.3 .4C5.4 1 3.3-.4 3-3.8Z'), P('M6.8-11C7.8-12.8 10-12.4 11-10.9C12-9.6 13.1-8.6 13.5-7.6C13.9-6.3 12.6-5.7 11.4-6.3C10.2-6.9 9-7.2 8.1-8.2Z')],
      ear: P('M7.8-10.8C5.8-11.6 4.4-13 3.8-14.5C5.9-14.7 8-13.6 8.9-11.8Z'),
      coats: [['#b9783f', '#8f5a2c', '#7a4a26'], ['#a5683a', '#7d4c28', '#693f21'], ['#c98d52', '#9c6a38', '#85582e']],
      under(g, c, id) { if (id % 2) return; for (const l of [[9.2, -11.6, 9, -14.6, 11, -18.4], [9, -14.4, 12.2, -15.8], [8.2, -11.6, 6.6, -15, 7.2, -18.6], [6.8, -15, 4.2, -16.6]]) { rod(g, INK, 2.4, l); } for (const l of [[9.2, -11.6, 9, -14.6, 11, -18.4], [9, -14.4, 12.2, -15.8], [8.2, -11.6, 6.6, -15, 7.2, -18.6], [6.8, -15, 4.2, -16.6]]) rod(g, '#d9bd8c', 1.1, l); },
      body(g) { tint(g, KINDS.deer.tail, '#f7eedb'); for (const [x, y] of [[-5, -2.8], [-2.6, -3], [-.2, -2.6], [2.2, -2.8], [-3.8, -1], [-1.2, -.8], [1.2, -.9]]) dot(g, x, y, .62, '#f3dfba'); },
      face(g, c) { tint(g, P('M4.2-1.8C6-2.8 7.4-5.6 8.4-7.6L9.4-6.8C8.9-4 8.3-1.8 7.1 .2C5.8 .6 4.6-.2 4.2-1.8Z'), '#e9cfa3'); rod(g, '#e9c9a0', .9, [5.6, -13.4, 7.6, -11.6]); dot(g, 13.1, -7.3, .8, '#2a211c'); eye(g, 9.8, -9.9); } },
    goat: { foot: 10.5, legs: [-5.2, 4.8], thick: 2.3, pivot: [5, -1.4], down: 1.4, wide: 8.5,
      trunk: P('M-7.6-1C-7.8-4.6-5-5-2-4.6C1-4.2 3.6-4.4 5.4-4.8C8-4.4 8.4-1 7.6 1.6C6.4 4.6 3.6 4.4 .4 4.6C-2.6 4.8-4.8 4.2-6.4 3.8C-7.8 2.6-7.6 .8-7.6-1Z'),
      tail: P('M-6.6-3.6C-8-5.2-8.6-6.8-10.4-6.8C-10.4-4.6-9-2.4-7-1.8Z'),
      head: [P('M3.2-4.2C4.9-5.7 5.7-7.4 6.5-9L9.7-7.6C9.3-5 8.9-2 7.7 1C5.6 1.6 3.5 0 3.2-4.2Z'), P('M6.3-9C7.1-11 9.6-11 10.7-9.3C11.7-7.8 12.7-6.8 13.1-5.8C13.5-4.5 12.2-3.7 11-4.3C9.6-4.9 8.4-5.4 7.6-6.4Z'), P('M10.2-4.9L10.8-1.2C11.9-2 12.4-3 12.4-4.2Z')],
      ear: P('M7.6-8.7C5.8-9 4.5-8 3.9-6.7C5.6-5.9 7.4-6.4 8.3-7.5Z'),
      coats: [['#efe9dc', '#cfc6b2', '#a79c88'], ['#a9744a', '#7f5433', '#5f3f28'], ['#7b756e', '#5a554f', '#423e3a']],
      under(g) { for (const l of [[9.2, -10, 8.4, -13, 5.8, -15, 3.4, -14.4], [7.9, -10, 6.8, -12.4, 4.6, -13.4, 2.8, -12.6]]) { rod(g, INK, 3, l); rod(g, '#8d8069', 1.6, l); } },
      body(g, c, id) { if (id % 3 === 1) { g.save(); g.clip(KINDS.goat.trunk); g.fillStyle = '#efe4d0'; g.beginPath(); g.ellipse(-1, 1.6, 3.4, 4.4, .2, 0, 7); g.fill(); g.restore(); } },
      face(g, c) { tint(g, KINDS.goat.head[2], '#d8cdb8'); dot(g, 12.4, -5.3, .5, '#4a3a33'); eye(g, 9.4, -8); } },
    sheep: { foot: 10, legs: [-4.4, 4], thick: 2.2, pivot: [5, -1], down: 1.05, wide: 8.5,
      trunk: balls([[0, 0, 5.4], [-5, -2.4, 3.1], [-2, -4.4, 3.2], [1.6, -4.5, 3.2], [4.8, -2.8, 3], [-6.4, .8, 2.8], [6, .4, 2.6], [-4.4, 3, 2.7], [-1, 3.8, 2.7], [2.6, 3.4, 2.8]]),
      tail: balls([[-8.4, -.6, 1.9]]),
      head: [P('M5-4.6C5.8-7 9-7 10.3-5.1C11.3-3.6 12.4-2.5 12.4-1.2C12.2 .1 10.6 .5 9.2 .1C7.4-.4 5.4-1.8 5-4.6Z')],
      ear: P('M6.4-4.6C4.6-5.2 3.2-4.4 2.6-3C4.2-2 6-2.4 7-3.4Z'),
      coats: [['#fbf8ee', '#ddd6c4', '#4b4442', '#4b4442'], ['#efe2c6', '#cfbf9d', '#b08a63', '#c39c74'], ['#8d8177', '#6d635b', '#332d2b', '#3a3331']],
      body(g, c) { for (const [x, y] of [[-4.6, -1.6], [-1.4, -3.4], [2, -2.8], [-2.2, .8], [1.4, 1.2], [-5.4, 2]]) { g.strokeStyle = c[1]; g.lineWidth = .9; g.beginPath(); g.arc(x, y, 1.5, .3, 2.9); g.stroke(); } },
      face(g, c) { const wool = balls([[5.8, -6, 1.7], [7.8, -6.8, 1.7]]); inked(g, [wool], 1.4); tint(g, wool, c[0]); tint(g, KINDS.sheep.ear, c[3]); dot(g, 8.8, -3.9, 1.05, '#fff'); dot(g, 9, -3.8, .6); dot(g, 11.7, -1.3, .4, '#1e1a19'); } },
    boar: { foot: 9.4, legs: [-5, 4.4], thick: 2.6, pivot: [5, 0], down: .35, wide: 9,
      trunk: P('M-8-.4C-8.2-4.2-5-5.4-1.6-5.7C1.6-6.9 5-6.5 7-4C8.8-2 8.6 2.4 6.6 3.8C3.6 5-3.6 5-6.4 4C-8 3.2-8 1.2-8-.4Z'),
      head: [P('M3.8-4.6C6.6-6 9-4.4 10.4-2.3C11.4-1 12.8-.3 14.2-.3C15.2 .4 15.2 2.4 14 3C11 4.3 7 4.6 4.6 3.6Z')],
      ear: P('M5.8-4L4.6-8C6.8-7.6 8.6-6.4 9.2-4.6Z'),
      coats: [['#6b4c3b', '#4e362a', '#38261f'], ['#5a4a44', '#40342f', '#2e2522'], ['#7d5a41', '#5c402d', '#432e21']],
      under(g, c) { rod(g, INK, 2.2, [-7.4, -2, -9.6, -3.4, -10, -1.4]); rod(g, c[2], 1, [-7.4, -2, -9.6, -3.4, -10, -1.4]); const m = P('M-5-4.6L-4.4-6.8L-3-5.6L-2-8L-.6-6.2L.8-8.8L2-6.6L3.8-8.6L4.6-5.2C2-4.4-2-4-5-4.6Z'); inked(g, [m]); tint(g, m, c[2]); },
      face(g, c) { const s = P('M13.4-.6C15.2-1 16 .4 15.8 1.6C15.6 3 14.4 3.6 13.2 3.1C12.8 1.8 12.8 .6 13.4-.6Z'); inked(g, [s], 1.4); tint(g, s, '#c08d7b'); dot(g, 14.7, .7, .4, '#5a332a'); dot(g, 14.5, 2, .4, '#5a332a'); rod(g, INK, 2.2, [11, 3, 12, .6]); rod(g, '#fff8e6', 1.2, [11, 3, 12, .6]); eye(g, 9, -1.6); } },
    dog: { foot: 10.4, legs: [-5.2, 4.6], thick: 2.3, pivot: [5, -2.4], down: .85, wide: 8.4, wag: [-6.6, -2.6, .3, 130],
      trunk: P('M-7.4-1.4C-7.6-4.2-5.2-4.8-2.4-4.3C.6-3.9 3-4.7 5.2-5.2C7.8-4.8 8.2-1.6 7.2 1.2C6 3.4 3.8 3.4 1.6 2.3C-.6 1.3-2.8 1.3-4.4 2.5C-6.8 3-7.4 .8-7.4-1.4Z'),
      tail: P('M-7.4-1.2C-10.4-2.6-12-5.8-11.2-9.6C-9.2-8.6-8.8-6.4-7.8-5.2C-7-4.4-6.2-4-5.6-3.2Z'),
      head: [P('M3.4-4C4.6-6.2 5.2-8 5.8-9.6L10.4-7.8C9.8-5 9.2-2.6 7.8-.4C6 .2 3.6-1.4 3.4-4Z'), P('M5.4-10C6-13 9.4-13.8 11.4-12C12.2-11.2 12.6-10.5 13.6-10.2C15.4-9.8 16.4-9 16.2-7.8C16-6.6 14.4-6.2 12.8-6.3C11-6 9.2-5.6 7.6-6.4C6-7.2 5.2-8.4 5.4-10Z')],
      ear: P('M7.4-12.6C5.2-13 3.8-11.4 3.8-8.8C3.8-7 4.6-6 5.6-6.2C7.2-7 8.4-9.4 8.8-11.6Z'),
      coats: [['#c58a4d', '#94602f', '#a9723a'], ['#4a423e', '#2f2a28', '#a9723a'], ['#ded3bf', '#a08a6c', '#c9bba2'], ['#8b7f76', '#5e554e', '#776c64']],
      body(g, c, id) { g.save(); g.clip(KINDS.dog.trunk); if (id % 4 === 2) { g.fillStyle = '#8a5c36'; g.beginPath(); g.ellipse(-2.6, -3.4, 3.8, 3, .2, 0, 7); g.fill(); } else { g.fillStyle = id % 4 === 1 ? '#b98146' : '#f1e4cb'; g.beginPath(); g.ellipse(6.6, 2, 2.8, 3.6, .3, 0, 7); g.fill(); } g.restore(); },
      face(g, c, id, tame, asleep) { g.save(); g.clip(KINDS.dog.head[1]); g.fillStyle = id % 4 === 1 ? '#b98146' : '#f1e4cb'; g.beginPath(); g.ellipse(14.4, -6.8, 4, 2.3, .2, 0, 7); g.fill(); g.restore(); tint(g, KINDS.dog.ear, c[1]); dot(g, 15.7, -9, 1.05, '#231d1b'); rod(g, INK, .7, [12.2, -7.2, 14.6, -7]); if (asleep) rod(g, INK, .9, [9.8, -10.2, 10.8, -9.7, 11.8, -10.2]); else eye(g, 10.8, -10.2); if (tame) band(g, [4.6, -5.8, 9.6, -3.8]); } },
    cat: { lie: [1.4, 5], foot: 8.4, legs: [-4.4, 3.8], thick: 1.8, pivot: [4.4, -2], down: .6, wide: 7, wag: [-6, -1.8, .16, 420],
      trunk: P('M-6.6-.8C-6.8-3.8-4.6-4.6-2-4.4C.8-4.4 2.8-4.6 4.6-4.6C6.8-4.2 7-1.4 6.2 .8C5 2.8 3 2.6 .6 2.4C-1.8 2.3-3.4 2.4-4.8 2.6C-6.4 2.2-6.6 .8-6.6-.8Z'),
      tail: P('M-5.4-3.4C-7.6-4.6-8-7-7.4-9.4C-7-11.4-7.8-12.6-9.2-13.2C-10.2-12.6-9.8-11.6-9.8-10C-10.4-6.4-9.8-2.6-6.4-.6Z'),
      head: [P('M4.4-11.4L4.6-14.6L7.4-12.6Z'), P('M9-12.6L11.6-14.4L11.8-11Z'), P('M3.4-8.6C3.2-11.4 5.4-13 8.2-12.9C11-12.8 12.8-11 12.7-8.8C12.7-6.2 10.6-4.6 8-4.6C5.4-4.6 3.5-6 3.4-8.6Z'), P('M3-3.4C3.6-5 4.2-6 5-6.6L9-5.4C8.6-3.4 8-2 7-.8C5.2-.6 3.4-1.4 3-3.4Z')],
      ear: P('M5.2-12L5.1-13.6L6.6-12.6Z'),
      coats: [['#d98f45', '#ab6527', '#c47d38'], ['#3b3735', '#262322', '#322e2c'], ['#9a948c', '#67615a', '#87817a'], ['#f1ebdf', '#c9bfad', '#ddd4c3']],
      body(g, c, id) { g.save(); g.clip(KINDS.cat.trunk); if (id % 4 === 3) { g.fillStyle = '#c47d38'; g.beginPath(); g.ellipse(-3, -3.4, 3, 2.6, 0, 0, 7); g.fill(); g.fillStyle = '#3b3735'; g.beginPath(); g.ellipse(2.4, -4, 2.2, 2, 0, 0, 7); g.fill(); } else if (id % 4 !== 1) for (const x of [-4.4, -2, .4, 2.8]) rod(g, c[1], 1, [x, -5, x - .7, -1.6]); g.restore(); },
      face(g, c, id, tame, asleep) { if (id % 4 === 0 || id % 4 === 2) { for (const x of [6.6, 8.1, 9.6]) rod(g, c[1], .8, [x, -12.4, x + .1, -10.9]); } tint(g, KINDS.cat.ear, '#e6a59b'); g.fillStyle = '#fbf6ea'; g.beginPath(); g.ellipse(9.4, -6.8, 2.2, 1.4, 0, 0, 7); g.fill(); for (const x of [6.9, 10.7]) { if (asleep) { rod(g, INK, .8, [x - 1, -9.2, x, -8.7, x + 1, -9.2]); continue; } dot(g, x, -9, 1.05, '#b8c94a'); g.fillStyle = INK; g.beginPath(); g.ellipse(x, -9, .4, .95, 0, 0, 7); g.fill(); } dot(g, 9.4, -7.5, .55, '#c9696a'); rod(g, INK, .4, [11.2, -7, 14.2, -7.6]); rod(g, INK, .4, [11.2, -6.4, 14, -6]); rod(g, INK, .4, [7.4, -6.8, 4.6, -6.6]); if (tame) band(g, [5, -4.7, 8.8, -4]); } },
  };
  // A pet wears a strip of dyed cord round its neck.
  const band = (g, l) => { rod(g, INK, 2.6, l); rod(g, '#cf3f35', 1.5, l); dot(g, l[2] - .4, l[3] + 1.2, .9, '#e8c25a'); };
  function quad(g, k, { id = 0, gait = null, graze = 0, now = 0, tame = 0, asleep = false } = {}) {
    const c = k.coats[id % k.coats.length], trot = gait != null; g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(0, k.foot + .4, k.wide, 2.2, 0, 0, 7); g.fill();
    if (trot) g.translate(0, -Math.abs(Math.sin(gait)) * .6);
    // Asleep, they lie on their belly with their legs tucked forward and their chin on the ground, breathing slowly.
    if (asleep) { g.translate(0, k.foot - 4.2); g.scale(1, 1 + Math.sin(now / 900 + id) * .025); graze = 1.12; }
    const leg = (x, phase, far) => {
      if (asleep) { const y = far ? 2.2 : 3.2, to = x + 5.4; rod(g, INK, k.thick + 1.5, [x, 1.6, x + 1.4, y, to, y]); rod(g, far ? c[1] : c[2], k.thick, [x, 1.6, x + 1.4, y, to, y]); return; }
      const a = trot ? Math.sin(gait + phase) : 0, up = trot ? Math.max(0, Math.cos(gait + phase)) : 0, ky = k.foot * .6, kx = x + a * 1.3 + up * .6, fx = x + a * 2.8 - up, fy = k.foot - .5 - up * 1.8;
      rod(g, INK, k.thick + 1.7, [x, 2, kx, ky]); rod(g, INK, k.thick + 1.1, [kx, ky, fx, fy]); rod(g, far ? c[1] : c[3] || c[0], k.thick, [x, 2, kx, ky]); rod(g, far ? c[1] : c[2], k.thick - .6, [kx, ky, fx, fy]); rod(g, '#2a211c', k.thick - .4, [fx, fy, fx + .5, fy]);
    }, [hind, fore] = k.legs;
    leg(hind + 1.9, 0, true); leg(fore - 1.9, Math.PI, true); leg(hind, Math.PI, false); leg(fore, 0, false);
    const bow = () => { g.save(); if (asleep && k.lie) { g.translate(...k.lie); return; } g.translate(...k.pivot); g.rotate(graze * k.down); g.translate(-k.pivot[0], -k.pivot[1]); }, headFirst = k === KINDS.boar;
    if (headFirst) k.under(g, c, id);
    const tail = paint => { if (!k.tail) return; g.save(); if (k.wag) { const [x, y, much, slow] = k.wag; g.translate(x, y); g.rotate(asleep ? -.9 : Math.sin(now / slow + id) * much * (tame || slow > 200 ? 1 : .3)); g.translate(-x, -y); } paint(); g.restore(); };
    tail(() => inked(g, [k.tail])); inked(g, [k.trunk]);
    bow(); if (k.under && !headFirst) k.under(g, c, id); inked(g, [k.ear, ...k.head]); g.restore();
    tail(() => tint(g, k.tail, c[0])); tint(g, k.trunk, c[0]);
    g.save(); g.clip(k.trunk); g.globalAlpha = .3; g.fillStyle = c[1]; g.beginPath(); g.ellipse(-.5, 5.4, 9, 3, 0, 0, 7); g.fill(); g.restore();
    k.body?.(g, c, id); bow(); for (const p of k.head) tint(g, p, c[3] || c[0]); tint(g, k.ear, c[3] || c[1]); k.face(g, c, id, tame, asleep); g.restore();
  }
  // Hens and the odd cock, which has a taller tail.
  const HEN = P('M-6.4-2.4C-4.4-1.2-2.4-1.6 .6-3C1.6-4.6 1.8-7 3.4-8.2C5-9.2 7-8.2 7-6.4C7-4.4 6.8-2.4 6.6-.4C6.2 3.4 3.4 5.4 .2 5.4C-3.6 5.4-6.2 2.2-6.4-2.4Z');
  const WING = P('M-4.2-.2C-1.8-1.7 1.8-1.4 3.3 .5C2.3 2.4 .4 3.6-1.4 3.3C-1.2 2.8-1.2 2.6-1.4 2.2C-2.6 2.6-3.4 2.2-3.8 1.6C-3.4 1.3-3.4 1-3.6 .8C-4 .6-4.2 .2-4.2-.2Z');
  const COMB = P('M3-7.8C2.5-10 3.9-10.4 4.4-9.2C4.6-11 6-10.8 6.1-9.2C7.2-9.9 7.6-8.5 6.7-7.4Z'), BEAK = P('M6.7-7.2L9.6-6L6.7-5.1Z');
  const FAN = P('M-4.6 1.4C-8.4 0-9.9-3.4-9.2-6.4C-8.3-5.9-7.7-5.3-7.3-4.4C-7-5.8-6.2-7-5-7.4C-4.4-5.4-4-3.2-3.2-1.6Z'), PLUME = P('M-4 1.2C-8.6 1.4-12.4-2-12-7.4C-10.8-6.4-10-5.6-9.6-4.6C-10-7.6-8.8-10.2-6.4-11C-6.6-9.4-6.4-8.4-6-7.4C-5.2-8.8-4.2-9.4-3-9.4C-3.6-6.4-3.4-3.6-2.4-1.4Z');
  const FEATHERS = [['#b5532c', '#8c3b1e', '#5e2a18'], ['#f3ede0', '#d3cab6', '#b9ae97'], ['#4a4440', '#312c29', '#211d1b'], ['#c98a3c', '#a0682a', '#2f5b4d']];
  function fowl(g, { id = 3, gait = null, graze = 0 } = {}) {
    const c = FEATHERS[id % 4], cock = id % 4 === 3, tail = cock ? PLUME : FAN, a = gait == null ? 0 : Math.sin(gait) * 2; g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(0, 9.2, 6, 1.8, 0, 0, 7); g.fill();
    for (const [x, d] of [[-.8, -a], [2, a]]) { const y = 8.8 - Math.max(0, d) * .5; rod(g, INK, 2.2, [x, 4.6, x + d, y, x + d + 1.6, y]); rod(g, '#e0a13a', 1.1, [x, 4.6, x + d, y, x + d + 1.6, y]); }
    g.translate(0, 2); g.rotate(graze * .75); g.translate(0, -2);
    inked(g, [tail, COMB, BEAK, HEN], 1.8); tint(g, tail, c[2]); tint(g, COMB, '#cf2f2f'); tint(g, BEAK, '#e8b23c'); tint(g, HEN, c[0]);
    g.fillStyle = '#cf2f2f'; g.beginPath(); g.ellipse(6.5, -4.2, .85, 1.35, 0, 0, 7); g.fill(); inked(g, [WING], 1.1); tint(g, WING, c[1]); eye(g, 5.2, -6.5);
  }
  // A mouse: a round grey back, a big ear and a long tail. Its nose never stops.
  const MOUSE = P('M-8 6C-8.6 -.6 -2.6 -3.6 2.4 -2.4C6.4 -1.6 9.6 1.6 11.4 4.2C11.6 5.6 10.4 6.4 9 6.4H-6.4Z'), LUG = P('M1.4 -2.4A3.2 3.2 0 1 1 6.6 -1.4C5 .6 2.4 .2 1.4 -2.4Z');
  function mouse(g, { id = 0, gait = null, now = 0 } = {}) {
    const [fur, dark] = Math.abs(id) % 2 ? ['#a39a91', '#7d756d'] : ['#a5815c', '#7f6042'], a = gait == null ? 0 : Math.sin(gait * 1.6) * 1.6; g.lineCap = g.lineJoin = 'round';
    g.fillStyle = '#0003'; g.beginPath(); g.ellipse(1, 8.6, 9, 1.8, 0, 0, 7); g.fill();
    const tail = () => { g.beginPath(); g.moveTo(-7, 5); g.bezierCurveTo(-12, 7, -13, 1 + a, -17, 3); g.stroke(); }; g.strokeStyle = INK; g.lineWidth = 3; tail(); g.strokeStyle = '#e0a3a0'; g.lineWidth = 1.4; tail();
    for (const [x, d] of [[-4, a], [5, -a]]) { rod(g, INK, 3, [x, 6, x + d, 8]); rod(g, '#e0a3a0', 1.4, [x, 6, x + d, 8]); }
    inked(g, [MOUSE, LUG], 2); tint(g, MOUSE, fur); tint(g, LUG, dark); g.fillStyle = '#e6aaa6'; g.beginPath(); g.arc(4, -2.6, 1.7, 0, 7); g.fill();
    dot(g, 7.2, 1.4, 1); g.fillStyle = '#d9797c'; g.beginPath(); g.arc(11.4, 4.2 + Math.sin(now / 90) * .3, 1.2, 0, 7); g.fill();
  }
  // A dugout canoe, floating with its middle at the waterline. The far side goes behind whoever sits in it, the near side in front.
  const HOLD = P('M-22-5.5C-14-2.6 14-2.6 22-5.5C18 .4 12 1.6 0 1.6C-12 1.6-18 .4-22-5.5Z');
  const HULL = P('M-24.4-10C-22-4.4-17-1.4-11-.9C-4-.3 4-.3 11-.9C17-1.4 22-4.4 24.4-10C26-10.6 26.8-9.2 26.2-7.4C24 1.2 19 6.4 12 7.2C4 7.8-4 7.8-12 7.2C-19 6.4-24 1.2-26.2-7.4C-26.8-9.2-26-10.6-24.4-10Z');
  const RIM = P('M-24.4-10C-22-4.4-17-1.4-11-.9C-4-.3 4-.3 11-.9C17-1.4 22-4.4 24.4-10L25.2-9.6C23-3 17.6 .5 11.2 1.1C4 1.7-4 1.7-11.2 1.1C-17.6 .5-23-3-25.2-9.6Z');
  function canoe(g, near, { now = 0, rowing = false } = {}) {
    g.lineCap = g.lineJoin = 'round';
    if (!near) { g.fillStyle = '#06323f55'; g.beginPath(); g.ellipse(0, 7, 26, 4, 0, 0, 7); g.fill(); inked(g, [HOLD]); tint(g, HOLD, '#4a2c19'); rod(g, '#8a5a35', 1.8, [-9.5, -1.6, -8.5, .8]); rod(g, '#8a5a35', 1.8, [9.5, -1.6, 8.5, .8]); return; }
    inked(g, [HULL], 2); tint(g, HULL, '#9a643a');
    g.save(); g.clip(HULL); g.fillStyle = '#7a4b2a'; g.fillRect(-28, 4, 56, 5); rod(g, '#7a4b2a', .7, [-19, 2.6, -8, 3.6, 6, 3.4]); rod(g, '#7a4b2a', .7, [2, 2.4, 13, 2.2, 19, .6]);
    for (const s of [-1, 1]) { rod(g, '#f0d9a8', 1.1, [s * 24.6, -4.6, s * 22.6, -3.4, s * 22.2, -.8, s * 20, -.2, s * 19.2, 2.2, s * 17, 2.4]); rod(g, '#b8433a', 1.1, [s * 25.6, -6.8, s * 23, -5.6]); }
    g.restore(); tint(g, RIM, '#c08a55');
    for (const x of [-15.4, 15.4]) rod(g, '#e7d3a4', 1.2, [x, -1.8, x * .985, 1]);
    if (rowing) { const a = Math.sin(now / 420), x = 8 + a * 5, y = 8.5 - Math.max(0, Math.cos(now / 420)) * 3; rod(g, INK, 2.8, [3, -9, x, y]); rod(g, '#d2a067', 1.4, [3, -9, x, y]); g.save(); g.translate(x, y); g.rotate(-.35 - a * .3); const b = P('M-1.6-2C-2.4 2-1.4 4.6 0 5C1.4 4.6 2.4 2 1.6-2Z'); inked(g, [b], 1.4); tint(g, b, '#b8793f'); g.restore(); }
    // The water laps over the bottom of the hull.
    const w = Math.sin(now / 500) * .8; g.strokeStyle = '#dff3f1cc'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(-21 + w, 6.2); g.quadraticCurveTo(-14, 8.6, -7 + w, 7.6); g.moveTo(-3 - w, 8.4); g.quadraticCurveTo(4, 9.4, 10 - w, 8); g.moveTo(14 + w, 7.8); g.quadraticCurveTo(19, 7.4, 22 + w, 5.2); g.stroke();
    if (rowing) { g.beginPath(); g.moveTo(-25, 5.5); g.lineTo(-33 - w * 2, 7.6); g.moveTo(-24, 8); g.lineTo(-30 - w * 2, 10); g.stroke(); }
  }
  // The sail boat: a deep plank hull with a mast, a big striped sail and a small one in front.
  const DEEP = P('M-28-9C-26-3-14-1 0-1C14-1 25-4 32-12C31-1 26 8 17 9C6 10-10 10-19 8.4C-26 7-28-1-28-9Z');
  const BILGE = P('M-26-7C-18-4 14-4 28-9C22 1 12 2 0 2C-14 2-23 0-26-7Z');
  const BIG = P('M2.6-52C15-44 21-28 20-15.5L2.6-14.5Z'), JIB = P('M-1.6-47C-9-38-18-26-23-15.5C-15-13.5-7-13.5-1.6-14.5Z');
  function sail(g, near, { now = 0, rowing = false } = {}) {
    g.lineCap = g.lineJoin = 'round';
    if (!near) {
      g.fillStyle = '#06323f55'; g.beginPath(); g.ellipse(0, 9, 31, 4.4, 0, 0, 7); g.fill(); inked(g, [BILGE]); tint(g, BILGE, '#4a2c19');
      rod(g, INK, 4, [.5, 0, .5, -55]); rod(g, '#8a5a35', 2.2, [.5, 0, .5, -55]);
      if (rowing) {
        const f = 1 + Math.sin(now / 600) * .04; g.save(); g.scale(f, 1); inked(g, [BIG, JIB]); tint(g, BIG, '#f7efdc'); tint(g, JIB, '#efe2c4');
        g.save(); g.clip(BIG); g.fillStyle = '#b8433a'; for (const y of [-43, -31, -19]) g.fillRect(0, y, 24, 5); g.restore(); g.restore();
      } else { rod(g, INK, 6.4, [2, -17, 20, -16]); rod(g, '#f7efdc', 4.4, [2, -17, 20, -16]); for (const x of [6, 11, 16]) rod(g, '#b8433a', 1.2, [x, -18.6, x, -14.6]); }
      const w = Math.sin(now / 260) * 1.4, flagP = P(`M.5-55L9-${(53 - w).toFixed(1)}L.5-50Z`); inked(g, [flagP], 1.4); tint(g, flagP, '#d9a13b'); return;
    }
    inked(g, [DEEP], 2); tint(g, DEEP, '#a06a3e'); g.save(); g.clip(DEEP); g.fillStyle = '#7a4b2a'; g.fillRect(-32, 5, 66, 6);
    rod(g, '#7a4b2a', .8, [-27, -1.5, -14, 2.2, 0, 2.6, 14, 2.2, 30, -4]); rod(g, '#d8a870', 2, [-28, -7.5, -14, -.6, 0, .2, 14, -.4, 31, -10]); g.restore();
    wash(g, 25, 8.6, now, rowing);
  }
  // The motorboat: a sleek hull with a windscreen and an engine at the back.
  const SLEEK = P('M-26-6C-10-3 14-4 31-10C28 1 20 7 12 7.4H-20C-24 7-26 2-26-6Z'), COCKPIT = P('M-23-5.6C-10-3 8-3.4 20-6.4C14 0 8 1.4 0 1.4H-16C-20 1-22-2-23-5.6Z');
  const SCREEN = P('M10-5.4L15.4-14.4L19-13.6L20-6.8Z'), ENGINE = P('M-33-12.6Q-28-14.6-25.4-12L-25-4.4H-32.4Z');
  function motor(g, near, { now = 0, rowing = false } = {}) {
    g.lineCap = g.lineJoin = 'round'; if (rowing) g.translate(0, Math.sin(now / 90) * .5);
    if (!near) { g.fillStyle = '#06323f55'; g.beginPath(); g.ellipse(0, 7.4, 29, 4, 0, 0, 7); g.fill(); inked(g, [COCKPIT]); tint(g, COCKPIT, '#5d4636'); return; }
    rod(g, INK, 5, [-29, -5, -29, 6]); rod(g, '#7d878a', 2.8, [-29, -5, -29, 6]); inked(g, [ENGINE, SLEEK], 2); tint(g, ENGINE, '#39434a'); rod(g, '#e8b23c', 1.2, [-31.6, -9, -26.6, -9]);
    tint(g, SLEEK, '#f4f1e8'); g.save(); g.clip(SLEEK); g.fillStyle = '#cf3f35'; g.beginPath(); g.moveTo(-28, 1); g.quadraticCurveTo(10, 2, 32, -6); g.lineTo(32, 10); g.lineTo(-28, 10); g.fill(); g.fillStyle = '#8f2822'; g.fillRect(-28, 5, 60, 4); g.restore();
    inked(g, [SCREEN], 1.6); g.globalAlpha = .75; tint(g, SCREEN, '#a9dcea'); g.globalAlpha = 1; rod(g, '#fff', .9, [15.4, -12, 13.4, -8]);
    wash(g, 23, 7, now, rowing);
    if (rowing) { g.strokeStyle = '#ffffffd0'; g.lineWidth = 1.6; for (let i = 0; i < 4; i++) { const k = (now / 420 + i / 4) % 1; g.globalAlpha = 1 - k; g.beginPath(); g.arc(-33 - k * 20, 6 - Math.sin(k * 3) * 5 + i % 2 * 2, 1.4 + k * 2.6, 0, 7); g.stroke(); } g.globalAlpha = 1; }
  }
  // Water lapping along the bottom of a hull, and streaming off the back while it moves.
  function wash(g, r, y, now, going) {
    const w = Math.sin(now / 500) * .8; g.strokeStyle = '#dff3f1cc'; g.lineWidth = 1.2; g.beginPath();
    g.moveTo(-r + w, y - 1.2); g.quadraticCurveTo(-r * .65, y + 1.2, -r * .3 + w, y); g.moveTo(-r * .1 - w, y + .8); g.quadraticCurveTo(r * .2, y + 1.8, r * .48 - w, y + .4); g.moveTo(r * .65 + w, y + .2); g.quadraticCurveTo(r * .9, y, r + w, y - 2.4);
    if (going) { g.moveTo(-r - 4, y - 1.6); g.lineTo(-r - 13 - w * 2, y + .4); g.moveTo(-r - 2, y + 1); g.lineTo(-r - 10 - w * 2, y + 3); } g.stroke();
  }
  // A fenced field, three tiles each way. The ground and far fence go behind the animals, the near fence in front.
  const LEFT = -33, RIGHT = 33, TOP = -31, FOOT = 31;
  const TURF = { Spring: ['#9cc163', '#7fa84c'], Summer: ['#a3bd5c', '#86a047'], Autumn: ['#bba655', '#9b873f'], Winter: ['#e4ebe8', '#c3d0cd'] };
  const rail = (g, pts) => { rod(g, INK, 4.2, pts); rod(g, '#c08a55', 2.2, pts); };
  const post = (g, x, y) => { rod(g, INK, 6, [x, y - 8, x, y + 2]); rod(g, '#8d5f34', 3.6, [x, y - 8, x, y + 2]); rod(g, '#c9965f', 1.4, [x - .6, y - 8, x - .6, y - 7]); };
  function field(g, near, season = 'Summer', feed = 1) {
    g.lineCap = g.lineJoin = 'round'; const across = y => { for (const d of [-5.6, -1.6]) rail(g, [LEFT, y + d, RIGHT, y + d]); for (const x of [-33, -11, 11, 33]) post(g, x, y); };
    if (near) {
      for (const d of [-5.6, -1.6]) { rail(g, [LEFT, FOOT + d, -10, FOOT + d]); rail(g, [10, FOOT + d, RIGHT, FOOT + d]); }
      // The gate.
      for (const l of [[-9, FOOT - 6.6, 9, FOOT - 6.6], [-9, FOOT - 1, 9, FOOT - 1], [-9, FOOT - 1, 9, FOOT - 6.6]]) { rod(g, INK, 3.4, l); } for (const l of [[-9, FOOT - 1, 9, FOOT - 6.6], [-9, FOOT - 6.6, 9, FOOT - 6.6], [-9, FOOT - 1, 9, FOOT - 1]]) rod(g, '#e0b67c', 1.6, l);
      for (const x of [-33, -11, 11, 33]) post(g, x, FOOT); return;
    }
    const [turf, blade] = TURF[season] || TURF.Summer;
    g.fillStyle = '#0002'; g.beginPath(); g.roundRect(LEFT - 3, TOP, 72, 67, 7); g.fill(); g.fillStyle = turf; g.beginPath(); g.roundRect(LEFT, TOP - 2, 66, 64, 4); g.fill();
    // Bare earth where hooves go most, by the gate and the trough.
    g.fillStyle = '#b8935e88'; for (const [x, y, a, b] of [[0, 25, 13, 6], [-19, -12, 13, 7]]) { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); }
    for (const [x, y] of [[-24, 8], [-12, 17], [6, 4], [19, 14], [24, -4], [8, -12], [-6, -4], [25, 22], [-26, 22]]) rod(g, blade, 1.1, [x - 1.8, y - 2.6, x, y, x + .2, y - 3.6, x + .2, y, x + 2, y - 2.4]);
    if (season === 'Spring') for (const [x, y] of [[-16, 9], [14, -3], [20, 21]]) { dot(g, x, y, 1.3, '#fff'); dot(g, x, y, .5, '#e8b23c'); }
    across(TOP + 3); for (const x of [LEFT, RIGHT]) { for (const d of [-5.6, -1.6]) rail(g, [x, TOP + 3 + d, x, FOOT + d]); for (const y of [-10, 9]) post(g, x, y); }
    // The hay goes down as it is eaten.
    g.fillStyle = '#b8935e88'; g.beginPath(); g.ellipse(21, -14, 8.5, 2.6, 0, 0, 7); g.fill();
    const full = feed > 0 ? .45 + .55 * Math.min(1, feed) : 0; g.save(); g.translate(21, -14); g.scale(full, full); g.translate(-21, 14);
    if (full) { const hay = P('M14-14C13-20 17-23.4 21-23.4C26-23.4 29-19 28.4-14Z'); inked(g, [hay]); tint(g, hay, '#e6c25c'); rod(g, '#b8923a', .9, [17.4, -15.6, 19, -20]); rod(g, '#b8923a', .9, [22, -15.6, 22.6, -21]); rod(g, '#b8923a', .9, [26, -15.4, 24.8, -19]); } g.restore();
    const trough = P('M-28-17H-10L-11.6-10.6H-26.4Z'); inked(g, [trough]); tint(g, trough, '#8d5f34'); g.fillStyle = season === 'Winter' ? '#d6eef2' : '#6fb7cf'; g.beginPath(); g.ellipse(-19, -16.6, 8, 1.7, 0, 0, 7); g.fill();
  }
  return { horse, fowl, mouse, canoe, field, 'sailing ship': sail, motorboat: motor, ...Object.fromEntries(Object.entries(KINDS).map(([n, k]) => [n, (g, how) => quad(g, k, how)])) };
})();
