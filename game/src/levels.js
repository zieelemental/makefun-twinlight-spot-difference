// levels.js — the six Twinlight scenes and every difference hidden in them.
// Coordinates live in panel space: each picture is 560 x 420 units, and the
// painters in scenes.js draw the changed detail at (or around) the same
// point, so a click within `r` units of (x, y) in either picture counts.

export const PANEL_W = 560;
export const PANEL_H = 420;

export const LEVELS = [
  {
    id: 'harbor',
    name: 'First Light at Gullhaven',
    place: 'The harbour at dawn',
    blurb: 'Fishing boats, a lighthouse, and gulls over still water.',
    accent: '#ffb454',
    diffs: [
      { id: 'sail',     x: 228, y: 196, r: 44, label: 'Big sail changed colour' },
      { id: 'stripe',   x: 82,  y: 168, r: 34, label: 'Lighthouse stripe gone' },
      { id: 'flag',     x: 96,  y: 52,  r: 30, label: 'Flag changed colour' },
      { id: 'gull',     x: 438, y: 74,  r: 32, label: 'One gull flew away' },
      { id: 'lantern',  x: 262, y: 96,  r: 28, label: 'Mast lantern went out' },
      { id: 'window',   x: 485, y: 234, r: 30, label: 'Shore window lit up' },
      { id: 'buoy',     x: 404, y: 304, r: 32, label: 'Buoy changed colour' },
      { id: 'sign',     x: 336, y: 340, r: 36, label: 'Pier number changed' },
      { id: 'fish',     x: 128, y: 352, r: 34, label: 'Fish on crate is gone' },
      { id: 'barrel',   x: 512, y: 386, r: 34, label: 'Extra barrel appeared' },
    ],
  },
  {
    id: 'market',
    name: 'Lantern Row',
    place: 'The night market',
    blurb: 'Steam, string lights and stalls that never quite close.',
    accent: '#ff7a8a',
    diffs: [
      { id: 'moon',     x: 486, y: 56,  r: 34, label: 'Moon turned around' },
      { id: 'lantern',  x: 150, y: 118, r: 32, label: 'Lantern changed colour' },
      { id: 'bulb',     x: 456, y: 120,  r: 30, label: 'String bulb missing' },
      { id: 'awning',   x: 96,  y: 232, r: 40, label: 'Awning stripes changed' },
      { id: 'price',    x: 288, y: 241, r: 32, label: 'Noodle price went up' },
      { id: 'hat',      x: 402, y: 280, r: 30, label: 'Vendor changed hats' },
      { id: 'fruit',    x: 130, y: 306, r: 38, label: 'Oranges became apples' },
      { id: 'cat',      x: 470, y: 346, r: 34, label: 'Market cat wandered off' },
      { id: 'banner',   x: 516, y: 142, r: 30, label: 'Banner flag missing' },
      { id: 'window',   x: 56,  y: 84,  r: 28, label: 'Upstairs window dark' },
    ],
  },
  {
    id: 'observatory',
    name: "The Astronomer's Hill",
    place: 'The observatory at night',
    blurb: 'A dome, a comet, and an owl on duty.',
    accent: '#8fd0ff',
    diffs: [
      { id: 'comet',    x: 442, y: 66,  r: 40, label: 'Comet streaked away' },
      { id: 'star',     x: 120, y: 58,  r: 30, label: 'New star in the plough' },
      { id: 'domewin',  x: 196, y: 226, r: 30, label: 'Dome window went dark' },
      { id: 'door',     x: 263, y: 322, r: 32, label: 'Door changed colour' },
      { id: 'owl',      x: 486, y: 168, r: 32, label: 'Owl left its branch' },
      { id: 'scope',    x: 420, y: 330, r: 38, label: 'Telescope changed colour' },
      { id: 'sign',     x: 96,  y: 330, r: 36, label: 'Signpost flipped round' },
      { id: 'lamp',     x: 330, y: 348, r: 30, label: 'Path lamp went out' },
      { id: 'pine',     x: 60,  y: 190, r: 38, label: 'Pine tree grew taller' },
    ],
  },
  {
    id: 'park',
    name: 'Sunday in Linden Park',
    place: 'The city park at noon',
    blurb: 'Ducks, a kite, ice cream, and one very patient dog.',
    accent: '#7fe0a8',
    diffs: [
      { id: 'kite',     x: 452, y: 72,  r: 36, label: 'Kite changed colour' },
      { id: 'balloon',  x: 120, y: 76,  r: 30, label: 'Balloon escaped' },
      { id: 'cloud',    x: 290, y: 56,  r: 36, label: 'Small cloud drifted in' },
      { id: 'umbrella', x: 479, y: 200, r: 40, label: 'Ice-cream umbrella changed' },
      { id: 'duck',     x: 168, y: 318, r: 34, label: 'Duck left the pond' },
      { id: 'flowers',  x: 330, y: 374, r: 40, label: 'Flower bed changed colour' },
      { id: 'dog',      x: 96,  y: 372, r: 34, label: "Bandana changed colour" },
      { id: 'hat',      x: 388, y: 236, r: 30, label: 'Reader changed hats' },
      { id: 'sign',     x: 512, y: 330, r: 30, label: 'Gate number changed' },
    ],
  },
  {
    id: 'station',
    name: 'The 7:10 to Bramblewick',
    place: 'The little station',
    blurb: 'Steam, suitcases, pigeons, a nearly-ready train.',
    accent: '#ffd166',
    diffs: [
      { id: 'clock',    x: 104, y: 92,  r: 36, label: 'Clock jumped ahead' },
      { id: 'board',    x: 300, y: 84,  r: 44, label: 'Destination changed' },
      { id: 'stripe',   x: 320, y: 244, r: 42, label: 'Train stripe changed' },
      { id: 'number',   x: 500, y: 226, r: 30, label: 'Carriage number changed' },
      { id: 'passenger',x: 223, y: 217, r: 30, label: 'Passenger appeared' },
      { id: 'poster',   x: 60,  y: 216, r: 34, label: 'Poster sun changed' },
      { id: 'suitcase', x: 150, y: 344, r: 36, label: 'Suitcase changed colour' },
      { id: 'pigeon',   x: 486, y: 366, r: 32, label: 'Pigeon flew off' },
      { id: 'flag',     x: 352, y: 308, r: 30, label: "Guard's flag changed" },
      { id: 'lamp',     x: 524, y: 126, r: 28, label: 'Platform lamp went out' },
    ],
  },
  {
    id: 'bakery',
    name: "Mabel's Corner Bakery",
    place: 'Inside the bakery',
    blurb: 'Warm bread, jam jars, and a cat asleep in the window.',
    accent: '#ffb3c7',
    diffs: [
      { id: 'menu',     x: 500, y: 148, r: 40, label: 'Menu price changed' },
      { id: 'lamp',     x: 280, y: 60,  r: 32, label: 'Lamp shade changed' },
      { id: 'bunting',  x: 411, y: 52,  r: 32, label: 'Bunting flag missing' },
      { id: 'clock',    x: 352, y: 92,  r: 30, label: 'Clock jumped ahead' },
      { id: 'jar',      x: 268, y: 180, r: 30, label: 'Jam jar changed flavour' },
      { id: 'cherry',   x: 250, y: 254, r: 30, label: 'Cherry left the cake' },
      { id: 'teapot',   x: 428, y: 346, r: 32, label: 'Teapot changed colour' },
      { id: 'cat',      x: 128, y: 294, r: 36, label: 'Window cat woke & left' },
      { id: 'plant',    x: 512, y: 330, r: 32, label: 'Plant bloomed blue' },
      { id: 'sign',     x: 198, y: 229, r: 34, label: 'Window sign flipped' },
    ],
  },
];

export function levelById(id) {
  return LEVELS.find((l) => l.id === id) || LEVELS[0];
}

// Nearest unfound difference whose ring contains the point, else null.
// A point inside an already-found ring is reported by isOnFound so the
// game can forgive the tap instead of charging a mistake.
export function hitTest(lvl, foundSet, x, y) {
  let best = null, bestDist = Infinity;
  for (const d of lvl.diffs) {
    if (foundSet.has(d.id)) continue;
    const dist = Math.hypot(x - d.x, y - d.y);
    if (dist <= d.r + 6 && dist < bestDist) { best = d; bestDist = dist; }
  }
  return best;
}

export function isOnFound(lvl, foundSet, x, y) {
  return lvl.diffs.some((d) => foundSet.has(d.id) && Math.hypot(x - d.x, y - d.y) <= d.r + 6);
}
