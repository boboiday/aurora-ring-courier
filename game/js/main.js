/* Aurora Ring Courier — game loop, state machine and screenshot posing.
   States: title (live demo flight behind), flying, paused, help, win, loss. */
(function () {
  'use strict';
  var ARC = window.ARC;
  var canvas = document.getElementById('sky');
  var ctx = canvas.getContext('2d');
  var WIDTH = 1280, HEIGHT = 720;
  canvas.width = WIDTH; canvas.height = HEIGHT;

  var audio = ARC.createAudioSynth();
  var game = null;
  var state = 'title';
  var pendingMission = 0, pendingDifficulty = 0;
  var shotMode = null;
  var lastTimestamp = 0;
  var dropCooldownUntil = 0;
  var stallWarnedAt = -10;
  var scrapeCooldownUntil = 0;

  function freshGame(missionIndex, difficultyIndex) {
    var created = ARC.startMissionState(missionIndex, difficultyIndex);
    created.width = WIDTH; created.height = HEIGHT;
    created.audio = audio;
    created.pendingMission = pendingMission;
    created.pendingDifficulty = pendingDifficulty;
    created.objectiveText = function objectiveText() { return ARC.objectiveSummary(created); };
    created.currentTarget = function currentTarget() { return ARC.currentObjectiveTarget(created); };
    return created;
  }

  function beginSortie(missionIndex) {
    pendingMission = missionIndex;
    game = freshGame(missionIndex, pendingDifficulty);
    state = 'flying';
    audio.unlock(); audio.click();
    ARC.showToast(game, game.mission.brief);
    game.toastUntil = game.elapsed + 3.8;
  }

  function autopilotControls() {
    /* Gentle demo pilot for the title screen: chase the next ring. */
    var target = ARC.currentObjectiveTarget(game);
    var plane = game.plane;
    var bearing = Math.atan2(target.x - plane.x, target.y - plane.y);
    var relative = ARC.angleDelta(bearing, plane.heading);
    var targetAltitude = target.z || 260;
    return {
      roll: ARC.clamp(relative * 1.4, -0.8, 0.8),
      pitch: ARC.clamp((targetAltitude - plane.z) / 160, -0.5, 0.6),
      throttleDelta: plane.speed < 66 ? 0.6 : plane.speed > 82 ? -0.6 : 0,
      boost: false, brake: false
    };
  }

  function tryDropParcel() {
    if (state !== 'flying' || !game) return;
    var hasOpenZone = game.objectives.drops.some(function undone(z) { return !z.done; });
    if (!hasOpenZone || game.parcelsLeft <= 0) return;
    if (game.elapsed < dropCooldownUntil) return;
    if (game.plane.z < 40) { ARC.showToast(game, 'Too low to drop — climb first'); return; }
    dropCooldownUntil = game.elapsed + 1.1;
    game.parcelsLeft -= 1;
    ARC.dropParcel(game.particles, game.plane);
    ARC.showToast(game, '✉ Parcel away!');
  }

  var input = ARC.createInputControls(canvas, {
    onPause: function onPause() {
      if (state === 'flying') state = 'paused';
      else if (state === 'paused' || state === 'help') state = 'flying';
      audio.click();
    },
    onMute: function onMute() {
      var muted = audio.toggleMute();
      if (game) ARC.showToast(game, muted ? 'Sound off' : 'Sound on');
    },
    onHelp: function onHelp() {
      if (state === 'flying' || state === 'paused') state = 'help';
      else if (state === 'help') state = 'flying';
    },
    onConfirm: function onConfirm() {
      audio.unlock();
      if (state === 'title') beginSortie(pendingMission);
      else if (state === 'win') beginSortie(Math.min(2, game.missionIndex + (game.missionIndex < 2 ? 1 : 0)));
      else if (state === 'loss' || state === 'paused') beginSortie(game.missionIndex);
    },
    onSelect: function onSelect(index) {
      pendingMission = index;
      if (state === 'title') { game = freshGame(index, pendingDifficulty); poseDemoFlight(); }
      else beginSortie(index);
    },
    onCycleDifficulty: function onCycleDifficulty() {
      if (state !== 'title') return;
      pendingDifficulty = (pendingDifficulty + 1) % ARC.DIFFICULTIES.length;
      game = freshGame(pendingMission, pendingDifficulty);
      poseDemoFlight();
      audio.click();
    },
    onDropPressed: tryDropParcel,
    onCanvasTap: function onCanvasTap(x, y) {
      audio.unlock();
      if (state === 'title') {
        /* Mission cards sit in the middle band of the title panel. */
        if (y > 0.52 && y < 0.78) {
          var index = x < 0.38 ? 0 : x < 0.63 ? 1 : 2;
          pendingMission = index;
          game = freshGame(index, pendingDifficulty);
          poseDemoFlight();
          return;
        }
        beginSortie(pendingMission);
      } else if (state === 'win' || state === 'loss') {
        beginSortie(state === 'win' && game.missionIndex < 2 ? game.missionIndex + 1 : game.missionIndex);
      }
    }
  });

  function poseDemoFlight() {
    var plane = game.plane;
    plane.x = -160; plane.y = -420; plane.z = 285;
    plane.heading = 0.18; plane.speed = 70; plane.throttle = 0.74;
    game.pendingMission = pendingMission;
    game.pendingDifficulty = pendingDifficulty;
  }

  function loseSortie(reason) {
    if (state !== 'flying') return;
    game.lossReason = reason;
    state = 'loss';
    audio.crash();
    ARC.burstSparkles(game.particles, game.plane.x, game.plane.y, game.plane.z + 6, 60, 'flame');
    ARC.burstSparkles(game.particles, game.plane.x, game.plane.y, game.plane.z + 10, 40, 'smoke');
  }

  function winSortie(touchdown) {
    ARC.completeMission(game, touchdown);
    state = 'win';
    audio.fanfare();
    for (var i = 0; i < 90; i++) {
      ARC.emitParticle(game.particles, 'confetti',
        game.plane.x + (Math.random() - 0.5) * 160,
        game.plane.y + (Math.random() - 0.5) * 160,
        game.plane.z + 70 + Math.random() * 60,
        (Math.random() - 0.5) * 24, (Math.random() - 0.5) * 24, 6,
        2.2 + Math.random(), 5 + Math.random() * 4);
    }
  }

  /* Ground contact: landing, bounce, scrape or crash. */
  function handleGroundContact() {
    var plane = game.plane;
    var ground = Math.max(2, ARC.groundHeightAt(plane.x, plane.y));
    if (plane.z > ground + 5) { plane.onGround = false; return; }
    var overRunway = ARC.isOverRunway(plane.x, plane.y);
    if (overRunway && plane.speed > 30) {
      var touchdown = ARC.judgeTouchdown(plane);
      if (touchdown.kind === 'crash') { loseSortie(touchdown.reason); return; }
      plane.z = ground + 5;
      plane.verticalSpeed = 0;
      plane.onGround = true;
      plane.pitch *= 0.4; plane.roll *= 0.4;
      if (ARC.allObjectivesDone(game)) { winSortie(touchdown); return; }
      if (game.elapsed > scrapeCooldownUntil) {
        scrapeCooldownUntil = game.elapsed + 4;
        ARC.showToast(game, 'Touchdown! Objectives remain — throttle up and lift off again');
        audio.scrape();
      }
      return;
    }
    if (overRunway && plane.speed <= 30) {
      /* Rolling slowly on the strip: steer, accelerate, or stop. */
      plane.z = ground + 5; plane.verticalSpeed = 0; plane.onGround = true;
      if (ARC.allObjectivesDone(game) && plane.speed < 14) {
        winSortie({ kind: 'gentle', grade: 'B', points: 420, reason: 'Rolled to a stop on the strip.' });
      }
      return;
    }
    /* Off-runway contact is bad news, scaled by how hard it was. */
    var descent = -plane.verticalSpeed;
    if (descent > 11 || plane.speed > 92) {
      loseSortie(ground <= 3
        ? 'You ditched in the sea. The parcels are now very well soaked.'
        : 'You flew into the hillside. Watch the altitude readout near high ground.');
      return;
    }
    if (game.elapsed > scrapeCooldownUntil) {
      scrapeCooldownUntil = game.elapsed + 1.6;
      var outcome = ARC.applyImpactDamage(plane, 16 + descent * 2);
      game.combo = 0;
      audio.scrape();
      ARC.burstSparkles(game.particles, plane.x, plane.y, plane.z + 4, 26,
        ground <= 3 ? 'spray' : 'sparkle');
      ARC.showToast(game, outcome === 'life-lost'
        ? '♥ A life lost to that scrape — ' + plane.lives + ' left. Climb!'
        : 'Scraped the ' + (ground <= 3 ? 'waves' : 'terrain') + '! Hull ' + Math.round(plane.hull) + '%');
      if (outcome === 'destroyed') {
        loseSortie('The hull gave up after one scrape too many.');
        return;
      }
    }
    plane.z = ground + 26;
    plane.verticalSpeed = Math.abs(plane.verticalSpeed) * 0.4 + 7;
    plane.pitch = Math.max(plane.pitch, 0.22);
    plane.speed = Math.max(38, plane.speed * 0.82);
  }

  function stepGame(dt) {
    var plane = game.plane;
    if (state === 'title') {
      game.elapsed += dt;
      ARC.stepFlight(plane, autopilotControls(), dt, game.mission, game.difficulty, game.elapsed);
      ARC.checkRingCapture(game, audio);
      if (plane.z < 130) plane.z = 130;
      ARC.emitContrail(game.particles, plane);
      ARC.stepParticles(game.particles, dt, plane.windX, plane.windY);
      return;
    }
    if (state !== 'flying') {
      game.elapsed += dt * 0.35;
      ARC.stepParticles(game.particles, dt, plane.windX, plane.windY);
      return;
    }
    game.elapsed += dt;
    var controls = input.sampleControls();
    var events = ARC.stepFlight(plane, controls, dt, game.mission, game.difficulty, game.elapsed);
    if (events.stallStarted && game.elapsed - stallWarnedAt > 3) {
      stallWarnedAt = game.elapsed;
      audio.stallWarning();
      game.combo = 0;
    }
    if (plane.onGround && controls.pitch > 0.4 && plane.speed > 46) {
      plane.onGround = false;
      plane.z += 8;
      ARC.showToast(game, 'Airborne again — mind the rings');
    }
    ARC.checkRingCapture(game, audio);
    var landed = ARC.stepParticles(game.particles, dt, plane.windX, plane.windY);
    landed.forEach(function scoreParcel(parcel) { ARC.scoreLandedParcel(game, parcel, audio); });
    ARC.emitContrail(game.particles, plane);
    handleGroundContact();
    if (state === 'flying' && plane.fuel <= 0 && plane.speed < 36 && plane.z < 70) {
      loseSortie('Out of fuel and out of sky — you glided into the shallows short of the strip.');
    }
    audio.updateEngine(plane, true);
  }

  function render() {
    var plane = game.plane;
    var cam = ARC.makeCamera(plane, WIDTH, HEIGHT);
    ARC.drawSkyAndSea(ctx, cam, game.mission, game.elapsed);
    ARC.drawTerrain(ctx, cam, game.elapsed);
    ARC.drawDropZones(ctx, cam, game.objectives.drops, game.elapsed, plane);
    ARC.drawRings(ctx, cam, game.objectives.rings, game.nextRing, game.elapsed, plane);
    ARC.drawCloudsBirdsParticles(ctx, cam, game.particles, game.elapsed);
    ARC.drawAircraftShadow(ctx, cam, plane);
    ARC.drawAircraft(ctx, WIDTH, HEIGHT, plane, game.elapsed, state === 'loss');
    ARC.drawRain(ctx, WIDTH, HEIGHT, game.elapsed, game.mission.storm);
    if (state !== 'title') ARC.drawHud(ctx, game);
    if (state === 'title') ARC.drawTitleScreen(ctx, game);
    if (state === 'paused') ARC.drawPauseScreen(ctx, game);
    if (state === 'help') ARC.drawHelpScreen(ctx, game);
    if (state === 'win') ARC.drawWinScreen(ctx, game);
    if (state === 'loss') ARC.drawLossScreen(ctx, game);
  }

  function frame(timestamp) {
    var dt = Math.min(0.05, lastTimestamp ? (timestamp - lastTimestamp) / 1000 : 0.016);
    lastTimestamp = timestamp;
    if (shotMode) {
      /* Posed screenshots: hold the pose, keep every animation alive. */
      game.elapsed += dt;
      game.plane.propAngle += dt * 46;
      ARC.stepParticles(game.particles, dt, game.plane.windX, game.plane.windY);
      if (shotMode === 'flight' || shotMode === 'landing') {
        ARC.emitContrail(game.particles, game.plane);
      }
    } else {
      stepGame(dt);
    }
    render();
    requestAnimationFrame(frame);
  }

  /* Deterministic poses so screenshots are real renders of real states. */
  function applyShotPose(shot) {
    shotMode = shot;
    if (shot === 'flight') {
      game = freshGame(0, 0);
      var p = game.plane;
      p.x = -330; p.y = -340; p.z = 268; p.heading = 0.28; p.roll = -0.30; p.pitch = 0.07;
      p.speed = 71; p.throttle = 0.78; p.fuel = 88; p.hull = 100; p.lives = 3;
      p.windX = 6; p.windY = 2;
      game.score = 0; game.elapsed = 14;
      state = 'flying';
    } else if (shot === 'landing') {
      game = freshGame(0, 0);
      var lp = game.plane;
      lp.x = 6; lp.y = -1320; lp.z = 132; lp.heading = 0.02; lp.roll = 0.1; lp.pitch = -0.1;
      lp.speed = 47; lp.throttle = 0.34; lp.fuel = 41; lp.verticalSpeed = -4.2;
      game.objectives.rings.forEach(function markDone(ring) { ring.done = true; });
      game.nextRing = game.objectives.rings.length;
      game.ringsCleared = game.objectives.rings.length;
      game.score = 3480; game.elapsed = 131;
      ARC.showToast(game, 'Final approach — slow, level, gentle');
      state = 'flying';
    } else if (shot === 'win') {
      game = freshGame(0, 0);
      var wp = game.plane;
      wp.x = 0; wp.y = -520; wp.z = 14; wp.heading = 0; wp.roll = 0; wp.pitch = 0;
      wp.speed = 0; wp.throttle = 0; wp.fuel = 36;
      game.objectives.rings.forEach(function markDone(ring) { ring.done = true; });
      game.nextRing = game.objectives.rings.length;
      game.ringsCleared = game.objectives.rings.length;
      game.breakdown = { rings: 2740, parcels: 0, landing: 600, timeBonus: 114, fuelBonus: 144 };
      game.score = 3598; game.elapsed = 131; game.finalGrade = 'A';
      game.landingGrade = 'A';
      for (var i = 0; i < 70; i++) {
        ARC.emitParticle(game.particles, 'confetti',
          wp.x + (Math.sin(i * 7.3) * 130), wp.y + (Math.cos(i * 5.1) * 130),
          60 + (i % 9) * 13, Math.sin(i) * 8, Math.cos(i) * 8, -2, 3.4, 6);
      }
      state = 'win';
    } else if (shot === 'loss') {
      game = freshGame(2, 1);
      var cp = game.plane;
      cp.x = -330; cp.y = 60; cp.z = 26; cp.heading = 0.7; cp.roll = 0.55; cp.pitch = -0.18;
      cp.speed = 12; cp.throttle = 0; cp.fuel = 18; cp.hull = 12; cp.lives = 1;
      game.ringsCleared = 3; game.nextRing = 3; game.score = 1480; game.bestCombo = 3;
      game.objectives.rings.slice(0, 3).forEach(function markDone(ring) { ring.done = true; });
      game.lossReason = 'You slammed into the strip. Ease the descent below 13 m/s, wings level, and the dawn post survives.';
      game.elapsed = 96;
      ARC.burstSparkles(game.particles, cp.x, cp.y, cp.z + 8, 46, 'smoke');
      state = 'loss';
    } else if (shot === 'storm') {
      game = freshGame(2, 2);
      var sp = game.plane;
      sp.x = 240; sp.y = 240; sp.z = 392; sp.heading = 0.5; sp.roll = 0.52; sp.pitch = 0.1;
      sp.speed = 84; sp.throttle = 0.92; sp.fuel = 57; sp.hull = 72;
      game.score = 1120; game.elapsed = 64;
      state = 'flying';
    }
  }

  var params = new URLSearchParams(window.location.search);
  var shot = params.get('shot');
  game = freshGame(0, 0);
  poseDemoFlight();
  if (shot) applyShotPose(shot);
  requestAnimationFrame(frame);
})();
