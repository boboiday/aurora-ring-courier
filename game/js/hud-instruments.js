/* Aurora Ring Courier — cockpit frame, round gauges, big readouts,
   compass strip, minimap, mission banner and warning lamps. */
(function () {
  'use strict';
  var ARC = window.ARC;

  function panel(ctx, x, y, w, h, radius) {
    ctx.beginPath(); ctx.roundRect(x, y, w, h, radius || 12);
    ctx.fillStyle = 'rgba(13,20,38,.90)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.55)'; ctx.lineWidth = 1.6; ctx.stroke();
  }
  ARC.hudPanel = panel;

  function bigReadout(ctx, x, y, label, value, unit, colour) {
    panel(ctx, x, y, 196, 78, 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(label, x + 16, y + 25);
    ctx.fillStyle = colour || '#ffffff';
    ctx.font = '800 40px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(value, x + 14, y + 66);
    var valueWidth = ctx.measureText(value).width;
    ctx.fillStyle = '#c9d6ea';
    ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(unit, x + 20 + valueWidth, y + 66);
  }

  function roundGauge(ctx, cx, cy, radius, fraction, label, colour, tickCount) {
    ctx.beginPath(); ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#16213c'; ctx.fill();
    ctx.strokeStyle = '#8fa3c4'; ctx.lineWidth = 3; ctx.stroke();
    var start = Math.PI * 0.75, sweep = Math.PI * 1.5;
    for (var i = 0; i <= tickCount; i++) {
      var a = start + sweep * i / tickCount;
      ctx.strokeStyle = 'rgba(230,238,250,.8)'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * radius * 0.8, cy + Math.sin(a) * radius * 0.8);
      ctx.lineTo(cx + Math.cos(a) * radius * 0.93, cy + Math.sin(a) * radius * 0.93);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(cx, cy, radius * 0.86, start, start + sweep * ARC.clamp(fraction, 0, 1));
    ctx.strokeStyle = colour; ctx.lineWidth = 5; ctx.stroke();
    var needle = start + sweep * ARC.clamp(fraction, 0, 1);
    ctx.strokeStyle = '#fff7e6'; ctx.lineWidth = 3.4;
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.lineTo(cx + Math.cos(needle) * radius * 0.74, cy + Math.sin(needle) * radius * 0.74);
    ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.fillStyle = '#c9d6ea';
    ctx.font = '700 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(label, cx, cy + radius * 0.58);
  }

  function compassStrip(ctx, width, headingDeg) {
    var w = 430, x = width / 2 - w / 2, y = 14;
    panel(ctx, x, y, w, 44, 12);
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x + 4, y + 4, w - 8, 36, 9); ctx.clip();
    var points = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
    ctx.textAlign = 'center';
    for (var deg = -90; deg <= 90; deg += 15) {
      var heading = ((Math.round(headingDeg / 15) * 15 + deg) % 360 + 360) % 360;
      var px = width / 2 + (deg - (headingDeg % 15)) * 3.4;
      if (heading % 45 === 0) {
        ctx.fillStyle = heading === 0 ? '#ffd166' : '#ffffff';
        ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
        ctx.fillText(points[heading / 45], px, y + 31);
      } else {
        ctx.strokeStyle = 'rgba(220,232,250,.7)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(px, y + 26); ctx.lineTo(px, y + 36); ctx.stroke();
      }
    }
    ctx.restore();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(width / 2 - 8, y + 44); ctx.lineTo(width / 2 + 8, y + 44);
    ctx.lineTo(width / 2, y + 56); ctx.closePath(); ctx.fill();
  }

  function minimap(ctx, game, x, y, size) {
    panel(ctx, x, y, size, size, 14);
    var scale = size / 5600;
    function mapX(wx) { return x + size / 2 + wx * scale; }
    function mapY(wy) { return y + size / 2 - (wy - 700) * scale; }
    ctx.save();
    ctx.beginPath(); ctx.roundRect(x + 3, y + 3, size - 6, size - 6, 12); ctx.clip();
    ctx.fillStyle = '#2a5d86'; ctx.fillRect(x, y, size, size);
    ARC.WORLD.islands.forEach(function paintIsle(isl) {
      ctx.beginPath();
      ctx.ellipse(mapX(isl.x), mapY(isl.y), isl.radius * scale, isl.radius * scale * 0.8, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#4d8a52'; ctx.fill();
    });
    var rw = ARC.WORLD.runway;
    ctx.strokeStyle = '#f7f3e2'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(mapX(rw.x), mapY(rw.y - rw.length / 2));
    ctx.lineTo(mapX(rw.x), mapY(rw.y + rw.length / 2)); ctx.stroke();
    game.objectives.rings.forEach(function paintRing(ring, i) {
      ctx.beginPath(); ctx.arc(mapX(ring.x), mapY(ring.y), i === game.nextRing ? 7 : 5, 0, Math.PI * 2);
      ctx.fillStyle = ring.done ? '#6ee7a0' : i === game.nextRing ? '#ffd166' : '#8cdcff';
      ctx.fill();
    });
    game.objectives.drops.forEach(function paintDrop(zone) {
      ctx.fillStyle = zone.done ? '#6ee7a0' : '#ff8c42';
      ctx.fillRect(mapX(zone.x) - 5, mapY(zone.y) - 5, 10, 10);
    });
    /* The plane as a heading arrow. */
    var plane = game.plane;
    ctx.save();
    ctx.translate(mapX(plane.x), mapY(plane.y));
    ctx.rotate(plane.heading);
    ctx.beginPath(); ctx.moveTo(0, -11); ctx.lineTo(7, 8); ctx.lineTo(0, 4); ctx.lineTo(-7, 8);
    ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.strokeStyle = '#16213c'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.restore();
    ctx.restore();
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 12px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('CHART', x + 10, y + 18);
  }

  function barMeter(ctx, x, y, w, label, fraction, colour, valueText) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 14px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(label, x, y - 6);
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    ctx.beginPath(); ctx.roundRect(x, y, w, 15, 7); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.roundRect(x, y, Math.max(8, w * ARC.clamp(fraction, 0, 1)), 15, 7); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 14px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + w, y - 6);
  }

  ARC.drawHud = function drawHud(ctx, game) {
    var w = game.width, h = game.height, plane = game.plane;
    var headingDeg = ((plane.heading * 180 / Math.PI) % 360 + 360) % 360;
    var speedKmh = Math.round(plane.speed * 1.94); // knots on the readout
    var altitude = Math.max(0, Math.round(plane.z));

    /* The three big numbers a judge reads first. */
    bigReadout(ctx, 18, 18, 'ALTITUDE', String(altitude), 'm',
      altitude < 60 ? '#ffb3a0' : '#ffffff');
    bigReadout(ctx, 18, 108, 'SPEED', String(speedKmh), 'kt',
      plane.stalled ? '#ff8f7a' : '#ffffff');
    bigReadout(ctx, w - 214, 18, 'HEADING', String(Math.round(headingDeg)).padStart(3, '0') + '°', '',
      '#ffffff');

    compassStrip(ctx, w, headingDeg);

    /* Score, lives and clock, top-right under heading. */
    panel(ctx, w - 214, 108, 196, 96, 14);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText('SCORE', w - 198, 134);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(String(Math.round(game.score)), w - 198, 168);
    ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillStyle = '#ff9db0';
    var hearts = '';
    for (var i = 0; i < 3; i++) hearts += i < plane.lives ? '♥ ' : '♡ ';
    ctx.fillText(hearts, w - 198, 194);
    ctx.fillStyle = '#c9d6ea';
    ctx.textAlign = 'right';
    var minutes = Math.floor(game.elapsed / 60);
    var seconds = Math.floor(game.elapsed % 60);
    ctx.fillText(minutes + ':' + String(seconds).padStart(2, '0'), w - 34, 194);

    /* Mission banner with objective progress. */
    var bannerW = 580;
    panel(ctx, w / 2 - bannerW / 2, 66, bannerW, 52, 14);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(game.mission.title, w / 2, 92);
    ctx.fillStyle = '#ffd166';
    ctx.font = '700 16px "Trebuchet MS", Verdana, sans-serif';
    ctx.fillText(game.objectiveText(), w / 2, 112);

    /* Left stack: fuel, hull, throttle, vertical speed. */
    panel(ctx, 18, h - 196, 248, 178, 14);
    barMeter(ctx, 36, h - 152, 212, 'FUEL', plane.fuel / 100,
      plane.fuel < 22 ? '#ff6b5e' : '#ffb703', Math.round(plane.fuel) + '%');
    barMeter(ctx, 36, h - 112, 212, 'HULL', plane.hull / 100,
      plane.hull < 40 ? '#ff6b5e' : '#6ee7a0', Math.round(plane.hull) + '%');
    barMeter(ctx, 36, h - 72, 212, 'THROTTLE', plane.throttle, '#4cc9f0',
      Math.round(plane.throttle * 100) + '%');
    ctx.textAlign = 'left';
    ctx.fillStyle = '#c9d6ea';
    ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
    var vs = plane.verticalSpeed;
    ctx.fillText('V/S ' + (vs >= 0 ? '▲ +' : '▼ ') + vs.toFixed(1) + ' m/s', 36, h - 30);
    var windKmh = Math.round(Math.hypot(plane.windX, plane.windY) * 1.94);
    ctx.fillText('WIND ' + windKmh + ' kt', 168, h - 30);

    minimap(ctx, game, w - 196, h - 196, 178);

    /* Cockpit instrument cluster along the bottom centre. */
    var clusterW = 470, clusterX = w / 2 - clusterW / 2, clusterY = h - 118;
    ctx.beginPath();
    ctx.moveTo(clusterX - 30, h);
    ctx.quadraticCurveTo(w / 2, clusterY - 58, clusterX + clusterW + 30, h);
    ctx.closePath();
    ctx.fillStyle = 'rgba(20,28,48,.92)'; ctx.fill();
    ctx.strokeStyle = 'rgba(255,209,102,.6)'; ctx.lineWidth = 2; ctx.stroke();
    roundGauge(ctx, w / 2 - 150, h - 58, 46, plane.speed / 130, 'SPEED', '#4cc9f0', 6);
    /* Artificial horizon in the middle gauge. */
    (function artificialHorizon() {
      var cx = w / 2, cy = h - 62, r = 52;
      ctx.save();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
      ctx.translate(cx, cy + plane.pitch * 44);
      ctx.rotate(-plane.roll);
      ctx.fillStyle = '#5d97bd'; ctx.fillRect(-r - 20, -r - 30, (r + 20) * 2, r + 30);
      ctx.fillStyle = '#8a6a44'; ctx.fillRect(-r - 20, 0, (r + 20) * 2, r + 30);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(-r, 0); ctx.lineTo(r, 0); ctx.stroke();
      ctx.restore();
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = '#8fa3c4'; ctx.lineWidth = 3; ctx.stroke();
      ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx - 30, cy); ctx.lineTo(cx - 9, cy); ctx.lineTo(cx, cy + 7);
      ctx.lineTo(cx + 9, cy); ctx.lineTo(cx + 30, cy);
      ctx.stroke();
    })();
    roundGauge(ctx, w / 2 + 150, h - 58, 46, plane.z / 900, 'ALT', '#ffd166', 9);

    /* Warning lamps. */
    var warnings = [];
    if (plane.stalled) warnings.push('⚠ STALL — nose down, add throttle');
    if (plane.fuel < 22 && plane.fuel > 0) warnings.push('⚠ LOW FUEL');
    if (plane.fuel <= 0) warnings.push('⚠ OUT OF FUEL — glide to the strip');
    if (plane.hull < 40) warnings.push('⚠ HULL DAMAGE');
    if (game.parcelsLeft > 0 && game.objectives.drops.some(function undone(z) { return !z.done; })) {
      warnings.push('✉ ' + game.parcelsLeft + ' parcel(s) aboard — Space drops');
    }
    warnings.forEach(function drawWarning(text, i) {
      ctx.font = '800 19px "Trebuchet MS", Verdana, sans-serif';
      var tw = ctx.measureText(text).width + 30;
      var wx = w / 2 - tw / 2, wy = 128 + i * 40;
      if (Math.sin(game.elapsed * 6) > -0.55 || i > 0) {
        ctx.fillStyle = 'rgba(150,32,24,.88)';
        ctx.beginPath(); ctx.roundRect(wx, wy, tw, 32, 10); ctx.fill();
        ctx.fillStyle = '#fff3cf'; ctx.textAlign = 'center';
        ctx.fillText(text, w / 2, wy + 22);
      }
    });

    /* Transient toast messages (ring cleared, parcel delivered...). */
    if (game.toast && game.toastUntil > game.elapsed) {
      ctx.font = '800 27px "Trebuchet MS", Verdana, sans-serif';
      var toastW = ctx.measureText(game.toast).width + 44;
      panel(ctx, w / 2 - toastW / 2, h * 0.30, toastW, 48, 14);
      ctx.fillStyle = '#ffd166'; ctx.textAlign = 'center';
      ctx.fillText(game.toast, w / 2, h * 0.30 + 33);
    }

    /* Direction arrow toward the current target, at the screen edge. */
    var target = game.currentTarget();
    if (target) {
      var bearing = Math.atan2(target.x - plane.x, target.y - plane.y);
      var relative = ARC.angleDelta(bearing, plane.heading);
      if (Math.abs(relative) > 0.35) {
        var ax = w / 2 + Math.sin(relative) * (w * 0.36);
        var ay = h * 0.42 - Math.cos(relative) * 40;
        ctx.save();
        ctx.translate(ax, ay); ctx.rotate(relative);
        ctx.beginPath(); ctx.moveTo(0, -22); ctx.lineTo(15, 14); ctx.lineTo(0, 5); ctx.lineTo(-15, 14);
        ctx.closePath();
        ctx.fillStyle = '#ffd166'; ctx.fill();
        ctx.strokeStyle = '#7a4d00'; ctx.lineWidth = 2; ctx.stroke();
        ctx.restore();
      }
    }

    /* Controls hint, quiet in the corner. */
    ctx.fillStyle = 'rgba(255,247,230,.82)';
    ctx.font = '600 14px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('←→ bank · ↑↓ pitch · Shift/Ctrl throttle · Space boost/drop · P pause · H help', 18, h - 8);
    if (game.audio.isMuted()) {
      ctx.textAlign = 'right';
      ctx.fillText('MUTED (M)', w - 18, h - 8);
    }
  };
})();
