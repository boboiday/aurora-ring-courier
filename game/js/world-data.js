/* Aurora Ring Courier — the archipelago the mail plane flies over.
   World units are metres. x runs east, y runs north, z is altitude.
   Heading 0 faces north (+y) and grows clockwise, like a compass. */
(function () {
  'use strict';
  var ARC = window.ARC = window.ARC || {};

  function island(name, x, y, radius, peak, hue) {
    return { name: name, x: x, y: y, radius: radius, peak: peak, hue: hue };
  }
  function ring(x, y, z, radius) { return { x: x, y: y, z: z, radius: radius, done: false }; }
  function dropZone(x, y, radius, label) {
    return { x: x, y: y, radius: radius, label: label, done: false, accuracy: 0 };
  }

  ARC.WORLD = {
    seaLevel: 0,
    ceiling: 950,
    runway: { x: 0, y: -620, heading: 0, length: 760, width: 64 },
    islands: [
      island('Home Isle', 0, -350, 620, 95, 118),
      island('Palm Cay', -980, 420, 430, 70, 132),
      island('Gull Rock', 900, 300, 360, 150, 105),
      island('Fern Isle', -620, 1250, 560, 180, 122),
      island('Ember Peak', 760, 1420, 620, 330, 96),
      island('Mist Holm', -80, 2050, 520, 210, 140),
      island('Far Lantern', 1180, 2250, 430, 130, 112),
      island('West Shoal', -1450, 1950, 380, 60, 145),
      island('South Reef', 1350, -700, 340, 55, 150),
      island('Little Sister', -1250, -620, 300, 80, 126)
    ],
    town: { x: 320, y: -140, cols: 7, rows: 5, spacing: 60 },
    lighthouse: { x: -430, y: 90, height: 120 },
    hangar: { x: 150, y: -760 },
    windsock: { x: 78, y: -430 }
  };

  /* Deterministic pseudo-random helper so the scenery is identical
     on every load and in every screenshot. */
  ARC.seededRandom = function seededRandom(seed) {
    var value = seed % 2147483647;
    if (value <= 0) value += 2147483646;
    return function nextSeededValue() {
      value = value * 16807 % 2147483647;
      return (value - 1) / 2147483646;
    };
  };

  /* Scatter trees, houses, rocks and boats once, deterministically. */
  function buildScenery() {
    var rand = ARC.seededRandom(20261219);
    var trees = [], houses = [], rocks = [], boats = [], lamps = [];
    ARC.WORLD.islands.forEach(function plantOnIsland(isl, index) {
      var count = Math.round(isl.radius / 16);
      for (var i = 0; i < count; i++) {
        var angle = rand() * Math.PI * 2;
        var dist = Math.sqrt(rand()) * isl.radius * 0.82;
        var x = isl.x + Math.cos(angle) * dist;
        var y = isl.y + Math.sin(angle) * dist;
        if (index === 0 && Math.abs(x) < 120 && y > -1080 && y < 60) continue; // keep runway clear
        trees.push({ x: x, y: y, size: 13 + rand() * 17, tone: rand() });
      }
      for (var r = 0; r < 9; r++) {
        var ra = rand() * Math.PI * 2;
        rocks.push({
          x: isl.x + Math.cos(ra) * isl.radius * (0.92 + rand() * 0.16),
          y: isl.y + Math.sin(ra) * isl.radius * (0.92 + rand() * 0.16),
          size: 10 + rand() * 22
        });
      }
    });
    var town = ARC.WORLD.town;
    for (var row = 0; row < town.rows; row++) {
      for (var col = 0; col < town.cols; col++) {
        if (rand() < 0.16) continue;
        houses.push({
          x: town.x + (col - town.cols / 2) * town.spacing + (rand() - 0.5) * 14,
          y: town.y + (row - town.rows / 2) * town.spacing + (rand() - 0.5) * 14,
          w: 30 + rand() * 16, h: 26 + rand() * 34, roof: rand(), lit: rand()
        });
      }
    }
    for (var b = 0; b < 14; b++) {
      boats.push({
        x: (rand() - 0.5) * 3600, y: (rand() - 0.5) * 3600 + 800,
        heading: rand() * Math.PI * 2, sail: rand()
      });
    }
    for (var l = 0; l < 12; l++) {
      lamps.push({ x: (l % 2 ? 46 : -46), y: -980 + Math.floor(l / 2) * 150 });
    }
    return { trees: trees, houses: houses, rocks: rocks, boats: boats, lamps: lamps };
  }
  ARC.SCENERY = buildScenery();

  /* Height of the land at a point: smooth island domes, flat near the runway. */
  ARC.groundHeightAt = function groundHeightAt(x, y) {
    var best = 0;
    var list = ARC.WORLD.islands;
    for (var i = 0; i < list.length; i++) {
      var isl = list[i];
      var dx = x - isl.x, dy = y - isl.y;
      var dist = Math.sqrt(dx * dx + dy * dy);
      if (dist < isl.radius) {
        var t = 1 - dist / isl.radius;
        var h = isl.peak * t * t * (3 - 2 * t);
        if (h > best) best = h;
      }
    }
    var rw = ARC.WORLD.runway;
    if (Math.abs(x - rw.x) < 170 && y > rw.y - rw.length / 2 - 160 && y < rw.y + rw.length / 2 + 160) {
      best = Math.min(best, 6);
    }
    return best;
  };

  ARC.isOverRunway = function isOverRunway(x, y) {
    var rw = ARC.WORLD.runway;
    return Math.abs(x - rw.x) <= rw.width / 2 + 8 &&
      y >= rw.y - rw.length / 2 && y <= rw.y + rw.length / 2;
  };

  /* The three sorties. Rings and drop zones are rebuilt per attempt. */
  ARC.MISSIONS = [
    {
      id: 'dawn-rings', title: 'Sortie 1 · Dawn Ring Course',
      brief: 'Thread every glowing courier ring, then land back on Home Isle.',
      parTime: 150, fuel: 100, storm: 0, startAltitude: 260,
      makeObjectives: function makeRingCourse() {
        return {
          rings: [
            ring(0, 120, 250, 62), ring(-420, 560, 300, 58), ring(-880, 980, 340, 56),
            ring(-420, 1420, 390, 54), ring(240, 1600, 420, 54), ring(820, 1280, 360, 56),
            ring(900, 720, 300, 58), ring(430, 180, 240, 62)
          ],
          drops: []
        };
      }
    },
    {
      id: 'parcel-post', title: 'Sortie 2 · Parcel Post',
      brief: 'Drop a parcel into each lit target zone (Space), mind your speed, then land.',
      parTime: 180, fuel: 100, storm: 0.25, startAltitude: 300,
      makeObjectives: function makeParcelRoute() {
        return {
          rings: [ring(-300, 300, 290, 60), ring(520, 900, 330, 58), ring(-160, 1560, 360, 58)],
          drops: [
            dropZone(-950, 430, 95, 'Palm Cay village'),
            dropZone(920, 330, 95, 'Gull Rock jetty'),
            dropZone(-600, 1280, 100, 'Fern Isle clinic'),
            dropZone(330, -150, 90, 'Harbour town square')
          ]
        };
      }
    },
    {
      id: 'storm-landing', title: 'Sortie 3 · Storm Run & Precision Landing',
      brief: 'Ride the gusts through the high rings and grease the landing for a top grade.',
      parTime: 165, fuel: 82, storm: 1, startAltitude: 380,
      makeObjectives: function makeStormCourse() {
        return {
          rings: [
            ring(180, 260, 360, 54), ring(760, 820, 460, 50), ring(300, 1500, 540, 48),
            ring(-520, 1760, 500, 50), ring(-900, 1050, 420, 52), ring(-360, 380, 320, 56)
          ],
          drops: [dropZone(1150, 2230, 85, 'Far Lantern lightkeeper')]
        };
      }
    }
  ];

  ARC.DIFFICULTIES = [
    { id: 'gentle', label: 'Gentle breeze', windScale: 0.45, hull: 100, scoreScale: 1 },
    { id: 'breezy', label: 'Breezy', windScale: 1, hull: 85, scoreScale: 1.25 },
    { id: 'gale', label: 'Full gale', windScale: 1.7, hull: 70, scoreScale: 1.6 }
  ];
})();
