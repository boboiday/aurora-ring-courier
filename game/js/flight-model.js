/* Aurora Ring Courier — arcade flight model with real consequences:
   throttle, lift, stall, banked turns, wind gusts, fuel and hull. */
(function () {
  'use strict';
  var ARC = window.ARC;

  ARC.createAircraft = function createAircraft(mission, difficulty) {
    return {
      x: 0, y: -1050, z: mission.startAltitude,
      heading: 0, pitch: 0.04, roll: 0,
      speed: 62, verticalSpeed: 0, throttle: 0.72,
      fuel: mission.fuel, hull: difficulty.hull, lives: 3,
      stalled: false, onGround: false, boosting: false, braking: false,
      windX: 0, windY: 0, gustPhase: Math.random() * 10,
      propAngle: 0, distanceFlown: 0
    };
  };

  function clamp(value, low, high) { return Math.max(low, Math.min(high, value)); }
  ARC.clamp = clamp;
  ARC.lerp = function lerp(a, b, t) { return a + (b - a) * t; };
  ARC.angleDelta = function angleDelta(a, b) {
    var d = (a - b) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    return d;
  };

  /* One physics step. controls: {pitch, roll, throttleDelta, boost, brake} */
  ARC.stepFlight = function stepFlight(plane, controls, dt, mission, difficulty, elapsed) {
    var wasStalled = plane.stalled;

    plane.throttle = clamp(plane.throttle + controls.throttleDelta * dt * 0.55, 0, 1);
    plane.boosting = !!controls.boost && plane.fuel > 0;
    plane.braking = !!controls.brake;

    /* Attitude: inputs ease toward targets so the plane feels weighty. */
    var pitchTarget = clamp(controls.pitch, -1, 1) * 0.52;
    var rollTarget = clamp(controls.roll, -1, 1) * 1.05;
    plane.pitch += (pitchTarget - plane.pitch) * Math.min(1, dt * 3.2);
    plane.roll += (rollTarget - plane.roll) * Math.min(1, dt * 3.8);

    /* Banked turn: the steeper the bank, the faster the heading swings. */
    var turnRate = Math.sin(plane.roll) * 0.62 * clamp(plane.speed / 55, 0.45, 1.25);
    plane.heading += turnRate * dt;

    /* Airspeed: thrust fights drag; diving gains speed, climbing bleeds it. */
    var thrust = plane.throttle * 34 + (plane.boosting ? 26 : 0);
    var drag = 0.0042 * plane.speed * plane.speed + (plane.braking ? 17 : 0);
    var gravityAlongPath = -Math.sin(plane.pitch) * 26;
    plane.speed = clamp(plane.speed + (thrust - drag + gravityAlongPath) * dt, 0, 138);

    /* Lift and stall: below stall speed the nose drops and sink builds. */
    var stallSpeed = 33; // about 119 km/h on the readout
    plane.stalled = plane.speed < stallSpeed && !plane.onGround;
    var liftFactor = clamp(plane.speed / 58, 0, 1.15);
    var climb = Math.sin(plane.pitch) * plane.speed * liftFactor;
    var sink = plane.stalled ? (stallSpeed - plane.speed) * 0.85 + 6 : 2.2 / Math.max(0.35, liftFactor);
    if (plane.stalled) plane.pitch -= dt * 0.55; // nose drops in a stall
    plane.verticalSpeed = climb - sink + (plane.boosting ? 2.5 : 0);

    /* Wind: a steady breeze plus layered gusts, scaled by storm + difficulty. */
    plane.gustPhase += dt;
    var storm = 0.35 + mission.storm * 1.5;
    var gust = Math.sin(plane.gustPhase * 0.9) * 0.6 +
               Math.sin(plane.gustPhase * 2.37 + 1.7) * 0.4;
    plane.windX = (5 + gust * 9 * storm) * difficulty.windScale;
    plane.windY = (Math.cos(plane.gustPhase * 0.53) * 4 * storm) * difficulty.windScale;
    var buffet = mission.storm * gust * 0.05;
    plane.roll += buffet * dt * 3;

    /* Integrate position. */
    var forwardX = Math.sin(plane.heading), forwardY = Math.cos(plane.heading);
    plane.x += (forwardX * plane.speed * Math.cos(plane.pitch) + plane.windX) * dt;
    plane.y += (forwardY * plane.speed * Math.cos(plane.pitch) + plane.windY) * dt;
    plane.z += plane.verticalSpeed * dt;
    plane.distanceFlown += plane.speed * dt;
    plane.propAngle += dt * (14 + plane.throttle * 55 + (plane.boosting ? 22 : 0));

    /* Soft ceiling and world edge: nudge, never hard-stop. */
    if (plane.z > ARC.WORLD.ceiling) { plane.z = ARC.WORLD.ceiling; plane.verticalSpeed = Math.min(0, plane.verticalSpeed); }
    var edge = 2600;
    plane.x = clamp(plane.x, -edge, edge);
    plane.y = clamp(plane.y, -edge, 3300);

    /* Fuel burn: throttle and boost drink it; gliding is nearly free. */
    var burn = (0.16 + plane.throttle * 0.5 + (plane.boosting ? 0.85 : 0)) * dt;
    plane.fuel = Math.max(0, plane.fuel - burn);
    if (plane.fuel <= 0) plane.throttle = Math.max(0, plane.throttle - dt * 0.4);

    return { stallStarted: plane.stalled && !wasStalled };
  };

  /* Judge a touchdown: gentle, firm, hard, or a crash. */
  ARC.judgeTouchdown = function judgeTouchdown(plane) {
    var overRunway = ARC.isOverRunway(plane.x, plane.y);
    var aligned = Math.abs(ARC.angleDelta(plane.heading, 0)) < 0.42 ||
                  Math.abs(ARC.angleDelta(plane.heading, Math.PI)) < 0.42;
    var descent = -plane.verticalSpeed;
    var bank = Math.abs(plane.roll);
    if (!overRunway) {
      return { kind: 'crash', reason: 'You came down off the runway. The mail is soggy, the plane is bent.' };
    }
    if (plane.speed > 88) return { kind: 'crash', reason: 'Far too fast at touchdown — you ran out of runway.' };
    if (descent > 13) return { kind: 'crash', reason: 'You slammed into the strip. Ease the descent below 13 m/s.' };
    if (bank > 0.65) return { kind: 'crash', reason: 'A wingtip dug in. Level the wings before touchdown.' };
    if (!aligned) return { kind: 'crash', reason: 'You touched down across the strip instead of along it.' };
    if (descent <= 4 && plane.speed <= 58 && bank <= 0.22) {
      return { kind: 'butter', grade: 'A', points: 600, reason: 'Butter-smooth. The harbourmaster applauds.' };
    }
    if (descent <= 7.5 && plane.speed <= 70) {
      return { kind: 'gentle', grade: 'B', points: 420, reason: 'A gentle arrival, parcels intact.' };
    }
    return { kind: 'firm', grade: 'C', points: 220, reason: 'Firm, but down in one piece. The mechanic winces.' };
  };

  /* Damage from clipping terrain or a hard bounce. */
  ARC.applyImpactDamage = function applyImpactDamage(plane, severity) {
    plane.hull = Math.max(0, plane.hull - severity);
    if (plane.hull <= 0 && plane.lives > 1) {
      plane.lives -= 1;
      plane.hull = 55;
      return 'life-lost';
    }
    return plane.hull <= 0 ? 'destroyed' : 'damaged';
  };
})();
