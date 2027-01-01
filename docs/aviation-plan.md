# Aviation Dynasty — plan, 2026-12-27

A game about building an airline, working id `aviation`. You choose a country and
a city, find someone to pay for the start, buy aircraft, open routes and grow. On
the way you can put money into an aircraft maker, or design aircraft of your own,
for an advantage over your rivals.

**Choose a home. Find the money. Fly people. Grow.**

Status: phases A1 to A5 are built. Since phase A5 (2026-12-27) it is a game in the
games app, in English and Russian, with airlines and designs on the server. It is
still on the branch `experiment/aviation`: it is in no release until the owner says so.

This plan replaces the design proposal of 27 December 2026 ("Aviation Dynasty:
Game overview and Phase 1 development proposal"). What changed, and why, is at
the end.

## Decided by the owner

- Creative Mode comes first: design an aircraft and see how it works. If that
  works, it becomes a big part of a larger game.
- It starts as an experiment to see how 3D looks and runs in a browser.
- The experiment is not part of the normal deployment.

- **The airline is the main game** (2026-12-27). Building aircraft, or investing in
  a company that does, is a route the player may take for an advantage.
- The player chooses a country and a city, and the money at the start depends on it.
- Where a country has a national airline, the government can pay for one, and may ask
  for something, such as flying abroad. Elsewhere (USA, Canada, the European Union)
  the money comes from investors.
- A few countries, not all. Each has its own offers, difficulty and opportunities.

## Principles

- **One design, one truth.** A design is one small record. The 3D shape, the
  cabin plan and every figure are worked out from it, so the picture can't
  disagree with the numbers.
- **Every choice costs something.** More seats, more fuel, a longer wing or a
  faster cruise always takes something away elsewhere.
- **Say what is wrong and what to do.** A bad design gets a sentence with its
  figures and a remedy, not a red light. It can still be saved.
- **Nothing on screen that does nothing.** A control appears when it changes
  the aircraft or its figures, not before.
- **A game's estimates.** The figures are close enough to real airliners to
  feel right. They are not engineering, and the screen says so.
- **Fictional by default** (see Names and pictures).

## Where it runs

**No container of its own.** The 3D is drawn by the player's own graphics chip
and the figures take well under a millisecond in the browser. The games server
keeps the airlines and the designs.

| Part | Where |
|---|---|
| Design, layout, cabin, flight figures, briefs | `packages/engine/src/aviation/design/` |
| Countries, market, months, rivals, events, makers, lists | `packages/engine/src/aviation/airline/` |
| Screens | `apps/web/src/games/aviation/`, 3D in `scene/`, side views in `pictures/` |
| Texts | `apps/web/src/games/aviation/locales/` (`en.json`, `ru.json`, `places.ru.ts`) |
| Server | `apps/server/src/aviation.ts`, `aviation-routes.ts`, tables prefixed `aviation_` |
| A new side view | `scripts/aviation-picture.mjs` cleans it and cuts out its fin, to be painted |

The engine sends codes, not words; the screens say them in the member's language.

Two rules:
- **Three.js loads only when this game is opened.** The game's page, its texts, map
  and styles are files of their own: about 500 KB compressed on the first visit.
- **It stays out of the offline set.** The offline worker (`sw/worker.js`)
  stores every built file on every device; `vite.config.ts` leaves this
  game's files out of that list. Like football, it needs the server.

## The engine

*As built in the prototype.* Plain TypeScript with no screen, browser or
network in it, in SI units.

**What the player sets:** fuselage length and diameter, material; wing span,
area, sweep and tips; engine, two or four, under the wing or on the tail;
cruise speed; how full the tanks are; business rows, economy row spacing and
seat width; name and colours.

**What comes out:** seats, empty and take-off weight, range with a full cabin,
runway, thrust, fuel per seat, cruise height, airport gate size, the weight of
each part, and the findings.

**The weight loop.** Fuel and passengers need structure, and structure needs
more structure to carry it. The engine goes round until the weight settles. If
it runs away, no such aircraft exists: the figures are blank and the finding
says so. Every combination of the sliders' ends is tested to give either finite
figures or that answer.

**Speed costs fuel** (formulas version 2): a jet burns more for the same push
the faster it flies. Without that, the fastest aircraft was also the thriftiest.

**Runway** (formulas version 3) is the longer of two: speeding up, changing your
mind at the last moment and stopping; and landing with the usual margin. More
thrust stops helping, because the stopping stays.

**Methods:** Raymer's weight equations, Torenbeek's tank volume, Breguet's
range, Korn's drag rise. `MODEL` names the version of the formulas and is
raised whenever one changes.

**Against real airliners** (A320neo, 737-8, A220-300, 787-9, A350-900): weights
within 10%; seats, range and runway within 15%. The test holds it there.

**Owed:**
- The real figures in the test were written from memory. Check them against the
  makers' published airport planning documents and note the source of each.
- Regional jets and four-engine aircraft have no real aircraft to be held to.
  Add one or two of each.
- Balance: the wing is placed for the player, so an aircraft is never nose- or
  tail-heavy. Leave it so unless a phase needs it.
- Cargo in the hold is not counted.

**Distance is set, fuel follows** (owner, 2026-12-27). A design says how far it
must fly with every seat taken, and carries just the fuel for that. If full tanks
fall short, the design check says so.

**Engines have makers.** Halden (small and middle-sized, thrifty), Vantor (big),
Northgate (older, cheap, thirstier) and Corvane (open fans). All invented; see
Names and pictures. Or the aircraft develops its **own engine**: any thrust, and
proven, modern or bold technology.

**Cost** (`cost.ts`): developing the aircraft and its own engine, building one, the
price at which the number built earns it all back, and flying a seat 100 km (fuel,
plus the aircraft and its upkeep; no crew or airport fees). `test/cost.test.ts` holds
prices and development to within a third of what real airliners are said to cost,
from memory. Balance aimed for: at 200 aircraft a maker's engine is usually
cheaper, at 500 it is close, from about 1,000 an own engine pays.

**The helper** (`suggest.ts`, asked for by the owner and built 2026-12-27).
*Help me design* asks how many passengers, what type, and how far (with airports,
cabin and what matters most beside it). Then each engine maker, and an own engine,
offers an aircraft drawn round its engine, with its figures and costs. Each opens
in the designer to be changed.
- It knows no formula of its own. It tries shapes on the engine and keeps the
  best, so a suggestion always agrees with the figures on the screen.
- An airport limits three things: runway, span at the gate, and the weight the
  runway bears. With the runway alone, a 500-seat giant with a huge wing was
  offered for a small airport.
- The same answers give the same aircraft. All seven searches take under a second.
- When nothing can do it all, it offers the nearest and says what each misses.
- It would give a brief's answer away, so it is closed during one.

**Findings are codes with figures, never sentences.** The words live with the
screen, in English and Russian.

## Future technology (formulas version 4)

Owner, 2026-12-27: ideas the industry has not built yet. Each gives something and
asks for something. They are marked on screen as future technology, because no real
airliner exists to check their figures against; the sizes of the gains are guesses
in the range that studies talk about.

| | Gives | Asks |
| --- | --- | --- |
| Blended wing body | Everything lifts: least fuel for giants, short runways | Heavy when small, engines only on its back |
| Strut-braced wing | A longer, thinner, lighter wing; tips fold at the gate | Slower cruise, less room for fuel |
| Open-fan engines | Far less fuel | Heavy, and poor above Mach 0.79 |
| Engines set into the tail | 6% less fuel | A heavier tail, small fans only |

- `future.ts` says which parts a design uses and keeps the parts that can't go
  together apart (`settle`).
- The helper uses them only when that type was asked for. Open fans are offered
  for strut-braced and blended wings only.

## The 3D

*As built.* The aircraft is generated from the same layout the figures use. The
hangar and the paint are drawn in code, so there are no model files, nothing to
license and nothing extra to download.

- It draws only when something changes. A still picture costs nothing.
- Views: perspective, top, side, front and the cabin plan, with the side, top
  and front drawings always below.
- The full-size paint takes about a tenth of a second to reach the graphics
  chip, so a small copy stands in while a slider moves.

**Measured** on the dev PC (Radeon RX 6800), 27 December 2026:

| | Time |
|---|---:|
| Turning the aircraft, one frame | under 2 ms |
| One step of a slider | 17–32 ms |

That is a fast graphics card. **Nothing slower has been measured**, and no real
phone or tablet: that is phase 0's open question.

**The look** is a clean 3D model, not the near-photograph of the approved
concept picture. Getting nearer means better materials, lighting and small
detail (doors, flaps, antennas, wear), not another technique.

**Aircraft for sale look like their side views** (built 2026-12-27). Each of the thirty has a
`look` in `airline/looks.ts`: its nose and flight-deck windows, wing tips (winglet, split,
curved up, raked, fences), toothed engine covers, propellers under a high wing, tail height, the
hump and the second full deck. Noses and tails were measured from the pictures. **A look
changes no figure**, and a test holds it to that. The designer offers noses, wing tips and the
toothed cover; split, curved and fence tips count as winglets. An aircraft from a player's own
list gets a high wing and propellers if it has them, otherwise the plain shape. The hump, the
second deck and propellers are not in the designer, because they would have to change its figures.

**Phones.** The page fits a phone-sized window, but no real phone has been
tried. The largest aircraft is slightly
cut off there, which phase 2 fixes.

## The airline

**Founding, as built** (`src/airline/`, `Founding.tsx`, `globe.ts`, later `map.ts`): four steps beside
a globe, being country, city, money, and name with colours.

- 20 countries and 221 cities with their real airports, grouped by how many people
  want to fly (owner asked for many cities, Japan, Scandinavia, Switzerland and Belarus). Only what the player chose is
  kept; the money and promises are worked out from it.
- **Private countries** (USA, Canada, Germany, France, Spain, Poland, Switzerland, Sweden,
  Norway, Denmark, Finland, Japan, Australia): own money
  with a bank loan, private investors, or a big fund that takes 49%.
- **National airline countries** (United Arab Emirates, Qatar, Saudi Arabia, Russia,
  Belarus, China, New Zealand): own money, investors, or the government. The government pays the
  most, owns most of the airline and wants promises kept. Australia's large airline is
  private and New Zealand's is mostly the state's, so the two differ.
- **Promises:** a profit, a number of aircraft, home cities, foreign countries, or
  aircraft built in the country, each with a year. Most backers pay more for one more
  promise.
- **The city matters:** investors pay more for a big city, a government more for a
  small one. No city is better than another in its country at passengers, rivals and
  fees all at once, and every city is checked to lie inside its country.

**Still from memory:** the ratings from 1 to 5, city sizes and runways (rounded). The
"easier", "fair" and "hard" labels come from what the computer player earned in three years with
its own money, and the starting money was tried the same way.

**Owning part of a maker** (built in phase A4), in three steps, each dearer than the last:
1. *Launch customer:* order early, pay less, wait longer.
2. *Shareholder:* buy part of a maker. Cheaper aircraft, first places in the queue, and a
   share of what it earns from rivals. If its aircraft fail, the money is lost.
3. *Own maker:* the designer opens. You pay for the development, fly the aircraft you
   drew and sell it to other airlines.

An airline must be able to win without any of this.

## Phases

The airline phases (A1 to A5) come first now. The numbered phases below are the
designer's; 2 and 3 wait, and 4 and 5 are replaced by A4 and A2.

| | What | Done when |
| --- | --- | --- |
| **A1 Founding** | Built 2026-12-27 | the owner likes the choices |
| **A2 First aircraft and routes** | Built 2026-12-27 | a computer player shows that sensible play makes money and careless play doesn't, and choosing routes is fun |
| **A3 Promises and rivals** | Built 2026-12-27 | each country feels different to play |
| **A4 Makers** | Built 2026-12-27 | both ways of playing can win |
| **A5 Into the games app** | Saved on the server, English and Russian, family comparison | Built 2026-12-27 |

#### A2 as built

- **Thirty aircraft from six invented makers**, 48 to 525 seats (see below). Rent (three months'
  rent at once, not returned) or buy; sell or give back what isn't needed.
- **Routes from the home city only**, to about 285 cities. People wanting to fly depend on
  both cities, the distance and the country. The player picks aircraft, flights a week and
  ticket price, and sees the result before opening. A new route takes six months to become known.
- **The best ticket differs by route** (2026-12-28): cities that live from visitors draw people who
  look for a cheap ticket, great cities people who have to go and pay more (`thrift`). The route
  screen says who flies there.
- **A route's profit counts the rent** for the time it takes; rent for idle aircraft is shown apart.
- **A warning** says in how many months the money runs out, when that is within a year: on every
  tab, and beside the price before more aircraft are taken.
- **Months pass** one or three at a time. Costs are fuel, crew, upkeep, airport fees,
  passengers, rent, office and loan interest. The office costs more as the airline grows.
- **Three months in debt** and the bank closes the airline.
- **A flight a day matters** (2026-12-29, `oftenAt`). With fewer than seven flights a week a route
  draws fewer people for each flight; on long routes they mind much less. A new route costs $350,000
  and its desk $20,000 a month. Before this, three flights a week to nearly every city was the
  best plan (88 cities from Oslo by year 3); now a good player flies daily to about 60.
- **Hopeless cities say so** on the founding screen: a few towns have hardly any route that pays.
- **The computer player** starts from each country's biggest city with every offer. Playing
  sensibly it never goes into debt and earns $15–250 million in year 3; playing carelessly
  with its own money it goes bankrupt at least two times in three.

Simple on purpose: there are no seasons, and aircraft don't grow old. Whether choosing
routes is fun is for the owner to say.

#### A3 as built

- **Promises are checked** when their year is over. A kept one brings 12% of the backers'
  first money again. After a broken one there is no more money, the money paid for an extra
  promise goes back, and a fund wants a quarter of its money back, within three years. The
  government also pays a little every month, until a promise is broken.
- **Three to five rivals in each country**, with invented names and its real mix of kinds: cheap ones push the ticket down, large
  ones bring many flights. They come to routes that earn well. One leaves after some months
  of losing money, which takes tickets 20% under the usual or 2.5 times its seats, and then nobody
  tries again for two years. Rarely, one goes bankrupt: it never comes back, and after one or two
  years a new airline with another invented name takes its place (`gone`).
- **Not every rival is worth fighting** (2026-12-28). It answers cheap tickets with its own, a cheap
  airline hardest. It holds on for 4 to 12 months: longer if it is large, if many people fly there,
  or if it cares for that city, and then it also fights harder. The route's page says what a fight would cost and bring (`fightOf`).
- **Rivals keep moving** (2026-12-28). Half-way through a fight the rival offers to share the route,
  or makes a last push: half as many flights again for three months, then it gives up. Driven out,
  it keeps away from all other routes for two years. One left alone judges the route by what it
  earns there itself (`earnsOf`, `faresOf`): where it earns well it brings more flights, where it
  earns a little it stays as it is, and where it loses money it mostly leaves within two years. The
  route's page says which, and the news says why it left. It may also offer to share, and the offer
  shows sharing and fighting side by side. A rival mostly comes where it
  would earn the most itself, and one time in five it misjudges (`MISJUDGES`). When one leaves
  because it earned too little, nobody tries that route for two years. The first large airline of
  each country is its strong rival: flying costs it 8% less (`SAVES`), and the route's page says so. A shared route has half its flights, until the player cuts the ticket again.
  Checked over six years with forty futures in New York, Madrid, Auckland and Tokyo: choosing fights must
  earn more than never fighting and more than fighting everyone.
- **Events, with each country's own mix:** dear or cheap fuel (good for oil countries when dear),
  good and hard times, games in a city, airport strikes, bad weather, fast trains that take
  passengers for good, films that bring visitors, the pilgrim season, a fault in one kind of
  aircraft, and cities that pay to be flown to.
- **Questions:** crews who want more pay, a fixed price for fuel, a football club to sponsor.
- **Crews ask for 2, 4 or 7% more** (2026-12-29, `RAISES`). Refusing costs a month's strike and then a
  year and a half with 2% fewer passengers (`SOUR`); the question shows both sides in money (`payWays`).
  Measured on six airlines over four years: 2% is better paid, 7% better refused, 4% is close.
  They ask at most once a year.
- **Goals after the first promises** (2026-12-29, `goals.ts`). After two
  years, beside any promises, the player picks one of three goals for the next three years, or none:
  more countries, more cities at home, more passengers in a month, more money put into aircraft of its own, a higher profit
  in twelve months. Each is a step up from what a month brings in ordinary times, whatever is going on that day, and a longer one for an airline that is growing fast (`stepUp`). A new city counts for a goal once it has been flown for six months. A goal counts as soon as it is reached:
  3% more passengers for good, and the backers give back 5% of the airline. A missed one
  costs nothing, and the next question comes when a year is over. More countries means half as many
  again, at least eight; money put into aircraft is always more than the bank holds. There is no goal for the
  number of aircraft: it could be reached by renting some that stand still.
- **The first year has offers** (2026-12-28), each once, in months 2, 5, 7, 9 and 11: tell everybody
  about the new routes already flown, hire out free time to a travel company, a school that makes crews cheaper for
  good, a used aircraft. In month 3 a city the fleet can reach pays for a year to be flown to.
- **The showroom suggests three aircraft** (`hints`): what one would earn in a week filled with the
  best routes not flown yet, and with more flights on routes its model flies already, as many to each city as it is worth, after its rent and what one more aircraft costs in the office, among those the airline can afford. Always in
  ordinary times, so a boom or a film doesn't promise too much.
- **The forecast is always true.** Things happen between two months, never inside one, and the
  same airline always meets the same future, so reloading the page changes nothing.
- **The computer player** in 20 countries: with backers it stays alive for five years and
  keeps its promises. A very unlucky future can still break
  a promise. With its own money it may fail in one future of three.
  Careless play still goes bankrupt. It ignores promises to fly aircraft built at home.

#### Aircraft and airlines like the real world's (built 2026-12-27)

- **Aircraft are spec sheets** (`market.ts`): seats, range, runway, speed, weight, fuel, price
  and size. The names and makers are invented; the figures are rounded from airliners flying today and
  written from memory. The 3D shape is drawn from the size and a look of its own (see The 3D), so it is
  alike, not a copy.
- **The designer's formulas** no longer set what is for sale. They stay for the player's own
  aircraft in phase A4.
- **Your lists** (`lists.ts`): the player downloads a list as CSV, changes it and loads it again.
  Aircraft take the place of all for sale; airlines take the place of the rivals in their countries. A
  file with a mistake is refused whole, with the lines to mend. Lists are kept on the server.
- **No real names in the project.** It is public, so real names may only come from a
  player's own file.

#### A4 as built

- **Order early** (in the shop): 1, 3 or 6 aircraft for 16, 21 or 25% less. 30% now, the rest
  when they come, in about a year; one order in five is late. Who can't pay then loses the first money.
- **Part of a maker** (taken out 2026-12-30, see "Progress, contracts and a new company"): steps of 5%, up to 30%. Each percent takes 0.4% off its price
  and rent, 10% brings orders two months sooner, and it pays out about 6% a year. Its worth
  wanders: over four years 1.15 times on average, but one in ten loses 40% or more. A maker is
  worth far less than a real one, or no airline here could buy any of it.
- **Your own aircraft:** a design saved in the designer is developed in two to four years.
  Partners pay for all but the airline's 2 to 40%. A setback half-way costs time and money. The
  airline then pays what one costs to build, and earns its part of every sale. How many
  others buy depends on the cost of a seat against the best aircraft in the shop. It counts as
  built at home for promises.
- **Briefs join in:** an aircraft that answers a brief with 60 points or more gets that airline's order.
- **Money put into development** is not a loss, so it breaks no profit promise, but it can empty
  the bank. The screen warns when it would.
- **An owned aircraft ages from the day it was bought**, not from the airline's first day, and
  is never sold for more than it cost.
- **The computer player**, nine years in four countries: each way wins and none is the only one. Alone
  it ends worth $500–2,400 million. With makers it ends between a little less and twice that.

Not in it: helping a maker to design a new aircraft as its launch customer, and other
airlines competing with your aircraft for sales.

#### Reputation, lounges and partners (built 2026-12-29)

Asked for by the owner: more ways to earn besides routes. The rules are in `airline/brand.ts`.

- **Reputation** goes from 0 to 100 and starts at 50, where nothing changes. Each point more is
  0.24% more passengers everywhere. It moves at most 1.5 a month towards what the airline does
  for it, so the money goes first and the passengers come later. A refused crew or a broken
  promise costs 5 at once.
- **Four things to spend on**, each in three steps: uniforms, how crews must look, service on
  board and adverts. The middle step nearly always pays; the best one has a
  price of its own whatever the size, so it pays from about 40 aircraft. Crews with strict rules
  often ask for higher raises. The page says to add one thing at a time: the name rises no
  faster for more, and all of it is paid from the first month. Better cabins
  (legroom, food, screens, wifi) add up to 8 points, worse ones take them away.
- **A lounge** at home and at the second base: $8 million, then $350,000 a month (more for a large airline since 2026-12-30), for 20% more
  business passengers on flights that start there. It is best on long routes.
- **Partner airlines**, one for each part of the world, all invented: 10% more people on flights
  there, for 3% of those tickets and $200,000 a month. The first wants a reputation of 60, the
  second 70, the third 80, and the last one leaves when it falls 6 below that.
- **Rivals don't see any of it** (`unnamed`). At first they counted the people who came for the
  airline's name or partner as their own chance, so a good name brought up to one and a half
  more fights and took back more than half of what the page promised.
- The screen shows what every choice would bring once people know it (`onceKnown`). The computer
  player of the tests uses none of it, so the countries keep their difficulty without it.

#### Food, drinks and wifi (built 2026-12-29)

Asked for by the owner: plans for what is free aboard and what costs money. The rules are in
`airline/service.ts`.

- **A plan** says for each class (economy, business, first) and each of seven things (snack, hot
  meal, soft drinks, wine and beer, films, wifi, gifts) whether it is not offered, free, or sold
  for a price the player sets. Up to eight plans, three to start from.
- **Where it is used**: one plan for flights inside a country, one for short flights abroad, one
  for flights of five hours or more. A route can have its own.
- **The cabin still decides what is possible**: hot meals need ovens, wifi its aerials. Without a
  plan all the cabin has is free, exactly as before, so old airlines and the countries' difficulty
  stay the same.
- **The choice**: what is free draws people like a cheaper ticket. In economy a drink and a snack
  count most, and a meal on a long flight; wifi and wine hardly count, so they are worth selling.
  In front everything counts. Selling everything loses money. Above about 1.5 times what others
  ask hardly anybody buys. A good plan adds 3 to 6% to the profit.
- **What others do** is shown beside every price: each rival has its own, always the same.
- **First class** is a new part of a cabin: 4, 8 or 12 small rooms. It pays on long flights
  between great cities, mostly with 4.

#### Fleet and buying (changed 2026-12-29)

Asked for by the owner: the aircraft menu is called Fleet, and buying is a menu of its own.

- **Fleet** is what the airline has: how many, own and rented, the rent; for each kind more like
  it, a new cabin, giving one back, selling one.
- **Buy** (`Showroom.tsx`) holds buying, renting and ordering. It opens beside the map and can
  fill the screen; what was chosen stays when it grows or shrinks.
- **A cabin is one click**: every ready-made or saved cabin is a tile that says how many seats it
  gives and what it would earn on the chosen route, and the best one is marked. "Make your own"
  opens the rest, each answer a button with a picture; no sliders.

#### Starting in another year (step 1 built 2026-12-30)

- **An airline starts in 1960 or today** (since step 3 also in years between). The choice is kept with the airline (`year`);
  without one it is today, so airlines from before play on unchanged. `airline/years.ts`.
- **Dates are real:** "March 1961" on the screen, and "by the end of 1962" in a promise.
- **Aircraft come and go.** Each has a first year on sale, and 37 older ones a last year
  too (`airline/earlier.ts`, invented names, figures rounded from what flew then). At the
  turn of the year the news tells what is new, what comes next year and what is sold for
  the last time. Aircraft the airline has go on flying when nobody sells them any more.
- **Rivals fly what is sold that year,** as they do today.
- **Fewer people fly in 1960** (about a fifth of today) and pay about twice as much, in
  today's money. Both move evenly towards today's (`eraOf`). A sensible airline then earns
  a little less in its first three years than one that starts today.
- **How hard a country is** differs by year: the United States and Japan are easier in
  1960; Belarus, New Zealand and Poland are the hardest.
- **An aircraft of the airline's own** can be built in any year since step 4.
- **A player's own list** may have `first_year` and `last_year`. Without them one of the
  game's aircraft keeps the game's years, and any other is always sold.
- **Older aircraft have no pictures yet:** the game draws them from their figures.
- **The fourth step** is below: designing with what could be built then.

#### Designing with what could be built then (step 4 built 2026-12-30)

- **A design may say its year** (`year`; without one it is of today, and nothing changes for
  it). `design/craft.ts` holds what builders could do: weight, drag, own engines, and what a
  development costs, for some years and evenly between them.
- **Engines have years too.** 13 older ones with invented names are sold until newer ones take
  their place. Lighter aluminium comes in 1988, carbon fibre in 2008, winglets in 1985, raked
  tips in 1995. The shapes nobody has flown stay with today.
- **The designer follows the airline's year,** and can be switched to today. A design with
  newer parts is redrawn with the nearest there were (`drawnIn`); undo brings it back. The
  helper offers only engines of the year.
- **Makers:** an airline can only build what its year has. Its aircraft is compared with those
  sold now, so it sells less as newer ones come. Fewer people flew, so fewer are bought.
- **News** tells airlines that can build aircraft about new engines, materials and tips.
- **Balance:** the best design of a year costs a passenger about as much to fly as the best on
  sale, or up to a quarter less. Over ten years a sensible airline that starts in 1960 with a
  small part gains little by it; later ones gain more. An airline of today plays as before.

#### Old and used aircraft, and a whole year (step 2 built 2026-12-30)

- **Aircraft the airline owns get old** (`airline/ageing.ts`). For five years nothing
  changes; then repairs get dearer, twice the usual at 25 years. What an aircraft sells
  for falls to about half in ten years. All of one model share their average age.
- **Rented ones stay young,** as their owner changes them for newer ones, until nobody
  builds them any more: then they get old too.
- **The news tells** when aircraft reach 15 and 25 years, and the Fleet page says how old
  they are and what that costs a month.
- **Used aircraft** are under Buy: up to six kinds, 4 to 20 years old, one to three of
  each, others every three months. The same airline always finds the same ones. Those
  nobody builds any more can be bought this way. An airline of today with a list of its
  player's own finds only aircraft from that list.
- **A year** plays up to twelve months (`through`). It stops only for a question, when
  ordered or own aircraft are ready, a promise is broken, a partner can be had, or before
  the money is gone. The office then shows what the time brought and what happened.
- **Balance:** the first three years of an airline of today are the same as before in
  every country. Over 25 years from 1960 an airline that never replaces anything loses up
  to a quarter of its later profit. Buying used in place of renting comes out better in
  some countries and worse in others.

#### Each year as it was (step 3 built 2026-12-30)

- **Five starts:** 1960, 1970, 1985, 2000 and today. Each has its own list of easy and
  hard countries (`founding.ts`). What each year had is in `airline/times.ts`.
- **Cabins:** a big screen for all from 1965, a screen at every seat from 1990, beds from
  1998, wifi from 2008. Before that they can't be chosen, and passengers don't miss them. The
  ready cabins leave them out. A wide aircraft that is no longer built keeps the cabin of
  the year it came out.
- **Food and drinks:** films and wifi are on the plan only once they exist. Before 1990
  large rivals give meals away on short flights abroad too.
- **Fuel** has a price for each year, near what it really was but with softer peaks: cheap
  until 1973, dear in 1974, 1981, 2008 and 2022. A quarter of the change goes into every ticket.
  A fuel contract keeps the price of the year it was signed in, so one signed in 1973 is
  worth a lot. The surprise events of dear and cheap fuel begin only today.
- **Rivals:** no cheap airlines before tickets had free prices: 1979 in the United States,
  1995 in most of Europe, later elsewhere. Where a country has one large rival today, an
  earlier airline meets a second. Fast trains come when each country built its first.
- **The news** tells of each of these when the year begins.
- **Balance:** an airline of today plays exactly as before. For the earlier years ticket
  prices and passenger numbers were set again (`eraOf`), so that three years bring about as much as they do
  today. In 13 games of 22 years, 11 lived through every rise of fuel; those that failed
  were in Belarus (from 1960) and Poland (from 1970), both marked as hard.

#### Bases of their time, a fairer bank, and big plans (built 2026-12-30)

After a play review from 1960. `grand.ts` holds the big plans, `grand.test.ts` checks all of it.

- **A second base** abroad is allowed in the European market from 1993 (`UNION_FROM`), with
  news that year; before it only at home. Opening one costs $30 million and $2 million more for
  each aircraft over ten; each month it costs $80,000 for every aircraft flying from there.
- **The bank.** The first month without money stops the building of an aircraft; nothing is
  lost, it only comes later, and the player goes on with three months of it in the bank. The
  bank waits for an airline that will be out of debt within a year. Before it closes any other,
  it sells the aircraft being built for half of what was paid.
- **A terminal** at home and at the second base: 18 months to build, 6% more people on flights
  from it, 40% lower landing fees there.
- **Buying another airline**, two at most: 8% (large) or 5% (cheap) more people everywhere, and
  it leaves every route. A new one takes its place if there is one left. Both cost less in earlier
  years, and count for 70% of their price in what the airline is worth.

#### Fair prices for rivals, late starters, and a route manager (built 2026-12-30)

After a play review from 1985. Tests: `manager.test.ts`.

- **Another airline costs what it is worth to the buyer**: its old price, or 42 months of what
  it would bring, whichever is more (`rivalCost`).
- **Countries grow at their own pace** (`laterOf` in `years.ts`). India, China, the Gulf and
  others had far fewer travellers in 1960, 1985 and 2000 than their cities have now. In 2026
  nothing changes. Flights inside the player's own country are left out of this (but see China below), so that an
  airline can still begin there.
- **A route manager** (`manager.ts`) costs $50,000 a month and $10,000 for each route. Each month
  it looks at a third of the routes and one kind of aircraft: flights, tickets, renting,
  giving back, replacing. It opens and closes no routes, buys nothing, leaves fights to the
  player, and keeps three months of rent in the bank. A route the player changes by hand is
  the player's until it is handed back.
- **The list of routes** can be sorted and narrowed, and starts with 12. The globe draws those
  brightly and the others faintly; with one route open, only that one.
- **Balance**, Madrid from 1985 to 2000, one run each: worth 0.5 to 1.5 billion dollars, where
  it was 0.7 to 3.5. The manager does about as well as careful play by hand.

#### A fairer China, dearer tickets, and later years (built 2026-12-30)

After a play review from 2000 (Shanghai and Copenhagen).

- **China is smaller from within too** in the early years (`homeLater`), about half as far
  behind as it is for foreign airlines. The Gulf, Poland and Belarus are left as they were:
  a check showed they are hard enough.
- **Tickets above the usual price** drive away ever more people (`DEAR` in `economy.ts`).
  Cheaper ones work as before. The best ticket is now near the usual one almost everywhere;
  before, it was often 45% above it, with aircraft less than half full. This holds in 2026 too.
- **The manager answers sharing offers** if the player gives it a rule: agree or refuse.
  Fights and routes the player runs are still asked about.
- **Idle money.** With 12 routes or more the office says which rented aircraft could be bought,
  what it costs and saves, and does it in one step (`buyOut`). It spends at most half of the money,
  and only on aircraft that will be sold for three more years.
- **Balance**, from 2000 to 2018, one run each: Shanghai is worth 24 million dollars after 28 months and
  Copenhagen 21; in 2018 both are worth 0.6 to 0.9 billion without a second base.

#### After today: new aircraft, bank loans, fair money goals (built 2026-12-30)

After a play review from 2026 (Helsinki and Riyadh, played to 2039).

- **Travel goes on growing** to 2050, by about a third in all: faster in young countries
  (India, Nigeria, Vietnam), slower in old ones (Japan, Germany). After 2050 nothing changes. A guess, not a forecast.
- **Sixteen invented aircraft** come out between 2028 and 2050 (`coming.ts`), each thriftier and
  dearer than what it follows, and today's leave the shop in turn (`LAST_YEARS`). They join a
  player's own list too, whose own aircraft never leave unless they are the game's.
  They have no pictures of their own yet, only the drawn side view and the 3D model.
- **Little money for its size.** From 12 routes on the office says what hard times and dear fuel
  together would lose a month, and how much to keep (`thinOf`: six such months).
- **New loans** (`borrow`): after the first year the bank lends half of a month's tickets and a quarter of
  what the airline's own aircraft are worth, less what is owed, at 3 points above the first loan.
- **Money goals** ask for no more than twice the best twelve months of the last three years.
- **Not done:** the aircraft designer still draws with today's parts, so a player's own aircraft
  slowly falls behind the new ones unless it uses the future shapes.

#### Room to grow, calmer times, better advice (built 2026-12-30)

After a play review of Sydney and Moscow, played from 2026 to 2040.

- **Every country may have a second base**: at home, or in a friendly country nearby (`FRIENDS`
  in `world.ts`), such as New Zealand for Australia or Uzbekistan for Russia. Until then only
  European and North American airlines could, and the others stopped growing after eight years.
- **Good and bad times are weaker** (`events.ts`): fuel 20% dearer or 12% cheaper (was 35% and
  20%), 7% fewer or more travellers (was 11% and 12%). They move the profit about 40% less. A
  fuel contract costs 5% over the usual price (was 8%).
- **What your spare money could do** (`usesOf`, the Office page, from 12 routes): lounges, terminals,
  other airlines, partners and rented aircraft side by side, the quickest to pay back first. It says
  how much to save when the money, less what hard times would cost, isn't enough.
- A computer player that follows this advice had 9.1 billion in Sydney in 2041 and 4.5 in Moscow,
  against 3.0 and 2.0 when it only let the money pile up; with a second base 12 to 13 and 8.8.

#### Harder to stay rich (built 2026-12-30)

A large airline kept 27% of its ticket money, a small one 6%, and nothing got harder with size.

- **A lounge is as large as the airline is at that city** (`loungeCost`, `loungeMonthly`): $8 million
  up to 10 aircraft there, then $2 million more to build and $50,000 more a month for each.
  One built early grows with the airline at no price but the monthly one.
- **Offices of a very large airline** cost more over 40 aircraft (`HUGE`); a second base has its own.
- **Profit tax** (`TAX`): 30% of a month's profit over $8 million, less in earlier years as everything
  was. Money for an aircraft of its own is not taxed. The Office shows it when it is paid.
- Following the advice now ends 2040 with 4.8 billion in Sydney and 2.5 in Moscow (was 9.1 and 4.5),
  with a second base 6.7 and 4.3 (was 13.3 and 8.8), against 2.5 and 1.8 for letting money pile up.

#### Progress, contracts and a new company (built 2026-12-30)

A new airline can't do everything. It opens the rest step by step.

- **It opens by itself** (`progress.ts`, `STEPS`): each step has a milestone (routes, aircraft, reputation,
  contracts, an aircraft of its own finished), many also a first month (`after`: a lounge after 4 months, a
  second base after a year, buying an airline after 3), and opens the moment the airline reaches it, after any
  decision or month (`openMore`). There is nothing to buy and no points to spend. The news says
  what is new and leads to it. Service on board, contracts with small cities and the airline's own
  company are open from the first day. What is open stays open.
- **The Progress page** shows what opens when, and how far that is; *Milestones* is a list of what was reached.
- **What is locked** is refused by `decide` (`lockOf`), and each page says at what milestone it opens.
- **Contracts** (`contracts.ts`): from the state for quiet cities, from companies for seats (an
  aircraft with 8 business seats), and from the state for far cities. New offers every 4 months,
  6 months to begin, paid for each month flown. After 3 months without enough flights the next one
  loses it and 5 points of reputation; a contract flown to its end brings 3.
- **The airline's own aircraft company** (page *Inventor*) has the name that the player gives it. The
  state pays half of its factory, or all of it in Russia, Belarus, China and the Middle East, and a part
  of the work on each aircraft. The rest comes from investors, who also give money for the first
  aircraft and take a quarter of what aircraft earn until they have had half as much more; or
  from the airline.
- **The factory** (`factory.ts`) takes 6 months to build. The first aircraft, a small one, can be
  planned at once, with few extras. When it is finished everything opens: every size, the shapes and
  engines of tomorrow, and drawing each detail by hand.
- **One place to design:** the wizard in the factory. The free designer opens from it, after the first
  aircraft; it is no longer on the start page or the Inventor page.
- **Engines of its own** (`POWER`, `FAN`, `AIM` in `pieces.ts`): the kind (modern or geared; after the
  first aircraft open fan, many small fans, fuel and electric, hydrogen), the size of the fan, and
  what it is best at. A new kind costs money and months once. Each looks different in 3D.
- **The wizard** (`AircraftWizard.tsx`, `planner.ts`) asks five things: size, shape, parts, cabin,
  build. No wing spans or other measurements: the engineers draw it. The five parts (`design/pieces.ts`)
  are body, wings, engines, cockpit and wheels. Each is bought (the usual or the best) or developed: that
  costs more and takes months longer, but is better, cheaper to build, and free for all later aircraft.
  The cabin has larger windows, room for passengers, and inventions, which make people choose it.
  The 3D view comes close to the part in question.
- **While it is built**, the page shows each part, the assembly and the test flights with how far they
  are. A better version of a finished aircraft costs less and is ready sooner. Nine years with a company of
  one's own end 1.1 to 2.6 times richer than without, in six countries: it is meant to be the easier way.
- **Its size** (`BUILDS` in `makers.ts`): a new factory builds 2 aircraft a month, and money makes it
  bigger (4, 8, 14, 22, 32; six months each). The airline pays as much of it as it owns of the
  aircraft that are built, and its partners pay the rest. The page says what a bigger one would bring and
  when the money is back (`growthPays`), or that it would bring nothing. A large aircraft takes the place of three. The airline's own come
  first: it can take what is built in 3 months at once (`mayTake`), at the price of building them.
  Others get what is left, and wait. The Factory page shows how many are built for whom.
- **Others pay more for a better aircraft**: half as much more as it is cheaper to fly than the best like it
  (`Study.more`). The player asks a low, usual or high price (`ASKED`): low is 12% less for 1.9 times the
  buyers, high is 20% more for about half of them. Low is
  good when the factory has room; high is good when it is full.
- **On its own routes** (`fitsOf` in `manager.ts`): the Factory page shows where the new aircraft would earn
  more than what flies there now, and puts it there with one click, on as many routes as pay.
- **Later goals**: aircraft sold to others, and aircraft of its own that it flies.
- A better engine also brings more buyers, so hydrogen is worth its wait.
- **Aircraft of one company share their buyers** (`keeps`), those of the same size most of all. A second
  one helps; a fifth brings little unless it is better. The part that pays for the design brings half as
  much again, but at most 5 points more.
- After 14 years in the USA: 3.5 billion without a company, about 10 with three aircraft and a part of 40%
  in a large one (20 before large ones sold less), up to about 14 for a player who also flies them everywhere.
- **The first flight** (`FirstFlight.tsx`, `scene/takeoff.ts`): the month an aircraft is finished it
  takes off in 3D, and the first orders come in. It is shown once, can be seen again there, and is a still
  picture for those who asked their device for less motion.
- **Airlines from before** keep every step they already use and get all they have come far enough for. Money in parts of makers is paid back.

#### Groups on board (built 2026-12-30)

*On board* is about groups of routes, not one plan for all. A group has a name, its routes, and what is
free, for money or not offered in each class. One click makes *Local* and *International*. A group can
take all flights of a kind (inside a country, short, long), and new ones then join by themselves;
or routes one by one. A route is in one group or none, and its page can change it. Underneath these are
the service plans from before (`service.ts`). The page has two steps: which flights get which group (a choice for
each kind of flights, and for single routes), then what each group offers. In the code, the plans: `use` is a group's kinds, `route.service` a route's own choice.

#### Several airlines a player (built 2026-12-30)

- **Your airlines** (`AirlinesDialog.tsx`) opens from the airline's name at the top of the
  menu, from the menu, from the foot of the Office and from the start screen. It lists the
  player's airlines, up to six: play another, start a new game, start one over, delete one.
- **Each airline stays where it was left**, with its own aircraft and rival lists. A new one
  takes the lists chosen last, so a list with other names is loaded only once.
- **Starting over** keeps the name, country, city, money, colours and lists, and begins again
  on the first day. What the airline had reached stays in the family's comparison once it
  has flown a year, and so does a deleted one.

#### A menu on the left, whole pages and a flat map (built 2026-12-30)

- **The menu** (`Menu.tsx`) stands on the left with the airline's name on top: Office, Map;
  Fleet, Buy aircraft; Routes, On board; Reputation, Makers, Aircraft designer; Family,
  Library. The bank, the date and the buttons for a month, 3 months and a year stay above
  every page. On a phone the menu slides in, and those buttons are at the foot.
- **Every page fills the space beside the menu.** The Office and Reputation are cards in
  columns, the fleet is a grid of aircraft, Routes has the list on the left and new routes on
  the right. Buying no longer needs its "Full screen" button.
- **The map** (`scene/map.ts`) is flat and light, with borders, country names and airports:
  busier ones are larger and show their three letters, quieter ones do so closer up. Drag,
  wheel, two fingers, the + and - buttons or the keyboard move it. It has a search, and
  chips that choose which routes stand out. A city opens its route beside the map. The
  borders come from `world-atlas`, which was already here. The start screens use it too; the
  globe is gone.
- News, questions and warnings stand on top of a page, or in a box over the map. News can be
  put away.

#### Larger aircraft with a warning, harder promises, own aircraft that pay (built 2026-12-30)

After a play review of Minsk, played from 2026 to 2041.

- **The Buy page** suggested only aircraft whose deposit and nine months' rent were under 30% of the bank.
  One up to 55% is now shown too, with a warning, when it earns a quarter more than the best safe one
  (`HINT_RISK`, `HINT_WORTH`). After 30 months Minsk then has 99 million instead of 30 (own money, the same three games).
- **Government promises outside the Gulf**: about a third less money and more places. Belarus 80 million for
  18 countries in four years; Russia 130 for 13 home cities and 12 countries; China 180 for 18 home cities
  and 9 countries; New Zealand 105 for 5 home cities. Steady play takes 13 to 18 months, not 2 to 5; New
  Zealand's fifth city must be flown to on purpose.
- **Small cities, short runways and starts before 2026** keep the old counts, in the Gulf too, and outside the
  Gulf the old money (`gentle` in founding.ts). With 18 countries to reach, every small Belarusian city failed.
- **An aircraft of its own**: the airline gets one and a half times its part of what sales bring (`LEAD`), and
  repairs cost a third less (`OWN_UPKEEP`). With a part of 5% in 2041: Minsk 6.9 billion against 5.3
  without, Warsaw 7.0 against 6.4, New York 12.2 against 9.5. A part too large for the bank still slows growth.

#### Owning pays again, the second base is advised, harder Gulf deals (built 2026-12-30)

After a play review of Doha, played from 2026 to 2041.

- **What the airline's own aircraft cost is not taxed**: a tenth a year for ten years (`untaxedOf`).
  With the tax alone, rent was spared and buying was not, so buying lost a third of the airline's worth.
- **Buying rented aircraft waits** in the advice while a terminal, an airline or a base can be saved
  for within two years (`WORTH_WAITING`): those pay back in 2 to 5 years, aircraft in 9 to 13.
- **The second base is in the advice** (`bestBase`): the best of the ten largest cities it may have, with
  what its five best routes would bring. It grows far beyond those five.
- **Government money in the Gulf** is about a third less (Qatar 250, the Emirates 230, Saudi Arabia 210
  million, before the city's part) and asks for 36, 32 and 24 countries in four years. Before 2026
  few far routes pay, so earlier starts keep the old counts (`early` on a promise, `askedIn`).
- Following the advice from 2028 ends 2040 with 11.3 billion in Doha (own money), 8.7 in Sydney, 5.7 in
  Moscow; with the Qatari government 11.7, against 3.0 when the money only piles up.

#### What sets countries apart (built 2026-12-28)

Decided by the owner. The rules are in `airline/world.ts` (`cheapFuel`, `mayBase`,
`makingIn`), and the first screen lists them for each country.

- **Cheaper fuel at home.** The United Arab Emirates, Qatar and Saudi Arabia 25%,
  Russia and Belarus 20%, China 10% (it buys most of its oil abroad). Half of a
  return flight's fuel is bought at home, so a route saves half of that. The Gulf
  states ask for more in return: more countries or cities, and a profit in year 5.
- **A second base for western airlines** (since 2026-12-30 for all, see above). Airlines from the European countries may
  open one in any country of the European market, American and Canadian ones in
  another city at home. It needs 5 routes first, costs $30 million to open and
  $450,000 a month. At first 15% fewer people choose the airline there; after two years it is
  as well known as at home (`familiar`). It has an office of its own, so growing there is cheaper
  than at home, and the shop's advice looks at both cities (2026-12-29). A route keeps where
  it starts (`from`), so the same city can be flown to from both. One base at a time;
  closing it ends its routes. With the first numbers ($6 million, no fewer people) it
  doubled or tripled a western airline, so everybody would have had to open one.
- **Aircraft companies** only in the west, Russia, Belarus and China. In the west the
  airline pays, and the world buys; an American one sells most, and a French one costs
  10% less. In the other three the state pays 30% and takes the first aircraft, but
  others buy about half as many. Airlines from elsewhere can order early and own up to
  30% of a maker.
- `regions.test.ts` checks the rules, and the computer player opens a second base too.

### Phase 0 — Does it work? (built, waiting for the owner)

The prototype. What is left is to find out:
- how it runs on a weak laptop, a tablet and a phone (aim: 30 frames a second
  while turning, and a slider that doesn't feel stuck);
- whether the family enjoys it and comes back to it.

**Go on if** both answers are yes. If only the speed fails, try a plain
background without the hangar and its reflection before giving up.

### Phase 1 — Airline briefs (built 2026-12-27, waiting for the owner)

Creative Mode has no aim: after two or three aircraft there is nothing to try
for. A brief is an airline's request, for example:

> 150 seats or more, 5,000 km with a full cabin, a runway of 2,000 m, gate
> size C. Lowest fuel per seat wins.

- Eight to ten briefs, easy to hard, each with limits to meet and one figure to
  do best on. They cover different answers: a small airport, a long ocean
  route, a crowded short hop, a cheap metal aircraft.
- The brief sits beside the figures and shows, live, which limits are met.
- A design that meets them all gets a score. Creative Mode stays as it is,
  beside the briefs.
- Every brief must be possible, and must not be won by pushing one slider to its
  end. A test searches for the best answer to each and checks both.

**As built** (`briefs.ts`, `Briefs.tsx`):
- Ten briefs from invented airlines: three easy, four harder, three hard. The aim
  is least fuel, the cheapest seat to fly, the lowest price or the most seats.
- The airline sets the distance and the size of the order. The helper is closed
  while a brief is open. A new aircraft starts in the airline's colours.
- 100 points match the best aircraft a long search found; a tenth worse costs 25.
  70 points earn two stars and 90 earn three. More than 100 is possible.
- The server keeps the best aircraft for each brief with its score. The score is
  worked out again each time, so it always follows the formulas.
- `npm run aviation:briefs --workspace packages/engine` searches again (about 40 seconds) and must be run after any
  change to a formula or a brief; the tests fail until it is.
- The search improved the briefs themselves: "fastest wins" was won by one slider,
  and "lowest price wins" by stub wings, so neither is asked for on its own.

### Phase 2 — Into the games app (built with A5)

What was planned; what was built is under On the server.


- The move described under Where it runs, a lobby card, English and Russian,
  and the largest aircraft fitting on a phone.
- **Designs on the server**, a member's own: opened from any device and in the
  backups. `aviation_designs`: id, owner, name, the design as JSON, the formula
  version, times.
- The server checks every field against the sliders' limits, and never stores a
  figure the browser sent.
- **A family leaderboard for each brief.** The browser sends the design; the
  server works out the score itself, as it does for the arcade games.
- When the formulas change, scores are worked out again from the stored designs.
  A design that no longer meets its brief says so.
- Old saves in the browser are not brought over: only the owner had any.

### Phase 3 — More to design

In this order, each useful alone:
1. **Compare** two designs side by side.
2. **Families:** a longer or shorter aircraft from the same wing and engines,
   with the shared parts shown.
3. **More aircraft:** turboprops, freighters, business jets.
4. **A closer look:** better materials and detail, a daylight apron as a second
   setting.

### Phase 4 — The manufacturer (now A4)

A career, kept on the server like a football world. You have money, a design
takes time and must be certified, and computer airlines order what suits their
routes at a price they can pay. Here, and not before, these start to matter:
suppliers against your own parts, avionics, shared components, factories.

It needs a plan of its own, written after phase 3, with a balance test like
football's before any screen is built.

### Phase 5 — The airline (now A1 to A3)

Airports, routes, timetables and passengers, using OurAirports for real
geography. Its own plan too, and only if phase 4 is fun.

**On the ideas list, not planned:** supersonic and other experimental aircraft,
crews and training, mergers, several players in one
world, content packs.

## On the server

*Built in phase A5.*
- **The server plays too.** The browser plays a decision at once and sends it; the
  server plays the same decision with the same engine and keeps its own result. It
  never stores an amount the browser sent.
- **Decisions go in order.** Each batch names the revision it follows. If the answer
  is lost, the browser asks where the airline stands and carries on. If the airline
  moved on elsewhere, for example on a phone, the page loads that one and says so.
- **Without a connection** the game can go on for a while: it says that nothing is
  saved yet and keeps trying. What was not sent is lost if the page is closed.
- **Up to six airlines** for each member, one of them open (`playing`). Each keeps its own
  lists in `lists`; `aviation_lists` holds what the next one starts with. Ended airlines keep their name and yearly
  worth for the comparison, not their whole state.
- **The family comparison** ranks each member's best airline by its worth now, or at
  the end of year 1, 3, 5 or 10, so that playing longer is no advantage by itself. An
  airline that ever used the member's own lists is marked. Under it are the best
  scores for each brief.
- **The library** holds lists of aircraft, engines (only who makes each and its name; what it does stays) and rival airlines, each with a name. Any
  member adds one, everyone sees it, downloads it and may play with it; who added it, or
  an admin, deletes it. Playing with a list takes a copy, so changing or deleting it in
  the library changes nobody's game. Up to 20 lists a member. `aviation_library`.
- **Own lists and designs** belong to a member, up to 100 designs. Aircraft an airline
  already flies stay in it when their list is taken away.
- Everything is in the games database, so it is in the games backup.

## Buying aircraft and cabins

- **The cabin studio** (`CabinStudio.tsx`, 2026-12-31) takes the whole screen: the plan of the seats on top,
  tabs for ready-made cabins, seats, screens, USB and Wi-Fi, lighting and food below, and at the side how
  passengers rate each class and what the cabin brings on a route. Every answer is a card with a picture
  taken of the cabin itself: it is built in 3D (`scene/cabin-parts.ts`) and photographed with the light from 28
  sides, one picture after the other (`scene/cabin.ts`), and says what it changes in a month.
- **On board has such pictures too** (`scene/served.ts`): every service is laid on a table, in three kinds:
  plastic in economy, china in business, the best in first class. What is not offered is faded. Before
  screens at the seats, films are on one for all.
- **New in a cabin:** slim or soft economy seats, economy plus (more legroom, a dearer ticket on long
  flights, and its spare seats go to economy), beds with a door, large screens, USB and sockets, coloured
  light. They stand at the end of the code (`-xsu2l1dp3`), and only when they are there, so older codes stay
  as they are. Each has its first year (`FITTED_SINCE` in `times.ts`).

- **The showroom** takes the whole screen: a catalogue with pictures (filter by kind and
  by a city it must reach, four ways to sort), then one aircraft with its cabin.
- **A cabin** is legroom, the part given to business class, armchairs or beds, films and
  music, food and Wi-Fi. The seats are drawn from above. There is a limit on seats.
- **Four ready-made cabins** beside the maker's own, and up to twelve of the player's
  own, saved by name and good for any aircraft.
- **Try it on a route** compares the cabin with the maker's before paying.
- Rent, buy or order early, up to ten at once. Aircraft already owned or rented can get
  another cabin; if all of them change, their routes go along.
- **How it is kept:** an aircraft with another cabin is its own model, written
  `ax180~30-10r-111` (`airline/cabins.ts`). A plain id is the maker's cabin, so older
  airlines and the balance stay as they were.
- **Balance:** the best cabin earns about 0.1 to 0.3 million dollars a month more than the
  maker's. Tight cabins win on short flights, beds on long ones; a test keeps it so.

## Names and pictures

- Countries, cities and airports are real places. The globe's coastlines are Natural
  Earth's, in the public domain. No borders are drawn.
- The repository is public. It ships fictional makers, aircraft, engines and
  airlines only: no real names in the game, no logos, no photographs.
- Real aircraft appear only as figures in the tests.
- A player may type any name and choose any colours. Uploading a logo waits for
  phase 3 or later; the football picture store could hold it.

## What changed from the proposal

- **Airline briefs were added.** The proposal's first release was an editor
  with no aim.
- **The first release is much smaller.** The proposal's phase 1 had eight
  screens, nine kinds of aircraft, versioned components, families, liveries and
  import packs.
- **Suppliers, avionics and components wait for phase 4.** Without money they
  change nothing.
- **Designs are kept on the server, not in the browser.** The proposal was
  local-first. The other long games here are not, and a browser's storage is in
  no backup.
- **No component versions.** A design holds everything it needs, so nothing can
  change it from outside.
- **No export or content packs** until someone asks for them.
- **Computer airlines come before the world.** The proposal put a whole
  simulated world before the first airline.

## Open points

For the owner:
- **When does it join `main`** and a release? Try it on slower devices first.
- **Briefs:** are they fun, and is the scoring fair?
- **Phones:** full editing, as now, or looking and small changes only?
- **The name** in English and Russian. "Aviation Dynasty" is the working title.
