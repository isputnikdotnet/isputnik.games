# Football Dynasty — plan, 2026-12-16

A football (soccer) management game for one player, id `football`. You run a
small club at the bottom of a four-division pyramid and try to take it to the
top over several seasons. You build the squad, set the tactics, watch the team
play, buy and sell players, keep the books and grow the ground. The matches play
themselves, decided by the players' abilities, your tactics and a seeded random
draw. You never steer a footballer.

**Build a team. Set tactics. Watch. Improve. Get promoted.**

Status: phase 1 (core engine) built 2026-12-16 in `packages/engine/src/football/`,
with `npm run football:season` and `npm run test:football-long`. Still owed from
phase 1: the speed measurement on the NAS (on the dev PC a match takes about
2 ms, a date about 150 ms, a season about 6 s), AI clubs sacking managers, and
the per-position roles in tactics.

Phase 2 (playable career), first part, built 2026-12-16: the server
(`apps/server/src/football.ts`, `football-routes.ts`, four `football_` tables)
with the date guards and the half-time pause; the web pages (`apps/web/src/games/football/`:
your careers, club offers, Club, Squad, Tactics with your own line-up,
Fixtures, Competitions, Finances, and the match page with commentary told
minute by minute, the half-time talk and the full-time report); the lobby card;
English and Russian. Basic transfers followed the same day (Transfers page,
`packages/engine/src/football/transfers.ts`), then the 2D view
(`apps/web/src/games/football/replay.ts` and `Pitch.tsx`), then the board:
objectives, warnings, dismissal, AI managers sacked, job offers, and a Board
page (`packages/engine/src/football/board.ts`, `apps/web/src/games/football/board.tsx`).
Phase 2 is complete. AI clubs sacking managers, owed from phase 1, came with
the board.

This plan replaces `newgameproposal/isputnik-football-dynasty-proposal.md`. It
takes in the design and technical review of 16 December 2026
(`football-dynasty-plan-review.pdf`). What changed, and why, is at the end.

## Principles

- **One authority for a result.** A match is simulated from a seed and a
  rules version into an event log. The score, the statistics, the commentary
  and the 2D view are all read from that log. Nothing on screen decides
  anything. A match may be simulated in segments (see Half-time), but a
  segment, once played, is never redone.
- **Same rules for everyone.** AI clubs pick teams, spend money, make
  transfers and take half-time decisions under the rules and budgets the
  player has. No hidden money.
- **Explainable outcomes.** A strong team usually wins, but not always. When
  a weakness costs a match, the match screen and statistics show where.
- **The books always balance.** Every pound moves through a ledger, and a
  transfer moves a player, the fee and both budgets in one transaction.
- **Progress is earned.** Promotion brings money and reputation, not a new
  stadium. A ground grows only when the club pays for it.
- **Fictional by default.** No real clubs, leagues, competitions, players,
  crests or photos (see Branding).

## What is new for this platform

Every game so far is a match between two seats (`GAMES`), an arcade run
(`ARCADE_GAMES`) or a puzzle (`SOLO_GAMES`). Football is a fourth kind: a
**world** that lasts for years of game time and belongs to the member who
started it. It needs:

- its own engine folder, `packages/engine/src/football/`, pure and JSON-only
  like every other game (no DOM, no Node APIs), seeded with `randomStep`
  from `random.ts`;
- its own server module, `apps/server/src/football/`, and tables in
  `schema.sql` prefixed `football_`;
- its own web folder, `apps/web/src/games/football/`, with a lobby card that
  opens "your worlds".

**The server owns the world. Nothing is stored only in the browser.** A world
is rows in the games database:
- it is backed up and restored with the container like everything else;
- it can be opened from any device;
- a shared world later is "two clubs in one world", not a second storage
  system.

The cost is that football doesn't work offline, unlike the board games. Its
lobby card says so when the server can't be reached.

There is no .NET, no GPU and no outside AI service anywhere.

## The world

- **Four divisions and all 92 clubs** in every world. There is no smaller
  quick-start world. Double round-robin, 3 points for a win and 1 for a draw:

  | Tier | Name (en / ru) | Clubs | Matchdays | Matches |
  |---|---|---:|---:|---:|
  | 1 | Premier Division / Высший дивизион | 20 | 38 | 380 |
  | 2 | First Division / Первый дивизион | 24 | 46 | 552 |
  | 3 | Second Division / Второй дивизион | 24 | 46 | 552 |
  | 4 | Third Division / Третий дивизион | 24 | 46 | 552 |

  That is 2,036 league matches a season. The names are generic and live in the
  locale files, not in the engine. The engine knows tiers by number.
- **The calendar.** A season has 46 match dates, some of them midweek. Tiers
  2–4 play on every date. The Premier Division's 38 rounds sit on 38 of them,
  spread evenly, and rests on the other 8. A date therefore has 36 or 46
  matches. Cups, when they come, take dates of their own.
- **Cups** (*as built, phase 5*, `football/cups.ts`): the National Cup and
  the League Cup, every club in both.
  - The 36 best-placed clubs (by division, then reputation) get a bye into
    the second round; the other 56 play the first for the 28 places left, so
    the second round has 64.
  - Each round is drawn when the one before is played, from the world's seed;
    the club drawn first is at home.
  - One match a tie, with extra time and penalties; the League Cup's
    semi-finals have two legs. Finals are at a neutral ground, the gate
    shared.
  - Prize money for each round won, more in the National Cup (£1.8M to its
    winner, £800k to the runner-up) than the League Cup (£900k, £400k).
  - Dates: each round has a midweek date of its own between two league
    weekends (never a week with a midweek league date); the National Cup's
    final is the Saturday after the league ends, before the playoffs. A
    season is 64 dates: 46 league, 15 cup, 3 playoff, numbered in order
    (`calendar.ts` keeps the list; `leagueBefore` turns a date into a
    matchday). The transfer window and the TV payments still count league
    rounds.
  - Worlds saved before the cups (rules 1) are renumbered when loaded and get
    the cups whose first round is still to come that season.
  - When the member's club has no match on the next date, Next plays straight
    to the day before its next match.
- **Promotion and relegation**, the proposal's rules:
  - 3 up and 3 down between tiers 1 and 2 and between 2 and 3; 4 between 3
    and 4.
  - Tiers 2 and 3 promote the top two automatically and hold a playoff for
    3rd–6th.
  - Tier 4 promotes the top three and holds a playoff for 4th–7th.
  - Playoffs are two-legged semi-finals and a one-off final.
  - Ties are broken on goal difference, then goals scored, then
    head-to-head, then a seeded draw.
- **Overlapping quality.** Squads get better tier by tier on average, but the
  ranges overlap: the best tier-4 squads match the weaker tier-3 ones, and so
  on up. A promoted club starts near the bottom of its new division, not
  hopeless, and a good signing or two can keep it up. The season runner
  measures this in phase 1.
- **Generated content.** Every new world is generated from one seed:
  - Club names come from town-name parts plus a suffix (Town, United, City,
    Rovers…), in en and ru.
  - Crests are SVG, built from a shield shape, two colours and one emblem
    from a small drawn set.
  - Player and manager names come from name pools by nationality.
  - A stadium (see Stadiums) and its capacity follow the club's reputation.

  There are 25 senior players a club (about 2,300 in all), plus generated
  free agents.
- **A season**: preseason → 46 dates (the transfer window is open in
  preseason, the first four dates and around the halfway point) → playoffs →
  end of season. The end of season handles promotion and relegation, prize
  money, contract expiry, aging, development, retirement and new players.
- **A world runs forever.** You start in tier 4, there is no last season, and
  time moves only when you press Play. History keeps every final table,
  champion and promotion.

## Players

About 14 attributes on a 1–20 scale:

| Group | Attributes |
|---|---|
| Physical | pace, stamina, strength |
| Technical | passing, dribbling, shooting, tackling, heading, goalkeeping |
| Mental | vision, positioning, composure, work rate |

Each player also has:
- age, nationality and preferred foot;
- positions, each with a familiarity (natural / can play / poor);
- potential, hidden and shown as a range;
- fitness, morale, injury and suspension;
- wage, contract end and value.

A player's **rating** is computed for a position from the attributes that
matter there. It is shown, never stored, so no single "overall" number drives
the engine.

**Development.** Players under 24 grow toward their potential, faster when they
play. From 30, physical attributes decline. Players retire between 33 and 38.
Each summer, new 16–18-year-olds join every club's youth intake (2–3 a club)
and the free-agent pool, sized so the population stays steady.

**Squad floor.** A club never falls below 18 senior players, including 2
goalkeepers. Before a date is played, a club under the floor signs free agents
on minimum terms: AI clubs do it themselves, and the player is asked first.

### The academy

*As built (phase 5), `football/academy.ts`:*
- A level of its own, 1–5, built on the Ground page (£200k, £600k, £1.5M,
  £4M for levels 2–5, six dates each); each level above the first adds £8k
  to the season's upkeep.
- Each summer the member's academy puts forward 2 + its level prospects, on
  youth wages. A higher level brings better ones (+0.35 level and +0.45
  potential a level) and reads their potential more closely (±3 at level 1,
  ±0.8 at level 5).
- The member signs the ones wanted (a squad place each) or lets them go, on
  the Training page; at the season's first match the rest leave.
- AI clubs take two or three youngsters straight into the squad, as before,
  so the world's balance doesn't move.
- The training ground no longer brings better youngsters: that is the
  academy's now. It keeps its lift to the coaches.

### Observer mode

*Built in phase 5.* A world without a manager can be watched instead
(**Just watch** on the careers list). The dates play on as they would around
a club of yours, and each date has a **match of the day**: the one between the
best-regarded clubs of the highest division playing that day (cup and playoff
dates too). Its log is kept like your own match's, so it can be watched on the
2D pitch, and **Matches of the day** lists this season's. The observer sees the
competitions and every match of the day, but no club's pages, and gets no board,
objectives or job offers. **Take a club** at any time ends watching, with the same
Third Division offers as a new career; an out-of-work manager has to take a job
and cannot watch instead.

## Managers

Every club has a **manager**, generated with the world. The AI uses them to
run its club. Each has:
- a name, nationality and age;
- a preferred formation and a style (possession, direct, counter, defensive);
- tactical skill (1–20), which decides how well their half-time and
  substitution choices fit the match;
- a personality (thrifty, ambitious, youth-minded), which steers the club's
  transfers.

At your club the manager is **you**. The club's own manager card is replaced by
your career record. Managers move: an AI club that misses its board objective
badly can sack its manager and appoint a free one, which changes how that
club plays.

Coaches who improve players (with development, fitness, discipline and
motivation) come with Training in phase 3, where those attributes have
something to act on.

## Match engine (`football/match.ts`)

Not a positional simulation. A match is a **chain of possessions** across
five pitch zones (own box, defence, midfield, attack, opponent's box), each
split into three lanes (left, centre, right):

1. A possession starts from a kick-off, a goal kick, a turnover or a set
   piece. Its zone and lane depend on how it started.
2. Each step, the team in possession picks an action (pass, carry, cross,
   shot, clear) by weights from the tactics, zone and lane. The engine picks
   the players involved by position and role. The defending side's
   matching player contests it. Attributes against attributes, plus a draw,
   decide whether the ball advances, moves across, stays or is lost, or
   whether there is a foul.
3. A possession ends in a shot (on target, off target, blocked, saved, goal),
   a turnover, the ball going out or a foul. Fouls may bring a card, a free
   kick or a penalty.
4. Possessions consume match time. Fatigue builds by work rate and pressing,
   and lowers physical attributes as the match goes on. Injuries are rare
   seeded draws.
5. Substitutions follow the manager's plan: yours, or the AI manager's rules
   (tired, booked, chasing a goal).

The **log** records every possession, and each step within it:
- the zone and lane where it ended;
- the players involved and the outcome;
- a small movement hint (forward, back, wide, inside).

It also records every shot with its chance quality (xG), and cards, subs and
injuries. The zone, lane and hint are there from phase 1 so the 2D view can
draw the ball without guessing. Adding them later would mean changing the
engine and invalidating saved logs.

**Tactics** that change the weights:
- formation: 4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2
- mentality: 5 steps from defensive to attacking
- tempo, width, pressing and defensive line: 3 steps each
- a role per position where it matters (full-back attacking / defending,
  striker target / runner)

Home advantage is a small boost to the home side.

### Half-time

A match is simulated **in two segments**:

1. The first half runs from the seed.
2. At half-time the match is a plain-JSON state: score, minute, who is on,
   fatigue and cards. Both managers can change tactics and make up to three
   substitutions; the AI manager decides by its tactical skill.
3. The second half runs from that state, with a seed derived from the match
   seed and the segment.

The first half's log is already written and never redone, so the log stays the
single authority. A club that makes no changes gets the same result as one
straight run. Without them, playback could only ever be read-only.

**Changes at any minute** (built in phase 5). While you watch your own match in
normal time, **Change** stops it at the minute on the pitch. The match is kept
as it stood at your last change (kick-off, half-time or an earlier change), is
played again from there up to that minute, which comes out the same because a
period's stoppage time is drawn once and kept in the state, and then your change
is made and it plays on. So nothing you have seen changes, and a stop with
nothing changed gives the very match you would have had. After half-time the
second half is played but kept open: it counts, and the rest of the date is
played, only once you have seen it to the end or chosen **To full time**. Leave
the page and the club page offers **Back to your match**; the match page then
shows it only up to your last change. Not in extra time.

Matches you don't watch (every other match, and your own with **Skip**) take
both halves at once, with each manager's half-time decision made by rule.

### Calibration and balance

These are tests, not hopes. Over 10,000 seeded matches between evenly
matched sides, the averages must land in these ranges (taken from English
league seasons, rounded):

| Measure | Target |
|---|---|
| Goals per match | 2.5–2.9 |
| Home win / draw / away win | 43–47% / 24–28% / 27–31% |
| Shots per team | 11–14 |
| Yellow cards per match | 3–4.5 |
| 0–0 draws | 6–9% |

Three more runs:
- A side 3 points better on every attribute wins roughly 65–75% of the time,
  so the gap matters without being certain.
- **Tactics tournament.** Equal squads play every formation and style against
  every other, 1,000 matches a pairing. No combination may win more than
  about 60% against the field. A dominant setup is an exploit to fix.
- Half-time changes help when they fit the match and cost when they don't.
  Measured, not assumed.

### Speed and storage

These are targets to measure on the owner's NAS in phase 1, not proven
numbers:
- one match under 5 ms;
- one date (46 matches) under half a second;
- a whole season under a minute.

If a date is slow, simulate on a worker thread. Fewer steps per possession is
the first lever.

**What is kept**:
- Full event logs only for matches your club played (and, later, matches
  you open).
- For every other match: score, scorers, cards and a statistics summary.
- Old seasons keep your matches' summaries and drop their full logs after
  **two seasons**, unless you starred a match.

**No exact replay of the past.** A match's seed alone can't reproduce it:
lineups, attributes, fitness and tactics change afterwards. Keeping those
inputs for every match would cost more than the logs. What is kept above is
the record.

Keep one world's season under about 5 MB, so a family's few worlds stay well
within the 512 MB backup cap.

## Money (`football/finance.ts`)

A ledger per club: each entry has a date, an amount, a kind and what it refers
to. The cash balance is the sum. Budgets are limits on spending, not extra
money: the board sets a wage budget and a transfer budget each summer from the
cash balance and expected income.

| Income | Expenses |
|---|---|
| Tickets (attendance from reputation, form, division, capacity) | Player wages, weekly |
| TV money by division, paid monthly | Ground upkeep (grows with the ground) |
| Prize money by final position | Transfer fees |
| Player sales | Stadium work (phase 4) |
| Board loan (emergency, see below) | Loan repayments |

Starting sizes are by tier and balanced with the season runner. For a sense of
scale, take the proposal's ranges and divide by about 10: tier 4 has a few
hundred thousand a year, tier 1 tens of millions. Money is virtual and has no
real value.

**When money runs out.** Every step is a news item, and AI clubs go through
the same ladder:
1. **Warning.** The board warns when the balance is forecast to go below zero
   before season end.
2. **Board loan.** When it does go below zero, the board lends enough to
   cover the next month's wages. The loan is repaid from income at a set rate.
3. **Transfer ban.** No signings except free agents on minimum terms while
   the club is still below zero after the loan.
4. **Forced sales.** The board sells the highest-value players it can until
   the balance is back above zero.

A club is never removed from the league for money.

**The board** sets one objective each season (for example avoid relegation,
mid-table, playoffs, promotion or win the title), from the club's reputation
against the division. Missing it badly brings a warning first. Two seasons of
that and you are dismissed.

*As built (phase 3, board requests):*
- The member may ask for more transfer funds or wage room once in each half
  of the season (before and after the winter window opens). The board's
  faith is 0–100:
  - starts at 55;
  - +15 when on course, −10 behind, −25 well behind;
  - last season's verdict at this club: +10 met, −5 missed, −15 badly;
  - −20 for each warning;
  - the manager's reputation against the club's, from −10 to +15.
- The board gives what the bank allows (fees up to 70% of cash, less the
  budget; wages up to a week's share of expected income plus cash spread
  over two years): all of it at 70 or more, half from 45, none below.
- It never gives more than was asked, and the grant lasts until the budgets
  are set in the summer. A grant is a board message.
- Money moves between the budgets at any time, at the weeks left in the
  season: fees into a weekly wage, or wage room back into fees. Wages can't
  drop below the bill, and the transfer budget can't pass the cash.

*As built (phase 2):*
- The objective comes from the club's rank by reputation in its division:
  the top club of the Premier Division is asked for the title; in the
  divisions below, the top few for promotion, the next for the playoffs;
  then the top half, a safe mid-table finish, or survival. It is fixed at the
  start of the season and judged at its end.
- Missing it "badly" is finishing at least a fifth of the division (3 places
  at least) below target, or going down with any objective but survival.
  Meeting it clears the warnings; a plain miss keeps them.
- AI clubs follow the same rule and appoint a free manager. The free pool
  keeps at least 8 and at most 20. Over 30 seasons that sacks 0 to 9 managers
  a season out of 92.
- The member's reputation starts at their first club's and moves each season
  by the finish against target (at most ±6), the verdict, and promotion,
  title or relegation. In work, offers come when it is 10 or more above the
  club's, from clubs up to a few points above it; they lapse at the first
  match. Dismissed, two or three offers always come, mostly a step down, and
  a job must be taken to go on.

**Job offers.** Clubs whose expectations fit your record may offer you a job.
They do so when you are dismissed, and they can also offer at season end when
your reputation has grown, if job offers are on in the world's settings.
Taking one moves you to that club in the same world. Your career record goes
with you.

*Found in the 30-season runs (2026-12-16):* wages priced on a player's level
alone outran income in three ways, and a third of clubs ended up owing their
board. So: a new world starts every club's wage bill at 80% of its expected
income; wages and values are priced against the world's own level (the mean
of every club's best fourteen, against where it began), so better players
over the decades don't price everyone out; and every contract carries a
relegation clause (pay ×0.55 down from the Premier, ×0.65 from the First,
×0.75 from the Second). With those, 0–3 clubs hold a board loan in a season.

## Transfers

Basic transfers are in phase 2; the full market comes in phase 3.

**Phase 2 (basic):**
- A transfer list of players other clubs will sell, each at an asking price.
  Buying at that price is accepted if the player agrees to the wage the club
  sets, from the player's level against the club's.
- Selling: list a player or set a price. AI clubs bid on listed players they
  need and can afford.
- Free agents at any time, on the wage they ask.
- AI clubs fill weak positions and sell surplus under the same rules.

*As built (phase 2):*
- The list is every player beyond a selling club's best fourteen, at clubs
  with 21 or more, at 1.1 × his value. Free agents ask no fee.
- A player won't drop two divisions, or join a side whose best eleven is more
  than 2.5 below his level; one division down, he asks a fifth more in wages.
  The fee must fit the transfer budget, the wage 105% of the wage budget, and
  the squad its 28.
- Listing: AI clubs that would start the player, can pay, and are no more than
  one division above bid at the asking price, after each date of an open
  window; a price over 1.3 × his value draws none. Bids lapse after two dates
  or when the window shuts. Half of any fee received goes back into the
  transfer budget.
- Releasing a player costs half the wages left on his contract. Neither a sale
  nor a release may take the squad below 18.
- The summer window's AI business (filling gaps, buying, trimming to 26) no
  longer touches the member's club; only the squad floor is kept for it.

**Phase 3 (full):**
- negotiation (bids, counter-offers, add-ons, wage talks)
- contract renewals
- loans
- scouting (attributes shown as ranges until scouted)
- players weighing playing time and ambition

*As built (phase 3, contracts and talks):*
- Any player at another club can be talked about, not only the listed ones,
  except a club's three best and anyone at a club with 19 or fewer. The
  asking price is the list price, or 1.5 × his value (0.6 of that in the last
  season of his contract).
- A move is two talks: the fee with his club, then his wage and length with
  him. Nobody says what they'd settle for. Each refusal comes with a counter,
  12% over it the first time and 5% the second. A third refusal, or an offer
  under 60% of it, ends the talks until the next window. A listed player's
  club never counters above its list price.
- Add-on: a sell-on share of 10, 20 or 30%. Each 10% counts as 5% of his
  value toward the fee, and the selling club is paid that share of the next
  fee he goes for.
- What a player wants comes from the going wage for his level and age, the
  part he'd have at the club (key, regular, squad or fringe), his ambition
  (1–20, fixed per player from the world's seed), how far the division sits
  below his level, and, for a renewal, his mood. Each season off the length
  he'd like costs 6% more. The ambitious won't drop two divisions below their
  level, and a young ambitious player won't sign to sit at the back of the
  queue.
- Renewals: in a contract's last two seasons; the length is seasons added
  after the current ones. To stay, a player asks the going rate for his part
  in the side and no less than he earns now, unless he has dropped down the
  order or is past 31. The member renews by hand: whoever isn't renewed
  leaves when the season ends, with reminders after the winter window and two
  league dates from the end.
- AI bids come in at 80–100% of the list price, and each bidder has a ceiling
  a little over it. "Ask for more" within it sells; over it, the bidder comes
  back once with its ceiling, then walks away. Now and then a club asks about
  an unlisted player at 1.05–1.25 × his value.
- Playing time: a player who would start on level and isn't picked loses
  morale each date. After ten dates or so he says he is unhappy, and below 15
  he won't renew. Morale moves a player's attributes by up to ±3% in a match.

*As built (phase 3, loans):*
- A loan runs to the end of the season; the borrower pays the whole wage.
  Nothing else changes hands, and the player comes home in the summer.
- The member may borrow up to four players, in an open window, from beyond a
  club's best fourteen at a club with more than 20, never two divisions
  down. The player must be within 1.5 of the member's starters in his group
  (he goes to play), and his wage must fit.
- The member may offer players for loan, up to six out at once. After each
  date of an open window, a club in the same division or lower that would
  play him and can pay him may ask (a youngster up to 21 is taken to bring on,
  within 2.5 of its starters; an older one within 1.5). Lent players can
  still be renewed while away.
- Borrowed players can't be sold, listed, released or renewed by the
  borrower. AI clubs don't lend to each other.

*As built (phase 3, scouting):*
- The member sees their own players (and those they have lent out) as they
  are. Anyone else is a guess: the level as a range 2.4 wide, each attribute
  as a range 4 wide, and potential 6 wide. Each range holds the truth but
  is off-centre by a set amount for the season, so looking again tells
  nothing. The value shown is worked from the guess.
- A scout's report costs £1,500 in the Third Division, £3,000 in the Second,
  £8,000 in the First and £25,000 in the Premier (ledger "Scouting"). It holds
  for the season it was bought and the next.
- The guess hides the level in the market, on player cards, in talks and in
  the match view. Asking prices, demands and list prices are the real ones:
  talks can give away what a report would.

## Stadiums

Every club's ground is drawn, not photographed: an SVG built from its stands.
Each of the four sides has a size (none, terrace, small stand, large stand,
two-tier), a roof and floodlights. A pitch-level view and a small plan view are
generated from the same description. Capacity is the sum of the stands.

The look follows what the club has built:
- a tier-4 ground is a terrace or two and a small main stand;
- a Premier Division side that has invested is a bowl under lights.

The colours come from the club's crest. The same club looks the same on its
Club page, before a match and in the 2D view's surround.

**Growing a ground (phase 4).** You pay for one side at a time, the work takes
a number of dates, and while it lasts capacity drops on that side. Promotion
never changes the ground by itself: a newly promoted club keeps its modest
ground until it pays to grow it. AI clubs build by personality and money.

*As built (phase 4, the ground):*
- One project at a time, paid from the bank when it starts:
  - one size up on a side, at £600 a new seat plus £60k, taking 3 + 3 × the
    new size in dates; a new stand is roofed from a small stand up;
  - a roof, at £40 a seat plus £30k, taking 4 dates;
  - floodlights, £250k, taking 3 dates;
  - the next training-ground level, £250k / £800k / £2M / £5M for levels
    2–5, taking 8 dates.
- While a stand is rebuilt, its side holds half. Work left at the end of the
  season is finished in the summer.
- The crowd is the seats in use filled as before, up to what the club's name
  draws: 66 × reputation^1.55 (about 11k at 28, 33k at 55, 53k at 75). A
  bigger ground pays once the name can fill it. The Ground page shows both.
- Reputation drifts a little (at most ±1 a season) toward what the ground
  stands for.
- Upkeep is £5k + £10k a training-ground level + £14 a seat a season. The
  division's usual training ground (level 2 below the Second Division, 3 in
  it, 4 in the Premier) keeps upkeep where it was. Each level above 2 adds a
  point to every one of the member's coaching skills.
- The member's training ground also brings better youngsters through: each
  level above 2 adds 0.4 to their level and 0.5 to their potential, and from
  level 4 one more comes through each summer. The Training page says so.
- Each summer a club's reputation moves by three parts:
  - the pull of its division (15% of the gap to the division's usual name);
  - where it finished (±3 from top to bottom);
  - the ground (at most ±1).
  The Board page's "The club's name" card shows last summer's move part by
  part, and what the name decides: crowds, the players who will join, the
  board's objective, and the clubs that want the manager.
- AI clubs build a side, smallest first, when the name draws 30% more than
  the ground holds and the bank holds three times the cost. The chance is 25%
  a summer for ambitious boards, 12% for others and 5% for thrifty ones.
- The 2D view draws the home ground around the pitch, from above:
  - each side as deep as its stand, roofs over the back rows;
  - floodlight pylons and their light on the grass, when the ground has them;
  - the crowd, a dot a seat, as full as the match's crowd against the
    capacity, in the home colours, with the visitors at the south end;
  - the night outside in a dark home colour.
  It is painted once a size and copied every frame, so only the players and
  ball are drawn as the match plays.
- The next-match card shows the home ground's picture and its name.
- Pictures: one photo for each of five stages by capacity (under 8k local
  ground, 15k town ground, 25k city stadium, 40k big stadium, then a bowl).
  The drawn stadium stands in for any photo not yet made. The plan view is
  drawn from the stands.

## Interface

The platform's own look:
- the games app's themes and type, with green as an accent in each theme
  rather than one fixed dark look;
- en and ru from the first screen;
- phones from the first screen.

The generated mockups in `newgameproposal/` and the review set a mood only and
are **not** the spec (see below).

The **menu** is one list in a fixed order. An item appears when its phase
ships, and none is ever moved:

Club · Squad · Tactics · Training · Transfers · Fixtures · Competitions ·
Finances · Facilities · History

On desktop it is a side list. On phones it is four tabs (Club, Squad, Tactics,
Fixtures) plus a More sheet with the rest.

- **Your worlds**: a list of your worlds (club, division, season) with a
  "New world" button. A new world means choosing a seed or Random, then one
  of a few clubs offered from tier 4.
- **Club**: the next fixture and its primary action, **Play**. Also: your
  position with a slice of the table, the board objective, cash and budgets,
  the ground's picture, the career ladder (four tiers, where you are) and news
  (injuries, contract ends, offers, results elsewhere).
- **Squad**: a sortable table. A row opens the player's page.
- **Tactics**: formation picked on a pitch (drag or tap to swap), the bench,
  the sliders and Pick for me. Pick for me uses the same code as the AI
  managers. On phones it shows the pitch over a list.
- **Transfers**: the transfer list, free agents, your listed players and the
  bids on them.
- **Fixtures** and **Competitions**: your fixtures and results, all four
  tables, the playoff bracket.
- **Match**, in four views:
  - *Before kick-off*: both line-ups, form, the ground, and Play or Skip.
  - *Live*: the **2D pitch**, the clock, the score, commentary and
    statistics. A speed control offers ×1 (about 3 minutes a half), ×2, ×4
    and to half-time.
  - *Half-time*: tactics, subs and Continue.
  - *Full time*: the score, the goal and card timeline, statistics, ratings
    and commentary.
- **Finances**: balance over time, budgets, and the ledger grouped by kind.
- **History**: past seasons, champions, promotions, your record.

Time moves only when you press **Play** (your next match, and the date's other
matches with it) or **Play to …** (a date, the window closing, season end).
There is no clock or schedule in a single-player world.

### The 2D view

The 2D view is a **replay of the log**, never a second simulation:
- a top-down pitch with numbered markers for all 22 players and the ball;
- the ball moves from step to step through the log's zones and lanes, eased
  between them with the movement hint;
- the players named in a step are drawn near the ball, and everyone else
  keeps the formation's shape, shifted toward the ball's side and zone;
- goals, cards, subs and injuries pause briefly with their commentary line.

It is Canvas 2D, about 60 frames a second where the device allows and fewer on
old phones. The pitch's surround is the home ground's colours. Highlights mode
(shots, goals and cards only) comes in phase 4.

*As built (highlights):* a Highlights switch beside the speeds, remembered
per browser. Every shot, goal and card is a highlight; the view jumps over
the play between them to three log steps before each, so the move is seen,
and stops on it as usual.

*As built (phase 2):*
- No engine change: the log's zone, lane and hint place the ball, and the
  formation slots' depth and across place the players. The kick-off line-ups
  are read back from the final ones through the log's subs, red cards and
  injuries, so no saved log needed rewriting.
- Each step is one keyframe (two for a penalty: the spot, then the shot). Time
  runs across the periods end to end, so stoppage time never runs backwards.
  Ends swap each period; a shoot-out is all at one end.
- Shirt numbers: the starting eleven 1–11 in slot order, substitutes 12 on.
  An away side whose colours clash with the home side's or the grass wears its
  second colour, or white or black; keepers get a colour of their own.
- ×1, ×2 (the default, remembered per browser) and ×4, pause, and Skip (To
  half-time when the match stops there). Goals, cards, changes, injuries and
  half-time stop the pitch briefly with their line over it. A played match can
  be watched again from the commentary.

## Branding

Fictional by default, and in every image the repo ships:
- No real clubs, crests, players, kits, stadiums or photographs.
- No real league, cup or competition names or logos. That covers the
  Premier League and its lion, the Championship, League One, League Two, the
  EFL and the EFL Trophy, the FA Cup, UEFA and the Champions League starball.
- Club and person names are generated and checked against a short denylist
  of real club names.

Shipping real-name data is not an option. Bringing your own is:

### Roster import

*Built in phase 5; version 2 after it.* **Import a roster** on the careers list
starts a career from a JSON file of your own clubs and players
(`packages/engine/src/football/roster.ts`). Version 1 files are still read.

```json
{
  "format": "football-dynasty-roster", "version": 2,
  "name": "English Football Database", "season": "2025/26", "currency": "GBP", "attributeScale": 20,
  "clubs": [
    {
      "id": "riverside-albion", "name": { "en": "Riverside Albion", "ru": "Риверсайд Альбион" }, "short": "RVA",
      "tier": 1, "colours": ["#1d4ed8", "#ffffff"], "ground": { "en": "Mill Lane", "ru": "Милл-Лейн" },
      "stadium": { "capacity": 32000 }, "reputation": 72,
      "finances": { "balance": 45000000, "transferBudget": 12000000, "weeklyWageBudget": 750000 },
      "coach": { "first": "David", "last": "Morgan", "nationality": "ENG", "level": 15, "formation": "4-3-3" },
      "players": [
        { "id": "player-10001", "first": "Ann", "last": "Smith", "position": "GK", "secondaryPositions": [],
          "age": 24, "nationality": "ENG", "preferredFoot": "right", "level": 13, "potential": 16, "number": 1,
          "attributes": { "goalkeeping": 15, "positioning": 14, "pace": 8 },
          "contract": { "weeklyWage": 18000, "expires": "2029-06-30" } }
      ]
    },
    { "name": "Hill Town", "tier": 4 }
  ]
}
```

Only `format`, `version`, and each club's `name` are needed; each player needs
`last` and `position`. Anything left out is generated as usual.

- **The file.** `name` is shown beside the world. `season` ("2025/26") dates the
  contracts. `currency` may only be "GBP" and `attributeScale` only 20, so a
  file in other units is refused rather than misread.
- **Places.** Up to 92 clubs, each division holding its usual number (20, 24,
  24, 24). Clubs with a `tier` take the strongest places in it first, in the
  order listed; the rest fill the divisions from the top.
- **A club.** `short` is 2–4 capitals or digits. `reputation` is 1–100 (a
  Premier club is about 75, a Third Division one about 28). `stadium.capacity`
  (1,000–57,800) sizes the four stands as near as the game's sizes allow.
  `finances` sets the cash and the first season's budgets; the board sets them
  each summer after that. `coach` becomes the club's manager: `level` is their
  tactical skill, `formation` one of 4-4-2, 4-3-3, 4-2-3-1, 3-5-2, 5-3-2.
- **A squad** has 18–40 players with at least two goalkeepers. `level`,
  `potential` and every attribute are 1–20; potential is never below the level.
  Given `attributes` are kept, and the ones left out are generated to fit them
  (the engine's names: pace, stamina, strength, passing, crossing, dribbling,
  shooting, tackling, heading, goalkeeping, vision, positioning, composure,
  workRate). `secondaryPositions` are positions he can also play.
  `preferredFoot` is right, left or both. `number` (1–99, unique in the club)
  is shown in the squad and on the 2D pitch, where a clash after a transfer
  falls back to a free number. `contract.weeklyWage` is kept as given (a club
  whose file gives wages is not fitted to its income); `contract.expires`
  (YYYY-MM-DD, needs `season`) gives the last season covered, a contract to
  30 June 2029 from 2025/26 covering four.
- **Pictures:** a player's `photo`, a club's `crest` (its logo) and its
  `stadium.image` name picture files (a path or address counts by its last
  part, case ignored). The member picks the pictures beside the roster in the
  import dialog; the browser sends only those the roster names (PNG, JPEG or
  WebP by their bytes; up to 256 KB, a stadium 1 MB) after the world is made,
  in batches. The server stores each once by its hash (`football_pictures`)
  and links the world's names to them (`football_world_pictures`); a picture
  no world links to is swept. The server never fetches a picture. Faces show
  wherever players are listed, logos wherever the drawn crest would be, the
  stadium photo on the club's pages; the game ships none.
- **Not used:** `marketValue` (the game works values out and keeps them
  moving). It is accepted so a richer file needn't be cut down.

The file is read as JSON and checked field by field, in the browser before it is
sent and on the server again (up to 2 MB), and nothing in it is ever run. Each
problem is named by its path (`clubs[2].players[5].position`). The dialog
offers a sample file showing every field.

## Server (`apps/server/src/football.ts`)

*As built (phase 2):* the world is stored as the engine's own JSON in
`football_worlds.state`, beside the columns a list needs (season, date, phase,
your club), not spread over a table per kind of row as planned below. A world
is about 1.5 MB at the start and 3 MB late in a season, and a date reads and
writes it once inside its transaction — simple, and quick enough at this size.
`football_dates` (the unique row per date), `football_ledger` and
`football_match_logs` are tables of their own as planned. If worlds grow past
what one read and write per date can carry (the NAS measurement will say),
the per-row tables below are the way to split it.

Planned tables, all with a `world_id`:
- `football_worlds`: owner, seed, rules version, settings, current season and
  date, your club
- `football_clubs`: identity, crest spec, ground spec, tier, reputation,
  manager, tactics
- `football_managers`: name, attributes, personality, club or free
- `football_players`: attributes, condition, contract, club
- `football_fixtures`: season, competition, date, home, away, seed, state,
  score, summary
- `football_match_logs`: full logs for kept matches, with the half-time state
- `football_ledger`: club money entries
- `football_history`: final tables, honours, transfers, your career record

Routes (under `/games/api/football/`, member-scoped: a world is only its
owner's):
- list, create and delete worlds
- read the club, squad, player, tables, fixtures, transfers and finances
- set the line-up and tactics
- buy, sell and list players
- play the next match, to half-time and on from it
- play to a date or event
- read a match

**Playing a date safely.** A date is one transaction: every match of the date,
the AI clubs' decisions and the money. Three guards keep it from happening
twice:
- every request to play names the date it expects to play;
- the world's current date is checked and advanced inside the transaction;
- a unique row per (world, date) is written in it too.

A retry, a double tap or two open tabs therefore never play a date twice; the
second one gets "already played" and the result.

**Your own match** is the one exception to "one date, one step". **Play** runs
the first half of your match and puts the world in a *half-time* state. The
other matches on that date run in full in the same transaction. **Continue**
runs your second half and closes the date. Closing the browser at half-time
leaves the world there. **Skip** plays both halves at once.

Long "play to" runs go date by date with progress, and stop on anything that
needs you (an offer, an injury to a starter, a window closing, a half-time
when you asked to watch). *As built:* it stops at the season's end and on an
injured starter when you pick the side yourself (the assistant picks another
otherwise).

**Rules versions.** The world stores the rules version it was made with. A
change that would alter outcomes bumps the version. An open world moves to it
at the next season boundary, via a migration of its rows when the data shape
changed. Logs already written keep the version they were played under, so an
old log always replays in the viewer that matches it.

## Build steps

Each phase ends with tests green and a release. The first release that
members see is phase 2.

1. **Core engine, no UI.**
   - World generation (clubs, players, managers, grounds), the match engine
     with zones, lanes and hints, half-time segments, the calendar, a full
     season with playoffs and promotion and relegation, and the end-of-season
     aging and intake.
   - A `npm run football:season -- --seed N --seasons 5` script prints
     tables, top scorers, money and timing, for balancing.
   - Tests:
     - determinism (same seed and inputs, same log);
     - segments (no change at half-time gives the same log as one run);
     - the calibration table and the tactics tournament;
     - fixture integrity (each pair twice, home and away; the Premier
       Division's 38 rounds on the 46 dates);
     - promotion counts;
     - a stable population and the squad floor over 30 seasons;
     - money reconciles over 30 seasons, with the failure ladder exercised;
     - the speed and storage targets, measured on the NAS.
2. **Playable career.** Built and tested in this order, released together:
   1. Server tables and routes with the date guards. Your worlds, Club,
      Squad, Tactics, Fixtures and Competitions.
   2. Matches: before kick-off, half-time and full time, with text
      commentary. Play, Continue and Skip.
   3. Money and the board: tickets, TV, prize money, wages, upkeep, the
      failure ladder, objectives and dismissal with job offers. The Finances
      page.
   4. Basic transfers and free agents. The Transfers page.
   5. The 2D view in the Live match view.

   Lobby card. en + ru.
3. **Club management.**
   - The full transfer market: negotiation, renewals, loans and scouting.
   - Training with coaches (development, fitness, discipline, motivation).
   - Board decisions beyond the objective (budget requests, wage-budget
     changes).
4. **Club growth.**
   - Growing the ground stand by stand, and the training ground.
   - Reputation built from results and the ground.
   - Presentation that scales with the club (crowd, lights, richer
     pre-match).
   - Highlights mode.
5. **Expanded world.**
   - A National Cup and a League Cup (knockout, seeded draws, on their own
     dates).
   - A youth academy with its own level.
   - Pause-and-change at any minute.
   - Observer mode.
   - Roster import.
6. **Shared worlds.** Several members in one world, one club each. The date
   plays when all have pressed Ready, or on a schedule the world's owner sets.
7. **The library.** Rosters and their pictures (player photos, club logos,
   stadium photos) kept on the server for the whole family to reuse.
8. **Player swaps.** One of your players as part of an offer, with AI clubs and
   between members.
9. **Other countries** and international competitions (fictional).

## What changed, and why

### From the proposal

- **Scope.** The proposal's first playable milestone needed its phases 1–5.
  Here phase 2 is the full career loop. Facilities, academies, cups and
  multiplayer each wait until it's fun.
- **Storage.** Server only, no browser-only careers: one system, backed up
  with the container, open on every device.
- **Engine.** A possession chain instead of an open choice between
  fixed-step and event simulation with "movement" modelled. It is cheap
  enough to run a season on the NAS. The 2D view replays its log.
- **Attributes.** About 14 on 1–20 instead of about 30 on 0–100.
- **Modes.** Career only, with "Pick for me" standing in for delegation.
  Club owner, Head coach and Full control are dropped. Observer is in phase
  5 and shared worlds in phase 6.
- **Names.** Division names are generic and translated. Every real league,
  cup and continental competition reference is gone.
- **Dropped as redundant:** React/PixiJS/SQLite as "candidates" (the platform
  already decides these) and WebSockets/SSE (nothing here is live).

### From the review (2026-12-16)

- **Adopted:**
  - watching the match (2D view) in phase 2, with zones, lanes and hints in
    the log from phase 1;
  - basic transfers and free agents in phase 2;
  - earned stadium growth, drawn rather than photographed;
  - the failure ladder for money;
  - the tactics tournament;
  - date guards against double play;
  - the 36-or-46-match calendar;
  - the squad floor;
  - log retention;
  - rules versions;
  - the stable menu;
  - the review's seven-phase roadmap;
  - its decisions: no quick-start world, overlapping quality, start in tier
    4, unlimited seasons, optional job offers, the working title.
- **Exact replay dropped.** The first plan promised re-simulating any match
  from its seed. The review was right that the seed alone can't do it, and
  keeping every match's inputs costs more than it gives.
- **Mid-match changes decided: half-time segments.** The review left open
  read-only playback versus simulating after a coaching decision. Segments
  give real half-time choices in phase 2 and keep the log authoritative.
- **Coaches.** Every club has a *manager* from the start, which the AI needs
  anyway. The user is the manager at their club. Coaches with development
  attributes come with Training in phase 3, where those attributes act on
  something.

  *As built (phase 3, training):*
  - The member's club has a staff of up to three coaches, each 1–20 at
    development, fitness, discipline and motivation. The best of the staff
    in each skill counts. A career starts with an ordinary pair for the
    division, and the board adds an allowance for that pair to the wage
    budget each season. Coaches' wages go on the wage bill.
  - Twelve free coaches can be hired for two seasons at their wage. Renewal
    adds two seasons at 5% more, in his last season. Dismissal pays half the
    wages left. In the summer, unrenewed contracts run out, the free pool
    loses a quarter and anyone 66 or older, and it is topped back up to twelve.
  - Training is a focus (balanced, fitness, attack, defence, technique; a
    focus brings its four attributes on 30% faster and the rest 15% slower)
    and an intensity (light, normal, hard).
  - Effects, against an average staff (10) on normal training:
    - development: young players' growth, 0.85 + 0.015 a point, ×0.9/1/1.1 by
      intensity;
    - fitness: the decline after thirty, recovery between matches (×1.1/1/0.9)
      and injury length (×0.9/1/1.15);
    - discipline: how much heart a player left out loses;
    - motivation: the mood players settle at, 50 + 1.5 a point, −3 a step of
      intensity above normal.
  - Only the member's players feel it. AI clubs train as an average staff, so
    the world's balance is unchanged.
- **Visual direction.** The review asked for dark cards and green accents.
  The games app follows the account's theme, so green is the accent within
  each theme.

### On the mockups

The images in `newgameproposal/` and in the review are mood only. Their
problems:
- They show real marks: the Champions League name and starball, a
  Tottenham-style cockerel crest, a Premier League–style lion and "EFL
  Trophy".
- They use the real division names, not the plan's.
- They contradict each other: Rivermere Rovers is in League Two, the
  Championship and the Premier Division. The Squad header has garbled fields
  ("Manager: Menure", "Squad Size: Day 54").
- They use photographs (stadiums, a manager's portrait), which the game won't
  ship.
- They are dense desktop dashboards with no phone layout.

## Shared worlds (phase 6)

Several members in one world, one club each, decided with the owner
(2026-12-16): Ready from everyone **and** a schedule; matches replay only;
members may buy from each other.

- **One world, seats.** The engine keeps the member *in focus* in the world's
  own fields (`userClub`, career, job offers, talks, scouting, prospects,
  half-time state) and every other member's in `world.seats`
  (`football/seats.ts`). A request runs with its member in focus
  (`focus()`); a member's own step (job offers, reminders, bids for their
  players, academy) runs once per member (`eachSeat()`); a step about one club
  runs as the member who manages it (`asClubOf()`). AI steps leave every
  member's club alone (`isMemberClub()`). A solo world has no seats and plays
  exactly as before.
- **Members.** The owner invites from the family list (`football_world_members`,
  up to 8 with the owner); the invited join or decline from the worlds list,
  then take a club like anyone new (never another member's). A member can
  leave, and the owner can remove one: the club goes to a manager of the
  game's, the member's coaches go free. Only the owner deletes the world.
- **When a date plays.** When every member with a club (or watching) has
  pressed Ready; when the owner presses *Play the date now*; or at the owner's
  time each day (`football_schedules`, HH:MM in the owner's time zone, checked
  each minute). The solo Play buttons and *To season end* are refused. The
  page asks every 15 s who is ready and whether the date has played.
- **Matches.** Straight through: no half-time or mid-match changes in a world
  others wait on. Every member's match (and the match of the day, if someone
  watches) is kept in full; each member gets their result and *Watch your
  match* for the replay.
- **Between members.** A bid for another member's player waits for that
  member's answer, accept or decline (no counter), and lapses after two dates
  like any bid; he moves on the wage he is on. No talks or loans with a
  member's club; other members' listed players are on the transfer list.
- **Not yet.** Shared-world invitations show in the game only, not in Home's
  invitations box.

## The library (phase 7)

Decided with the owner, 2026-12-17. Today a roster is imported once, into one
new world, and its pictures are uploaded into that world alone. The library
keeps them instead: any member adds a roster or pictures once, and every
member can start careers from it. It lives on the home server only; nothing
in it ships with the game, so a roster of real clubs with their logos is the
family's own affair (Branding still holds for everything the repo ships).

**What it holds.** Library items are rosters. A roster item is its JSON file
(checked as today, `checkRoster`) plus its picture pack, each picture matched
by file name as photos are now (`photoName`):
- **player photos** — `players[].photo`, as today;
- **club logos** — `clubs[].crest` names a picture. A club with one wears it
  wherever its drawn crest appears (club header, tables, fixtures, the match
  screen, the market); without one it keeps the drawn crest;
- **stadium photos** — `clubs[].stadium.image` names a picture, shown on that
  club's Ground page above the drawn plan, which stays for building.
Pictures are PNG, JPEG or WebP by their bytes; up to 256 KB for photos and
logos, 1 MB for a stadium.

**Who does what.**
- Every member sees the library: each roster's name, who added it, its
  clubs and players, and how many of the pictures it names are there.
- The member who added an item, or a home admin, changes or deletes it.
  Anyone else can use it, or make a copy of their own to change.
- Rosters are changed by uploading a new file over the item. Pictures are
  managed in the app: add a pack (pick many files, as the import does now),
  or set, swap or remove one club's logo, one stadium photo or one player's
  photo. No editor for clubs and players in this phase.
- Deleting an item never touches careers started from it.

**Careers keep their copy.** New career offers a third start, "From the
library", beside an invented world and importing a file (the one-off import
stays). The world takes a copy of the roster when it is made, so later edits
to the item reach only new careers: a player developed over five seasons is
never changed under the manager. Pictures are the exception: a world made
from an item shows that item's pictures as they are now, so a logo or face
added later appears in running careers too, and a deleted item's pictures
are kept until no world uses them.

**Storage.** Pictures are stored once, by content hash, and referenced by
library items and worlds (`football_pictures` by hash; `football_library`
items; `football_library_pictures` item × name → hash; a world records its
item). A picture no item and no world refers to is swept. The per-world
`football_photos` of today's import move onto the same store. Library
pictures count toward a household limit shown on the Library page.

**Build in steps.**
1. The shared picture store, and club logos and stadium photos in the
   one-off import and the screens (the import dialog takes all three kinds).
   Built 2026-12-17.
2. The Library page: add, replace and delete rosters with their packs;
   New career from the library. Built 2026-12-17.
3. Pictures one at a time; copy an item. Built 2026-12-17 as one Pictures
   window in the career header (any club, its ground, its players) for the
   career's owner: in a career from an item they may change, pictures of the
   item's clubs and players go to the item and every career from it, the rest
   stay in the career. Others copy an item to change their own.

## Player swaps (phase 8)

Asked for by the owner and built 2026-12-27 (`football/swaps.ts`, `exchange()` in
`market.ts`). Every transfer before it was for money. A swap puts one of your players into the offer, so a deal can be a
player for a player, with cash to make up the difference.

**With an AI club.** It is part of the fee talk, not a new kind of talk. Beside
the fee and the sell-on share, the offer takes **one** of your players:
- He counts toward the fee by what he is worth *to that club*: 90% of his
  value if he would start there, 60% if he would only join the squad, and
  nothing if the club has no use for him (it says so, and no try is used up).
  The club judges his real level, so a poor player can't be passed off as a
  good one.
- The screen shows what he counts for before you offer. The rest is today's
  haggling: counters in cash, and a third refusal ends the talks.
- The fee can go down to nothing, but an AI club pays no cash on top. If your
  player is worth more than theirs, sell him instead.
- He has a say: he won't drop two divisions, and his wage must fit the club's
  budget. He moves on terms set by the rules an ordinary sale uses.
- Once the fee is agreed, he is held for the deal: he can't be listed, sold,
  lent, released or renewed until your talks with the other player end. If
  those fail, or the window shuts, he stays, with no effect on his morale.

**Between members.** A bid for another member's player may include one of
yours and cash **either way**. As now, the other member accepts or declines,
there is no counter, the bid lapses after two dates, and both players move on
the wages they are on. Your player isn't held while the bid waits; if he has
gone by the time it is accepted, the bid is void and both members are told.

**Rules for both.**
- Both players move and the money is paid in one transaction, or nothing
  happens. Everything is checked again at that moment.
- Only in an open window, and not under a transfer ban. Players on loan,
  either way, can't be part of a swap; nor can academy prospects.
- Squad limits (18 to 28, two goalkeepers) and wage budgets are checked on the
  squads as they will be *after* the swap, so a club with 28 can still swap.
- The ledger shows both sides in full: the swapped player's agreed worth as a
  sale and the other's whole price as a purchase, so the balance moves by the
  cash alone. Only cash counts against the transfer budget or adds to it.
- A sell-on share owed on either player is paid in cash on the worth agreed
  for him. The offer shows it first, and it must be affordable.

*As built:*
- "Would start" is the part he'd have in that club's squad (`roleAt`): key or
  regular counts 90%, next in line 60%, further back is no use. The
  back-and-forth test loses money at these figures, so they stand.
- He never counts for more than the club asks for its player.
- *Call off the deal* ends an agreed fee and frees the held player; the club
  remembers the offers it turned down.
- Between members a swapped player counts at his market value when the bid is
  made, and more cash back than he is worth is refused. The bid is void as
  soon as he leaves, by news to both.

**Left out:** more than one player a side, swaps offered by AI clubs, and
swaps between AI clubs. With the last left out, the 30-season balance should
not move; run `npm run test:football-long` to confirm it.

**Build in steps.**
1. Engine: the swap in `offerFee` and `offerTerms` (`contracts.ts`), with
   optional fields on a talk, so running worlds need no conversion. Tests:
   - money reconciles, including sell-on shares and the transfer budget;
   - squad limits after the swap, with both clubs full and with goalkeepers;
   - a held player can't leave, and is free again when the talks end;
   - no profit from swapping back and forth with AI clubs over a season.
2. The fee talk's screen: *Add a player*, a list of your players with what
   each counts for there, and the deal summed up before you offer. en + ru.
3. Between members: the bid with a player and cash either way, and the answer
   screen showing both sides.

## Open points

- **The game's name** in en and ru for the lobby. "Football Dynasty" is the
  working title.
- **Detailed money balance**: income and wage levels by tier, settled with
  the season runner.
- **The 2D view's look** on top of the rules above (marker style, camera).
  Decide in phase 2 with the first working replay.
