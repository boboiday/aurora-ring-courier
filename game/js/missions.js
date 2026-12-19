/* Aurora Ring Courier — objective tracking, scoring and mission verdicts. */
(function () {
  'use strict';
  var ARC = window.ARC;

  ARC.startMissionState = function startMissionState(missionIndex, difficultyIndex) {
    var mission = ARC.MISSIONS[missionIndex];
    var difficulty = ARC.DIFFICULTIES[difficultyIndex];
    var objectives = mission.makeObjectives();
    return {
      missionIndex: missionIndex, difficultyIndex: difficultyIndex,
      mission: mission, difficulty: difficulty,
      objectives: objectives,
      plane: ARC.createAircraft(mission, difficulty),
      particles: ARC.createParticleField(),
      nextRing: 0, ringsCleared: 0, dropsDelivered: 0,
      parcelsLeft: objectives.drops.length + 1,
      score: 0, combo: 0, bestCombo: 0, elapsed: 0,
      breakdown: { rings: 0, parcels: 0, landing: 0, timeBonus: 0, fuelBonus: 0 },
      toast: '', toastUntil: 0,
      landingGrade: '', landingReason: '', lossReason: '',
      finished: false
    };
  };

  ARC.objectiveSummary = function objectiveSummary(game) {
    var rings = game.objectives.rings, drops = game.objectives.drops;
    var parts = [];
    if (rings.length) parts.push('Rings ' + game.ringsCleared + '/' + rings.length);
    if (drops.length) parts.push('Parcels ' + game.dropsDelivered + '/' + drops.length);
    var allDone = game.ringsCleared >= rings.length && game.dropsDelivered >= drops.length;
    parts.push(allDone ? '✈ Land on Home Isle strip' : 'then land');
    return parts.join('  ·  ');
  };

  ARC.currentObjectiveTarget = function currentObjectiveTarget(game) {
    var rings = game.objectives.rings;
    if (game.nextRing < rings.length) return rings[game.nextRing];
    var openDrop = game.objectives.drops.filter(function undone(z) { return !z.done; })[0];
    if (openDrop) return openDrop;
    return { x: ARC.WORLD.runway.x, y: ARC.WORLD.runway.y, z: 0 };
  };

  function showToast(game, text) {
    game.toast = text;
    game.toastUntil = game.elapsed + 2.6;
  }
  ARC.showToast = showToast;

  /* Ring capture: crossing near the ring centre in 3D, forgiving radius. */
  ARC.checkRingCapture = function checkRingCapture(game, audio) {
    var rings = game.objectives.rings;
    if (game.nextRing >= rings.length) return false;
    var ring = rings[game.nextRing];
    var plane = game.plane;
    var dist = Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z);
    if (dist > ring.radius * 0.92) return false;
    ring.done = true;
    game.nextRing += 1;
    game.ringsCleared += 1;
    game.combo += 1;
    game.bestCombo = Math.max(game.bestCombo, game.combo);
    var centreBonus = Math.round(120 * (1 - dist / (ring.radius * 0.92)));
    var points = Math.round((300 + centreBonus + game.combo * 25) * game.difficulty.scoreScale);
    game.score += points;
    game.breakdown.rings += points;
    ARC.burstSparkles(game.particles, ring.x, ring.y, ring.z, 42, 'sparkle');
    audio.ringChime(game.combo);
    showToast(game, '✉ Ring ' + game.ringsCleared + '/' + rings.length + '  +' + points +
      (game.combo > 1 ? '   combo ×' + game.combo : ''));
    return true;
  };

  /* A landed parcel scores by how close to the bullseye it fell. */
  ARC.scoreLandedParcel = function scoreLandedParcel(game, parcel, audio) {
    var best = null, bestDist = Infinity;
    game.objectives.drops.forEach(function consider(zone) {
      if (zone.done) return;
      var dist = Math.hypot(zone.x - parcel.x, zone.y - parcel.y);
      if (dist < bestDist) { bestDist = dist; best = zone; }
    });
    if (best && bestDist <= best.radius) {
      var accuracy = 1 - bestDist / best.radius;
      best.done = true;
      best.accuracy = accuracy;
      game.dropsDelivered += 1;
      var points = Math.round((260 + accuracy * 340) * game.difficulty.scoreScale);
      game.score += points;
      game.breakdown.parcels += points;
      audio.parcelThunk(true);
      showToast(game, accuracy > 0.8
        ? '🎯 Bullseye at ' + best.label + '!  +' + points
        : '✉ Delivered to ' + best.label + '  +' + points);
      return true;
    }
    game.combo = 0;
    audio.parcelThunk(false);
    showToast(game, best ? 'Parcel missed ' + best.label + ' — ' + game.parcelsLeft + ' left aboard'
      : 'Parcel splashed down');
    return false;
  };

  ARC.allObjectivesDone = function allObjectivesDone(game) {
    return game.ringsCleared >= game.objectives.rings.length &&
      game.dropsDelivered >= game.objectives.drops.length;
  };

  /* Final scoring when the wheels stop on the strip. */
  ARC.completeMission = function completeMission(game, touchdown) {
    var mission = game.mission;
    game.landingGrade = touchdown.grade;
    game.landingReason = touchdown.reason;
    var landingPoints = Math.round(touchdown.points * game.difficulty.scoreScale);
    game.breakdown.landing = landingPoints;
    var timeBonus = Math.max(0, Math.round((mission.parTime - game.elapsed) * 6));
    var fuelBonus = Math.round(game.plane.fuel * 4);
    game.breakdown.timeBonus = timeBonus;
    game.breakdown.fuelBonus = fuelBonus;
    game.score += landingPoints + timeBonus + fuelBonus;
    game.finished = true;
    var maxScore = game.objectives.rings.length * 520 +
      game.objectives.drops.length * 620 + 1300;
    var ratio = game.score / Math.max(1, maxScore);
    game.finalGrade = ratio > 0.82 ? 'S' : ratio > 0.66 ? 'A' : ratio > 0.5 ? 'B'
      : ratio > 0.36 ? 'C' : 'D';
    return game.finalGrade;
  };

  ARC.missionVerdictLine = function missionVerdictLine(game) {
    if (game.finalGrade === 'S') return 'Legend of the dawn post. The islands will talk about this run.';
    if (game.finalGrade === 'A') return 'Airmail ace work — swift, tidy, parcels pristine.';
    if (game.finalGrade === 'B') return 'Solid courier flying. The harbourmaster nods approvingly.';
    if (game.finalGrade === 'C') return 'Delivered, eventually. A few stamps were licked twice.';
    return 'The mail got through. Mostly. The mechanic sends his regards.';
  };
})();
