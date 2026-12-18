# Football God

[Open Football God](https://football-god.vercel.app/) to study 49ers plays or play an original 11-on-11 game in the browser. The app opens your saved study automatically. On a fresh browser it starts with illustrated practice plays, ready to use.

## Study film

When you update the saved study, an idle tab catches up the next time it becomes visible. Drive, open dialogs and active replays keep their state. Choose **Refresh study** when you're ready to reload. This works within the same browser profile.

Use the folder button **Manage local study → Connect study** to open a compatible two-season charting ZIP. **Update study** validates a replacement before saving it. The archive stays in IndexedDB for this site and browser profile. It does not sync across devices. **Forget on this device** removes the browser copy and leaves the original file alone.

| View | What to look for |
| --- | --- |
| [Gameplan](https://football-god.vercel.app/#gameplan) | Open the latest review. Follow the [film queue](https://football-god.vercel.app/#film-queue) to an indexed play or the original footage. The study must contain the selected document. |
| Film room | Search with Cmd/Ctrl + K. Step through events with the left and right arrows. Choose **3D** to browse plays with sampled positions. |
| Compare | Use **Play phase** to line up snaps or **Snap clock** to compare samples at the same recorded second. A blank side means the study has no sample for that moment. Expand **Compare tags** to check lineup overlap, field hash, backfield and box counts, motion, play action, coverage and route. Each row requires evidence on both plays. **Similar downs** shows the conversion count for matching third or fourth downs. It uses the same side of the ball, formation, distance range, run or dropback and any shared box and rush counts. Exclude the two open plays to check what the rest of the study shows. Use the selector to compare another mapped snap against A. **A only** and **B only** show players who were listed on just one of the two plays. The address updates as you change the pair or pause at a new moment. Phase links preserve the two sample numbers. When a previous alignment has changed, older links restore the original pair when possible, then favor the left sample or the available right one. Back returns you to the same **Similar situations** card. |
| [Players](https://football-god.vercel.app/#players) | Search the roster by name, club or position. Select a season, then open a player's carries, targets or shared film. Back restores the selected profile, filters and list position. |
| [Run game](https://football-god.vercel.app/#rushing) | Filter official carries by runner, season, down, distance, box or alignment. Select a gamebook lane, compare matched end and interior runs on film, or practice the same down, distance and field position with simulated teams. |
| [Targets](https://football-god.vercel.app/#targets) | Filter throws by receiver, season, down, distance, pressure or route. Choose a field zone, then a depth relative to the line to gain. Open a play or compare the first two available maps. |
| [O-line](https://football-god.vercel.app/#line) | Compare exact lineups that share four linemen. Check pressure, sacks, net yards and throw times. Match similar situations, remove a game at a time and open or export the supporting plays. Matched film opens two mapped dropbacks side by side. Compare tags links back to their units. Requires participation and gamebook records. |
| [Shared film](https://football-god.vercel.app/#shared) | Find opposing players mapped in the same frame. Filter by season, offense and moment. Choose an event to see the field map and both notes, follow the recording, open that moment in 3D or export the evidence for the pair. In 3D the two highlighted players have separate labels. Choose a timestamp below the field to see both again after focusing on one. A shared frame alone cannot establish an assignment. |
| [Study coverage](https://football-god.vercel.app/#coverage) | Find partial reviews, missing footage, sideline views and conflicting formation tags. Open **Film queue** to see follow-up notes if the study includes them. |
| [Short yardage](https://football-god.vercel.app/#short-study) | Check third and fourth downs with 1–3 yards to go. Select a distance and call to see the conversion denominator, a 95% Wilson interval and the plays behind it. The list can be limited to stops or mapped plays without changing the rate. |
| [Rematches](https://football-god.vercel.app/#rematches) | Compare two meetings, find repeated three-play sequences and test run predictions on later games. |
| [Box count](https://football-god.vercel.app/#box) | Filter the run rate by box count and compare pre-snap forecasts on the same held-out plays. Inspect the error difference by game and export the underlying snaps. |
| [Opponent scout](https://football-god.vercel.app/#scout) | Select an opponent, filter by game, score or down, inspect runs, throws and rush counts, then open a source play or launch a game. |
| [Replay library](https://football-god.vercel.app/#decisions) | Compare a recent snap or open one of seven examples, including [picking up the slot blitz](https://football-god.vercel.app/#decisions/protection). Choose Try it to take over from the snap. |
| [Practice report](https://football-god.vercel.app/#practice) | Review your own snaps by call, coverage and ball carrier move. Retry any saved snap. |
| [Pass rush](https://football-god.vercel.app/#rush) | Filter dropbacks, expand matched plays and save the selected log as JSON. |

An indexed event can have a gamebook entry without any film review. The 3D study shows estimates at observed moments. Missing positions stay blank. A roster entry alone cannot establish participation, and a broadcast angle may leave assignments or intent unresolved.

In **Similar situations**, pick a mapped play to open a linked comparison. For an event without a map, the link opens the mapped play on its own. In Compare, **Find plays like A** replaces B. The list excludes flagged plays and requires the same down and SF unit. It prefers a similar distance, field position, goal-to-go status, formation and opponent. Changing the outcome leaves the ranking intact. A match can come from another year or a later game.

## Play

Practice either side in [Drive Lab](https://football-god.vercel.app/#drive) or take Forge against Harbor in [Play a game](https://football-god.vercel.app/#match). The athletes and outcomes are fictional. A study play can supply the starting down, distance and field position. Harbor can use historical run tendencies when a study is connected.

| Control | Action |
| --- | --- |
| Space | Snap, start a kick, pause a live play or advance after the whistle |
| WASD, arrows or drag | Steer the active player |
| Y, then a number | Audible to another call in the same formation |
| 1–5 or tap a receiver before the snap | Select a hot route. G, T, O, I, U, R and F choose Go, Slant, Out, In, Curl, Corner and Flat. Use 0 for the original route. |
| 1–5 or tap a target after the snap | Throw to X, Slot, TE, Z or Back |
| J / K / L or tap a move | Cut to the offense’s left, burst forward or cut right. One move per carry. |
| Q / E | Switch defenders / attack the ball |
| P / C / M | Pause or resume / change camera / toggle the field map |
| [ and ] in Helmet view | Look left or right. Press the same key again or tap your number to return to center. |
| Stadium sound | Enable optional crowd and play sounds. Sound starts off and pauses during replay. |

Choose **Helmet** in the camera menu for an eye-level view in live play and replay. On offense, you stay with the quarterback until possession changes. On defense, you see through the selected defender’s helmet. Looking around leaves the steering controls unchanged.

Thirteen plays use Doubles, Trips, Bunch, Pistol and Wing alignments. Wing puts the quarterback under center. Lead right and Fake flat start from the same look, so you can switch at the line. The pre-snap count shows defenders in the box and at least ten yards deep. Those positions can suggest pressure or coverage but cannot establish a call. Orange lines mark your route changes. A new play call replaces those changes. The reset arrow restores the original huddle call. Practice retries keep the routes you ran.

[Third & short](https://football-god.vercel.app/#short) pairs the Wing calls over six third-and-one snaps. Read the highlighted defender, select a call with 1 or 2, then snap. Use 3 after the snap to target the tight end. The score separates live conversions from call selection. A call earns credit only when its automatic replay converts and the other fails. Both use the same starting defense, with no steering and a throw command at 1.15 seconds for the fake. Retry a snap without changing your score. The drill remembers your current series separately from free practice and games.

In **Short yardage**, select the gamepad next to any eligible play to practice its exact down, distance and field position. Each play has its own six-look series. The drill shows the recorded outcome after the whistle. Its athletes, formations and defenses are fictional. Use the event link to open the original record or Back to return to the same filtered list.

In Drive Lab, **Practice against** holds a defensive call fixed or rotates through six coverages. The practice report shows each call against its actual coverage. After a defensive snap, replay other coverages to see how the quarterback responds.

When you throw after changing a route, **Decision review** can replay your routes and the original routes from the snap. Both use the same final play call, defensive coverage, target and throw timing. Automatic movement takes over in both, so a sack can happen before the throw. Compare original calls, audibles and hot routes in the practice report. A snap with an audible and a hot route counts once, under hot routes.

**Pass protection** is available on straight dropbacks in Drive Lab and games. Choose **Line** or press **L**, then select **1 Slide left**, **2 Base** or **3 Slide right**. A slide widens the tackle and shifts the guard and center into adjacent gaps. The back keeps his route. A free inside rusher can still reach you. A new play or audible resets the line. Hot routes preserve it.

After a snap, **Compare protection** runs the three sets against the same defense with the recorded quarterback controls through the drop. The blue bar ends when a defender comes within 2.5 yards of the QB or the drop ends. Orange shows any remaining drop time. A throw is attempted at the original command time if the QB can still throw. No new throw is added after a sack. Choose a row to pause in **Pass rush**. The orange trail follows one defender for 1.6 seconds. Pick another number or use **Close-up** to follow him. This is a simulation based on a single snap.

**Player cam** stops at the catch, handoff, kick or contact when one is available. Follow any of the 22 athletes, drag to orbit, zoom or isolate one player. Use **Depth of field** to switch between a focused subject and a sharp background. The movement report follows the selected athlete and measures speed, distance traveled and the gap to the nearest opponent. Select **Peak** or **Closest** to jump there. After a jump, the camera can adjust its angle if another player blocks the view. A manual orbit stays in place. The readouts describe this simulation only. Alternate replays are marked **What if**, with the start time shown for partial runs.

**Inspect spacing** pauses the replay on the throw, handoff or start of a carry when available. Choose QB or a receiver to see the nearest defender, their jersey numbers and the distance in yards. Cyan marks offense and gold marks defense. The trails show recent movement. Proximity alone cannot establish an assignment.

**Test throw timing** runs all five targets at five possible release times. Each branch uses your recorded steering until the earlier of the two releases, then neutral movement. On a sack it tests earlier windows. A dash means no legal release. A gold outline marks your original time and target. The highlighted result favors scoring, conversions, keeping possession and then yards. These are replay outcomes on the same simulated snap. They cannot establish the probability of success.

In **Practice report → Target decisions**, the denominator counts throws where at least one of the five targets earned a first down or touchdown at the original release. The numerator counts times your choice did so in that same simulation with automatic running. Choose an alternate target to find those retries. Older practice records without a complete comparison stay out of this rate.

The replay library keeps the most recent 16 eligible scrimmage snaps from practices, drills and games in this browser. It saves the simulated inputs and a check of the players’ paths. Reopening a replay reproduces those paths before the app shows the result. Stored replays stay on this device. A replay that no longer reproduces after an engine change is marked unavailable. The trash button removes one saved replay. Clearing practice results also removes practice replays.

After a scrimmage snap, choose **Compare decisions**. Each pane can use your snap or a simulated alternative. The two sides follow the same 120 Hz clock. Select **Locked** for the same field coordinates or **Follow** to track each ball. The earlier finish holds while the other side continues. **First ½ yd apart** goes to the first tick where the ball or a corresponding athlete differs by half a yard. The event buttons jump to pressure, release, catch, contact or the whistle. Use P to pause and the arrow buttons to move one tick. Only your original outcome counts.

After the whistle, **Broadcast** cuts between views of the recorded snap. Scrub or change angles to inspect the ball and first contact. When you used a move, **Decision review** also shows four simulated endings. They start at your input and use automatic steering thereafter. The practice report counts only your live snaps. Average yards after a move include any subsequent steering and contact, so they do not measure the effect of the move alone.

With a connected study, choose a **Harbor profile** before the first snap. The selected opponent uses all of its meetings, even if you filtered the scouting report. Offensive play selection combines its run rate on similar downs and distances with 16 plays’ worth of estimates from other opponents. Run lanes and pass depth weight fictional plays. This is a retrospective practice setting. The separate forecast tests use earlier games only.

For defense, Harbor samples rush counts of four or more against SF. It starts with the same down, distance band and field zone. With fewer than 24 examples, the sample broadens to down and distance, then down and finally all situations. Thin team samples use the full opponent pool. Six or more maps to Zero blitz. With at least eight recognized coverage tags on four-man rushes, the selected team can also shape the coverage mix. Recent calls can change Harbor’s response.

Choose one to three minutes per quarter before the first snap. An inbounds huddle uses 13 seconds, or three in hurry-up. Set aim and power for kicks. Kickoffs place the receiving team at its 30. Interceptions stop at the catch, and ties stand after four quarters.

At the final whistle, select a possession to inspect its game log. **Practice snap** reopens a scrimmage play in Drive Lab with its starting spot, play call and defensive coverage. The inputs are yours to try again. Your final score stays saved.

The browser saves one game after each whistle. Resume returns to the last saved result. Restart or rematch replaces the game. If storage fails, keep the tab open until saving recovers. Reloading can lose unsaved progress. Practice history stays separate, and alternate replays leave the original result intact.

## Read the pass-rush comparison

Season, offense, passer and down set the comparison pool. Splits narrow the summary and play list. The result filter narrows the log and export. Dropbacks include sacks and scrambles. Flagged plays, disputed events and invalid downs or distances are excluded. Incompletions and interceptions count as zero yards. Coverage, pressure and time to throw are available for 2025 only.

Each play facing five or more rushers needs at least two four-man rushes with the same season, offense, passer, down, field zone and distance group. The two 20-yard lines divide the field into three zones. Use bands of 1–2, 3–6, 7–10 and 11+ yards or select **Exact yards to go**.

For each qualifying play, subtract its four-man peers’ average yardage from its gain. The headline is the mean of those differences. A four-man play can serve several comparisons, so the weighted baseline can differ from the log’s simple average. The leave-one-game-out range shows sensitivity to game selection. Coverage and game context can still differ, so the comparison cannot establish cause.

The charting and participation tables use FTN Data via nflverse under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

## Read a defensive front

In Drive Lab, select the box and deep counts before an offensive snap. With your study connected, you can compare SF run rates at the same down, distance band and quarterback alignment. The simulated box counts defenders within 5.3 yards either side of center and five yards of the line. Charted counts use the provider’s definitions.

**Box count** tests the predictive value of that number on tagged snaps with valid QB alignments. It compares two models fitted to the same earlier games, using a minimum of three games and 20 eligible snaps. The extra feature is the defender count minus six. Missing and zero counts are excluded from both fits. A positive benefit means a smaller squared error with box count. This is a retrospective test of associations at the snap. It cannot determine when a player or coach chose a call.

## Test a rematch

The **Run test** grades each later meeting using earlier games from the same season only. It reports a Brier score, the mean squared error of the predicted run probabilities. The baseline uses earlier games against other opponents. The alternative adds the earlier meetings with the same team. The test grades both on identical snaps. The on-screen method explains the smoothing and shows the counts, outcomes and predictions for each test game. Comparisons across seasons remain descriptive. A timeout can separate consecutive scrimmage plays in the sequence view.

## Read the blocks

Start [Read blocks](https://football-god.vercel.app/#cutback) on third and four. Snap the ball. Time stops at the exchange. Choose one of three numbered lanes by clicking, tapping or pressing 1, 2 or 3. Each color identifies an aiming point and the nearest defender at that instant. The guide follows the blockers as they move, then turns the runner upfield. A defender can still get there first. Steer or use a skill move to take control.

At the handoff, click **Inspect blocks** or press B. Pick a lane and blocker. The camera follows that blocker and the defender nearest the lane at the exchange. Replay their first steps at quarter speed, drag the clock, or look straight down. The left and right measurements follow the offense. They describe the two players’ positions. The simulation makes no promise that a block will hold. Press Esc or choose **Back to lanes** to resume the same decision.

After the whistle, **Compare lanes** shows what happened with the same handoff and different steering. The three guided trials use the same defense. Your snap includes any steering or skill move you added. Equal gains at the displayed tenth of a yard share credit unless only one crossed the line to gain. Saved practice clips preserve the guide used on the original snap. You can turn on **Read blocks** for Inside zone, Wide zone, Counter and Lead right in Drive Lab.

The [practice report](https://football-god.vercel.app/#practice) shows how often you chose the longest lane and how often your choice moved the chains when a conversion was available. Retry a missed read against the same defense. Recommendations use your latest try for each situation and prioritize missed first downs. Every live attempt contributes to the rates.

## Watch the finish

Run a play in Drive and choose **Tackle** after a stop. The contact camera selects a sightline to the runner and tackler. Switch to Reverse or Overhead without changing time. Lime marks forward progress. A blue stripe stays at first contact when the ball advances. Use the timestamps to jump to the hit, a second defender, the best recorded spot or the whistle.

Open [Beat the second tackler](https://football-god.vercel.app/#decisions/finish) to compare a cut with a burst on third and five. These are simulated athletes and outcomes. A second defender approaching from an open side can transfer momentum before the runner goes down. Earlier recordings retain their original two-player contact model.

## Study the running game

Select an end, tackle, guard or middle lane to narrow the totals and supporting plays. The field diagram shows recorded directions. The first number gives the carry count and the second gives yards per carry. A lost fumble can prevent a conversion even when the runner gained enough yards.

**Outside vs. inside** matches carries by season, club, runner, down, distance band, defenders in the box and field region. Only groups with both an end carry and an interior carry qualify. Each group contributes the size of its smaller sample to each weighted average. Counts show the actual sample sizes. The comparison keeps all eligible directions and outcomes while you explore individual runs. The sample can reveal differences in results but cannot establish what would have happened on an alternative call.

Use **Practice** next to a carry to try its down, distance and spot. The initial call is a suggestion based on direction. The exact design and the blocking assignments may be unknown. **Film reference** links back to the original play.

## Read the target map

The map counts named targets with known air yards on unflagged pass attempts. Field thirds describe the direction in the play log. The color shows volume, and each cell shows its catch rate. Select a cell to update the totals and the third- and fourth-down comparison. That comparison uses the recorded conversion outcome, including the rest of the play after a lateral. Receiving yards and YAC belong to the initial receiver. Coverage and route tags can be missing. A missing pressure tag leaves the pocket status unknown.

The outcome selector narrows the supporting list and its JSON export. Rows with maps come first. Use the Back button to return to the same selection. From a film pair with an eligible target, expand **Compare tags** and choose **Study these targets** to put those throws at the top.

## Run and verify

Use Node.js 22.12 or newer and npm. From the repository root, run

```sh
cd football-god
npm ci
npm test
npm run dev
```

`npm test` builds the public app and checks game rules, controls, storage, comparisons and sample isolation. Additional archive checks run when the local study is present. Vercel runs `npm run build` in the app directory. Keep private archives, exports and the optional `npm run study` build off public hosting.
