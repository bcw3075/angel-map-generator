# The learning ledger

Written by `python3 tools/ledger/ledger.py md`; never edit by hand. The workflow is in README.md.

1542 findings, 67 rules (42 checked by the critic, 13 by a unit test, 12 by eye), 0 exceptions.

## Kinds of mistake

| Kind | Findings | Principle |
|---|---|---|
| K1 | 104 | Access: walk each person's daily route (visitor, cook, servant, guest, priest); every route has a door, and no service route crosses a public room or the street front. |
| K2 | 118 | Light and warmth: every room people use has a window where it has outside wall, a light at night, and a fire where its rank expects one; windows never touch, sit along a flight, or all share one wall. |
| K3 | 104 | Scale: count who lives and works there; beds, stalls and room sizes rise with size and means, never fall, and no room is huge for one bed. |
| K4 | 33 | Household needs: anyone who sleeps there needs water, a privy, fuel, staff beds, and feed and tack for their beasts. |
| K5 | 199 | Yard siting: place each yard thing by the door it serves, near enough to use, far enough from what it fouls or blocks (well, windows, garden, graves, doors, moving parts). |
| K6 | 44 | Workings: if the building has a machine or a rite, lay its parts in working order first and fit rooms, stairs and windows round them. |
| K7 | 149 | Furnishing sense: a room holds what its use needs, once; no item past its limit, no room name twice, kit before filler. |
| K8 | 232 | Words by means and state: every label fits the building's means, kind and condition, and reads as a whole phrase. |
| K9 | 44 | Knock-on: every rule has a rank; a new rule that takes ground from an older one says which wins, and every fix is swept over all kinds before it is done. |
| K10 | 280 | Painting: every surface the model shows (floor, ground, roof, rock) is named to the painter as itself, and the checks judge each against its own kind, so a fix-up repaint never turns one into another. |
| K11 | 151 | Arrangement: like pieces in a room are laid as a person would set them: rows, even spacing, one way round, nothing stranded loose in the floor; judged as hard as how many there are, and on the painted picture as well as the layout. |
| K12 | 84 | A real place: its spans, ranges, walls, fires, beds, farm buildings, water and paths are what such a building has where it stands, for who lives there; planned from the facts (class, cover, span, settlement, household), never patched after. |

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
| R-level-on-below | K10 | eye  | warn | A level that is mostly another level seen a storey down (a castle's tower tops over the wall walk) is laid on that level's finished painting; only what stands at its own height is painted on it, never flat roofs repainted in place of what lies below. |
| R-room-fits-use | K3 | unit cs-31 | fail | A room's shape and size fit its use: no room a corridor for one bed, no room a hall round one table; a room the watch stands in seats the watch and holds its arms against the walls. |
| R-defence-stores | K7 | unit cs-31 | fail | A fighting platform keeps its stores where the defenders use them: stones and bolts against the parapet on the side facing the approach, its middle clear but for the beacon. |
| R-light-fixture | K2 | eye  | warn | A light's fixture is a piece that reads and draws as that light (a hanging lantern, a sconce), never as another kind of piece. |
| R-ward-proportion | K3 | eye  | warn | In a castle each building is sized to its part: a garrison chapel is a small room beside the keep, never longer than the keep is wide or reaching half way down the ward. |
| R-lane-clear | K5 | eye  | warn | A line of fire is clear end to end: nothing stands between an archery lane's archers and its butts; the pells stand in a row beside the lane, two squares or more off its edge. |
| R-ward-compact | K9 | eye  | warn | A walled ward is no deeper than its parts need: the side columns are balanced so neither carries spare length while the other sets the map's size. |
| R-guard-sees | K6 | eye  | warn | A guard's post commands what it guards: the cells' guard sits facing the cell doors, seeing every barred door from his seat (at a cell passage, his table opposite its mouth). |
| R-chimney-gap | K5 | eye  | warn | No chimney or oven stack stands in a one-square gap between two buildings: the fire takes the end away from its neighbour, or the gap is two squares or more. |
| R-fire-off-floor | K8 | eye  | warn | An open fire above the ground floor burns in a brazier, a hearth or a stove, never in a fire pit in the floor; a cauldron heated up there stands on an iron trivet over a brazier, and is said so. |
| R-yard-one-owner | K5 | critic C34 | fail | Every outdoor piece of a castle's framed level (a yard piece of no building: the trough, the privy, the muck heap, the well) is painted by exactly one painting and laid whole: wholly in the solid zone of the one frame that draws it, or drawn by the ground painting with every frame's lay cut round it. |
| R-yard-one-owner-other | K5 | critic C34 | warn | The same one-owner rule on every other kind that frames its ground (farms, inns, manors, mills, a lone building's upper floors): counted, not yet fixed (their paintings are approved; castles part 3, run 3). |
| R-ward-lived-in | K7 | critic C35 | fail | A medium castle's ward holds at least 8 working things beyond the well, trough, privy, muck heap, butts and torches, a great castle's 14, each within 3 squares of a building or the curtain's inner face (kept and worn; an abandoned ward has fewer). |
| R-castle-on-curtain | K1 | critic C36 | fail | Every ward building of a court castle (its buildings ranges), except a chapel, has its back on the curtain's inner face; no strip of ground 1 to 3 squares wide between a building and the curtain unless a door opens on it (the one-square lane to a corner tower's door). |
| R-hall-order | K1 | critic C37 | fail | In a court castle the kitchen, the pantry, the great hall and the keep block touch in one row along the curtain opposite the gate, the kitchen and the pantry at the end away from the keep. |
| R-castle-court | K3 | critic C38 | fail | A court castle's open court (the ground inside the curtain no building stands on) is between a quarter and two thirds of the ground inside the curtain. |
| R-inner-gate-tower | K6 | critic C39 | fail | At a great castle of two wards of comfortable or rich means, the inner gate's passage through the cross wall lies inside a building with a room on the storey above it (the inner gate tower); a poor castle keeps the plain arch. |
| R-roof-form | K10 | critic C40 | fail | Every roof entry has a form from the known set (gable, hip, leanto, flat) that agrees with its flat mark and its ridge; a building's own roof (a house, inn, barn, stable, shop, mill, chapel or any other) is never flat. |
| R-stairs-read | K10 | eye  | warn | A flight, a stairwell and a spiral read as steps from straight above in the photograph: treads that touch, a thin nosing each, an even ramp of light from foot to head. |
| R-piece-shape | K10 | eye  | warn | A piece is drawn in the photograph as what its label says: a stall is a pen, a rack shows its arms, shelves their goods, an empty one stands empty. |
| R-setting-script | K8 | unit bd-4 | fail | What the painter adds of its own is small and fits the place's kind, means and condition: signs of use where someone lives, signs of neglect where nobody does, on surfaces and floors only, never a piece, door, window or stair. |
| R-way-in-shown | K1 | unit kp-54 | fail | Every room shows on its own floor's picture how one gets in (a door, a gap, a stair, a ladder), and a token can take that way. |
| R-span | K12 | critic C41 | fail | No room under a timber floor or roof has a clear strip wider than its span (6; 8 for a great lord's hall), nor one under a vault wider than 8, unless rows of posts or pillars a bay apart break it; each post has support under it and none stands on the room's middle line to its altar or dais, or between two facing doors. |
| R-one-span-deep | K12 | critic C42 | fail | A building is ranges one span deep: the largest square inside its roofed rooms, walls between them ignored, is no bigger than its span, but for aisles, a great house's outer hallway, a strong one's spine wall, or ranges side by side with a roof record each. |
| R-no-hallway | K12 | critic C43 | fail | A dwelling or a trade has no hallway: no room over 4 squares with two or more doors and nothing in it to work at, rest on or store in (a stair's own small room excepted). |
| R-fire-shows | K12 | critic C44 | fail | Every hearth, forge and oven has its stack on the same squares on every floor above, and on its roof. |
| R-solid-walls | K12 | critic C45 | fail | A strong building's outer wall is solid for its whole thickness all round, broken only by openings and rooms built in the wall. |
| R-glazing | K12 | critic C46 | fail | Every window says what is in it: plain shutters, small panes or glass, by its building's class and means. |
| R-roof-record | K12 | critic C47 | fail | Every building part above ground has a roof record for each range: its box, form, cover and stacks. |
| R-right-kind | K12 | critic C48 | fail | Every kind of building says where it is usual, for every settlement, and stands by default where it is usual. |
| R-bed-for-all | K12 | critic C49 | fail | There is a bed for everyone in the household, a double bed for two. |
| R-farm-set | K12 | critic C50 | fail | A farm's buildings are those its work calls for: what it grows or keeps, by its size. |
| R-spillway | K12 | critic C51 | fail | A watermill's race has a spillway round the wheel. |
| R-paths-lead | K12 | critic C52 | fail | Every path in a yard runs to a door, a gate, a stair, the well, the privy, a garden seat, a kitchen garden, another path or the map's edge; none ends in open ground. |
| R-fire-from-hay | K12 | critic C53 | fail | No hay, hayloft or straw lies within 4 squares of a room that does hot work, through walls too. |
| R-kitchen-apart | K12 | critic C53K | fail | In a great house and a castle the kitchen opens onto service rooms, the hall's low end or the yard, never onto a parlour or a chamber. |
| R-room-facts | K12 | critic C54 | fail | Every room of a built place knows its class, its cover and its span. |
| R-graves-in-order | K11 | critic C55 | fail | Every grave of one place lies the same way round, with a clear square along one long side, off the paths, clear of a tree's trunk and of the ground before a gate. |
| R-dead-fenced | K12 | critic C56 | fail | A burial ground's bound closes round every grave but for one to four gaps, and a path runs through each gap that was made. |
| R-right-holy-place | K4 | critic C57 | fail | Where nobody sleeps at a holy place it has no hearth, well or privy of its own; where its one keeper sleeps it has all three. Only a temple beds more. |
| R-shrine-focus | K6 | critic C58 | fail | A shrine has one holy thing with one figure or sign on it, a path that comes to the clear trodden ground before it, and near it what it is said to stand beside. |
| R-ways-down | K1 | critic C59 | fail | Every stair down to a crypt is two squares wide or more. A temple's crypt has two, on the same squares on both levels, and a walk between their feet inside it; any other crypt has one. |

## The painter benchmark

Per case its latest line and the one before it, so a change shows (tools/ledger/painter.jsonl; README.md says how a line is added).

| Case | Date | Run | Prompt | Batch | n | Failed | Repaint | Runs | Major | Added | Doubled | Moved | Missing | Spill over | $ | Labelled | Pixel tp/fp/tn/fn | Look tp/fp/tn/fn |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| smithy-ground | 2026-12-18 | first-2026-12-18 | 746bc13f0d51946a | yes | 5 | 0 | 5 | 17 | 11.2 | 3 | 38 | 12 | 3 |  | 0.1892 | 5 | 5/0/0/0 | 5/0/0/0 |
| house-upper | 2026-12-18 | first-2026-12-18 | d9395e947407efec | yes | 5 | 0 | 3 | 3 | 2 | 7 | 1 | 1 | 1 |  | 0.1289 | 5 | 2/1/1/1 | 3/2/0/0 |
| house-stairs | 2026-12-18 | first-2026-12-18 | 7f44d86cc2ded42e | yes | 5 | 0 |  |  |  |  |  |  |  | 3 | 0.1055 | 5 | 0/3/2/0 |  |
| farm-ground | 2026-12-18 | first-2026-12-18 | 07f86c1768607e7e | yes | 5 | 0 |  |  |  |  |  |  |  |  | 0.1312 | 5 |  |  |
| fort-keep [gemini-nano-banana-3] | 2026-12-19 | nb3-2026-12-19 | 395809420f695dd9 | yes | 3 | 0 | 3 | 6.33 | 1.33 | 1 | 3 | 0 | 0 |  | 0.1099 | 3 | 3/0/0/0 | 3/0/0/0 |
| fort-keep | 2026-12-18 | first-2026-12-18 | f258c957301e30ad | yes | 5 | 0 | 4 | 6.2 | 4.2 | 0 | 18 | 2 | 1 |  | 0.1619 | 5 | 4/0/0/1 | 5/0/0/0 |
| fort-stable [gemini-nano-banana-3] | 2026-12-19 | nb3-2026-12-19 | bb4d9bca9d4659c3 | yes | 3 | 0 | 0 | 1.33 | 0 | 0 | 0 | 0 | 0 |  | 0.1 | 3 | 0/0/3/0 | 0/0/3/0 |
| fort-stable | 2026-12-18 | first-2026-12-18 | bb4d9bca9d4659c3 | yes | 5 | 0 | 2 | 2.6 | 1 | 0 | 4 | 0 | 0 |  | 0.15 | 5 | 2/0/0/3 | 4/0/0/0 |
| fort-guardroom [gemini-nano-banana-3] | 2026-12-19 | nb3-2026-12-19 | 1506f0703a1fd164 | yes | 3 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |  | 0.1128 | 3 | 0/0/3/0 | 0/0/3/0 |
| fort-guardroom | 2026-12-18 | first-2026-12-18 | 9644c96ec7554192 | yes | 5 | 0 | 5 | 9.8 | 7.33 | 11 | 9 | 1 | 1 |  | 0.1604 | 5 | 5/0/0/0 | 3/0/0/0 |
| crypt | 2026-12-18 | first-2026-12-18 | 97f0e9237822ce8c | yes | 5 | 0 | 5 | 8.4 | 6.25 | 14 | 7 | 0 | 4 |  | 0.1663 | 5 | 4/1/0/0 | 3/1/0/0 |
| inn-roof | 2026-12-18 | first-2026-12-18 | ff0386e7834d92fc | yes | 5 | 0 |  |  |  |  |  |  |  |  | 0.1312 | 5 |  |  |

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
- C2-1 (K10, deferred): Castle, one picture a floor (live): the keep's flight up from the guardroom is not painted; a barrel, stool and bench stand on its squares.
- C2-2 (K10, deferred): Castle, one picture a floor (live): neither flight is painted on the keep's upper floor (the stairwell down and the roof stair are bare planks).
- C2-3 (K10, deferred): Castle, one picture a floor (live): the wall stair's lower flight is painted as grass and an L of steps is invented along the west curtain.
- C2-5 (K10, deferred): Castle, one picture a floor (live): the privy is painted as a flat lid at its spot and a full hut is painted again beside the gate.
- C2-9 (K11, deferred): Castle, building by building (live): a double weapon rack painted free-standing mid-floor in the guardroom; the model's rack against the wall is empty.
- C2-10 (K10, deferred): Castle, one picture a floor (live): the keep roof's signal brazier painted three times its size, the bolt crate beside its ring, a third chimney-like block on the parapet.
- C2-11 (K10, deferred): Castle, one picture a floor (live): sacks piled outdoors between keep and storehouse, two extra torch posts in the ward.
- C2-12 (K10, deferred): Castle, one picture a floor (live): the captain's armour stand painted three squares from its blocking box.
- C3-1 (K10, deferred): Castle, building by building (live, upper): the stable roof is painted over only its east 4.3 squares; the west 2.7 are turf and dirt.
- C3-2 (K10, deferred): Castle (live, top): the keep roof's hatch is not painted; bare flags, no way down shown.
- C3-3 (K10, deferred): Castle (live, ground): the guardroom's flight up is painted as upright planks like a bench, not steps (it reads as steps on the upper level).
- C3-4 (K10, deferred): Castle (live, ground): the stable trough is still not painted; its ring lies on bare grass.
- C3-5 (K10, deferred): Castle (live, upper and top): the wall top over the gate is a dark cobbled or mossy patch unlike the walk's flags, with smaller merlons.
- C3-6 (K11, deferred): Castle (live, ground armoury): a spear rack painted free-standing, the armour stand 1.5 squares off its box, the bolt chest on the opposite wall to its ring.
- C3-7 (K7, deferred): Castle (live, ground keep): the store's firewood and oil crate swapped; an added barrel and chest in the guardroom; the stool moved.
- C3-8 (K7, deferred): Castle (live, upper keep): the captain's strongbox off its ring; an added barrel, cupboard, maps and crate; the bunk room's mail pegs painted twice.
- C3-9 (K10, deferred): Castle (live): the wall stair's upper flight is a flat slab; only the lower flight has treads.
- C3-10 (K10, deferred): Castle (live): the privy and the signal brazier painted about twice their size; two torches outside the gate; a flowered strip at the stable; the stable's west windows unpainted.
- C3-11 (K8, deferred): Castle, abandoned: the storehouse's pitch and oil barrels, timber and ladder, and the footlockers have no worn word.
- C3-12 (K2, deferred): Castle: the stable's groom's cot has no lantern or candle.
- C3-13 (K1, deferred): Castle, humble worn 5: the guardroom flight starts at the front door's east jamb.
- C4-4 (K7, deferred): Castle (live, ground): the guardroom's spear and crossbow rack painted twice on the west wall; the second has no box.
- C4-5 (K10, deferred): Castle (live, top): the walk over and beside the gate a darker mottled patch; merlons now match.
- C4-6 (K7, deferred): Castle (live, top): an extra crossbow rack painted beside the keep roof's bolt crate.
- C4-7 (K3, deferred): Castle (live, top): the keep roof's water barrel painted as an open tub twice its box.
- C4-8 (K11, deferred): Castle (live, upper): the captain's bed painted north-south and too long; its chest beside the head.
- C4-9 (K7, deferred): Castle (live, ground): the armoury's shield pegs painted about 3 squares long for 1.6; the bolt chest reads as a rack.
- C4-10 (K5, deferred): Castle: the muck heap 1.7 squares south of the trough on the same line; no rule keeps muck from water.
- C4-11 (K5, deferred): Castle: the guardroom flight's foot 1.2 squares from the hearth's end.
- C4-12 (K2, deferred): Castle: the storehouse has no window or light; the armoury and keep's store one slit each and no lantern.
- C4-13 (K10, deferred): Castle (live, upper and top): the stable roof's ridge runs across its short span.
- C4-2 (K10, not-a-fault): Castle (live, ground): the fort gate has no leaves painted; the passage is open cobbles.
- L27-1 (K8, deferred): Castle (live, test build 11, as Test Player): a spiral stair on a middle level stands in two Change Level regions at once (the storey below and the storey above), so stepping onto it opens two questions stacked on top of each other.
- L28-1 (K1, deferred): Castle (live, test build 12, as Test Player on the practice great castle): a spiral's one Change Level question offers every level it serves, but its default choice is the highest level (Tower tops from the ground), not the next one up or d
- L28-3 (K8, deferred): Castle (live, test build 13, the painted small fort's Tower tops): the stair turret on the tower top is painted as an open spiral stair, not a small turret with a door.
- L30-1 (K10, deferred): Castle (painted great castle, large comfortable kept layout 1, test build 15): the ground painting shows dirt paths running through the two mid-wall towers and on outside the curtain, as if they were posterns; the towers have no outer door.
- L32-1 (K7, accepted): Castle (research on real plans, medium): the inner ward is two to three times larger than real inner wards.
- L32-2 (K7, accepted): Castle (research on real plans, medium): the buildings stand free of the curtain; real ones are ranges built against it.
- L32-3 (K7, accepted): Castle (research on real plans, medium): the hall range has no order (kitchen, services, hall, chamber).
- L32-4 (K7, accepted): Castle (slice A, medium): the keep s hearth and chimney reach into the chapel s sanctuary; on some seeds the keep s door lands against the chapel and its rooms cannot be reached. No fire, chimney or door of a range may sit on a party wall o
- L32-5 (K7, accepted): Castle (slice A, medium): the hall range does not run corner to corner: a 2-square strip of lawn (privy and kitchen chimney in it) lies between the kitchen/pantry and the side curtain, a 1-square strip between the keep and the other side cu
- L32-6 (K7, accepted): Castle (slice A, medium): the smithy stands under the hall s service end, its coal and barstock before the kitchen s back door. Service side order from the hall: storehouse, smithy, stable nearest the gate; the kitchen s back door opens to 
- L32-7 (K7, accepted): Castle (slice A, medium): the court is still too long (inner ward 31 by 36, court about 14 by 28). The gate wall should carry a range each side of the gatehouse (barracks one side, the wall stair the other); target inner about 31 by 28.
- L32-8 (K7, accepted): Castle (slice A, medium): the stable s stalls are scattered; stalls stand in one row along the back (curtain) wall, an aisle on the court side, groom s bed and tack at one end, hay at the other.
- L32-9 (K7, accepted): Castle (slice A, medium): the hay rick and trough before the stable should stay within 1.5 squares of the stable s court face and off the line gate-to-hall-door.
- L32-10 (K7, accepted): Castle (slice A, medium): the privy belongs against the curtain in the corner by the stable or the barracks, never by the kitchen, chapel or well.
- L33-1 (K7, accepted): Castle (slice B, medium): strips of lawn between buildings and the curtain: the keep two squares short of its side curtain, the kitchen and pantry four short of the other; a range's back wall is the curtain's inner face and the hall range r
- L33-2 (K7, accepted): Castle (slice B, medium): the court is a lawn with dirt paths; a castle's court is trodden ground: beaten earth inside the curtain, cobbled aprons before the doors, no separate dirt paths across it; grass only outside the curtain or in a ga
- L33-3 (K7, accepted): Castle (slice B, medium): the forge stands on the wall the smithy shares with the stable, the hay just behind it; the forge and its chimney go on the smithy's wall away from the stable, no hay, stall or bin within three squares of the forge
- L33-4 (K7, accepted): Castle (slice B, medium): the privy stands against the curtain on a bare stretch at least six squares from the kitchen and the well; the cart stands by the storehouse or the stable door.
- L33-5 (K7, accepted): Castle (slice B, medium): garrison beds: a medium castle sleeps at least eight soldiers counting the barracks, the keep's guard bunk room, the gatehouse and the wall towers (cs-18 rewritten to count that way); if under eight, a longer barra
- L33-6 (K10, accepted): Castle (slice B, medium): cs-17 pins the old 'smithy and stable in different columns'; rewrite it for the service side's order (storehouse, smithy, stable down one side curtain).
- L34-1 (K7, accepted): Castle (slice C, medium): 12 of 72 medium castles have no privy (cs-18 fails); a castle always has one: when no free-standing spot on the curtain meets the rules, relax the window distance to 2, then build it as a garderobe, a 1 by 1 privy 
- L34-2 (K7, accepted): Castle (slice C, medium): a fenced kitchen garden stands in the trodden court right before the great hall's door; in a court castle the garden goes on a bare curtain stretch beside the chapel or the barracks, never before the hall range's d
- L34-3 (K7, accepted): Castle (slice C, medium): no cart; one cart by the storehouse's or the stable's door, off the cobbles of any door.
- L34-4 (K10, accepted): Castle (slice C): the three critic rules R-castle-on-curtain, R-hall-order and R-castle-court were not written; write them with a unit test each (one failing fixture, one passing castle).
- L35-1 (K7, accepted): Castle (slice D, medium): cs-43 fails on the hay rick 2 squares from the stable; a real rick stands clear of the wall: cs-43 asks it within 3 squares of the stable, never within 3.5 of a forge or a chimney.
- L35-2 (K7, accepted): Castle (slice D, medium): cs-44 fails: the smithy bar stock lies across its wall; bar stock lies along a wall (the smithy court face or the curtain), long side to the wall.
- L35-3 (K7, accepted): Castle (slice D, medium): fr-5 fails on medium humble kept 1: no ward trough by the stable; every castle with a stable has one water trough within 2 squares of the stable door, off the cobbles.
- L35-4 (K7, accepted): Castle (slice D, medium): the woodpile and its chopping stump stand free in the middle of the court before the great hall; a woodpile is stacked against a wall (the kitchen court face first, else the storehouse, else the curtain), the stump
- L36-1 (K7, accepted): Castle (slice E, medium): cs-35 fails on medium humble kept 4 (a mirrored hall-side castle): on the walk level the wall stair's bay reaches the south-west tower's laid squares; the bay stops short of every tower's laid squares in all 72.
- L36-2 (K7, accepted): Castle (slice E, medium): fr-5 fails: in 47 of 72 the stable's trough is drawn by the ground painting, not the stable's frame; the one-owner rule is what matters: the trough whole in exactly one painting.
- L36-3 (K7, accepted): Castle (slice E, medium): the storehouse's overflow barrels and crate stand in a free column in the court beside the well; overflow stores go against the curtain or a range's court face within 12 squares, or are left out; never free in the 
- L37-1 (K6, accepted): Castle (slice G, large): the gate between the two wards is a bare arch in the cross wall; on real plans the gate into the inner ward is a gate tower or gatehouse, the castle's second strongest point: a gate through a defended wall has a tow
- L37-2 (K8, accepted): Castle (slice F, medium keep castle): two rooms are named the lord's chamber (the keep's and the hall range's chamber block); the hall range's reads as the steward's chamber (the guest chamber at rich means).
- L37-3 (K8, deferred): Castle (slice G, large): the cross wall's top says it has no walk on it but is drawn like a walk; left as is in slice H (no walk is built).
- L38-1 (K9, accepted): Castle (part 4, medium and large; the gate, the critic ratchet): the critic plain run exits 1, R-sleep-window 24 against a baseline of 3: since part 4 the keep stands blind on its curtain faces and its party wall with the hall range, and it
- L39-1 (K6, accepted): Castle (part 4, large, two wards): the drill yard's ground (the 12-square lane and the 2 squares where the archers stand) runs into the inner gate: at comfortable and grand it overlaps the inner gate tower's solid flank, at humble it ends i
- L39-2 (K8, accepted): Castle (part 4, medium): the castleFamily comment, castle.md and cs-48's title say each seed pair has both mirrors; the court family still takes its mirror from the random draw.
- L39-3 (K6, accepted): Castle (part 4, medium keep castle): the free-standing keep is built blind on n, w and e as if in a curtain corner though it has open court all round; its windows and fires all end on the south face and keepLights labels slits over a walk t
- L39-4 (K8, accepted): Castle (part 4): the dressWard docstring promises a second garden plot at grand for a big castle; the two-ward branch has one.
- L39-5 (K8, accepted): Castle (part 4, medium): two comments put the wall stair's foot on the keep's side of the gatehouse; the code puts it on the side away from the keep and the barracks.
- L39-6 (K8, accepted): Castle (part 4, medium keep castle): the hall range's chamber label (the chamber block at the hall's high end) ends up inside door labels.
- R41-1 (K10, deferred): What hangs on wall pegs is tiny in the photograph.
- R41-2 (K10, deferred): The armour stand is small in the photograph.
- R41-3 (K10, deferred): Halberd heads are faint on a grey stone floor.
- R41-4 (K8, deferred): A shop's shelves of goods are drawn generic (boxes, bundles, jars).
- R41-5 (K10, deferred): A rack's goods cast no shadow.
- R45-9 (K4, deferred): Keep (T3-9): grand: fewer sleeping places than comfortable (no maid, one gate guard, no retainers). Unsure if meant.
- R45-11 (K2, declined): Keep (T3-11): comfortable-kept-1 and -2 upper: the porter's closet window opens onto the bakehouse roof. Unsure.
- R46-3 (K5, deferred): Keep (T4-3): grand-kept-1: the hall's east window looks down on the muck cart and heap.
- R46-5 (K9, deferred): Keep (T4-5): grand-crumbling-1: tower scree inside the stable past an unbroken wall.
- R47-15 (K10, deferred): Samples painted again: a fort stable has clutter, a crypt has grass outside it.
- R48-9 (K10, deferred): Keep photographs: a lean-to roof's words list yard pieces outside its frame; byre droppings read as holes; the byre's hay rack and firewood read as planks.
- R49-10 (K9, deferred): Keep, second drafts: the bakehouse and the brewhouse have a fire and no flue; the lady's closet chair is bare.
- R50-6 (K1, deferred): Keep, code review: the pit prison has no way in for a token.
- R51-3 (K1, not-a-fault): Keep, painted roof: the spiral's head is open to the sky.
- R51-5 (K1, not-a-fault): Keep, painted yard: the stair to the yard wall's top leads nowhere.
- R51-7 (K10, deferred): Keep, painted: the lean-to roofs' slabs look laid flat, blocks three feet across; no chimney over the bake oven or the brewing copper.
- R51-8 (K3, accepted): Keep, painted: the lord's bed is 11 by 9 feet and the pallets 9 feet long.
- R51-9 (K10, deferred): Keep, painted roof: a four-storey tower casts no more shadow on the yard than the yard wall.
- R51-10 (K4, accepted): Keep, painted: the garderobes don't stand one over another, and one opens off the hall's high end.
- R52-11 (K10, deferred): Great tower: rubble fans lie even along the whole broken yard wall.
- R53-1 (K10, not-a-fault): Great tower: the ruin's yard wall is whole in the tower's own picture and broken in the yard's.
- R53-3 (K10, not-a-fault): Great tower: the entry stair is missing from the tower's own pictures.
- R53-8 (K4, accepted): Great tower: the humble tower has no oven.
- R53-9 (K10, deferred): Great tower: the ruin's breach has straight sides.
- R53-10 (K6, not-a-fault): Great tower: the yett stands at the inner end of the entrance passage.
- R53-11 (K8, accepted): Great tower: the chapel's altar isn't on the east wall.
- R56-8 (K12, deferred): C50 compares whole sets: today's shed and granary, a lean-to cow house and stalls facing cart doors aren't looked at.
- R59-2 (K10, deferred): A gabled or hipped roof seen from the floor above casts no shade on the ground, though walls and lean-tos do.
- R60-2 (K10, accepted): A ruined humble or comfortable keep's stumps are within 2 to 6 L* of the grass.
- R61-8 (K10, not-a-fault): The smithy says two roofs and shows one.
- R62-7 (K12, accepted): A humble inn's common room has small leaded panes.
- R62-10 (K12, deferred): Dry yards keep a flower bed and green shrubs.
- R62-11 (K8, deferred): An abandoned farm's flower bed blooms.
- R63-1 (K10, deferred): The miller's house roof shows no chimney from the mill's whole upper floor.
- R63-7 (K8, accepted): Dry ruins say grass grows through the floor.
- R65-4 (K12, declined): Design: a nave 12 wide for the richest temples.
- R65-5 (K12, declined): Design: narrow the race to one square so the channel costs no ground.
- R65-6 (K8, deferred): Design: low-water words for a race in a dry country.
- R65-7 (K2, declined): Design: two ovens of a great castle's bakehouse on one stack.
- R66-2 (K10, not-a-fault): No upper floor's words name the stacks on the roofs below.
- R66-4 (K10, not-a-fault): No upper floor's words say the mill's water.
- R66-5 (K11, declined): A grand crypt's chapel has pews on one side only.
- R66-6 (K6, accepted): The race's sluice stands more than a square and a half above the wheel.
- R66-8 (K3, declined): Means hardly show in the nave's size.
- R67-1 (K10, not-a-fault): A roof frame's chimney stands against the wrong wall in its words.
- R67-3 (K1, accepted): The middle way of a pillared nave is nine squares with no way across but over a pew.
- R67-5 (K10, deferred): The footbridge, the plank and the gates are missing from the mill's upper pictures.
- R68-1 (K5, accepted): The path down a house's chimney side touches the stack's foot.
- R68-2 (K10, accepted): From upstairs a path ends at a wall whose door isn't on that floor.
- R68-4 (K7, deferred): A ruined temple's sanctuary shows no altar.
- R70-3 (K5, accepted): A guard tower's worn way to the privy behind it runs most of the way round the tower, 23 to 27 squares.
- R70-4 (K8, accepted): The whole-map words of a large mill left to rot pass 8,000 characters (8,207 at most).
- R71-2 (K12, accepted): The keep's north wall is doubled against the curtain, 3 to 5 squares of stone.
- R71-8 (K2, accepted): A great keep's top north slit looks onto the wall walk.
- R71-9 (K10, accepted): The fourth level shows no curtain or roofs round it.
- R72-8 (K11, declined): A stable post stands half a square before a stall's mouth (small and great castle).
- R72-9 (K2, declined): A grand keep's lord warms himself at braziers though the stack runs up his wall.
- R72-11 (K5, declined): The woodpile stands across the kitchen window; a privy stands 0.75 square from the garden.
- R72-14 (K1, declined): The cells' strongroom is reached only through the barred passage.
- R73-8 (K12, declined): Upper slits on the keep's alley face look at the curtain.
- R73-10 (K7, declined): Posts touch the ends of tables in three rooms.
- R74-1 (K9, not-a-fault): The ruined tower sample was not a ruin.
- R74-5 (K5, declined): A free keep's lord's garderobe is on its front face.
- R74-7 (K12, declined): A small keep's guardroom has four posts in one row and two in the next.
- R74-8 (K11, declined): A post stands beside a table's long side.
- R74-9 (K5, declined): A humble medium castle's privy is close to the chapel's door.
- R75-4 (K10, deferred): A wrecked chest in a fallen tower reads as a pit.
- R75-6 (K12, deferred): A fallen tower looks too whole for two storeys come down.
- R75-7 (K10, deferred): A ruin's fallen stair shows no tread; its privy stands whole.
- R75-8 (K11, declined): A bench stands under a wall tower's slit on the walk's level.
- R75-9 (K11, declined): The lord's bed crosses the mouth of an embrasure in a free keep.
- R75-10 (K12, declined): A range keep's front wall holds the door, the flue and a slit within five squares.
- R75-11 (K5, declined): A garderobe falls into the alley beside a range keep.
- R77-5 (K10, deferred): Two thirds of a small city keep's cellar is one slab of dressed stone, not earth.
- R77-6 (K7, deferred): A post stands between a bed and its footlocker in the upper bunkroom.
- R77-7 (K12, deferred): A small city keep has no privy on a living floor.
- R77-8 (K8, deferred): A water butt said to be at the keep's corner stands mid-wall.
- R77-9 (K11, deferred): A crumbling tower's one post stands a square before its fireplace.
- R77-10 (K7, deferred): A keep castle's kitchen has one hearth, no oven, and three small garden beds.
- R77-11 (K1, deferred): The guards' bunk room in a keep is reached through the lord's hall.
- R79-8 (K8, deferred): The mill's footbridge, a roof hatch to shut, beacons to light and a yard gate's Hardness aren't told; a ladder is told in the pit it is pulled from; a flight's head can be told a room off.
- R80-5 (K8, deferred): A tower house's caphouse is not told as cover on its roof, and a great castle's keep roof is named only 'the open roof'.
- R81-6 (K8, deferred): A sealed chamber's door is a plain door; a great tower's ground level is headed the basement.
- R82-4 (K8, deferred): Touching holes of different sorts (a doorway beside a breach) are told apart.
- R84-4 (K10, deferred): The gatehouse's two back doors were painted as steps and a porch about a square beyond the wall; the photograph shows only a dark passage there.
- R84-5 (K10, deferred): The four wall towers share one painting, mirrored and turned, so three of them are lit from another side than the yard.
- R84-6 (K10, deferred): The hall was painted with a second stack on its north side, against the curtain.
- R84-7 (K10, deferred): The crate on a tower's top carries garbled lettering.
- R84-8 (K11, deferred): A timber post stands against the end of the bunk room's table.
- R84-9 (K10, deferred): Pale curved trails of dust sweep the kitchen floor, with no cause beyond the door.
- R85-5 (K12, deferred): A crumbling ruin of a house reads as a tidy house with its roof off.
- R85-11 (K12, deferred): A farm has no trodden yard, fold or fence.
- R85-12 (K5, deferred): Tool shed and granary stand across the house from the barn.
- R85-13 (K5, deferred): No path from house to barn, mill or well; a well 20 squares from the kitchen.
- R85-21 (K11, accepted): Halls are rectangles filled by a long table, seen whole from the door.
- R85-24 (K12, declined): Paths are ruler-straight strips.
- R85-25 (K12, deferred): A rich front isn't mirrored about its door.
- R85-26 (K1, accepted): The young couple's chamber is reached through the children's.
- R85-23 (K12, not-a-fault): Stony country gives turf roofs on poor homes and stone slates on others.
- R86-7 (K3, accepted): Small, medium and large differ by a room, the household by far more.
- R86-18 (K11, accepted): A long table in a five-deep hall leaves one-square lanes.
- R86-19 (K11, declined): The front door opens on the best rug.
- R86-22 (K2, accepted): The old folks' chamber is never heated.
- R86-24 (K5, accepted): A kitchen door beside the cellar stair's open top.
- R86-25 (K5, declined): Fences have gaps and no gates.
- R87-7 (K3, declined): A small house for a large family outbuilds a medium one.
- R87-10 (K2, accepted): Old folks' chamber and best parlour unheated.
- R87-12 (K12, declined): A rich city house has vegetable beds.
- R87-13 (K7, accepted): Two kitchens with no shelf of pots.
- R87-14 (K5, accepted): Side paths run off the map.
- R87-15 (K3, accepted): Three servants' beds in a small comfortable garret.
- R87-16 (K11, accepted): Strip houses are one chain of rooms.
- R88-7 (K1, accepted): Guests go through the children's chamber.
- R88-8 (K5, accepted): A strip house's stack stands out into the far side of its plot.
- R88-9 (K7, accepted): Many chambers are large and nearly bare.
- R88-10 (K3, declined): Wealth reads the wrong way round in two places.
- R89-2 (K9, accepted): A deep thatched lean-to is one slope.
- R89-3 (K1, declined): The farmhands' room has only its own outside door.
- R89-4 (K2, accepted): A kitchen's only window sits in the corner.
- R89-5 (K5, deferred): A rich house in the wilds has a village fence.
- R91-12 (K8, deferred): A guest chamber with a traveller's pack in a shopkeeper's home.
- R91-13 (K3, declined): Six servants for one shop.
- R91-16 (K5, deferred): A lone smithy in the forest has a village yard.
- R91-17 (K12, deferred): No hanging signs, no well at any tavern.
- R91-20 (K8, declined): An abandoned smithy keeps its anvil.
- R92-6 (K12, deferred): A big smithy or shop in a town stands on a plot as wide as a village's.
- R92-12 (K11, deferred): Two children's beds touch in a corner.
- R92-13 (K5, deferred): The well stands about 20 squares from the kitchen's back door.
- R92-14 (K1, declined): One upstairs chamber is reached through another.
- R92-15 (K1, declined): The stockroom's door opens on the customers' side of the counter.
- R92-19 (K10, deferred): A two-floor windmill's sails are as long as a three-floor one's, and read as a ladder from above.
- R92-20 (K11, declined): A small table stands in line with the front door.
- R93-10 (K3, deferred): A large watermill has one pair of stones.
- R93-11 (K7, deferred): A poor house's three bedrooms each have a spinning wheel.
- R93-12 (K2, declined): The best chamber over a large household's tavern is the cold one beyond the son's.
- R93-13 (K8, deferred): An abandoned shop's rotted apples and onions are drawn fresh.
- R93-15 (K2, declined): Two of a sleeping loft's windows sit over the stairwell.
- R94-3 (K3, declined): Seats in a tavern barely rise with its size: 15 to 20.
- R94-5 (K2, deferred): A rich smithy's home has one upstairs window on the street, the maid's closet's.
- R94-6 (K1, declined): The children's chamber is reached through the apprentices'.
- R94-8 (K5, deferred): A tavern's midden lies under its back wall.
- R94-10 (K8, deferred): A comfortable miller's loft has straw mattresses and sheepskins.
- R94-11 (K12, declined): A ruined shop shows no stair or fallen floor.
- R94-12 (K6, not-a-fault): The watermill's flight runs along the wheel's wall.
- R95-4 (K2, deferred): A rich smithy's two upper floors have every window on the yard side.
- R95-8 (K8, deferred): A smith's settle "by the fire" is seven squares from it.
- R95-10 (K5, deferred): An apple tree stands close by the forge's chimney.
- R96-3 (K11, deferred): A mop bucket stands loose where a tavern kitchen's ways meet.
- R96-4 (K4, accepted): A bed stands in the chamber the stair comes up into.
- R96-5 (K5, deferred): A smith's house door is reached only round behind the workshop.
- R96-6 (K11, not-a-fault): A taproom's small tables stand a square off the side wall.
- R96-7 (K7, not-a-fault): One upstairs room of a big tavern has chests and linen and no bed.
- R97-4 (K1, deferred): A kitchen door opens between coal bin and bellows into the smith's place.
- R97-5 (K6, accepted): The anvil is eleven feet from the forge's mouth in two smithies.
- R98-10 (K11, accepted): Seven stools of 296 taverns wedged between two tables.
- R98-11 (K8, declined): After an inn is made a tavern the form shows the floors picked earlier for another kind.
- R98-12 (K10, accepted): A mill's running water is not said when its floor is of two materials.
- R98-13 (K10, accepted): A castle's outdoor steps say plain yard on dry ground.
- R98-16 (K5, deferred): A shop in a city stands in a wide fenced grass plot.
- R98-17 (K6, deferred): The striker's anvil draws as a bare stump.
- R98-18 (K6, accepted): Open gearing a square inside a mill's front door.
- R99-14 (K11, accepted): Servants' beds stand at every angle.
- R99-16 (K7, accepted): A crate of apples in the lady's maid's room.
- R99-17 (K5, accepted): Firewood at the front of the pantry (one).
- R99-19 (K12, deferred): A ruin's paths are as crisp as a kept house's.
- R99-32 (K3, accepted): Two maids' cots for eleven guest rooms.
- R99-34 (K6, deferred): Settles and benches are drawn like a workbench.
- R99-38 (K11, accepted): Guest beds at odd angles, two of them just inside the door.
- R100-3 (K3, accepted): A medium inn shows more guest rooms than the large one.
- R100-11 (K8, deferred): A crumbling inn doesn't read as a ruin in the plain picture.
- R100-12 (K8, deferred): An abandoned inn looks closed for the night.
- R100-18 (K6, accepted): Medium and small inns have no larder.
- R100-20 (K3, accepted): The rich large inn has a stall fewer than the poor one.
- R100-21 (K5, accepted): Two fires stand partly off their stack.
- R100-23 (K11, accepted): A post touches a table here and there.
- R100-24 (K5, accepted): The shed stands outside the inn's yard.
- R100-25 (K8, accepted): No inn sign.
- R100-26 (K2, accepted): Lanterns are only specks.
- R100-27 (K8, deferred): A ruined manor doesn't look ruined in the plain picture.
- R100-28 (K1, accepted): A manor's two upper wings meet only through the hall below.
- R100-29 (K3, accepted): Floors and staff don't follow the means.
- R100-32 (K3, deferred): Wealth hardly shows indoors.
- R100-42 (K8, deferred): An abandoned manor is tidy.
- R100-43 (K8, deferred): Wrecked pieces are drawn whole.
- R100-44 (K10, deferred): The yard is not in the pictures of the upper floors.
- R100-45 (K10, accepted): The first third of a stairwell is a plain slab.
- R100-47 (K1, accepted): Grandparents and the best guest sleep highest up.
- R100-49 (K1, accepted): Store rooms are reached through a bedroom.
- R100-51 (K5, accepted): The privy stands by the larder, or far off.
- R100-52 (K3, accepted): The lady's maid has a room as big as four servants'.
- R100-54 (K4, accepted): Washstands and close stools are missing here and there.
- R100-55 (K2, accepted): Poor family rooms without a fire.
- R100-56 (K5, accepted): The banner hangs over the hearth.
- R100-57 (K11, accepted): The second table is shorter than the first.
- R100-59 (K8, deferred): Wreck words heaped on one another.
- R100-60 (K4, accepted): The same woodpile at every size.
- R100-61 (K11, accepted): Furniture in one line along a wall.
- R101-7 (K3, accepted): A stable's stalls don't rise with the inn's means.
- R101-14 (K7, accepted): A pot or a washstand missing here and there.
- R101-17 (K8, accepted): A poor inn with a private dining room and a wine rack.
- R101-18 (K3, accepted): Staff beds don't grow; one maid in a big room.
- R101-20 (K2, accepted): Dark cellars.
- R101-21 (K11, accepted): The bar touches a post; the small inns' settle stands far from the fire.
- R101-25 (K5, accepted): One privy 4 squares from the well (large, poor).
- R101-26 (K8, deferred): A wrecked sconce hanging in a breach.
- R101-27 (K8, deferred): Abandoned and wreck words that contradict.
- R101-36 (K8, accepted): Wealth barely shows indoors in a manor.
- R101-37 (K3, accepted): The lady's maid has a room as big as the family's.
- R101-43 (K2, accepted): Dark cellars in the manors too.
- R101-44 (K2, accepted): No warmth for servants.
- R101-45 (K5, deferred): Empty lawn to the north of the manors.
- R102-12 (K2, accepted): No grate on the small comfortable inn's stack.
- R102-13 (K8, accepted): "Maids' room" for one cot.
- R102-14 (K7, accepted): No wardrobe for many innkeepers.
- R102-25 (K7, accepted): No oven in a small poor manor's kitchen.
- R102-32 (K1, accepted): Landings are a queue in a fight.
- R102-35 (K11, accepted): The hall's two long tables are unequal.
- R102-36 (K8, deferred): Wreck words for brick and iron.
- R102-37 (K7, accepted): No dressing table in one great chamber.
- R103-13 (K2, accepted): No grate on the stack of a small grand inn's first room.
- R103-15 (K1, accepted): A bench before the dining room's doors.
- R103-16 (K11, accepted): A table just inside a door; two stray seats.
- R103-17 (K11, accepted): One cot apart from its row.
- R103-18 (K7, accepted): Luggage racks only in single rooms.
- R103-19 (K8, accepted): Flour in kitchen and larder.
- R103-20 (K3, accepted): A small inn's hallway with bare ends.
- R103-21 (K7, accepted): No vehicle in a small grand inn's stable.
- R103-22 (K8, deferred): Wreck words for whole pieces.
- R103-26 (K5, accepted): An abandoned manor's privy with no path.
- R103-29 (K11, accepted): The best guest chamber: all on one wall, no chair by the fire.
- R103-36 (K11, accepted): The bedside rug under the table.
- R103-40 (K5, accepted): The garden fence has three sides.
- R103-41 (K7, accepted): A churn and no cow.
- R103-42 (K8, deferred): Wreck words for whole pieces.
- R103-43 (K6, deferred): All the rubble lies indoors.
- R103-44 (K6, deferred): An abandoned manor's plate untouched.
- R103-45 (K10, accepted): Stairwells read as four treads and a black box.
- R103-46 (K10, accepted): The bread oven reads as an armchair.
- R104-10 (K1, accepted): Small humble inn: guests go up between the cask and the bar.
- R104-12 (K6, deferred): Crumbling common room: nothing in its middle.
- R104-14 (K8, deferred): Abandoned labels too whole.
- R104-15 (K7, accepted): The innkeeper's strongbox behind a door on the open walk.
- R104-16 (K7, accepted): Cellars hold less ale than the store above.
- R104-18 (K11, accepted): Pegs far from a door, one armchair off its brazier, a stool by the larder door.
- R104-21 (K5, accepted): The privy behind the coach house, far by the path from the hall (small manors).
- R104-27 (K7, accepted): Three chairs at the high table.
- R104-28 (K7, deferred): Two bins in a bare granary.
- R104-29 (K11, accepted): The large grand nursery's fire off its stack.
- R104-30 (K11, accepted): The nurse's cot across a child's bed.
- R104-32 (K1, accepted): The scullions reached through the servants' chamber.
- R104-33 (K7, accepted): No pegs in comfortable halls.
- R104-34 (K6, deferred): Pewter and china whole in an abandoned manor.
- R104-35 (K6, deferred): Oven and sink gone in a crumbling kitchen.
- R104-37 (K4, deferred): No hen house, dovecote or drying ground.
- R105-2 (K3, accepted): The large kitchen is smaller than the medium one.
- R105-10 (K2, accepted): Loose braziers in grand guest rooms.
- R105-11 (K6, deferred): The crumbling common room is empty.
- R105-12 (K8, deferred): Fresh firewood, china and full wine rack in an abandoned inn.
- R105-13 (K11, accepted): A rug three squares from its bed.
- R105-14 (K11, accepted): An armchair on the bedside rug.
- R105-16 (K11, accepted): A post touches the bar's front.
- R105-17 (K11, accepted): Two upturned casks almost touch.
- R105-18 (K11, accepted): Two long tables half a square out of line.
- R105-24 (K10, accepted): The bar and the privy don't read in the plain picture.
- R105-32 (K5, deferred): No cart reaches the granary.
- R105-39 (K6, deferred): Oven and sink gone in a crumbling kitchen.
- R105-40 (K8, deferred): An abandoned manor's words tell two stories.
- R105-42 (K7, accepted): No dressing table in the small grand great chamber.
- R105-43 (K5, accepted): The privy alone on the back lawn.
- R105-46 (K11, accepted): The nurse's cot across a bed.
- R105-47 (K3, accepted): The better-off small house has the smaller pantry.
- R105-49 (K8, deferred): Rubble and breaches don't match (crumbling).
- R106-3 (K11, accepted): Nobody sits facing the common room's fire.
- R106-4 (K5, accepted): Large inns' privy 28 squares from the yard door.
- R106-5 (K11, accepted): One bedside table on the opposite wall (medium grand inn).
- R106-9 (K12, accepted): Casks reach the cellar through the kitchen.
- R106-11 (K8, deferred): Ruin words doubled or wrong for the material.
- R106-12 (K8, deferred): An abandoned inn's labels tell of a working one.
- R106-14 (K11, accepted): An armchair boxed into a corner.
- R106-15 (K7, accepted): No luggage rack in two grand guest rooms.
- R106-16 (K11, accepted): Cloak pegs far from the front door.
- R106-24 (K11, accepted): An armchair before the settle.
- R106-25 (K5, accepted): The chopping stump boxed in by the third woodpile.
- R106-27 (K11, accepted): Two chairs side by side.
- R106-29 (K8, deferred): Ruin and abandoned words that don't fit the material.
- R107-2 (K3, accepted): Seats in the common room don't follow the beds upstairs.
- R107-5 (K5, accepted): The pump a square from its trough (medium humble).
- R107-10 (K3, accepted): Staff beds rise with size only.
- R107-11 (K11, accepted): Small grand: the first guest room's brazier beside the great stack.
- R107-12 (K11, accepted): Hams behind the flour barrel.
- R107-13 (K7, accepted): Hall lanterns carry the kind of pegs.
- R107-18 (K12, accepted): Cellar steps by the kitchen fire (small comfortable).
- R107-21 (K6, accepted): The suit of armour reads as a box.
- R107-23 (K11, accepted): Trunk and chair on a rolled rug in store rooms.
- R107-24 (K7, accepted): A stool where a close stool should be.
- R107-25 (K11, accepted): A stool between the oven and the sink.
- R107-26 (K11, accepted): No chair at the dining table's head.
- R107-27 (K5, accepted): Lone shrubs in the map's corners.
- R107-28 (K5, accepted): A third woodpile by the chopping stump.
- R107-29 (K11, accepted): A settle a square inside the garden door (small grand).
- R108-6 (K12, deferred): Coach houses and stables eight or nine wide have no posts.
- R109-7 (K5, accepted): A medium or small manor's firewood stands off any wall.
- R109-10 (K11, accepted): A cask table by a small inn's yard door.
- R109-11 (K5, accepted): Hay sheaves two squares from the stable's wall.
- R109-12 (K5, accepted): A fallen manor's privy stands behind the hall.
- R110-3 (K11, accepted): A large manor's three vegetable beds are out of line.
- R110-4 (K5, accepted): A large manor's privy stands on open lawn.
- R110-5 (K8, deferred): An abandoned inn's pots, washstands, wine rack and rope keep a kept house's words.
- R110-7 (K5, accepted): The carrier's wagon is unloaded eight squares from the cask door.
- R110-8 (K7, accepted): The steward's desk is at the far wall from his own door, the strongbox by it.
- R111-1 (K11, accepted): A fallen coach house's one stall stands against the end wall.
- R111-2 (K11, accepted): A small inn's second row is one stall in the middle of its wall.
- R111-3 (K11, accepted): A medium manor's stalls start 0.85 of a square off the end wall.
- R111-4 (K2, accepted): A stable's windows sit across the partition between two stalls.
- R112-14 (K12, accepted): Hay was tied in sheaves; real hay was loose. (Opus)
- R112-15 (K5, accepted): The privy stood 8 to 10 squares from some farmhouses. (Opus)
- R113-21 (K12, declined): The cart shed faces the lane, not the yard.
- R113-22 (K11, deferred): The yards have no mess of their own.
- R113-23 (K12, deferred): A small farm has two oxen and no plough.
- R113-24 (K10, deferred): A temple's bell post is a plain disc.
- R114-13 (K4, deferred): A hay farm has a cart and no beast to draw it.
- R114-14 (K11, deferred): Settles are turned away from the fire.
- R114-15 (K8, deferred): Words against picture: a stool 'by the hearth' four squares off, a chest with an empty lid.
- R114-16 (K10, deferred): In an abandoned barn the threshing floor is bright gold, the sacks look fresh, the glass is whole and three fallen sheds are alike.
- R114-17 (K10, deferred): A horse blanket on the floor reads as a rock, or lies where no horse is.
- R114-18 (K10, deferred): The smithy's tool tub can't be read.
- R114-19 (K3, deferred): The shelter's cows are smaller than the pigs in the sty.
- R114-20 (K2, deferred): One stable loft has no window.
- R114-21 (K5, deferred): A privy stands 0.7 from the house wall.
- R114-22 (K7, deferred): Inn and manor kitchens hold butter churns.
- R114-23 (K5, deferred): The grand inn's tool shed stands outside its yard fence.
- R114-24 (K1, deferred): A stair's foot is pinched in a small inn.
- R114-25 (K10, deferred): Loft pallets are drawn as framed beds.
- R115-6 (K7, deferred): Six farms in 347 have a woodpile and no chopping stump.
- R115-7 (K11, deferred): A cattle shelter's back stands up to two squares from the yard's edge.
- R115-8 (K11, declined): Stalls that spill fall outside 40 to 60 in 100 in some rows.
- R116-11 (K11, deferred): The chapel over a rich crypt has its pews in one file on one side.
- R116-13 (K11, deferred): A tomb house's window opens over its flight of steps.
- R116-14 (K11, deferred): Niches stand back to back in a thin partition.
- R116-17 (K11, declined): Four shrubs stand at the map's corners.
- R116-18 (K11, deferred): A nave's windows are staggered and a hall's braziers uneven.
- R121-3 (K11, accepted): Camp: every layout still has shelters in an arc round a fire.
- R122-7 (K9, accepted): A page's console can still read a trap's region.
- R122-8 (K9, declined): A turned shelter's cover ring follows the squares, not its slant.
- R122-9 (K9, deferred): Another module's list of burning things does not name a campfire.
- R127-1 (K10, deferred): Camp, painted: a lookout's trunk close up reads a little like a tree lying on its platform.
- R127-2 (K10, deferred): Camp, painted: pale bare trees with three to five limbs still read a little as coral.
- R127-3 (K10, deferred): Camp, painted: the water skins and the torches are hard to name.
- R127-4 (K10, deferred): Camp, painted: inked outlines on stones and logs, a barrier a little neatly woven.
- R128-8 (K1, declined): Road post: Food for the kitchen and feed for the beasts share cellars reached past the keeper.
- R128-14 (K12, declined): Road post: Every layout number gives one plan.
- R130-11 (K1, declined): A tomb house's door is one square wide before a stair two wide.
- R130-13 (K10, deferred): Banners and hangings read as things lying on the floor.
- R131-3 (K7, declined): A humble temple still has small leaded panes.
- R131-4 (K7, deferred): Left from round two: a shrine's hedge hard against its back wall, a loose brazier in a poor crypt's hall, temple crypt braziers by the piers, two looks of pier.
