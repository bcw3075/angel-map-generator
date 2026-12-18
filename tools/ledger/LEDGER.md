# The learning ledger

Written by `python3 tools/ledger/ledger.py md`; never edit by hand. The workflow is in README.md.

256 findings, 25 rules (14 checked by the critic, 9 by a unit test, 2 by eye), 0 exceptions.

## Kinds of mistake

| Kind | Findings | Principle |
|---|---|---|
| K1 | 12 | Access: walk each person's daily route (visitor, cook, servant, guest, priest); every route has a door, and no service route crosses a public room or the street front. |
| K2 | 33 | Light and warmth: every room people use has a window where it has outside wall, a light at night, and a fire where its rank expects one; windows never touch, sit along a flight, or all share one wall. |
| K3 | 32 | Scale: count who lives and works there; beds, stalls and room sizes rise with size and means, never fall, and no room is huge for one bed. |
| K4 | 7 | Household needs: anyone who sleeps there needs water, a privy, fuel, staff beds, and feed and tack for their beasts. |
| K5 | 44 | Yard siting: place each yard thing by the door it serves, near enough to use, far enough from what it fouls or blocks (well, windows, garden, graves, doors, moving parts). |
| K6 | 4 | Workings: if the building has a machine or a rite, lay its parts in working order first and fit rooms, stairs and windows round them. |
| K7 | 22 | Furnishing sense: a room holds what its use needs, once; no item past its limit, no room name twice, kit before filler. |
| K8 | 21 | Words by means and state: every label fits the building's means, kind and condition, and reads as a whole phrase. |
| K9 | 7 | Knock-on: every rule has a rank; a new rule that takes ground from an older one says which wins, and every fix is swept over all kinds before it is done. |
| K10 | 49 | Painting: every surface the model shows (floor, ground, roof, rock) is named to the painter as itself, and the checks judge each against its own kind, so a fix-up repaint never turns one into another. |
| K11 | 25 | Arrangement: like pieces in a room are laid as a person would set them: rows, even spacing, one way round, nothing stranded loose in the floor; judged as hard as how many there are, and on the painted picture as well as the layout. |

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
| R-rows-fill | K11 | unit bk-11 | fail | A barracks' two rows share one set of slots along both facing walls, one pitch apart, so foot faces foot; they fill both walls, leaving a slot empty only for a flight, its way on, a door or the table; the medium comfortable tower sleeps six. |
| R-sleep-fire-table | K4 | critic C32 | warn | A building where anyone sleeps has a fire and a table to eat at (stables and coach houses excepted). |
| R-stack-below | K2 | critic C33 | warn | A chimney on an upper floor has a stack under it on every floor below, down to the ground; a flue runs in one line. |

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
- R81-7-1 (K11, not-a-fault): Two medium towers still at 4: the table in the aisle beside the free slot.
- R81-8-1 (K1, not-a-fault): A bunk against the end of the stairs up (medium humble 3, medium comfortable 3).
- R81-9-1 (K7, not-a-fault): A bunk given up for the table while the table stays mid-aisle beside the empty slot (medium grand 1 and 3, medium comfortable 1).
- R81-9-2 (K7, deferred): Small towers: one row with a free-standing table, a scattered room, braziers by a door or a stairwell.
- R82-10-1 (K10, not-a-fault): Farm barn ground: the hayloft stair (23,15) not painted at all.
- R82-10-5 (K10, deferred): House upper: a large bed with a chest at its foot painted mid-room in the upstairs bedroom (7.8-9.4, 10.4-13.6); the model has one bed at 5.1,14.6.
- R82-10-7 (K10, deferred): House ground: two extra dish counters on the main room's north wall; the farm's pigsty painted about 5x5 for 2.4x2.
- R82-10-8 (K3, deferred): House and farm: 12 beds but the main room has one table with four chairs.
- R82-10-9 (K7, deferred): House top floor copies the upper floor: a second children's room, four box rooms, repeated shelves, rugs and broken chairs.
- R82-10-10 (K3, deferred): House upper and top: box rooms as big as the children's room; a 7x6 bedroom with one bed in a corner; the chimney warms a box room, no bedroom has a fire.
- R82-10-11 (K4, deferred): Smithy and house: sleepers but no privy and no well in the yard.
- R82-10-13 (K11, deferred): Polish: cots and beds ringed round the walls; small humble tower 1 splits its row; the privy near a store's arrow slit on towers; the large tower's captain's door between two bunks.
- R82-11-3 (K10, deferred): Farm yard repaint: privy and hen coop each painted twice, the proper-looking ones off their outlines (privy about 19.5-20.9, 7.8-9.6; coop about 23.3-24.8, 6.9-9.2); the outlines hold a crate and a lean-to.
- R82-11-4 (K10, deferred): Farmhouse main room repaint: a grey plank partition with a dresser, counter and barrel painted at about x 7-8, y 18.5-23.8, reading as an inner wall; nothing in the model.
- R82-11-5 (K11, deferred): Smithy workshop repaint: a free-standing rack of tongs mid-floor, the grindstone a square and a half off, extra tubs and a second coal bin.
- R82-11-6 (K7, deferred): Crypt's first burial chamber: three sarcophagi painted for the model's two.
- R82-11-7 (K10, deferred): Farm yard: the cart not painted (a faint frame and two rocks); the haystack a pale mound half off its outline.
- R82-11-8 (K10, deferred): Farm: the front fence runs past the farmhouse; smudges on the main room's south wall; the flour barrel missing; the kitchen garden painted larger.
- R82-11-9 (K5, deferred): Farm: the pigsty's south rail about 1.4 squares from the barn's back doors.
- R82-11-10 (K10, deferred): Smithy upper: a second washstand painted; crypt statues a square inside their corner outlines.
- R82-11-12 (K11, deferred): Crypt's second burial chamber: its two sarcophagi lie in an L.
- R82-11-13 (K11, deferred): Smithy workshop: the vise bench loose mid-floor a square inside the front door's west leaf.
- R82-12-1 (K10, deferred): Smithy repaint on test build 3: a barrel painted again on the square off the stair south end (about 8.6,8.4); the stair-end check asked a repaint, the repaint cleared the barrel but lost the anvil and its stump, and the first painting was k
- R83-15-1 (K10, accepted): Smithy upper, second upstairs bedroom: the painting added a second bed with a chest and a bedside table (model: one bed).
- R83-15-6 (K10, accepted): House ground, both bedrooms: beds turned and grown, pieces moved to suit, an added cupboard and rug.
- R83-15-7 (K10, accepted): House upper: added cabinet, cupboard, second washstand, two small tables, desk; a rocking chair loose.
- R83-15-8 (K10, accepted): House top: apple rack painted three wide, drying rack twice, spinning wheel moved, bedstead whole, cradle 2x2, crate doubled.
- R83-15-9 (K10, accepted): House and farm main rooms: a chair added at each table end; farm stair painted as an L with an extra flight; churn moved.
- R83-15-10 (K10, accepted): Smithy ground: about six added pieces in the storeroom; cart wheel moved, second stump, a wood cart added.
- R83-15-11 (K10, accepted): Farm yard: hen coop three squares north, pigsty empty, trough faint, stump not found, extra barrel.
- R83-15-12 (K2, deferred): Smithy upper, second bedroom: its only window looks onto the forge roof, none on its west or street wall.
- R83-15-13 (K3, declined): House top: the maid's garret is 6 by 6 with a fire for one cot.
- R83-15-16 (K11, deferred): House and farm main rooms: the churn stands loose; the house's flour barrel nine squares from the work table.
- R83-15-3 (K11, deferred): House upper, children's room: the bed at 9.1,11.1 lies one square in from the door, the only one of four turned east-west, leaving a one-square lane.
- R83-15-15 (K7, not-a-fault): Smithy workshop: the anvil listed twice in the dump.
- R83-17-1 (K11, deferred): Test build 6 live, the four-floor house: Ground storeroom: three crates painted in a column down the west wall to the cellar stairwell's head, the square you step off onto (8,5) blocked; the model has one crate stack at 8.1,3.1. The count s
- R83-17-5 (K10, deferred): Test build 6 live, the four-floor house: Top landing: a second dark opening painted beside the stairwell, in the lane past it.
- R83-17-6 (K7, deferred): Test build 6 live, the four-floor house: Upper storeroom: the broken chair placed inside the rolled rug's footprint; painted loose mid-floor.
- R83-17-7 (K10, deferred): Test build 6 live, the four-floor house: Ground second bedroom: the wardrobe left out of the painting; chest and pegs moved.
- R83-17-8 (K10, deferred): Test build 6 live, the four-floor house: Ground main room: a second work table, a second churn, the firewood box moved, a fireside chair doubled, the spinning wheel moved, deep shelves before a window; still the extra dish counter (R82-10-7
- R83-17-9 (K2, deferred): Test build 6 live, the four-floor house: Cellar rooms and the ground storeroom have no lantern or candle.
- R83-17-10 (K10, deferred): Test build 6 live, the four-floor house: Cellar: loose jars and a cheese wheel on the floor near the preserve shelves, not blocking.
- R83-17-11 (K7, deferred): Test build 6 live, the four-floor house: Top maid's room: a crate of apples beside the garret's apple racks; washstand moved, stool doubled in the painting.
- R83-17-12 (K11, deferred): Test build 6 live, the four-floor house: Top lumber room: a second broken chair painted beside the door.
- R83-17-13 (K3, deferred): Test build 6 live, the four-floor house: Upper and top landings: a 2 x 4 dead end with no window or piece.
- R83-17-14 (K10, deferred): Test build 6 live, the four-floor house: Upper: a grey slab painted outside the east passage window, like a doorstep one floor up.
- R83-18-1 (K10, deferred): Test build 7 live, the four-floor house: with the new Stairs words in the floor prompt (each flight one hole or staircase, its end squares bare), Google painted both ground-floor flights in new shapes in the floor painting itself (the cella
- R83-18-2 (K10, deferred): Test build 8 live, the four-floor house: PAINTING: a framed window painted in each ground bedroom's north wall where the model has solid wall.
- R83-18-3 (K10, deferred): Test build 8 live, the four-floor house: PAINTING: the ground flight up painted as an L, a second arm along the main room's north wall ending in a stone pad by the second bedroom's door; the stair close-ups' spill check caught it (20.4 agai
- R83-18-4 (K10, deferred): Test build 8 live, the four-floor house: PAINTING: a panel of upright planks with a bench in the main room, reading as a hatch or platform.
- R83-18-5 (K10, deferred): Test build 8 live, the four-floor house: PAINTING: the upper wall between the landing's dead end and the children's room painted with a pale gap.
- R83-18-6 (K11, deferred): Test build 8 live, the four-floor house: PAINTING: the maid's pegs (on the west wall in the model, clear of the cot: the new rule held) painted as a rail mid-floor, again.
- R83-18-7 (K11, deferred): Test build 8 live, the four-floor house: PAINTING: the drying loft's herbs hung on a line across the top passage over the garret door; the passage lantern painted standing mid-passage.
- R83-18-8 (K5, deferred): Test build 8 live, the four-floor house: MODEL: the butter churn stands just inside the front door's line, the work table flanking the door.
- R83-18-9 (K2, deferred): Test build 8 live, the four-floor house: MODEL: the top landing's lantern lights the dead end, eight squares from the stairwell.
- R83-18-10 (K8, deferred): Test build 8 live, the four-floor house: MODEL: the garret (apple store) and the maid's garret are nearly one name.
- R83-18-11 (K10, deferred): Test build 8 live, the four-floor house: PAINTING: the yard's firewood stack painted as a flat patch with a pale grass rectangle; the rain barrel left out.
- V82-2 (K9, deferred): Independent review: the hourly-limit retry (offerMore) drops the frame index, so a site's floor starts again at its first building and earlier buildings are painted twice; a refused repaint of a later building is compared with the first bui
- V82-5 (K6, deferred): Independent review: a mill's hoist chain is not under its sack traps (81 of 108) and the bin said to feed the hopper is not over it (96 of 108).
- V82-6 (K8, deferred): Independent review: a stone guard tower and a stone temple are told their walls are fieldstone with timber, while the tower's parapet is dressed grey stone.
- V82-7 (K10, deferred): Independent review: 0.8.2's new prompt lines took two large abandoned manors' upper floors past the bridge's 8,000 characters (the Style line cut); the fit test sweeps fewer places than are built.
- V82-8 (K10, deferred): Independent review: the 0.8.2 pictures page shows the house's ground floor with no flight up and no cellar stairwell, furniture on those squares; taken before the stairs pass or the flights are missing.
- V82-9 (K10, deferred): Independent review: one doubtful square at either end of any flight, the far end included, asks the paid repaint; both floors of a live smithy went to a repaint.
- V82-10 (K9, deferred): Independent review: a small smithy with two upper floors fails for every layout, yet the message says to try another layout number.
- C1-3 (K6, deferred): Castle: the keep's open roof is at the walk's height and shares the back wall's line, so the keep doesn't overtop its own curtain (the parapet between does stop movement: verified, the bypass isn't possible).
- C1-11 (K3, deferred): Castle: bunks, stalls and the captain's room don't rise with means (a humble fort has seven bunks and no captain's room; a grand captain shares with a sergeants' bunk; the flagpole on some forts only).
- C1-12 (K10, accepted): Castle: painting additions on the sample: a second chimney block, a spear rack outside the keep, an extra armour stand, a long trough, an L-shaped guardroom stair, a flagpole lying down.
- C1-14 (K9, deferred): Castle: five of six sample forts share one arrangement; a humble worn fort has no worn words; the ground's curtain squares are labelled the wall top.
