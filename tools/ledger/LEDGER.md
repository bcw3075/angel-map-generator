# The learning ledger

Written by `python3 tools/ledger/ledger.py md`; never edit by hand. The workflow is in README.md.

155 findings, 22 rules (12 checked by the critic, 8 by a unit test, 2 by eye), 0 exceptions.

## Kinds of mistake

| Kind | Findings | Principle |
|---|---|---|
| K1 | 11 | Access: walk each person's daily route (visitor, cook, servant, guest, priest); every route has a door, and no service route crosses a public room or the street front. |
| K2 | 29 | Light and warmth: every room people use has a window where it has outside wall, a light at night, and a fire where its rank expects one; windows never touch, sit along a flight, or all share one wall. |
| K3 | 23 | Scale: count who lives and works there; beds, stalls and room sizes rise with size and means, never fall, and no room is huge for one bed. |
| K4 | 3 | Household needs: anyone who sleeps there needs water, a privy, fuel, staff beds, and feed and tack for their beasts. |
| K5 | 41 | Yard siting: place each yard thing by the door it serves, near enough to use, far enough from what it fouls or blocks (well, windows, garden, graves, doors, moving parts). |
| K6 | 2 | Workings: if the building has a machine or a rite, lay its parts in working order first and fit rooms, stairs and windows round them. |
| K7 | 15 | Furnishing sense: a room holds what its use needs, once; no item past its limit, no room name twice, kit before filler. |
| K8 | 17 | Words by means and state: every label fits the building's means, kind and condition, and reads as a whole phrase. |
| K9 | 1 | Knock-on: every rule has a rank; a new rule that takes ground from an older one says which wins, and every fix is swept over all kinds before it is done. |
| K10 | 1 | Painting: every surface the model shows (floor, ground, roof, rock) is named to the painter as itself, and the checks judge each against its own kind, so a fix-up repaint never turns one into another. |
| K11 | 12 | Arrangement: like pieces in a room are laid as a person would set them: rows, even spacing, one way round, nothing stranded loose in the floor; judged as hard as how many there are, and on the painted picture as well as the layout. |

## Rules

| Rule | Kind | Guard | Level | Says |
|---|---|---|---|---|
| R-privy-well | K5 | critic C01 | fail | A privy stands at least 6 squares from any well or pump, middle to middle. |
| R-privy-window | K5 | critic C02 | warn | A privy keeps 3 squares from every window. |
| R-well-reach | K5 | critic C04 | warn | The well is within 10 squares of the dwelling's back or side door. |
| R-doors-clear | K5 | critic C06 | fail | Nothing but the path stands within 3 squares before a barn's, stable's or coach house's doors. |
| R-woodpile | K5 | critic C09 | warn | A lived-in household with a fire has a woodpile along a wall, within 10 squares of an outside door. |
| R-sleep-window | K2 | critic C12 | warn | Every sleeping room with outside wall has a window. |
| R-sleep-light | K2 | critic C16 | fail | Every lived-in sleeping room has a light (a candle, lantern or fire). |
| R-scale | K3 | critic C23 | warn | For one kind and means, beds, bunks, cots and stalls never fall as the size rises. |
| R-whole-phrase | K8 | critic C28 | fail | A label is a whole phrase: it doesn't end on an article or 'of', its 'a' and 'an' fit the next word, and no word stem comes twice running. |
| R-condition-words | K8 | critic C29 | fail | An abandoned or ruined place has no fresh, polished or lit words. |
| R-means-words | K8 | critic C30 | fail | Words fit the means: a humble manor has nothing carved, polished, tapestried or four-posted; a comfortable or grand manor's family bedrooms have no cottage words. |
| R-one-front-door | K1 | unit br-3 | fail | One front door, on the room a visitor enters; a tower has no other door out. |
| R-windows-apart | K2 | unit bk-7 | fail | No window touches another end to end, and none sits along a flight. |
| R-mill-drive | K6 | unit bk-3 | fail | A mill's drive runs in one line (wheel, axle, gear, stones above); no flight on the wheel wall; the gear's row clear. |
| R-once | K7 | eye  | warn | A room holds each one-of piece once (a chamber pot, a luggage rack, a stool by the hearth), and filler at most twice. |
| R-household-needs | K4 | unit bk-8 | fail | A site where anyone sleeps has a privy and water; stables have hay, tack, feed and a groom's cot; a farm has a garden, muck heap and coop. |
| R-ground-floor-scale | K3 | eye  | warn | A building's ground floor grows with the people its upper floors hold (an inn's common room with its guest rooms). |
| R-roof-not-ground | K10 | unit si-3 | fail | On an upper floor a lower roof is named as a shingled roof filling its outline, never grass, and its squares (and one round them) are never judged as bare ground. |
| R-rows | K11 | critic C31 | fail | Pieces laid in rows (a barracks' bunks) lie one way round, each against a wall or on the room's middle line, at least 1.2 squares apart along their wall. |
| R-barracks-kit | K7 | unit bk-10 | fail | A barracks bunk room holds three to eight bunks, a footlocker at each bunk's foot, a table and a brazier; it gives up a bunk before its table or brazier. |
| R-slits-clear | K11 | unit bk-10 | fail | No bunk's head stands across an arrow slit, unless keeping them all clear would cost more than one bunk (then at most two). |
| R-flight-reach | K1 | unit br-1 | fail | A flight is walked onto only at its open end: nothing boxes that end in, and every way into a room (doors and flights' ends) joins one walk from the first. |

## Findings not fixed

- F2-18 (K8, deferred): mills had one window a floor (now three a floor where the walls allow); the "tool and cart shed" had no cart (now a tool shed); a large nave was shorter than a small one and had no side windows (now 14 squares at least, chapels leave six sq
- F8-6 (K4, deferred): a large humble farm's kitchen garden in the barn yard; the farm's ground near the house is the well's and the hen house's.
- F8-8 (K5, deferred): a medium mill's privy 0.7 squares off the miller's house wall; the medium mill's yard has no clear square of ground that keeps it on his side.
- F8-9 (K2, not-a-fault): the large watermill's window at rows 18 to 19 is past the wheel's end (rows 20.5 to 23.5); only windows over the wheel are shuttered.
- F9-11 (K5, not-a-fault): the windmill wells are 1.6 squares or more from the sails in a sweep.
- F10-7 (K5, deferred): a large humble farm's privy on the map edge and its cart beside the well. Both are usable; left for a later yard pass.
- F10-8 (K5, deferred): a medium manor's coach house sits at the family end. A matter of taste in a small yard; left as is.
- F10-9 (K5, deferred): a manor trough stands 2.3 squares off the coach-house wall. It still reads as a yard trough.
- F10-11 (K2, deferred): the medium humble inn's small private dining room has no fire. An 8 by 5 room beside the warm common room is plausible without one.
- F10-12 (K5, deferred): a large grand inn's shed is in the far corner of its yard. Still reachable; left as is.
- F11-1 (K3, deferred): the large grand inn's ground floor is no bigger than a medium inn's for its 18 guest rooms. A larger common room needs a layout change; left for a later inn pass.
- F11-2 (K5, deferred): the large comfortable inn's woodpile is about 13 squares round the corner from the kitchen door. It exists and is reachable.
- F11-3 (K5, deferred): well, woodpile and stump stand close together at the medium grand mill house and temple. The pieces don't overlap (the yard tests check that), and a well by the firewood is plausible.
- F11-4 (K5, deferred): the large temple's firewood is about 9 squares from the priest's door. It stands on the building's own wall.
- R81-4-1 (K11, declined): The weapon rack on a long wall takes the bunk wall (three samples).
- R81-4-2 (K3, declined): Small comfortable rooms under-filled: three bunks where four would fit.
- R81-5-2 (K11, deferred): Medium comfortable 1 leaves about four squares of wall bare between the stairs up and the first bunk.
- R81-5-4 (K11, deferred): A fallback table against a wall between the corner and the stairwell (medium humble 2) while the middle holds only the brazier.
- R81-7-1 (K11, dropped): Two medium towers still at 4: the table in the aisle beside the free slot.
- R81-8-1 (K1, dropped): A bunk against the end of the stairs up (medium humble 3, medium comfortable 3).
- R81-9-1 (K7, dropped): A bunk given up for the table while the table stays mid-aisle beside the empty slot (medium grand 1 and 3, medium comfortable 1).
- R81-9-2 (K7, deferred): Small towers: one row with a free-standing table, a scattered room, braziers by a door or a stairwell.
