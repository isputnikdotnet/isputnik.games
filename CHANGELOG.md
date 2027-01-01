# Changelog

Every release, newest first. Generated from `changelog.json` by `npm run changelog` —
edit that file, not this one.

## 0.42.1 — Security update

- **Libraries with known security flaws updated.** Three small libraries that match file names (glob, minimatch and nonrecursive-glob-match) move to fixed versions. Their flaws could use up memory or hold up a server that accepts search patterns from strangers. This app only uses them to list its own files when it starts, so it was never open to attack.

## 0.42.0 — Chess: ten levels, and a computer that thinks

- **Ten levels.** Against the computer you now pick a level from 1 to 10 instead of Easy, Normal or Hard, and see about what rating it plays at. Custom and Adaptive are still there, and the level can be changed during a game in Settings. Saved games carry over: Easy is now level 1, Normal level 7 and Hard level 10.
- **The computer takes its time.** It used to answer almost before you had let go of your piece. Now it thinks for a moment, one to three and a half seconds, with dots moving beside its name, and then its piece slides to its new square so you can see what it played. In a game on the clock it thinks faster, so it does not run out of time.
- **The level in your history.** New chess games against the computer show the level they were played at in the game history and in the review.

## 0.41.0 — Football Dynasty: player swaps

- **Player swaps.** Offer one of your players as part of a deal. In the talks with a club, choose him under Your player in the deal: you see what he counts for there, or why they won't take him, and add cash if it's needed. He stays with you until the new player signs, and Call off the deal frees him. A swap works even when your squad is full.
- **Swaps between members.** In a shared world, a bid for another member's player can include one of yours, with cash paid by either side. They see both sides of the deal before they accept or decline.
- **A new player window.** A player's window now opens with a card of his level and potential, a chart of his main skills, his season so far, and bars for fitness and morale. A player you haven't scouted still shows only estimates. The squad list has bars for fitness and morale too.
- **Grounds that look their size.** The drawn stadium now follows what a club has built, from one small stand to a five-tier ground, with its roof and floodlights.
- **Career cards fixed.** On a wide screen, a career without a club was squeezed to one letter a line and stretched the whole row. Its buttons now sit below the text.

## 0.40.0 — Football Dynasty: the library

- **The library.** A Library button on the Football Dynasty page opens the family's shelf of rosters. Add a roster file with its pictures once, and everyone can start careers from it. Whoever added a roster, or an admin, can replace its file, add pictures or delete it; careers already started keep their clubs, players and pictures. Anyone can make their own copy of someone else's roster to change.
- **Club logos and ground photos.** A roster can now name a logo for each club and a photo of its ground, as well as a photo for each player. Logos take the drawn crest's place across the game, and the ground photo shows on the Ground page and before a match.
- **Pictures, one at a time.** A Pictures button in your career lets you add, replace or remove any club's logo, its ground photo or any player's photo. In a career from a library roster you look after, the pictures also reach the library and every career started from it.
- **Faces in the commentary.** The match commentary shows the face or photo of the player in each moment.

## 0.39.1 — Security update

- **Security update.** A library the server uses to compare version numbers (semver) is updated to fix a flaw that let a crafted version range tie the server up (CVE-2026-137201). Nothing changes in how the games look or play.

## 0.39.0 — My stats

- **My stats.** A My stats button on the Games page opens a page of your own numbers: this month or all time, games played, won, lost and drawn, your current and best run of wins, your chess and puzzle ratings, a chart of the days you played over the last 13 weeks, and a table of every game you play. Choose a game in the table to see just its games in your history below, each one ready to step through.
- **Your month counts every game.** The card beside the leaderboard used to count online matches only. It now counts games against the computer and two at one screen too, and leads to My stats. The old Game history addresses open the new page.
- **Faces in Football Dynasty.** Every player now has a drawn face of his own, which greys with age, on the squad list, the player window, the transfer list and the line-up pitch. A roster file can name a photo for any player: pick the pictures with the roster when you import it, and they take the drawn face's place. Imported players also keep any of the 160 FIFA nationalities.

## 0.38.0 — Football Dynasty: shared worlds

- **Shared worlds.** Play one world together: ask members of the family in from the new Members window, and each takes a club of their own. Invitations wait on the Football Dynasty page, with Join and Decline.
- **Ready, or on a schedule.** In a shared world a date plays once everyone with a club has pressed Ready, when the world's owner plays it, or at a time of day the owner sets. The page shows who is ready and tells you when the date has played. Matches play straight through, so nobody waits on anyone, and each of you watches your own match afterwards.
- **Deals between members.** Bid for another member's player and they accept or decline, just as they would a bid from another club. Players another member puts up for sale appear on the transfer list.
- **Leaving.** A member can leave a shared world, and the owner can remove one: their club goes back to a manager of the game's. Careers played alone are unchanged.

## 0.37.0 — Football Dynasty: richer roster files

- **Richer roster files.** A roster file can now carry much more: the file's name and season, each club's reputation, money, stadium size and manager, and each player's attributes, potential, other positions, stronger foot, shirt number and contract. The world takes them as given and makes up the rest. Older roster files still import, and the sample file in the import window shows every field.
- **Shirt numbers.** Players imported with a shirt number wear it in the squad list and on the 2D pitch.
- **Steadier tests.** A Torpedo test that sometimes failed by chance now passes every time.

## 0.36.0 — Football Dynasty: cups, academy and more

- **Two cups.** A National Cup and a League Cup run beside the league, on their own midweek dates: knockout rounds drawn at random, two-legged semi-finals in the League Cup, byes for the bigger clubs and prize money in every round. Follow the draws round by round on the Competitions page. Careers already under way get both cups from the next round of dates.
- **A youth academy.** Build it up through five levels on the Ground page. Each summer it brings through more and better prospects; sign the ones you want on the Training page before the first match, and the rest go elsewhere. The training ground now does what its name says: it lifts your coaches.
- **Change things at any minute.** While you watch your own match, Change stops it there: switch the approach or bring someone on, and the match plays on from that moment. Nothing you have already seen changes. A match you are watching counts once you have seen it to the end or chosen To full time.
- **Highlights.** The Highlights button in the 2D view skips from chance to chance and card to card.
- **Just watch.** A world without a manager can be watched instead: the seasons play on, and each date's match of the day, between the best clubs playing, can be watched on the pitch. Take a club whenever you like.
- **Your own clubs.** Import a roster starts a career from a JSON file of your own clubs and players: names, colours, grounds, divisions and squads. The file is checked before anything is made, and a sample shows the shape.

## 0.35.0 — Football Dynasty: growing the club

- **A new look.** Football Dynasty has a darker, stadium look: a side menu with icons in place of the row of tabs, the club's figures at a glance on the Club page, the next opponent face to face, and the road from the Third Division to the top.
- **Grow your ground.** A new Ground page shows your stadium, its four sides from above, the crowds and the upkeep. Build it up one side at a time, add roofs and floodlights, all paid for up front and done over a few matchdays. While a stand is rebuilt, that side holds half its crowd. Other clubs build too, when their crowds outgrow their grounds.
- **Crowds follow your name.** A bigger ground fills only as far as the club's reputation will draw. Win, and the crowds grow, then it is time to build.
- **A training ground.** Raise it through five levels: each level lifts every one of your coaches, brings better youngsters through, and from level 4 one more of them each summer.
- **The club's name.** The Board page shows your club's reputation, how it moved last summer and why (the division, where you finished, the ground), and what it decides: the crowds, the players who will join, the board's objective and the clubs that want you.
- **Your ground on match day.** The 2D view now draws the home ground around the pitch: stands as big as the club has built, roofs, floodlights, and a crowd as full as the gate, in the home colours with the visitors at one end. The next-match card shows where you are playing.

## 0.34.0 — Football Dynasty: running the club

- **Talk a player into joining.** Buying a player now takes two talks: agree a fee with his club (with a sell-on share if you like), then a wage and contract length with him. Both sides come back with counter-offers, and three refusals end the talks until the next window. Players weigh their ambition and their chances of playing, and some won't drop down a division for you.
- **Keep your players, or let them go.** Renew contracts in their last seasons, at the price the player asks, or let them run out. You get a reminder twice a season. Players left out of the side lose heart and may say so, and clubs now approach you for players you haven't listed. When their bid is low you can ask for more.
- **Loans.** Borrow up to four spare players from other clubs until the season ends, paying their wages. Offer up to six of your own for loan: clubs that would play them make offers while the window is open.
- **Scouting.** You see other clubs' players as ranges until you buy a scout's report, which shows them as they are for this season and the next. Click a name in the market to open the player and send a scout.
- **Training with coaches.** A new Training page. Hire up to three coaches, rated for development, fitness, discipline and motivation, and choose what the squad works on and how hard. Your staff and training change how fast young players grow, how players recover and how long injuries last, and how players feel.
- **Ask the board.** Once in each half of the season, ask the board for more money for transfers or wages. It gives what the bank allows, depending on how it rates you. You can also move money between the two budgets at any time.

## 0.33.0 — Football Dynasty

- **Football Dynasty, a new game.** Manage a football club of your own, season after season, in a world of 92 fictional clubs in four divisions. Start with a small club in the Third Division and take it as far as it will go: promotion, the playoffs, the title. Up to five careers each, kept on the server, so a career goes on from any of your devices. Unlike the board games it needs a connection.
- **Watch your matches on a 2D pitch.** Your match plays out as it happens at ×1, ×2 or ×4, with the commentary beside it and a pause on every goal, card and change. Stop at half-time to change the approach or make substitutions, play just the result, or play on to the end of the season. Any match you played can be watched again.
- **Run the whole club.** Pick the formation, the style and your own line-up; follow the fixtures, every table and the playoffs; and keep an eye on the money — tickets, television, prize money and wages — with the board's budgets for wages and transfers.
- **Buy and sell players.** Buy from the list other clubs keep at their asking price, sign free agents at any time, put your own players up for sale and answer the bids that come in, or release a player for half the wages left on his contract.
- **Answer to the board.** Each season the board sets you one objective from where the club stands. Miss it badly and you are warned; do it two seasons running and you are dismissed, and other clubs offer you a job. Do well and bigger clubs come for you. The Board page keeps the objective, the board's messages and your record as a manager.

## 0.32.0 — Review a game the moment it ends

- **Review game, right after the game.** When a game of Dots, Checkers, Dominoes or Star Battle on this device ends, a Review game button now sits in the game-over window and beside the board, as it does for chess. It opens the game to play back move by move, without going through Game history.

## 0.31.1 — No blank games after an update

- **The games no longer open blank after an update.** Asked for a file it did not have, the games server answered with its page, and the copy kept on the device for offline play could store that page in place of the games' code — leaving a blank screen until the browser's data was cleared. A missing file is now simply missing, and the device keeps a new copy only when every file in it is the real one.

## 0.31.0 — Every board game on this device, kept move by move

- **Games on this device are kept too.** A game of Dots, Checkers, Dominoes or Star Battle against the computer, or Dots or Checkers two at one screen, is now kept with its moves when it ends, as chess games already were. It shows in Game history and opens to be played back move by move, the Dominoes deal and both Star Battle fleets included.
- **Older games stay as they were.** Games against the computer played before this release are still listed with their result, marked "moves not kept": their moves were never saved.
- **A tidier playback page.** The Game history button under a playback stays on one line, with its icon.

## 0.30.0 — Game history: every finished game, move by move

- **Game history, for every board game.** A new History page, linked from the lobby, lists your finished games of Dots, Star Battle, Chess, Dominoes and Checkers, newest first, with a filter by game. Each row says who you played, when, whether you won, how it ended and how many moves it took; a chess game also says what it did to your rating. It replaces the chess-only My games list.
- **Step through any online game.** A finished online match of Dots, Star Battle, Dominoes or Checkers now opens to be played back move by move: the board, the log, and Start, Back, Play, Forward and End, the way chess games already could. The game being over, the other side's fleet or hand is shown.
- **Only the two players see a game.** History and its playbacks show your own games only; a guest sees just the match they were invited to. Games of Dots, Star Battle, Dominoes and Checkers against the computer are listed with their result, marked "moves not kept": their moves were never saved.

## 0.29.0 — Take back a move in online chess

- **Take back a move in a game with someone else.** In an online chess match, "Ask to take back" undoes your last move — and their reply, if they have already answered — once the other player allows it. They see the request with Allow and Decline; playing a move declines it too, and you can withdraw it. One request at a time, and two moves before asking again.
- **Fair to both sides.** A takeback happens only when both players agree, so the game still counts for ratings and the family board. The game's log says who took back a move, the time those moves took is given back on the clock, and a standing draw offer is cleared.

## 0.28.3 — Offline play behind home, a roomier chess table

- **The games open with no connection on a real install.** Through isputnik.home the stored copy of the games was found for the page but not for its code and styles, so with no connection the games opened blank. They now open and play as they do online: games against the computer, two at one screen, and alone.
- **The lobby says when the games are ready offline.** A line at its foot reads "Ready to play offline" once this device has stored the games, or that it is storing them on the first visit after a release.
- **Chess: clearer player strips.** Each player's name sits above the pieces they have taken and their lead, the board sits in its own frame, and on a phone or tablet the table keeps clear of the notch and the status bar.

## 0.28.2 — Security updates

- **Security updates.** Two libraries the games server uses to serve its own files are updated to releases that fix reported weaknesses in how they match file patterns. Nothing changes in how the games look or play.

## 0.28.1 — The Christmas theme

- **The games wear the Christmas theme.** Someone who picks Christmas in isputnik.home now sees the games in its fir green and gold too; before, the games showed their default colours for that theme.

## 0.28.0 — A chess computer that learns your level, a coach, draw offers and saved games

- **A computer that plays at your level.** Besides Easy, Normal and Hard, the chess computer can be set anywhere from 0 to 100 (Custom, with the rating it plays like), or left to adapt: Adaptive plays at your own chess rating, so each game is about even. It starts from your puzzle rating until you have a few rated games, follows you as you play — win and the next game is harder, lose and it eases off — and "Play again" checks where you stand. A game at a strength counts for your rating against that strength.
- **A coach on game review.** When you look back over a finished game, the computer weighs every move against the best one it can find and marks the slips: ?! an inaccuracy, ? a mistake, ?? a blunder. Each side gets a count, the move on screen gets a word ("You played Be2; b5 was a little stronger"), and "Show the better move" puts the board back a move with that move marked.
- **Offer a draw online.** In an online chess game either player can offer a draw; the other accepts, declines, or plays on, which declines it. An offer stands until it is answered or taken back, and the same player can offer again after a couple of moves.
- **Save a game and come back to it.** "Save and leave" puts a game against the computer or at one screen aside, and the chess page lists the saved ones to continue or delete — several at once, kept on the device. A game on the clock does not lose time while it is saved.
- **Your games are easier to find.** "My chess games" is on the games page, and the window at the end of a game has a Review button.
- **Fix:** hovering the chosen option in a row of choices made its label disappear in the light themes.

## 0.27.0 — Blitz chess, pieces you can drag, and invitations with a QR code

- **Chess on the clock.** A new game against the computer, at one screen or online can be played with a clock: 1 minute, 3 minutes with 2 seconds added after each move, 5 or 10 minutes. Each side's first move is free, then the clock runs; whoever runs out loses — or it is a draw, if the other side has nothing left to checkmate with. Online, the server keeps the time, so it is the same on both screens, and a game whose time ran out ends the moment either player looks at it. Undo is off on the clock. Before, chess had no clock at all.
- **Drag the pieces.** A piece can now be carried to its square with the mouse or a finger, as well as tapped and then tapped where it goes. The squares it may reach are marked while it is carried; let go anywhere else and it goes back.
- **A new games lobby.** Bigger game cards with a Play button across each and an invite button in the corner, a short tip on how to invite, a calmer "Your turn" strip with a mountain-and-planet picture, and arrows on the recent games. On a phone the lobby no longer spills past the edge of the screen — the leaderboard's filters pushed it wider.
- **A new invitation window.** Games as picture tiles, a searchable list of members, colours shown as swatches, and the game's own settings — the chess clock among them.
- **Invite someone outside the family with a QR code.** The External invite tab now shows the settings beside the link: once it is made, a QR code to scan from a phone across the table, the link to copy, a button that writes the invitation email for you, and how long it works — 1, 7 or 14 days. Choosing the length needs the next isputnik.home release; until then every link works for 14 days, as before.
- **Fix:** pressing the button to make a guest link without typing the guest's name did nothing at all; it now says the name is missing and puts the cursor there.

## 0.26.0 — Play with no connection, and step back through a chess game

- **The games play with no connection.** The first visit after this update stores the whole games app on the device, so the installed iSputnik app opens Games on a plane, or away from the house where the server cannot be reached. It opens as the member who last signed in there, says it is offline, and everything that needs nobody else works: games against the computer, two at one screen, Sputnik Catch, Torpedo Run and Crossmath. Before, the page needed the server just to start and showed "The games are not available".
- **Results made offline are not lost.** A finished game against the computer, a chess game kept for review and an arcade score wait on the device and are sent when the server is next reached — tried every half minute and whenever the app comes back into view. An arcade run that could not be sent used to count on that device only. Results stay with the member who made them, even if someone else signs in on the same device first.
- **What needs the server says so.** Online matches, chess puzzles, My games and game review show "This needs a connection" instead of an error, and inviting is switched off until the connection is back. A device nobody has signed in on, and a guest, still need the server.
- **Chess: step back through the game.** A row under the move list — Start, Back, Play, Forward, End — shows any earlier position of the game being played, all the way to the first move, against the computer, at one screen and online. It only looks: the game stays where it is, pieces move again once you are back at the last move, and Undo is still what takes a move back. Play runs the moves one after another and becomes Stop while it does. Game review has the same row; its Next button is now Forward.

## 0.25.4 — Also on Docker Hub

- **The image is on Docker Hub too, as isputnikdotnet/isputnik.games.** Every release tag publishes the same image to ghcr.io and to Docker Hub, as isputnik.home's does, and the Docker Hub page shows this README under a description that says what the container is: an add-on for isputnik.home. The Unraid template and the compose file keep pulling from ghcr.io.

## 0.25.3 — The 0.25.2 image, built this time

- **The 0.25.2 image never reached the registry.** Its build failed on a test of the Torpedo Run page that played a run from a random seed; with some seeds the scripted shots earned a bonus round, and the card then waited for it to be fired in before the run was over and reported, so the test saw no report. The test now plays a fixed seed. This release carries everything 0.25.2 announced.

## 0.25.2 — Named as an add-on, with a change log for Unraid

- **Every public description now says what this is: an add-on for isputnik.home.** The GitHub repository, the image on ghcr.io, the Unraid Community Applications template and its profile all say the container is installed beside the isputnik container and reached only through it, so nobody installs it expecting a game server of its own.
- **The Unraid template carries its change log.** Community Applications shows when the container was last updated and what changed, from a `Date` and `Changes` block in `isputnik-games.xml` that `npm run changelog` regenerates from `changelog.json` on every release, as isputnik.home's does.

## 0.25.1 — Unraid Community Applications listing

- **Ready for Unraid Community Applications as isputnik-games.** The template now publishes port 4200 on the ordinary bridge network, so isputnik.home reaches the games at the server's own address with nothing to create first; a shared Docker network or br0 with a fixed IP work as before. It names the games as they stand and sends the administrator to isputnik.home's Control panel → Settings → Apps for the pairing, where the secret is generated first and pasted into the one setting this container has, Gateway Secret.
- **The 0.25.0 image was never published.** Its build failed on a type error in a web test, and the image registry kept 0.24.1 as the latest for three days. This release carries everything 0.25.0 announced.

## 0.25.0 — The home app's frame on phones

- **The games wear the home app's frame.** Stories and Tags join the top bar, phones get home's four tabs and sheets with no top bar, and installing the games page as an app installs iSputnik itself.

## 0.24.1 — Clearer Torpedo Run aiming and balanced encounters

- **Torpedo Run aims more clearly.** The trajectory is drawn as you aim, the horizon is split into distance bands, ships announce their arrival with a countdown, and encounters are balanced so a run is neither a walkover nor a wall.

## 0.24.0 — The games on the TV

- **Chess, Checkers, Sputnik Catch and Torpedo Run play on the TV** with a remote, in the iSputnik TV app 0.8. This server answers the TV's positions: a stateless play endpoint for a game against the computer or two on the sofa, and the legal moves of an online match. Nothing changes in the browser.
