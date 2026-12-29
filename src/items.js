// The physical truth of the island. Villagers are never shown RECIPES they haven't discovered.

// Raw materials. `cap`/`lvl` is the tool ability needed to collect it. No cap = bare hands.
export const RAW = {
  'stick':       { desc: 'light dry branch, burns, can be shaped or used as a handle', node: 'tree', trade: 'woodcutter' },
  'stone':       { desc: 'hard and heavy, chips to a sharp edge when struck', node: 'rock', trade: 'miner' },
  'berries':     { desc: 'sweet and edible', node: 'bush', trade: 'forager', food: 22 },
  'coconut':     { desc: 'edible flesh, hard shell', node: 'palm', trade: 'forager', food: 26 },
  'plant fibre': { desc: 'long tough strands from reeds, can be twisted or woven', node: 'reeds', cap: 'cut', trade: 'forager' },
  'herbs':       { desc: 'bitter leaves that soothe pain and flavour drinks', node: 'herb', cap: 'cut', trade: 'healer' },
  'wild grain':  { desc: 'edible seeds that sprout when they fall on soil, hard to chew raw', node: 'grain', cap: 'cut', trade: 'farmer', food: 8 },
  'latex':       { desc: 'milky sticky sap that dries stretchy', node: 'latex', cap: 'cut', lvl: 2, trade: 'woodcutter' },   // a flake only scratches the bark
  'log':         { desc: 'strong thick timber, burns long, can be hollowed or stacked', node: 'tree', cap: 'chop', trade: 'woodcutter' },
  'clay':        { desc: 'soft sticky earth, holds any shape, goes hard in fire', node: 'clay', cap: 'dig', trade: 'miner' },
  'sand':        { desc: 'fine hard grains, said to melt in extreme heat, abrasive', node: 'sand', cap: 'dig', trade: 'miner' },
  'salt':        { desc: 'white crystals from the shore, stops flesh rotting, dissolves in water', node: 'salt', cap: 'dig', trade: 'miner' },
  'fish':        { desc: 'raw flesh, poor eating uncooked', node: 'shoal', cap: 'fish', trade: 'fisher', food: 14 },
  'meat':        { desc: 'raw flesh and fat, poor eating uncooked', node: 'game', cap: 'hunt', lvl: 0.5, trade: 'hunter', food: 16 },
  'hide':        { desc: 'tough flexible animal skin, airtight and warm', node: 'game', cap: 'hunt', lvl: 0.5, trade: 'hunter' },
  'bone':        { desc: 'hard, light, hollow, can take a fine point', node: 'game', cap: 'hunt', lvl: 0.5, trade: 'hunter' },
  'water':       { desc: 'fresh water carried in a container', node: 'spring', cap: 'hold', trade: 'forager' },
  'limestone':   { desc: 'pale rock that crumbles to a caustic powder when baked very hot', node: 'limestone', cap: 'mine', trade: 'miner' },
  'copper ore':  { desc: 'green rock that bleeds red metal in great heat with charcoal', node: 'copper', cap: 'mine', trade: 'miner' },
  'tin ore':     { desc: 'heavy dark rock that yields a soft pale metal when hot', node: 'tin', cap: 'mine', trade: 'miner' },
  'sulphur':     { desc: 'yellow crystal that burns blue and stinks', node: 'sulphur', cap: 'mine', trade: 'miner' },
  'saltpetre':   { desc: 'white crust from caves that makes embers flare violently', node: 'saltpetre', cap: 'mine', trade: 'miner' },
  'iron ore':    { desc: 'rust-red rock, too tough for an ordinary fire', node: 'iron', cap: 'mine', lvl: 2, trade: 'miner' },
  'coal':        { desc: 'black rock that burns longer and hotter than charcoal', node: 'coal', cap: 'mine', lvl: 2, trade: 'miner' },
  'milk':        { desc: 'rich drink from goats, sours quickly unless salted and warmed', node: 'dairy', place: 'animal pen', trade: 'herder', food: 26 },
  'eggs':        { desc: 'nourishing eggs from fowl', node: 'nest', place: 'animal pen', trade: 'herder', food: 24 },
  'wool':        { desc: 'soft warm fleece that can be spun and woven', node: 'fleece', place: 'animal pen', cap: 'cut', trade: 'herder' },
  'crude oil':   { desc: 'black liquid seeping from the ground, burns fiercely, parts into lighter liquids when heated', node: 'oil', cap: 'hold', trade: 'miner' },
  'flint':       { desc: 'smooth dark stone that breaks to a very sharp edge, and throws sparks when struck on iron', node: 'flint', trade: 'miner' },
  'iron chunk':  { desc: 'heavy rusty lump found lying on the ground, throws sparks when struck with flint', node: 'chunk', trade: 'miner' },
  'gold nugget': { desc: 'heavy yellow metal washed out of the gravel, soft enough to beat cold, and it never dulls', node: 'gold', cap: 'dig', trade: 'miner' },
  'jade':        { desc: 'green stone tougher than flint, takes a lasting edge when ground', node: 'jade', cap: 'mine', trade: 'miner' },
  'bamboo':      { desc: 'light hollow cane that grows fast, bends without breaking and splits into strips', node: 'bamboo', cap: 'cut', trade: 'woodcutter' },
  'cotton':      { desc: 'fluffy white tufts, soft and warm, easily spun', node: 'cotton', trade: 'forager' },
  'honey':       { desc: 'thick golden sweetness from wild hives, never goes off, keeps wounds clean', node: 'hive', trade: 'forager', food: 24 },
  'spice':       { desc: 'fiery little seeds that make plain food taste wonderful', node: 'spice', trade: 'forager' },
  'pearl':       { desc: 'small shining bead found inside an oyster', node: 'oyster', cap: 'cut', trade: 'fisher' },
  'lodestone':   { desc: 'strange black stone that tugs at iron and turns to face north', node: 'lodestone', cap: 'mine', lvl: 2, trade: 'miner' },
};

export const ERAS = ['Stone Age', 'Neolithic', 'Bronze Age', 'Iron Age', 'Age of Learning', 'Industrial Age', 'Electrical Age'];

// Ways of working. Groups are treated as the same action when judging an experiment.
export const PROCESSES = {
  strike: 'work', hammer: 'work', carve: 'work', rub: 'rub', bind: 'join', build: 'join', assemble: 'join',
  weave: 'weave', heat: 'heat', grind: 'mix', mix: 'mix', plant: 'plant', dig: 'join', shape: 'shape',
};

export const TRADES = {
  forager:     { label: 'Forager',     skill: 'Foraging' },
  fisher:      { label: 'Fisher',      skill: 'Fishing' },
  hunter:      { label: 'Hunter',      skill: 'Hunting' },
  farmer:      { label: 'Farmer',      skill: 'Farming' },
  herder:      { label: 'Herder',      skill: 'Herding' },
  cook:        { label: 'Cook',        skill: 'Cooking' },
  woodcutter:  { label: 'Woodcutter',  skill: 'Woodcutting' },
  miner:       { label: 'Digger',      skill: 'Digging' },
  toolmaker:   { label: 'Toolmaker',   skill: 'Toolmaking' },
  crafter:     { label: 'Crafter',     skill: 'Handicraft' },
  builder:     { label: 'Builder',     skill: 'Building' },
  healer:      { label: 'Healer',      skill: 'Healing' },
  storyteller: { label: 'Storyteller', skill: 'Storytelling' },
  trader:      { label: 'Trader',      skill: 'Seafaring' },
  thinker:     { label: 'Thinker',     skill: 'Ingenuity' },
  soldier:     { label: 'Soldier',     skill: 'Soldiering' },
  guard:       { label: 'Guard',       skill: 'Guarding' },
  leader:      { label: 'Leader',      skill: 'Leadership' },   // chosen by the others, never taken up
};

export const RECIPES = {};
// `rare` names a deposit found on one island only: where no island has it, nobody can ever make this.
const parse = s => s.split(',').map(p => {
  const [names, q] = p.trim().split(':');
  return { any: names.split('|').map(x => x.trim()), qty: +(q || 1) };
});
// R(era, name, emoji, process, ingredients, trade, problem it answers, extras)
function R(era, id, process, needs, trade, why, x = {}) {
  RECIPES[id] = { id, era, process, needs: parse(needs), trade, why, qty: 1, kind: 'material', heat: 0, desc: '', words: '', ...x };
}

// ── Stone Age
R(0, 'sharp flake', 'strike', 'stone|flint:2', 'toolmaker', 'Nothing we have can cut. Our hands and teeth are not enough.', { kind: 'tool', caps: { cut: 1, hunt: 0.5 }, qty: 2, desc: 'a keen stone edge for cutting, and for hunting at close quarters', words: 'knife blade edge cutter scraper chopper' });
R(0, 'campfire', 'rub', 'stick|log:4', 'builder', 'Nights are cold and dark, and raw flesh makes us ill.', { kind: 'structure', heat_out: 1, max: 1, desc: 'warmth and light, moderate heat', words: 'fire flame drill hearth' });
R(0, 'flint and iron', 'strike', 'flint:1, iron chunk:1', 'toolmaker', 'When the fire goes out, it takes an age of rubbing sticks to light it again.', { kind: 'tool', caps: { light: 1 }, desc: 'throws sparks that light a fire quickly', words: 'fire starter striker spark flint steel lighter' });
R(0, 'digging stick', 'carve', 'stick:1', 'toolmaker', 'The earth is too firm to dig with fingers.', { kind: 'tool', caps: { dig: 1 }, cap: 'cut', desc: 'a hardened point for digging', words: 'dig shovel spade hoe' });
R(0, 'fishing spear', 'carve', 'stick:1', 'toolmaker', 'Fish swim in the shallows but slip through our hands.', { kind: 'tool', caps: { fish: 1 }, cap: 'cut', desc: 'a barbed stick for spearing fish', words: 'fish harpoon barb' });
R(0, 'cordage', 'weave', 'plant fibre:2', 'crafter', 'We have no way to tie one thing to another.', { qty: 2, desc: 'strong twine for tying and stringing', words: 'rope cord string twine binding' });
R(0, 'stone axe', 'bind', 'stick:1, sharp flake|stone:1, cordage:1', 'toolmaker', 'Whole trees stand here but we can only collect fallen sticks.', { kind: 'tool', caps: { chop: 1 }, desc: 'fells trees', words: 'axe hatchet chop' });
R(0, 'hunting spear', 'bind', 'stick:1, sharp flake:1, cordage:1', 'toolmaker', 'Hunting with a flake in the hand is slow and brings home little. We cannot strike from a distance.', { kind: 'tool', caps: { hunt: 1 }, arms: 1, desc: 'a stone-tipped spear', words: 'hunt spear javelin' });
R(0, 'basket', 'weave', 'plant fibre:4', 'crafter', 'We can only carry what fits in two hands.', { kind: 'carry', value: 3, desc: 'lets one person carry more', words: 'basket bag carry sack' });
R(0, 'reed bed', 'weave', 'plant fibre:5', 'crafter', 'We wake sore from sleeping on bare ground.', { kind: 'bed', value: 25, desc: 'better sleep', words: 'bed mat mattress sleep' });
R(0, 'lean-to', 'build', 'stick:8, plant fibre|cordage:3', 'builder', 'There is no shelter from rain, and no room to raise children.', { kind: 'structure', home: 4, desc: 'a simple shelter for four', words: 'shelter hut tent roof house' });
R(0, 'grilled food', 'heat', 'meat|fish:2', 'cook', 'Raw meat and fish barely nourish us.', { kind: 'food', makes: 'cooked', food: 46, heat: 1, qty: 2, desc: 'nourishing cooked food', words: 'cook roast grill meal' });
R(0, 'bone needle', 'carve', 'bone:1', 'toolmaker', 'We cannot join skins together finely.', { kind: 'tool', caps: { sew: 1 }, cap: 'cut', desc: 'pierces and sews', words: 'needle awl sew' });
R(0, 'hide clothes', 'bind', 'hide:2, cordage:1', 'crafter', 'Winter wind cuts through our bare skin.', { kind: 'clothing', value: 1, cap: 'sew', desc: 'keeps out the cold', words: 'clothes coat cloak wear garment' });
R(0, 'waterskin', 'bind', 'hide:1, cordage:1', 'crafter', 'We must walk to the river every single time we thirst.', { kind: 'container', caps: { hold: 1 }, desc: 'carries water', words: 'waterskin pouch container bottle' });
R(0, 'bone flute', 'carve', 'bone:1', 'storyteller', 'Evenings are dull and people quarrel from boredom.', { kind: 'fun', value: 18, cap: 'cut', desc: 'makes music', words: 'flute whistle music pipe' });
R(0, 'carved figurine', 'carve', 'log|stick|bone:1', 'storyteller', 'We have nothing beautiful to look at or play with.', { kind: 'fun', value: 10, cap: 'cut', desc: 'a toy and charm', words: 'figurine toy statue idol doll art game' });
R(0, 'bone pick', 'bind', 'stick:1, bone:1, cordage:1', 'toolmaker', 'Strange coloured rocks lie inside the hills but we cannot break them out.', { kind: 'tool', caps: { mine: 1 }, desc: 'prises ore from rock', words: 'pick pickaxe mine mattock' });

// ── Neolithic
// `late`: added to the game after others had played on, so it doesn't count towards an age and no saved island slips back into an earlier one.
R(1, 'flint knife', 'bind', 'stick|bone:1, flint:1, cordage|hide:1', 'toolmaker', 'A bare flake is awkward to grip, cuts our fingers and soon snaps.', { kind: 'tool', caps: { cut: 1.5 }, cap: 'cut', late: true, desc: 'a keen flint blade in a handle, quicker and longer lasting than a flake', words: 'knife blade dagger' });
R(1, 'flint axe', 'bind', 'stick:1, flint:1, cordage:1', 'toolmaker', 'Our axes are blunt lumps of stone, and one tree takes half the day.', { kind: 'tool', caps: { chop: 1.5 }, cap: 'cut', late: true, desc: 'a ground flint head that bites deeper than plain stone', words: 'axe hatchet chop adze' });
R(1, 'garden plot', 'plant', 'wild grain:3', 'farmer', 'We walk far for food that grows wherever it pleases.', { kind: 'structure', cap: 'dig', farm: true, per: 5, desc: 'grain grows by the village', words: 'farm garden field crop sow seed' });
R(1, 'clay pot', 'heat', 'clay:2', 'crafter', 'We have nothing rigid to store or boil things in.', { kind: 'container', caps: { hold: 1, boil: 1 }, heat: 1, desc: 'a fired vessel that holds water and can stand on a fire', words: 'pot jar bowl vessel pottery' });
// A way of doing things rather than an object: nothing to make or carry, just a pot and a fire.
R(1, 'boiled water', 'heat', 'water:2', 'healer', 'Drinking straight from the river gives people fevers.', { kind: 'practice', cap: 'boil', heat: 1, qty: 0, desc: 'water made safe to drink', words: 'boil boiled boiling clean safe purified hot water' });
R(1, 'bandages', 'bind', 'cloth|plant fibre|hide:2', 'healer', 'Cuts stay open, turn bad and will not stop bleeding.', { kind: 'bandage', late: true, value: 25, qty: 3, cap: 'cut', desc: 'clean strips that close a wound and keep the dirt out', words: 'bandage bandages dressing gauze plaster sling' });
R(1, 'charcoal', 'heat', 'log:2', 'woodcutter', 'Wood burns too cool and too quickly.', { heat: 1, qty: 3, desc: 'burns hotter than wood, draws metal from ore', words: 'charcoal fuel' });
R(1, 'drum', 'bind', 'log:1, hide:1, cordage:1', 'storyteller', 'We want to dance together but have no beat.', { kind: 'fun', value: 22, desc: 'a rhythm for dancing', words: 'drum music beat' });
R(1, 'bow', 'bind', 'stick|log:1, cordage:1', 'toolmaker', 'Hunters must get dangerously close to their prey.', { kind: 'tool', caps: { hunt: 2 }, cap: 'cut', arms: 2.5, ammo: 'arrows', desc: 'strikes from afar, best with proper arrows', words: 'bow archery' });
R(1, 'fishing net', 'weave', 'cordage:4', 'crafter', 'Spearing fish one by one is slow.', { kind: 'tool', caps: { fish: 2 }, desc: 'catches many fish', words: 'net fishing trap' });
R(1, 'canoe', 'carve', 'log:4', 'builder', 'The richest fishing lies beyond where we can wade.', { kind: 'structure', per: 15, cap: 'chop', bonus: 'fisher', desc: 'reaches deeper water', words: 'canoe boat dugout raft' });
R(1, 'dock', 'build', 'log:4, cordage|stick:2', 'builder', 'Our boat lies up in the village, and we wade out to it every time.', { kind: 'structure', max: 1, late: true, gate: 'canoe|sailing ship|motorboat', dock: true, desc: 'a wooden pier where boats are kept, so nobody has to wade out to them', words: 'dock pier jetty wharf quay mooring harbour harbor' });
R(1, 'hut', 'build', 'log:5, clay:3, plant fibre:3', 'builder', 'Lean-tos leak and families need more room.', { kind: 'structure', home: 6, desc: 'a sturdy home for six', words: 'hut house home cabin' });
R(1, 'kiln', 'build', 'clay:6, stone:4', 'builder', 'Our open fire loses its heat to the wind.', { kind: 'structure', max: 1, heat_out: 2, desc: 'an enclosed chamber with high heat', words: 'kiln oven furnace' });
R(1, 'brick', 'heat', 'clay:2', 'builder', 'Mud walls wash away in the rain.', { heat: 2, qty: 3, desc: 'fireproof building block', words: 'brick block tile' });
R(1, 'loom', 'build', 'log:3, cordage:2', 'crafter', 'Weaving by hand takes far too long.', { kind: 'structure', max: 1, desc: 'holds threads for weaving cloth', words: 'loom weaving frame' });
R(1, 'cloth', 'weave', 'cordage|plant fibre|wool|cotton:3', 'crafter', 'Hides are heavy, stiff and scarce.', { station: 'loom', desc: 'light woven fabric', words: 'cloth fabric textile linen' });
R(1, 'woven clothes', 'bind', 'cloth:2', 'crafter', 'Everyone needs comfortable clothing, more than hunters can supply.', { kind: 'clothing', value: 2, cap: 'sew', desc: 'comfortable clothing', words: 'clothes shirt tunic garment' });
R(1, 'flour', 'grind', 'wild grain:3', 'cook', 'Whole grain is hard on the teeth.', { qty: 2, desc: 'fine powder of grain', words: 'flour meal powder' });
R(1, 'bread', 'heat', 'flour:2', 'cook', 'Flour is dry and we need food that keeps for days.', { kind: 'food', food: 52, heat: 1, qty: 3, desc: 'filling baked food', words: 'bread loaf bake dough flatbread' });
R(1, 'herbal medicine', 'mix', 'herbs:2', 'healer', 'When sickness comes we can only watch.', { kind: 'medicine', value: 45, desc: 'eases sickness', words: 'medicine poultice remedy salve tea' });
R(1, 'preserved food', 'mix', 'meat|fish:2, salt:1', 'cook', 'Food rots before winter ends.', { kind: 'food', makes: 'preserved', food: 42, qty: 2, desc: 'keeps for months', words: 'salted preserve dried cure jerky' });
// Places of work and trade. `works` lists the trades that keep their things there and work faster for it.
R(1, 'work yard', 'build', 'log:3, cordage:2', 'builder', 'Timber, stone and clay lie wherever somebody dropped them.', { kind: 'structure', max: 1, works: ['woodcutter', 'miner', 'builder'], desc: 'where timber, stone and clay are stacked and worked', words: 'yard woodyard stack timber lumber storage' });
R(1, 'workshop', 'build', 'log:4, stone:2', 'builder', 'Our makers work on the ground with their tools scattered about them.', { kind: 'structure', max: 1, works: ['toolmaker', 'crafter', 'thinker'], desc: 'benches for making tools and goods', words: 'workshop bench work shed craft' });
R(1, 'cookhouse', 'build', 'clay:4, stone:3, stick:4', 'builder', 'The cook works in the rain and the smoke blows everywhere.', { kind: 'structure', max: 1, heat_out: 1, works: ['cook'], desc: 'a covered hearth for cooking', words: 'cookhouse kitchen hearth cooking' });
R(1, 'healing hut', 'build', 'log:3, plant fibre:3', 'builder', 'Our healer keeps herbs in a heap on the ground.', { kind: 'structure', max: 1, works: ['healer'], desc: 'where herbs and medicines are kept', words: 'healing hut healer herb house infirmary' });
R(1, 'market', 'build', 'log:4, hide|plant fibre:3', 'builder', 'One home has too much fish and another too many berries.', { kind: 'structure', max: 1, market: true, works: ['trader', 'storyteller'], desc: 'stalls where people leave and swap what they can spare', words: 'market stall trade exchange swap shop' });
R(1, 'bridge', 'build', 'log|plank:3, cordage:2', 'builder', 'The river is cold and strong. It slows us, soaks us and carries off what we hold.', { kind: 'bridge', cap: 'chop', desc: 'a dry way over the river', words: 'bridge footbridge crossing span ford' });
R(1, 'well', 'dig', 'stone:6', 'builder', 'Water is a long walk away.', { kind: 'structure', max: 1, cap: 'dig', well: true, desc: 'fresh water in the village', words: 'well shaft' });
R(1, 'ale', 'mix', 'wild grain:2, water:1', 'cook', 'Feasts feel flat with only river water.', { kind: 'fun', value: 20, desc: 'a festive drink', words: 'ale beer brew drink ferment' });
R(1, 'writing', 'shape', 'clay:1, stick:1', 'thinker', 'Ideas are lost whenever we forget them.', { kind: 'lore', value: 1, desc: 'marks pressed in clay that hold knowledge', words: 'writing tablet marks symbols record' });

R(1, 'lasso', 'bind', 'cordage:2', 'toolmaker', 'Animals bolt when we come near. If only we could catch one alive.', { kind: 'tool', caps: { tame: 1 }, desc: 'a noose for catching animals alive', words: 'lasso noose snare leash lead catch' });
R(1, 'animal pen', 'build', 'log:4, cordage|stick:2', 'builder', 'Every hunt takes us further. What if the animals lived beside us?', { kind: 'structure', per: 10, desc: 'keeps a herd for milk, wool, eggs and meat', words: 'pen fence enclosure corral paddock stable barn' });
R(1, 'cheese', 'heat', 'milk:2, salt:1', 'cook', 'Milk sours before we can drink it all.', { kind: 'food', food: 50, heat: 1, qty: 2, desc: 'milk that keeps', words: 'cheese curd' });

// What each island's own riches are good for.
R(0, 'bamboo rod', 'bind', 'bamboo:1, cordage:1', 'toolmaker', 'The fish see us coming as soon as we wade in.', { kind: 'tool', caps: { fish: 1.5 }, rare: 'bamboo', late: true, desc: 'a long springy rod with a line', words: 'rod pole fishing line angling' });
R(1, 'bamboo pack', 'weave', 'bamboo:3, cordage:1', 'crafter', 'Our arms ache long before the walk is over.', { kind: 'carry', value: 4, rare: 'bamboo', late: true, cap: 'cut', desc: 'a light frame worn on the back that takes a big load', words: 'backpack pack frame basket carry' });
R(1, 'bamboo house', 'build', 'bamboo:8, cordage:2', 'builder', 'Good timber is far away, and heavy to drag home.', { kind: 'structure', home: 7, rare: 'bamboo', late: true, desc: 'a light airy home for seven', words: 'bamboo house home hut stilt' });
R(1, 'jade axe', 'bind', 'jade:1, stick:1, cordage:1', 'toolmaker', 'Our axe heads chip on every knot.', { kind: 'tool', caps: { chop: 1.8 }, rare: 'jade', late: true, desc: 'a ground green stone axe that hardly ever chips', words: 'jade axe adze hatchet chop' });
R(1, 'jade carving', 'grind', 'jade:1, sand:1', 'storyteller', 'The green stone glows when it is wet. It is too lovely to leave rough.', { kind: 'fun', value: 24, rare: 'jade', late: true, desc: 'a smooth green charm to hold and admire', words: 'jade carving pendant charm amulet statue' });
R(1, 'gold jewellery', 'hammer', 'gold nugget:1', 'crafter', 'The yellow stones shine like the sun. Everybody wants to wear one.', { kind: 'fun', value: 28, rare: 'gold', late: true, desc: 'rings and bands that never lose their shine', words: 'gold ring jewellery jewelry necklace bracelet crown' });
R(1, 'cotton quilt', 'weave', 'cotton:4', 'crafter', 'Reeds poke through and rustle all night.', { kind: 'bed', value: 40, station: 'loom', rare: 'cotton', late: true, desc: 'a soft warm padded bed', words: 'quilt mattress blanket bedding pillow' });
R(1, 'padded coat', 'bind', 'cotton:2, cloth|hide:1', 'crafter', 'The worst of winter still gets through our clothes.', { kind: 'clothing', value: 3, cap: 'sew', rare: 'cotton', late: true, desc: 'a thick coat stuffed with cotton', words: 'padded coat jacket quilted winter' });
R(1, 'honey salve', 'mix', 'honey:1, herbs:1', 'healer', 'Herbs alone work slowly, and slide off the skin.', { kind: 'medicine', value: 60, qty: 2, rare: 'hive', late: true, desc: 'a sticky balm that fights sickness', words: 'honey salve balm ointment syrup' });
R(1, 'honey cake', 'heat', 'flour:1, honey:1', 'cook', 'Bread fills us but nobody smiles over it.', { kind: 'food', food: 58, heat: 1, qty: 3, rare: 'hive', late: true, desc: 'a sweet rich cake', words: 'honey cake sweet biscuit pastry' });
R(1, 'mead', 'mix', 'honey:2, water:1', 'cook', 'Honey left in the rain bubbled, and whoever drank it would not stop singing.', { kind: 'fun', value: 26, rare: 'hive', late: true, desc: 'a sweet drink for feasts', words: 'mead honey wine drink ferment' });
R(1, 'spiced stew', 'heat', 'meat|fish:2, spice:1', 'cook', 'Every meal tastes of nothing but smoke.', { kind: 'food', food: 60, heat: 1, cap: 'boil', qty: 3, rare: 'spice', late: true, desc: 'a hot rich pot of food', words: 'spiced stew curry soup broth' });
R(1, 'pearl necklace', 'bind', 'pearl:3, cordage:1', 'crafter', 'These beads are too small to be tools and too pretty to throw back.', { kind: 'fun', value: 30, cap: 'sew', rare: 'oyster', late: true, desc: 'a shining string of pearls', words: 'pearl necklace string beads jewellery' });

// Arms. `gate: 'arms'`: only thought of once there has been trouble. Ammunition waits for something to shoot it. `value` is how good each is; `ammo` is what a weapon uses up.
R(1, 'arrows', 'bind', 'stick:1, sharp flake|flint|bone:1', 'toolmaker', 'A bare stick flies crooked and bounces off a thick hide.', { kind: 'ammo', gate: 'bow', late: true, qty: 5, desc: 'sharp-tipped shafts that fly straight from a bow', words: 'arrow arrows arrowhead quiver bolt' });
R(1, 'wooden shield', 'bind', 'log:1, hide|cordage:1', 'crafter', 'We have only our arms to stop a blow.', { kind: 'shield', gate: 'arms', late: true, value: 1, cap: 'cut', desc: 'turns aside spears and stones', words: 'shield buckler' });
R(1, 'leather armour', 'bind', 'hide:3, cordage:1', 'crafter', 'A single blow leaves our people wounded for days.', { kind: 'armour', gate: 'arms', late: true, value: 1, cap: 'sew', desc: 'thick layered hide that softens blows', words: 'armour armor leather jerkin vest' });

// ── Bronze Age
R(2, 'bridle', 'bind', 'hide:1, cordage:1, bone:1', 'crafter', 'Wild horses outrun everything on the island. What if they ran for us?', { kind: 'tool', caps: { ride: 1 }, desc: 'lets a rider tame and steer a horse', words: 'bridle reins saddle harness ride horse' });
R(2, 'coin', 'hammer', 'copper ingot|bronze ingot|tin ingot|gold nugget:1', 'trader', 'We keep owing other people for goods nobody needs today. We want something everyone will always accept.', { kind: 'money', qty: 12, gate: 'money', desc: 'a small stamped token that stands for value', words: 'coin money currency token' });
R(2, 'copper ingot', 'heat', 'copper ore:2, charcoal:1', 'toolmaker', 'Stone tools shatter. Something in the green rock glitters.', { heat: 2, desc: 'soft red metal, carries heat well', words: 'copper metal smelt' });
R(2, 'tin ingot', 'heat', 'tin ore:2, charcoal:1', 'toolmaker', 'The heavy dark rock may hide a metal too.', { heat: 2, desc: 'soft pale metal, melts easily', words: 'tin metal smelt' });
R(2, 'bronze ingot', 'heat', 'copper ingot:2, tin ingot:1', 'toolmaker', 'Copper alone bends too easily to be a good tool.', { heat: 2, qty: 3, desc: 'hard durable alloy', words: 'bronze alloy' });
R(2, 'bronze pick', 'hammer', 'bronze ingot:1, stick:1', 'toolmaker', 'Some rock is too hard for bone picks.', { kind: 'tool', caps: { mine: 2 }, desc: 'breaks the hardest rock', words: 'pick pickaxe mine' });
R(2, 'bronze axe', 'hammer', 'bronze ingot:1, stick:1', 'toolmaker', 'Stone axes blunt after a few trees.', { kind: 'tool', caps: { chop: 2 }, desc: 'fells trees quickly', words: 'axe hatchet chop' });
R(2, 'bronze knife', 'hammer', 'bronze ingot:1', 'toolmaker', 'Stone blades chip and snap, and only scratch tough bark.', { kind: 'tool', caps: { cut: 2 }, desc: 'a lasting blade, able to tap trees for sap', words: 'knife blade' });
R(2, 'wheel', 'carve', 'log:2', 'builder', 'Heavy loads must be dragged over the ground.', { cap: 'chop', qty: 2, desc: 'a round disc that rolls', words: 'wheel roll disc' });
R(2, 'cart', 'build', 'wheel:2, log:2', 'builder', 'Horses are strong and we carry everything ourselves.', { kind: 'structure', max: 1, carry: 1, desc: 'horses haul heavy loads', words: 'cart wagon barrow' });
R(2, 'plough', 'build', 'log:2, bronze ingot:1', 'farmer', 'Turning soil by hand limits our fields.', { kind: 'structure', max: 1, bonus: 'farmer', desc: 'richer harvests', words: 'plough plow till' });
R(2, 'bellows', 'bind', 'hide:2, log|stick:1', 'crafter', 'Fires glow brighter in the wind, but wind does not obey us.', { desc: 'pumps air to make fires far hotter', words: 'bellows air pump blow' });
R(2, 'quicklime', 'heat', 'limestone:2', 'builder', 'Pale rock changes when baked. What is it good for?', { heat: 2, qty: 2, desc: 'caustic powder that sets like rock when wet with sand', words: 'lime quicklime powder' });
R(2, 'mortar', 'mix', 'quicklime:1, sand:1, water:1', 'builder', 'Stacked stones shift and topple.', { qty: 3, desc: 'paste that sets hard as stone', words: 'mortar cement concrete plaster' });
R(2, 'stone house', 'build', 'brick|stone:8, mortar:2, log:2', 'builder', 'Families have outgrown wooden huts.', { kind: 'structure', home: 9, desc: 'a warm lasting home for nine', words: 'house home brick building' });

R(2, 'bronze sword', 'hammer', 'bronze ingot:2, stick|hide:1', 'toolmaker', 'Spears snap, and then we have nothing in our hands.', { kind: 'weapon', gate: 'arms', late: true, arms: 3, value: 3, desc: 'a long blade made only for fighting', words: 'sword blade' });
R(2, 'bronze shield', 'hammer', 'bronze ingot:2, hide:1', 'toolmaker', 'Wooden shields split at the second blow.', { kind: 'shield', gate: 'arms', late: true, value: 2, desc: 'a round metal shield', words: 'shield buckler' });
R(2, 'bronze armour', 'hammer', 'bronze ingot:3, hide:1', 'toolmaker', 'A metal blade goes straight through leather.', { kind: 'armour', gate: 'arms', late: true, value: 2, desc: 'a breastplate and helmet of bronze', words: 'armour armor breastplate helmet bronze' });

// ── Iron Age
R(3, 'bloomery', 'build', 'clay|brick:6, stone:4, bellows:1', 'builder', 'Red rock will not melt in our kiln.', { kind: 'structure', max: 1, heat_out: 3, desc: 'a blown furnace with fierce heat', words: 'furnace bloomery smelter forge kiln' });
R(3, 'iron bar', 'heat', 'iron ore:2, charcoal|coal:2', 'toolmaker', 'Bronze needs tin, and tin is scarce.', { heat: 3, qty: 2, desc: 'strong common metal, tugged by lodestone', words: 'iron bar ingot smelt' });
R(3, 'forge', 'build', 'iron bar:2, stone:3, log:1', 'builder', 'We have no firm place to hammer hot metal.', { kind: 'structure', max: 1, desc: 'anvil and hearth for metalwork', words: 'forge anvil smithy' });
R(3, 'iron pick', 'hammer', 'iron bar:1, stick:1', 'toolmaker', 'Miners cannot keep up with our hunger for ore.', { kind: 'tool', caps: { mine: 3 }, station: 'forge', desc: 'mines swiftly', words: 'pick pickaxe mine' });
R(3, 'iron axe', 'hammer', 'iron bar:1, stick:1', 'toolmaker', 'Our builders wait on timber.', { kind: 'tool', caps: { chop: 3 }, station: 'forge', desc: 'fells trees swiftly', words: 'axe hatchet chop' });
R(3, 'iron saw', 'hammer', 'iron bar:1, stick|log:1', 'toolmaker', 'Logs are round and rough and never fit together.', { kind: 'tool', caps: { saw: 1 }, station: 'forge', desc: 'cuts logs into boards', words: 'saw teeth' });
R(3, 'plank', 'carve', 'log:1', 'woodcutter', 'We need flat even boards.', { cap: 'saw', qty: 3, desc: 'flat strong board', words: 'plank board lumber timber' });
R(3, 'gears', 'hammer', 'iron bar|bronze ingot:1', 'toolmaker', 'We cannot pass motion from one part to another.', { station: 'forge', qty: 2, desc: 'toothed wheels that pass on motion', words: 'gear cog toothed wheel' });
R(3, 'glass', 'heat', 'sand:2, quicklime|salt:1', 'crafter', 'We cannot let light in without the wind.', { heat: 3, qty: 2, desc: 'clear, hard, airtight, bends light', words: 'glass window' });
R(3, 'soap', 'mix', 'charcoal|quicklime:1, meat|fish|coconut:1', 'healer', 'Sickness spreads through dirty hands.', { kind: 'medicine', value: 30, hygiene: true, qty: 2, desc: 'washes sickness away', words: 'soap clean wash' });

R(3, 'iron sword', 'hammer', 'iron bar:2, stick|hide:1', 'toolmaker', 'Bronze blades bend when they meet.', { kind: 'weapon', gate: 'arms', late: true, arms: 4, value: 4, station: 'forge', desc: 'a strong blade that keeps its edge', words: 'sword blade longsword' });
R(3, 'iron shield', 'hammer', 'iron bar:2, plank|log:1', 'toolmaker', 'Bronze is too scarce to give everybody a shield.', { kind: 'shield', gate: 'arms', late: true, value: 3, station: 'forge', desc: 'a tall shield faced with iron', words: 'shield' });
R(3, 'plate armour', 'hammer', 'iron bar:4, hide:1', 'toolmaker', 'An iron sword finds every gap in a breastplate.', { kind: 'armour', gate: 'arms', late: true, value: 3, station: 'forge', desc: 'fitted iron plates from head to foot', words: 'plate armour armor knight mail' });

// ── Age of Learning
R(4, 'paper', 'mix', 'plant fibre:2, water:1', 'crafter', 'Clay tablets are heavy and break.', { qty: 3, desc: 'thin light sheets', words: 'paper sheet papyrus pulp' });
R(4, 'ink', 'mix', 'charcoal:1, water|latex:1', 'crafter', 'Scratches fade. We need marks that last.', { qty: 2, desc: 'black liquid that stains', words: 'ink dye pigment' });
R(4, 'book', 'bind', 'paper:3, ink:1', 'thinker', 'Loose pages scatter and lessons are lost.', { kind: 'lore', value: 2, desc: 'gathers knowledge', words: 'book codex manuscript' });
R(4, 'printing press', 'build', 'plank:3, gears|iron bar:2, ink:1', 'builder', 'Copying each book by hand takes a season.', { kind: 'structure', max: 1, lore: 2, desc: 'spreads ideas quickly', words: 'printing press print' });
R(4, 'school', 'build', 'plank|brick:6, book:1', 'builder', 'Children learn only what their parents know.', { kind: 'structure', max: 1, lore: 1, school: true, desc: 'children learn faster', words: 'school academy library learning' });
R(4, 'lens', 'grind', 'glass:1, sand:1', 'crafter', 'Elders can no longer see fine work.', { desc: 'curved glass that magnifies', words: 'lens magnify optic' });
R(4, 'telescope', 'assemble', 'lens:2, bronze ingot|copper ingot|paper|iron bar|plank:1', 'thinker', 'What are the lights in the night sky?', { kind: 'lore', value: 2, desc: 'brings far things near', words: 'telescope spyglass stars' });
R(4, 'compass', 'assemble', 'lodestone:1, glass|clay pot|bronze ingot|iron bar|water:1', 'thinker', 'In fog our boats lose the island.', { kind: 'lore', value: 1, desc: 'always finds north', words: 'compass north navigation' });
R(4, 'mill', 'build', 'wheel:1, plank:4, stone:4', 'builder', 'Grinding and hammering exhaust us while the river runs for free.', { kind: 'structure', max: 1, work: 0.25, desc: 'the river does heavy work', words: 'mill waterwheel windmill' });
R(4, 'clock', 'assemble', 'gears:3, iron bar|bronze ingot|plank:1', 'thinker', 'Nobody agrees when to meet.', { kind: 'structure', max: 1, work: 0.1, desc: 'measures the day', words: 'clock time' });
R(4, 'sailing ship', 'build', 'plank:8, cloth:3, cordage:3', 'builder', 'We wonder what lies past the horizon.', { kind: 'structure', per: 15, bonus: 'fisher', desc: 'crosses open sea', words: 'ship sail boat' });

// ── Industrial Age
R(5, 'gunpowder', 'mix', 'sulphur:1, saltpetre:1, charcoal|coal:1', 'thinker', 'Yellow crystal and white crust both do odd things to embers.', { qty: 2, desc: 'burns in a violent flash', words: 'gunpowder black powder explosive' });
R(5, 'fireworks', 'bind', 'gunpowder:1, paper:1', 'storyteller', 'We want a celebration nobody will ever forget.', { kind: 'fun', value: 40, desc: 'flowers of light', words: 'firework rocket celebration' });
R(5, 'rubber', 'heat', 'latex:2, sulphur:1', 'crafter', 'Joints leak and nothing we have both seals and stretches.', { heat: 1, qty: 2, desc: 'stretchy, airtight, blocks lightning', words: 'rubber seal gasket vulcanise' });
R(5, 'blast furnace', 'build', 'brick:8, mortar:2, bellows:2', 'builder', 'Iron still cracks. A greater heat might purify it.', { kind: 'structure', max: 1, heat_out: 4, desc: 'the greatest heat on the island', words: 'blast furnace' });
R(5, 'steel', 'heat', 'iron bar:2, coal|charcoal:1', 'toolmaker', 'Iron is too brittle to hold great pressure.', { heat: 4, qty: 2, desc: 'the strongest metal, holds pressure', words: 'steel' });
R(5, 'steam engine', 'assemble', 'steel:4, gears:2, rubber:1', 'thinker', 'Boiling pots rattle their lids. Could that push do work?', { kind: 'structure', max: 1, work: 0.4, desc: 'turns fire into motion', words: 'steam engine boiler piston' });

R(5, 'bullets', 'assemble', 'tin ingot|copper ingot:1, gunpowder:1', 'toolmaker', 'A flash of powder could throw something small very hard.', { kind: 'ammo', gate: 'musket|rifle', late: true, qty: 6, desc: 'metal shot packed with powder', words: 'bullet bullets cartridge shot ball' });
R(5, 'musket', 'assemble', 'iron bar|steel:2, plank|log:1, gunpowder:1', 'toolmaker', 'Armour stops our swords and arrows alike.', { kind: 'weapon', gate: 'arms', late: true, arms: 6, value: 6, ammo: 'bullets', station: 'forge', desc: 'a long gun, loud and slow to load, that uses bullets', words: 'musket gun firearm' });

// ── Electrical Age
R(6, 'petrol', 'heat', 'crude oil:2', 'miner', 'The black seep burns too wildly to be useful as it is.', { heat: 2, qty: 3, desc: 'light fuel that explodes in a spark', words: 'petrol fuel gasoline kerosene' });
R(6, 'combustion engine', 'assemble', 'steel:3, gears:2, copper wire:1', 'thinker', 'Steam engines are far too heavy to move themselves.', { station: 'steam engine', desc: 'a light engine driven by small explosions', words: 'combustion engine motor' });
R(6, 'motor car', 'assemble', 'combustion engine:1, wheel:4, steel:2, rubber:2, petrol:1', 'builder', 'Horses tire. Could a cart pull itself?', { kind: 'structure', per: 8, desc: 'a cart that drives itself', words: 'car automobile vehicle truck' });
R(6, 'motorboat', 'assemble', 'combustion engine:1, steel:3, rubber:1, petrol:1', 'builder', 'With no wind our ship just sits there. Could an engine push a boat?', { kind: 'structure', max: 1, bonus: 'fisher', desc: 'a fast boat with an engine, wind or no wind', words: 'motorboat speedboat powerboat outboard' });
R(6, 'copper wire', 'hammer', 'copper ingot:1', 'toolmaker', 'Sparks travel through metal. Could we lead them somewhere?', { station: 'forge', qty: 4, desc: 'thin metal thread that carries sparks', words: 'wire copper thread cable' });
R(6, 'battery', 'assemble', 'copper ingot|copper wire:1, iron bar|tin ingot:1, salt:1', 'thinker', 'Two metals in brine make the tongue tingle.', { desc: 'stores a steady stream of sparks', words: 'battery pile cell voltaic' });
R(6, 'dynamo', 'assemble', 'lodestone:2, copper wire:3', 'thinker', 'A moving lodestone makes a nearby wire twitch.', { desc: 'turns motion into electricity', words: 'dynamo generator magnet coil' });
R(6, 'light bulb', 'assemble', 'glass:1, copper wire:1, charcoal:1', 'thinker', 'Fires smoke, and darkness steals half our day.', { desc: 'a glowing filament sealed in glass', words: 'light bulb lamp filament' });
R(6, 'power station', 'build', 'dynamo:1, copper wire:4, brick|steel:4', 'builder', 'We have engines and dynamos but nothing joining them.', { kind: 'structure', max: 1, station: 'steam engine', work: 0.5, desc: 'electricity for the village', words: 'power station plant electricity' });
R(6, 'electric lights', 'assemble', 'light bulb:3, copper wire:3', 'builder', 'The village goes dark at sunset.', { kind: 'structure', max: 1, station: 'power station', cheer: 0.3, desc: 'the village glows at night', words: 'electric street lights lighting grid' });
R(6, 'telegraph', 'assemble', 'battery:1, copper wire:3, iron bar:1', 'thinker', 'News travels only as fast as we can run.', { kind: 'structure', max: 1, lore: 2, desc: 'sends clicks along a wire', words: 'telegraph signal message' });
R(6, 'penicillin', 'mix', 'bread:1, glass:1, water:1', 'healer', 'Some fevers defeat every herb, yet mouldy bread keeps wounds clean.', { kind: 'medicine', value: 100, desc: 'cures deadly fevers', words: 'penicillin antibiotic mould culture' });
R(6, 'rifle', 'assemble', 'steel:2, plank:1, gears:1', 'toolmaker', 'Muskets miss more often than they hit.', { kind: 'weapon', gate: 'arms', late: true, arms: 8, value: 8, ammo: 'bullets', station: 'forge', desc: 'an accurate gun that uses bullets', words: 'rifle gun firearm' });
R(6, 'modern armour', 'assemble', 'steel:2, cloth:2, rubber:1', 'crafter', 'Plate armour is slow and heavy, and bullets go through it.', { kind: 'armour', gate: 'arms', late: true, value: 5, desc: 'a light vest and helmet that can stop a bullet', words: 'armour armor vest helmet modern bulletproof' });
R(6, 'radio', 'assemble', 'battery:1, copper wire:3, light bulb|glass:1, lodestone:1', 'thinker', 'Is anybody else out there beyond the sea?', { kind: 'lore', value: 3, station: 'telegraph', desc: 'voices through the empty air', words: 'radio wireless transmitter receiver' });
