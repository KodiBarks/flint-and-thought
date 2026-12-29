// Before an island discovers fire, nobody there knows of it. They have no word for it, only for what they lack.
export const unlit = sim => !sim.knows('campfire');

export const RULE = `Nobody here has ever seen or heard of fire. They have no word for it, nor for flames, smoke, burning, cooking, roasting or boiling, and never mention any of them. They only know what they lack, and say so plainly: "a way of keeping warm", "a light for the dark", "food that doesn't make us ill".`;

const THE = '(?:(?:an?|the|our|this|that|some|your|my|their) )?(?:(?:warm|big|good|small|hot|great|roaring|new|real|proper|bright|cosy|cozy|little) )?', FIRE = '(?:(?:camp|bon)?fires?(?: ?(?:place|pit|side)s?)?|hearths?|flames?|blazes?|embers?(?! isle))';
const re = s => new RegExp(`\\b${s}\\b`, 'gi');
const PLAIN = [
  [re('fire ?wood'), 'wood'], [re('fire ?light'), 'light in the dark'], [re('fire ?fl(?:y|ies)'), 'glowing flies'],
  [re(`(?:by|around|round|near|beside|next to) ${THE}${FIRE}`), 'somewhere warm'],
  [re(`(no|any) ${FIRE}`), '$1 way of keeping warm'],
  [re(`${THE}${FIRE}`), 'a way of keeping warm'],
  [re(`${THE}torch(?:es)?`), 'a light for the dark'],
  [re('(?:an? |the )?kilns?'), 'a way to harden clay'], [re('fired(?= (?:clay|pots?))'), 'hardened'],
  [re('charcoal'), 'black dust'], [re('kindling'), 'dry sticks'],
  [re('(?:the|a|our) cook(?= |[.,!?]|$)'), 'the food maker'], [re('baker(?:y|s)?'), 'food maker'],
  [re('(?:cooked|roasted|grilled|baked|boiled)(?= (?:the|an?|some|our|my|it|this|that|them|us|for)\\b)'), 'prepared'],
  [re('(?:cooked|roast(?:ed)?(?= (?:meat|fish|bird|food))|roasted|grilled|baked|boiled|smoked)'), 'safer'],
  [re('(?:uncooked|unboiled)'), 'raw'],
  [re('(?:cooking|roasting|grilling|baking|boiling)(?= (?:the|an?|some|our|my|it|this|that|them|meat|fish|food|eggs?|water)\\b)'), 'preparing'],
  [re('(?:cooking|roasting|grilling|baking|boiling)'), 'preparing food'],
  [re('(?:cook|roast|grill|bake|boil)s?(?= (?:the|an?|some|our|my|it|this|that|them|meat|fish|food|eggs?|water)\\b)'), 'prepare'],
  [re('(?:cook|roast|grill|bake|boil)s?'), 'prepare food'],
  [re('burn(?:ed|t)'), 'scorched'], [re('burning'), 'scorching'], [re('burns'), 'scorches'], [re('burn'), 'scorch'],
  [re('(?:flaming|blazing|ablaze)'), 'glowing'], [re('smok(?:y|ey)'), 'hazy'], [re('smok(?:e|ing)'), 'haze'],
];
const swap = (text, list) => list.reduce((t, [from, to]) => t.replace(from, (m, a) => {
  const out = to.replace('$1', typeof a === 'string' ? a : '');
  return /^\p{Lu}/u.test(m) ? out[0].toUpperCase() + out.slice(1) : out;
}), String(text ?? ''));

// What somebody says, thinks or remembers, in the words they have.
export const spoken = (sim, text) => unlit(sim) ? swap(text, PLAIN) : text;
// What the AI is told about them. "Cook" stays, being the name of a trade it may have to choose.
const TOLD = PLAIN.filter(([r]) => !r.test('cook') && !r.test('the cook'));
for (const [r] of PLAIN) r.lastIndex = 0;
export const told = (sim, text) => unlit(sim) ? swap(text, TOLD) : text;

// Saves from before this: things already said and remembered.
export function forgetFire(sim) {
  if (!unlit(sim)) return;
  for (const v of sim.villagers) {
    for (const k of ['thought', 'goal']) if (v[k]) v[k] = spoken(sim, v[k]);
    if (v.say?.text) v.say.text = spoken(sim, v.say.text);
    for (const m of v.memories || []) m.text = spoken(sim, m.text);
  }
  for (const n of sim.log || []) if (n.type === 'talk') n.text = spoken(sim, n.text);
}
