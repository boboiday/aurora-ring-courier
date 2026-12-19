/* Aurora Ring Courier — contrails, ring sparkles, spray, smoke, confetti. */
(function () {
  'use strict';
  var ARC = window.ARC;

  ARC.createParticleField = function createParticleField() {
    return { items: [], parcels: [], birds: makeBirdFlocks(), clouds: makeCloudBank() };
  };

  function makeCloudBank() {
    var rand = ARC.seededRandom(777);
    var clouds = [];
    for (var i = 0; i < 46; i++) {
      clouds.push({
        x: (rand() - 0.5) * 5200, y: (rand() - 0.5) * 5200 + 900,
        z: 430 + rand() * 330, radius: 90 + rand() * 190, puffs: 4 + Math.floor(rand() * 4),
        drift: 2 + rand() * 5, shade: rand()
      });
    }
    return clouds;
  }

  function makeBirdFlocks() {
    var rand = ARC.seededRandom(4242);
    var birds = [];
    for (var flock = 0; flock < 5; flock++) {
      var cx = (rand() - 0.5) * 2400, cy = rand() * 2400, cz = 240 + rand() * 220;
      for (var i = 0; i < 7; i++) {
        birds.push({
          x: cx + (i % 4) * 26 - 40, y: cy + Math.floor(i / 4) * 30, z: cz + (i % 3) * 7,
          heading: rand() * Math.PI * 2, phase: rand() * 9, speed: 13 + rand() * 6
        });
      }
    }
    return birds;
  }

  ARC.emitParticle = function emitParticle(field, kind, x, y, z, vx, vy, vz, life, size) {
    if (field.items.length > 1100) field.items.shift();
    field.items.push({
      kind: kind, x: x, y: y, z: z, vx: vx, vy: vy, vz: vz,
      life: life, maxLife: life, size: size
    });
  };

  ARC.burstSparkles = function burstSparkles(field, x, y, z, count, kind) {
    for (var i = 0; i < count; i++) {
      var a = Math.random() * Math.PI * 2, r = 8 + Math.random() * 30;
      ARC.emitParticle(field, kind || 'sparkle', x, y, z,
        Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.3) * 26,
        0.7 + Math.random() * 0.9, 3 + Math.random() * 5);
    }
  };

  ARC.emitContrail = function emitContrail(field, plane) {
    var sideX = Math.cos(plane.heading), sideY = -Math.sin(plane.heading);
    [-1, 1].forEach(function wingtip(sign) {
      ARC.emitParticle(field, 'contrail',
        plane.x + sideX * 17 * sign, plane.y + sideY * 17 * sign, plane.z - 1,
        plane.windX * 0.4, plane.windY * 0.4, -1.5,
        1.6 + Math.random() * 0.7, 4 + plane.speed * 0.05);
    });
    if (plane.hull < 45) {
      ARC.emitParticle(field, 'smoke', plane.x, plane.y, plane.z + 2,
        -Math.sin(plane.heading) * 12, -Math.cos(plane.heading) * 12, 7,
        1.1, 7 + Math.random() * 7);
    }
    if (plane.boosting) {
      ARC.emitParticle(field, 'flame',
        plane.x - Math.sin(plane.heading) * 16, plane.y - Math.cos(plane.heading) * 16, plane.z,
        -Math.sin(plane.heading) * 42, -Math.cos(plane.heading) * 42, 0,
        0.34, 8 + Math.random() * 6);
    }
  };

  ARC.dropParcel = function dropParcel(field, plane) {
    var parcel = {
      x: plane.x, y: plane.y, z: plane.z - 4,
      vx: Math.sin(plane.heading) * plane.speed * 0.92,
      vy: Math.cos(plane.heading) * plane.speed * 0.92,
      vz: plane.verticalSpeed, spin: 0, landed: false
    };
    field.parcels.push(parcel);
    return parcel;
  };

  /* Advance particles, parcels, birds and clouds; returns landed parcels. */
  ARC.stepParticles = function stepParticles(field, dt, windX, windY) {
    var landed = [];
    field.items = field.items.filter(function ageParticle(p) {
      p.life -= dt;
      p.x += (p.vx + windX * 0.25) * dt;
      p.y += (p.vy + windY * 0.25) * dt;
      p.z += p.vz * dt;
      if (p.kind === 'confetti') p.vz -= 22 * dt;
      if (p.kind === 'spray') p.vz -= 40 * dt;
      return p.life > 0;
    });
    field.parcels.forEach(function fallParcel(parcel) {
      if (parcel.landed) return;
      parcel.vz -= 34 * dt;
      parcel.vx *= (1 - dt * 0.55); parcel.vy *= (1 - dt * 0.55);
      parcel.x += (parcel.vx + windX * 0.5) * dt;
      parcel.y += (parcel.vy + windY * 0.5) * dt;
      parcel.z += parcel.vz * dt;
      parcel.spin += dt * 5;
      var ground = Math.max(2, ARC.groundHeightAt(parcel.x, parcel.y));
      if (parcel.z <= ground) {
        parcel.z = ground; parcel.landed = true;
        landed.push(parcel);
        ARC.burstSparkles(field, parcel.x, parcel.y, parcel.z + 4, 16, 'sparkle');
      }
    });
    field.birds.forEach(function flapBird(bird) {
      bird.phase += dt * 9;
      bird.x += Math.sin(bird.heading) * bird.speed * dt;
      bird.y += Math.cos(bird.heading) * bird.speed * dt;
      bird.z += Math.sin(bird.phase * 0.4) * dt * 3;
      if (Math.abs(bird.x) > 2800 || bird.y > 3400 || bird.y < -2000) {
        bird.heading += Math.PI;
      }
    });
    field.clouds.forEach(function driftCloud(cloud) {
      cloud.x += cloud.drift * dt;
      if (cloud.x > 3000) cloud.x = -3000;
    });
    return landed;
  };
})();
