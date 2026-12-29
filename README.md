# Flint and Thought

Two living islands of villagers who begin with sticks and stones and invent their way forward. Each has needs, skills, a trade, relationships, memories and a family. AI models, from a cloud service you choose or on your own computer, supply their thoughts, conversations and inventions.

## Start

Needs Node.js 20.12 or newer. There is nothing to install.

```bash
npm start
```

Open http://localhost:4600.

## Give the villagers AI minds

1. Click the AI button at the top of the page.
2. Switch on Cloud API and choose a provider: NVIDIA, OpenAI, Claude, Gemini, OpenRouter, Groq, Mistral, DeepSeek, xAI, Together AI, Cerebras, Fireworks AI, or another service by its address. The page links to where each one gives out keys.
3. Paste the key, pick a model and save. It takes effect straight away.

To use a model on your own computer instead, switch on Local and pick one. Switching both on shares the work, and switching both off pauses the islands.

These choices, including any key you paste, are saved as plain text in `data/ai-settings.json`, which only your user account can read and git ignores. They win over the AI settings in `.env`; delete the file to go back to `.env`. The page is never sent a saved key.

The AI chooses every villager's actions, so the islands stay paused until a key or a local model is added.

### Another provider, or a model on your own computer

Besides the providers listed, any OpenAI-compatible service works: choose "Another service" under Cloud API and give its address, or change the address under Local. Or in `.env`, set `AI_BASE_URL` and `AI_MODEL`, plus `AI_API_KEY` if it needs one, then restart. For example, with Ollama use `AI_BASE_URL=http://localhost:11434/v1`. Local models need no key and have no call limit, so your computer's speed sets the pace. Each key is only ever sent to the service it belongs to.

The game makes many calls, so a small, quick model suits it best, and paid services charge for each one. A bigger model can be set just for inventing.

Under Local, the game looks at your memory, processor and graphics card and suggests models that should run well. If Ollama isn't installed, it can download it from ollama.com, check it is signed by Ollama, install it, get the model and switch Local on (Mac with macOS 14 or newer, and Windows; on Linux, install Ollama yourself first). Nothing is downloaded until you press the button, which shows the size. If the game had to start Ollama, it stops it again when it closes.

### Both at once

Switch on both Local and Cloud API, or set `LOCAL_AI_MODEL` in `.env` (for example `qwen3.5:4b` in Ollama) to share the work. The local model plans villagers' days, while the cloud model invents, judges ideas, voices conversations and plans when it has room. If either stops, the other carries on.

## How the AI plays

On the island you are viewing, each villager gets their own call, which plans their next several actions. Every other island runs in the background: one call a day plans for everybody there, people repeat that plan if they finish it early, and their chats aren't voiced. Switch islands and the roles swap. Drinking, eating and sleeping need no thought, so local logic handles them between planned actions, and people get tomorrow's plan while they sleep. The night lasts until everybody has one, so mornings start without a wait. Conversations are voiced up to four at a time. Time on both islands stops whenever somebody has no decision to act on, when the AI provider throttles requests, or when it can't be reached. The engine supplies only the physics: needs, travel, yields, chance and what recipes really work.

## How inventing works

1. The village's job board works backwards from what people need to the materials that would provide it.
2. When something can't be made, a villager ponders the problem using only materials the village can already reach.
3. The AI proposes an experiment: ingredients and a way of working them. Others gather the materials, then it is tried.
4. The engine compares it with 100 hidden real-world recipes in `src/items.js`. Villagers never see these. A near miss gives a clue for next time.
5. A genuinely original idea goes to a second AI call that judges whether it would work. Successes become "Island originals". One that amounts to a real thing (a "water purifier" is boiled water, a "grinding stone" is a way to make flour) counts as that thing, and any other must meet a need: food, fun, sleep, warmth, health, carrying, holding water, comfort at home or work. Another way to do a job the village can already do has to be at least a quarter better. If an idea is no good for what it was meant for, the judge says what else it could be: a coconut fish trap catches nothing, but it makes a cup, and the village learns that instead. All this is weighed up when the idea comes, so nobody gathers materials for something that does nothing new: they drop it and turn to another problem. Their power is capped so they can't skip ahead. Every item and discovery lists what goes in, what comes out and which stats it changes.

## The islands

A game starts with two islands and can have up to six. Pick how many in New game, or press Add island at the top at any time. Each has things found nowhere else, so everybody has a reason to trade:

| Island | Only found there | |
| --- | --- | --- |
| Ember Isle | copper, saltpetre, latex | |
| Tide Isle | tin, sulphur, lodestone, oil | |
| Broad Isle | bamboo, jade | Much more land, with everything a long way apart |
| Raven Isle | gold | Half as many people again, very little of most things, and no limestone, iron or coal |
| Bloom Isle | cotton, honey | |
| Pearl Isle | pearls, spice | |

Every pair of islands has its own history: first contact, words, goodwill, debts and wars. Boats go to whoever has most of what is needed. People may move away for love, for work nobody there can do, because they are hungry, or because their village is full. Every island has a flag, which flies at the dock, on its boats and beside the village pile, and shows where somebody was born.

Bronze needs copper and tin, so somebody must build a canoe and find the other people. Until then, flint knives and axes are the best blades there are. With the first boat, people also see that it needs a dock, and somebody is asked to build one on the shore. Boats are kept there, and a pet whose person is at sea waits beside it. A sailing ship is quicker than a canoe and carries more, and a motorboat is quicker still but burns petrol on every trip. Latex can only be tapped with a bronze knife.

- **Language.** Each island speaks its own. Early deals get misunderstood and ideas are hard to explain. Every voyage agrees a word or two, until the islands settle on a common tongue.
- **Money.** Trade begins as barter. When uneven swaps leave enough debts, people start looking for something better, and coins can be invented. If barter stays fair, money never appears.
- **Ideas** spread across the sea as understanding grows.

## Distance, wear and repair

Walking takes energy, more so uphill and most of all with a heavy load, which also slows people down. After a long haul they are footsore. A cart takes half the weight off, a horse carries rider and load for a quarter of the effort, and a car for a tenth.

Buildings weather a little every night, faster in winter, and tools wear with use. Both are mended with what they were made of. Point at a building to see its condition and what repairs would take. One that nobody mends falls down in the end, and half of its materials can be saved. Campfires and garden plots are exempt.

The Resources page lists everything the island holds, how much is left, whether it grows back, and how much the village has in store.

## Weather and warmth

The temperature follows the seasons, from about 26°C on a summer afternoon to well below freezing on a winter night, and each day varies a little. The map changes too: blossom in spring, orange and gold trees in autumn, snow in winter. Everyone has a warmth level. Working, being indoors, standing by a fire, warm clothes and a proper bed all raise it. Cold people go to warm up by themselves, and those who can't lose health and fall ill more easily. A campfire warms everyone within six tiles, and people without a home sleep on the ground around it. While anyone has no roof, building one comes before everything but the fire and serious hunger: up to three go up at once, and the next grown-up free takes one on without waiting for the AI.

Whoever takes on something to build, make or try out keeps its materials for that job, fetches whatever is missing, makes any tool or part it needs, and then finishes it, carrying on after meals and sleep. Nobody else can use what's set aside, except for the fire. If they fall ill or don't get to it for most of a day, it's free for others again.

Fires need wood. A campfire burns day and night, built from sticks or logs. One stick keeps it going for three hours and a log for twelve, and it holds a day's worth. A fire about to go out, or no fire at all, is always critical: the next person free sees to it at once, without waiting for the AI, and the last few sticks are never used for anything else. Until an island discovers fire, its people have no word for it: they speak of "a way of keeping warm" instead, and anything else on its pages that mentions fire, cooking or burning reads "??????". If nobody brings more, it goes out: no warmth, no cooked food and no boiled water until it's lit again. Rubbing sticks takes two hours. Flint and lumps of iron lie on the ground, and struck together they do it in twenty minutes. Cookhouses, kilns, furnaces and home hearths are only lit when used, for one stick or log each time.

## Animals and transport

Water is labelled too: the sea is salt water, rivers and springs are unboiled and can cause water fever, and a village that knows how to boil it, with a fire and a clay pot, drinks boiled water.

Raw fish and meat fill people a little but can cause food poisoning; raw eggs and milk carry a smaller risk. Cooked and preserved food is always safe, and cooks take whatever there is most to gain from, eggs included. Food is kept as raw, cooked, preserved or rotten. Raw fish and meat last about two days, cooked food about five and preserved food far longer, and cold weather slows the rot. Eating the same thing at four meals running makes people unhappy, and they look for something different. Only the starving eat rotten food, and it often makes them ill; the rest is used as bait, which brings home more fish and game, or burned on a fire. Anything left slowly breaks down and feeds the garden plots. A sharp flake is enough to hunt with, but a spear is quicker and brings home more. With a fire and a clay pot a village can discover boiling water, which ends water fever. Once somebody falls ill from raw food the village avoids raw flesh unless starving, and its inventors look for a way to make it safe.

Point at any resource or animal on the map to see what it is, its known uses and how much is left. Trees, plants, fish and herds grow back, but anything mined is gone for good. When every deposit of something is empty, only stores and trade are left.

When a better kind of home is discovered, families hear about it and can choose to upgrade the one they live in. The choice is theirs: an adult of the house decides, fetches the materials and does the work. The home keeps its people, beds, chimney and stores, and the old materials go back to the village. Nobody starts while food is short or somebody has no roof, and only a few homes are done at a time. Point at a home to see what it could become.

Everyone also has a comfort level. Sleeping in the open, being cold or soaked and sharing with strangers lower it. A home raises it, more so in better houses, and so do proper beds. Like a chimney, beds are fitted to a home, for everyone who lives there, and are swapped for better ones as those are made. Uncomfortable people work slower and have less fun, and an uncomfortable village sees to roofs and beds sooner.

Every household claims its own home: a couple or single adult, with their children. People dislike sharing with strangers or rivals, so they move when somewhere better comes free and builders put up more homes. Buildings nobody needs, such as empty homes beyond two spares, are taken down and their materials carried back into store. People inside a building are out of sight, and a tag above it counts them. Point at a home to see its places, who lives there and who is in.

The first villagers have only first names. A couple takes the surname the man was born with, or one made from his trade when they marry (a fisher's family become the Fishers), and children inherit it. No two unrelated families share a surname: a second fishing family might be the Anglers or the Shores. A first name is only reused when the full name differs. Every couple has a number of children in mind, mostly two to four, and rests about two years between them. When room is short, couples without any go first. A village that is nearly empty or shrinking has more. Children learn beside their parents and lean towards their trades, though a trade nobody does always comes first.

The Discoveries page keeps track of the problems people run into. Point at one to see what they have tried so far and, once it is solved, who made the discovery and the recipe they used. Each failed idea says which problem it was meant to solve.

With a fire, and a cookhouse, grill or oven to go with it, a village starts cooking its raw food without having to invent that separately.

A family can cook inside its own home only once a chimney, smoke pipe or something like it has been fitted. Until then they cook at the nearest fire and bring the meal home.

Every pair shares a bond, and each of the two has their own view of it, so one can care more than the other. The Bonds tab shows them all in a grid: a row for what each person thinks, a column for what others think of them.

Everything is kept somewhere. Food goes into the finder's own larder until it holds about two days' worth, and the rest goes to the market. Tools and materials stay with the trade that uses them, at its place of work or, before one is built, at that person's home. Villages can invent a work yard, workshop, cookhouse, healing hut and market. People walk to fetch what a job needs and are limited in what they can carry (a grown adult 8, heavy things count double, baskets, horses and carts add more). Builders lay roads along the routes people walk most, which doubles the pace, and unused roads grow over. Families cook at home, and swap spare food at the market. Neighbours share with anyone going hungry.

Whatever is affecting a villager, such as being wet, cold, too warm, ill or tired of the same food, is listed on their page with what it does and where it came from. People planning their day know about it too. Discovering something leaves a villager inspired, which lifts their mood for a day, and coming close to a discovery does the same more weakly for half a day. While it lasts they also think faster and better, and go looking for another problem to solve without being asked. Warm clothes are uncomfortable in the heat, so people take them home in summer and put them back on when it cools.

Rivers can be waded, and so can the shallow sea, but it is slow, tiring and cold, and a river's current sometimes knocks people over and carries off part of what they hold. People go round when that isn't much further. Hills and mountains are slow to climb without a road. New roads branch off existing ones, and roads that end near each other get joined up. A road goes round a field, widens into a yard around a building in its way, runs right up to a bridge, and fills in any square it closes. Where two routes run side by side, the spare road is taken up. Once somebody works out how to build a bridge, builders put one where people cross most.

Deposits that never grow back, such as stone, flint and ore, disappear from the map once they are used up.

The Influence tab lets you step in yourself: set anyone's needs, health and skills, give items to the stores, unlock a recipe, add a villager, or say something in your own words to one person or to everybody. They hear it as a voice from the sky, drop what they had planned and do their best to act on it. When an experiment nearly works, whoever tried it follows up the hint next, and their next idea has to do what it says.

People don't always get along. Somebody with an empty larder or a grasping nature may steal, and rivals may come to blows, though nobody dies in a village fight. If they are seen, the leader decides what becomes of them: forgiveness, making amends, two days of work, a day of being shunned, or for repeat offenders being sent to another island. With no leader nothing is done, and grudges grow.

Once there has been trouble, a village of ten or more grown-ups can spare guards and soldiers. A guard on watch puts thieves off, often catches them in the act and pulls fights apart. Soldiers train, and are the first to go on a raid. Both wear the best the village can make: leather, bronze, plate and at last modern armour, wooden, bronze and iron shields, and spears, bows, swords, muskets and rifles. Bows need arrows and guns need bullets. Good arms win battles, and shields and armour mean fewer wounds and deaths. Healers bind cuts, bruises and battle wounds with bandages, so they do less harm and heal sooner, and keep medicine for the ill.

A villager's profile marks what they are doing now and each planned task as **AI** or **Logic**. **AI** means it needs an AI call when they do it: talking to somebody, pondering an invention, trying an idea nobody can be sure of, or meeting people overseas. **Logic** means simple rules handle it, with no call. The list itself is planned beforehand, in one call for the whole list.

Everyone has slots for what they equip: something in hand, a weapon, a shield, armour, clothes, a basket, a water carrier and something for fun. They fill these themselves with the best the stores hold and take up the tool each job needs, and the map shows what they really have. Tools wear out with use. If there is trouble, people who aren't fighters may arm themselves too. Press Change beside a slot in somebody's profile to choose for them. They keep to your choice until it wears out or you let them decide again.

At first neither island knows about the other. Once one of them keeps a fire, somebody near the shore of the other sooner or later spots its smoke by day or its glow by night. That makes them want a boat, and gives sailors something to steer by.

People can move between the islands for love or for work nobody over there can do. Everyone carries the flag of the island they were born on, and settlers take a surname that says so, such as Embersmith or Tideweaver, until they go home. Misunderstandings, unpaid debts and hunger make the islands angry with each other. A leader may then declare war, which stops trade and brings raids, until somebody offers peace or both sides are worn out. The Sea tab shows how things stand.

The Movement cost button colours the map by how hard each spot is to cross. Temperature colours every square by how warm it is there, with the degrees shown once you zoom in, and Paths draws where everybody who is walking is going and the way they'll take. Villagers stop collecting what they have plenty of, keep only a small sample of anything they have no use for, and turn unused piles into puzzles for the thinkers. Point at any item in a list to see what it is and what the villagers have found it's good for. Once there are seven adults who have had three days to get to know each other, the villagers choose a leader, whoever they like and trust most, and vote again each year. The leader keeps their old trade, goes round cheering people up and settling quarrels, and each night decides what the village should put first, which thinkers and workers then lean towards. A leader can also make laws, such as nobody eating raw meat or the ill resting until they are well, and end them again; one or two can be in the leader's own words, which villagers keep in mind as they plan. The Discoveries tab lists problems the villagers have run into, how pressing each one is (Critical, High, Normal or Low, from the harm it can do and how many it affects, with those too advanced to solve yet kept at the bottom), who is working on it, and what solved the earlier ones. The Stats tab has averages for the whole village. Click any name, on the map or in the panel, to open that person. Click a building to keep its label open.

Herds roam, breed and are hunted. With a lasso and a pen, people tame goats, sheep, fowl and boar for milk, wool, eggs and meat. A bridle allows horses, which carry riders faster and pull carts. Cars come last and need steel, rubber, a combustion engine and petrol. Wild animals simply roam. Tame ones need food, water and sleep. A pen has a trough of water, but people have to bring the food: plant fibre from the store or cut fresh from the reeds, or grain and fruit when the village has enough. A herd in good shape gives more milk, wool and eggs and has more young, and a hungry one gives half as much and has none. Cats and dogs that belong to somebody also need warmth and to be social. When a pet wants attention it goes up to somebody, its own person first, and asks out loud, and they stop for a moment to pet it. Hearts float up when a pet is petted, and when two people grow closer in love. A hungry pet begs for food the same way, and gets a portion from the village's stock when there is some to spare. Otherwise it hunts mice. Mice live round the food stores and the grain, and nibble a little of what is kept there by night, but never when food is short or in a home with a cat. None of it takes an AI call. Each animal pen is a fenced field, and people walk round it rather than through.

Stray cats and dogs wander near the village. Anybody of six or older can win one over with a little meat or fish, with no pen or lasso needed. It gets a name, belongs to that one person for good and follows them everywhere, giving them company and fun. At night a dog lies down and sleeps just outside its person's house, while a cat goes in with them. Strays sleep out in the open, away from people and houses. A dog brings down more on each hunt, and a cat keeps mice from the larder at home, so food there keeps longer. When its person dies, family takes it in.

The game has sound: waves, wind, the river, a crackling fire, birds by day and crickets at night, people at work, animals, and a chime for news such as a discovery. Zoom in to hear the village more clearly. Click a villager or an animal and it answers; every one has a voice of its own. The button on the map turns sound off and on, and the main menu has the volume. It is all made in the browser by `public/sound.js`, with no sound files.

## Settings

The AI button sets keys, models, and Local and Cloud. The rest is in `.env`: requests per minute, starting villagers and population limit per island and port. A season lasts 3 days, so a year is 12. Villagers grow a year older every 4 days. A day takes at least 1 minute at 1× (`DAY_MINUTES`), but the AI usually needs longer, so days pass as fast as the call limit or your local model allows.

The game opens on its main menu, which the Menu button brings back. Time waits while it is open. From there you can start a new game, save to one of eight named slots, load or delete a slot, and export a save to a file or import one, to back it up or move it to another computer. Exported files never hold your AI keys.

The game you are playing saves itself to `data/island.json` every 30 seconds and when you stop the server. Slots are in `data/saves/`. Loading, importing or starting a new game first keeps the one you were playing as "Before your last switch".

## Updates

When it starts, and once a day after that, the game asks GitHub for the newest release. If it is newer than yours, a button at the top of the page links to it. The desktop game also updates itself: see below. GitHub sees your network address, as with any web request, but the game sends nothing about you. `UPDATE_CHECK=0` in `.env` turns this off.

**Small updates.** Most changes only touch the game's own files, not the app around them. The desktop game fetches those by itself, in the background, and a button in the main menu and at the top of the page restarts it into the new version. Otherwise it starts the next time you open the game. Every update has to carry the maker's signature, or it is thrown away without being opened. One that doesn't start properly, or can't read your save, is dropped for the version before it and your save is put back as it was. Turn this off with "Update by itself" in the main menu. "Check for updates" there looks straight away, and "Update now" installs what it finds, whether or not that is on. The first time a new version runs, the menu opens on "What's new", and you can go back to it there.

To put out a small update, raise `version` in both `package.json` and `desktop/package.json`, write what changed at the top of `public/news.json`, push to `main`, then run `node desktop/update.js publish`. It signs the game's files, tries them out and uploads them to the "updates" pre-release. To take back a bad one, publish the old files again under a higher version. The signing key is made once with `node desktop/update.js key` and kept outside the project, in `~/.flint-and-thought/`. Keep a copy: without it, players need a full download. If the game comes to need a newer app around it, raise `SHELL` in `desktop/shell/updater.js` and put the same number as `shell` in `package.json`.

To put out a full release, needed only when something in `desktop/` or Electron changes, raise `version` in both `package.json` and `desktop/package.json`, build, then publish a GitHub release tagged to match, such as `v1.1.0`. Drafts and pre-releases aren't offered to players.

## Anonymous stats

If the build has a reporting address, the game asks once whether you want to share anonymous stats, and asks again if a new version would send more than you agreed to. Nothing is sent unless you say yes, and you can change your mind at the bottom of the Stats tab. Saying no also forgets the random number that stood for your install. `DO_NOT_TRACK=1` in `.env` rules it out altogether.

While sharing is on, the game reports when it starts, every five minutes and when it closes:

- how long it has run, its version, and whether it crashed
- operating system, processor, memory and, for NVIDIA cards, the graphics card
- AI service and model names, how many calls were made, answered and failed, tokens and average reply time. Services it doesn't recognise are sent as "other", with their models as "custom", as are names that look like file paths
- births, deaths and their causes, experiments, eras and how many of each kind of Chronicle entry there were
- which of the game's built-in discoveries each island made, and on which day. Island originals are only counted, because the AI named them
- experiments that failed: the ingredients, how they were worked, the problem they were for, the closest real recipe and why they were turned down. Ingredients the villagers made up aren't named
- errors: the kind, how often, the line of the game's code and what the error said. Keys, addresses, file paths, quoted text, villagers' names and your account and computer names are taken out of that text first, wherever the game can recognise them

A separate tick box, off to begin with, also shares the text of new Chronicle entries and the names and reasons the AI gave for failed experiments. These name villagers and include words the AI wrote. API keys, prompts and service addresses are never sent. Like any web request, a report shows your network address to the server it reaches; the receiver here doesn't store it, though a hosting company may log it.

### Collecting them

`heartbeat/receiver.js` takes in the reports and shows the totals and stories on a password-protected page. It needs Node.js 22.13 or newer, and somewhere with https and a disk that lasts.

```bash
STATS_PASSWORD=choose-one PORT=4700 DB_FILE=heartbeat.db node heartbeat/receiver.js
```

`heartbeat/setup.sh` installs it on an Ubuntu server that already runs Apache and certbot, as the one at aisland.kodis.quest does. Copy the `heartbeat` folder's files into one folder there and run it with sudo. Run it again to update the receiver.

The game reports to the address in `"heartbeat"` in `package.json`, which ends in `/beat`. Change it there if you collect your own. While that is blank, players are never asked and nothing is sent.

## Code

| File | Purpose |
| --- | --- |
| `server.js` | Web server, live updates, saving |
| `src/sim.js` | Needs, jobs, trades, families, experiments |
| `src/tasks.js` | Seeing a job through: setting materials aside and fetching what's missing |
| `src/climate.js` | Temperature and warmth |
| `src/roads.js` | Counting trips and laying roads |
| `src/conditions.js` | Being wet, cold, ill, tired of a food or inspired: what it does and why |
| `src/wardrobe.js` | Putting warm clothes away in the heat and fetching them again |
| `src/boats.js` | What each boat carries, how fast it is and what it burns |
| `src/feelings.js` | What each person thinks of the others |
| `src/river.js` | Wading and bridges |
| `src/stores.js` | Where goods are kept, carrying, larders and the market |
| `src/family.js` | Surnames and family trades |
| `src/leader.js` | Choosing a leader, and what they ask for |
| `src/crime.js` | Theft, fights and punishments |
| `src/saves.js` | Save slots, exported files and opening them again |
| `src/gear.js` | What everybody has equipped, and choosing it |
| `src/arms.js` | Soldiers, guards, weapons, shields and armour |
| `src/moving.js` | Which island people are from, love across the sea, and moving |
| `src/war.js` | Anger between the islands, war, raids and peace |
| `src/voice.js` | What the player says to the villagers |
| `src/laws.js` | Laws a leader can make, and what they change |
| `src/problems.js` | Problems people have run into, and who they affect |
| `src/leads.js` | Following up hints from failed experiments |
| `src/influence.js` | What the player can set, give and unlock |
| `src/homes.js` | Who lives where, and how they feel about it |
| `src/items.js` | Raw materials, trades and hidden recipes |
| `src/animals.js` | Herds, taming, riding |
| `src/fodder.js` | Feeding the animals in pens |
| `src/horizon.js` | Spotting other islands' fires across the sea |
| `src/facing.js` | Which island a rule of trade, war or moving is about |
| `src/upkeep.js` | Wear and repair of buildings and tools |
| `public/menu.js` | The moving scene behind the main menu |
| `src/sea.js` | Voyages, trade, language, money |
| `src/world.js` | Island generation and pathfinding |
| `src/mind.js` | AI prompts and reply checking |
| `src/ai.js` | AI client, settings, throttling and backoff |
| `src/providers.js` | The Cloud API providers, and how to speak to each |
| `src/ollama.js` | Installs and starts Ollama, and downloads models |
| `src/hardware.js` | What the computer has, and which models suit it |
| `src/updates.js` | Looks for a newer release on GitHub |
| `src/news.js` | What changed in each version (`public/news.json`), shown once after an update |
| `desktop/shell/updater.js` | Fetches, checks and keeps small updates for the desktop game |
| `desktop/update.js` | Signs and publishes them |
| `src/heartbeat.js` | Anonymous stats, sent only if the player agrees |
| `heartbeat/receiver.js` | Collects those stats and adds them up |
| `heartbeat/tech.js` | Every built-in discovery, to show which ones nobody has made |
| `heartbeat/pages.js` | The stats, failed tries, stories and run pages |
| `public/app.js` | The web UI, map and animals |
| `public/art.js` | Every drawn icon |

Run the tests with `npm test`. They use stand-ins for the cloud services, so they need no key.
