/* The clock (0.5.0): how dark it is outside and which of a place's lights burn, from the hour, the time of year and where the place
   stands. Pure logic, no Foundry globals (the unit tests run it in plain Node); lighting.mjs reads the calendar and writes the scene.
   Rhea, 2026-12-11, 12:03 PM: one day painting a floor; Foundry's darkness and the model's own lights make the night. */
import { roomAt } from "./place.mjs";

/** Day length from latitude and the time of year, the same sums as Survey Sheet's encounter maps, so a building and the land around it
    agree: world y (miles north of the world's origin) is latitude 45° at the origin, 70° 1,150 miles north. `yearFrac` 0 is the coldest
    day; the solstices fall about ten days before the coldest and warmest days. */
export function sunTimes(yearFrac, y = 0) {
  const lat = Math.max(-80, Math.min(80, 45 + y / 1150 * 25)) * Math.PI / 180, dec = -23.44 * Math.cos(2 * Math.PI * (yearFrac + 10 / 365)) * Math.PI / 180;
  const ch = -Math.tan(lat) * Math.tan(dec), h0 = ch <= -1 ? Math.PI : ch >= 1 ? 0 : Math.acos(ch), day = 24 * h0 / Math.PI;
  return { sunrise: 12 - day / 2, sunset: 12 + day / 2, day };
}
/** Darkness at an hour: day 0, night 0.95, an hour of twilight centred on sunrise and on sunset (as Survey Sheet). */
export function darknessAt(hour, sun) {
  if (sun.day >= 23.99) return 0; if (sun.day <= 0.01) return 0.95;
  const tw = (h, edge) => Math.max(0, Math.min(1, (h - edge) / 1 + 0.5));
  const light = Math.min(tw(hour, sun.sunrise), 1 - tw(hour, sun.sunset));
  return +(0.95 * (1 - light)).toFixed(3);
}
/** How warm the time of year is: 0 on the coldest day, 1 on the warmest. */
export const warmthOf = yearFrac => +((1 - Math.cos(2 * Math.PI * yearFrac)) / 2).toFixed(3);

/* The household's day: up at six, abed at ten; meals at breakfast, midday and supper; a smith at the forge from seven to six. */
export const DAY = { up: 6, bed: 22, meals: [[6, 8], [11.5, 13], [17, 20]], work: [7, 18] };
/* A lamp or candle is lit once it is this dark (dusk, a dull hour before full night) or in a room with no window. */
export const LAMP_DARK = 0.4;
/* A fire not tended is banked: embers under ash, a faint red glow (dim light, 5 ft). */
export const EMBERS = { bright: 0, dim: 5 };
/* Cold enough for a fire all day: the colder ~45% of the year (late autumn to early spring at the middle latitudes). */
export const COLD = 0.45;

const within = (h, [a, b]) => h >= a && h < b;

/** Whether a room has a window to the outside (a window opening on its edge). */
export function roomHasWindow(floor, room) {
  if (!room) return false;
  return floor.openings.some(o => o.kind === "window" && [o.a, o.b].every(([x, y]) => x >= room.x && x <= room.x + room.w && y >= room.y && y <= room.y + room.h)
    && (o.a[0] === o.b[0] ? (o.a[0] === room.x || o.a[0] === room.x + room.w) : (o.a[1] === room.y || o.a[1] === room.y + room.h)));
}

/* The watch's rooms (0.11.1, the bug check's finding 2: a castle's every light was out from ten at night "the household is abed"): somebody is
   awake there all night, so their lights burn whenever it is dark. Those in the open air (the walk, a tower's roof, the platform over the
   gate, the torches in the ward) are out by day; indoors the day is the household's. The barracks, the hall and the chambers sleep. */
const WATCH_OUT = new Set(["walk", "thwalk", "rooftop", "gateplatform"]), WATCH_IN = new Set(["guardroom", "gatenook", "lodge", "watchroom", "winchroom", "towerwalk", "gatechamber"]);
/** Whether the watch keeps a light: "out" (in the open), "in" (a room of theirs) or null. Read from the room, so a place built before 0.11.1 has it too. */
export function watchKeeps(floor, light) {
  if (/^yard-gate-torch/.test(light.fixture ?? "")) return "out";
  const r = roomAt(floor, light.x, light.y); if (!r) return null;
  return WATCH_OUT.has(r.purpose) ? "out" : WATCH_IN.has(r.purpose) || /^(cellguard|thporter)$/.test(r.kit ?? "") ? "in" : null;
}

/** Whether a light's fixture is a candle on a bedside table. */
function bedside(floor, light) {
  const c = floor.pieces?.find(p => p.id === light.fixture), on = c?.on && floor.pieces.find(p => p.id === c.on);
  return on?.kind === "nightstand";
}

/** What one of the model's lights does now: { on, bright, dim, why }. `now` = { hour (0 to 24), dark (0 to 1, outside), warmth (0 to 1) };
    `lived` false (an abandoned place) puts everything out. */
export function lightNow(floor, light, now, { lived = true } = {}) {
  const off = why => ({ on: false, bright: light.bright, dim: light.dim, why });
  const full = why => ({ on: true, bright: light.bright, dim: light.dim, why });
  const embers = why => ({ on: true, ...EMBERS, why });
  if (!lived) return off("nobody lives here");
  /* 0.7.0: a crypt's votive candles and braziers burn day and night (it is underground; a tended crypt's are kept lit, a defiled one's are
     the cult's or the dead's) */
  if (light.always) return full(light.why ?? "always burning");
  const watch = watchKeeps(floor, light);
  if (watch && now.dark >= LAMP_DARK) return full("the watch keeps it burning");
  if (watch === "out") return off("daylight, and the watch lets it go out");
  const h = ((now.hour % 24) + 24) % 24, awake = !!watch || (h >= DAY.up && h < DAY.bed), meal = DAY.meals.some(m => within(h, m));
  if (light.kind === "forge") return awake && within(h, DAY.work) ? full("working hours") : embers("banked after work");
  if (light.kind === "hearth") {
    if (!awake) return embers("banked for the night");
    if (meal) return full("a meal is cooking");
    if (now.warmth < COLD) return full("a cold time of year");
    if (now.dark >= LAMP_DARK && now.warmth < 0.75) return full("a cool evening");
    return embers("kept in for the next meal");
  }
  /* candles and lamps */
  if (!awake) return off("the household is abed");
  const room = roomAt(floor, light.x, light.y);
  if (now.dark >= LAMP_DARK) return full("dark outside");
  /* a bedside candle is for going to bed and getting up, never for the day, window or not */
  if (bedside(floor, light)) return off("a bedside candle, lit only after dark");
  /* a light in no room (the yard, a porch) is a lamp for the dark only (review 4) */
  if (!room) return off("outside, lit only after dark");
  if (!roomHasWindow(floor, room)) return full("a room with no window");
  return off("daylight through the windows");
}

/** The model's light a Foundry light stands for: by its index (flag `light`, 0.5.0 on), else the nearest of its floor's lights (scenes
    built before 0.5.0). `at` is the light's place in squares. */
export function modelLightOf(floor, index, at) {
  const lights = floor.lights ?? [];   /* (a hand-made floor may have none, MG-16) */
  if (Number.isInteger(index) && lights[index]) return lights[index];
  let best = null, d0 = Infinity;
  for (const l of lights) { const d = Math.hypot(l.x - at.x, l.y - at.y); if (d < d0) { d0 = d; best = l; } }
  return d0 <= 0.5 ? best : null;
}
