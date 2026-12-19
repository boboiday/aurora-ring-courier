/* Aurora Ring Courier — pseudo-3D chase camera and archipelago renderer. */
(function () {
  'use strict';
  var ARC = window.ARC;

  /* Camera sits behind and above the plane, looking along its heading. */
  ARC.makeCamera = function makeCamera(plane, width, height) {
    var back = 58, up = 24;
    var cam = {
      x: plane.x - Math.sin(plane.heading) * back,
      y: plane.y - Math.cos(plane.heading) * back,
      z: plane.z + up,
      heading: plane.heading,
      cx: width / 2,
      horizon: height * 0.43 + plane.pitch * height * 0.5,
      focal: height * 1.02,
      width: width, height: height
    };
    cam.project = function projectPoint(x, y, z) {
      var dx = x - cam.x, dy = y - cam.y;
      var sinH = Math.sin(cam.heading), cosH = Math.cos(cam.heading);
      var forward = dx * sinH + dy * cosH;
      var right = dx * cosH - dy * sinH;
      if (forward < 6) return null;
      var scale = cam.focal / forward;
      return {
        x: cam.cx + right * scale,
        y: cam.horizon - (z - cam.z) * scale,
        scale: scale, forward: forward
      };
    };
    return cam;
  };

  function polygon(ctx, points, fill) {
    ctx.beginPath();
    points.forEach(function trace(point, i) {
      if (i === 0) ctx.moveTo(point.x, point.y); else ctx.lineTo(point.x, point.y);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  ARC.drawSkyAndSea = function drawSkyAndSea(ctx, cam, mission, elapsed) {
    var w = cam.width, h = cam.height;
    var storm = mission.storm;
    var sky = ctx.createLinearGradient(0, 0, 0, cam.horizon + 60);
    if (storm > 0.6) {
      sky.addColorStop(0, '#3d4a6b'); sky.addColorStop(0.55, '#6d7ea3');
      sky.addColorStop(1, '#c9a37e');
    } else {
      sky.addColorStop(0, '#4a6fb5'); sky.addColorStop(0.45, '#8fb8dd');
      sky.addColorStop(0.8, '#f6c98b'); sky.addColorStop(1, '#ffd9a0');
    }
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, Math.max(0, cam.horizon + 2));

    /* Dawn sun, low ahead-left, with a soft halo. */
    var sunX = w * 0.72, sunY = cam.horizon - h * 0.21;
    var halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 190);
    halo.addColorStop(0, storm > 0.6 ? 'rgba(255,214,160,.75)' : 'rgba(255,236,190,.95)');
    halo.addColorStop(0.25, 'rgba(255,196,120,.45)');
    halo.addColorStop(1, 'rgba(255,196,120,0)');
    ctx.fillStyle = halo;
    ctx.fillRect(sunX - 200, sunY - 200, 400, 400);
    ctx.beginPath(); ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fillStyle = '#fff3cf'; ctx.fill();

    /* Distant headland silhouettes on the horizon. */
    ctx.fillStyle = storm > 0.6 ? 'rgba(52,64,92,.8)' : 'rgba(84,110,150,.65)';
    ctx.beginPath();
    ctx.moveTo(0, cam.horizon);
    var peaks = [0.05, 0.16, 0.3, 0.44, 0.58, 0.72, 0.86, 1];
    peaks.forEach(function headlandPeak(t, i) {
      var peakH = 26 + ((i * 37) % 53);
      ctx.lineTo(w * t, cam.horizon - peakH);
      ctx.lineTo(w * (t + 0.06), cam.horizon);
    });
    ctx.lineTo(w, cam.horizon); ctx.closePath(); ctx.fill();

    /* Sea below the horizon with a sun glitter path. */
    var sea = ctx.createLinearGradient(0, cam.horizon, 0, h);
    if (storm > 0.6) {
      sea.addColorStop(0, '#4d6a86'); sea.addColorStop(1, '#27455e');
    } else {
      sea.addColorStop(0, '#5d97bd'); sea.addColorStop(0.4, '#3f7cab'); sea.addColorStop(1, '#2a5d86');
    }
    ctx.fillStyle = sea;
    ctx.fillRect(0, cam.horizon, w, h - cam.horizon);
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.fillStyle = '#ffd98f';
    for (var i = 0; i < 42; i++) {
      var gy = cam.horizon + 8 + i * i * 0.32;
      if (gy > h) break;
      var spread = 14 + i * 5;
      var gx = sunX + Math.sin(elapsed * 1.7 + i * 2.4) * spread * 0.55;
      ctx.fillRect(gx - spread / 2, gy, spread, 2.4);
    }
    ctx.restore();
    /* Whitecaps in a storm. */
    if (storm > 0.4) {
      ctx.strokeStyle = 'rgba(240,248,255,.5)'; ctx.lineWidth = 2;
      for (var c = 0; c < 26; c++) {
        var wy = cam.horizon + 30 + ((c * 67 + elapsed * 40) % Math.max(60, h - cam.horizon - 40));
        var wx = (c * 173) % w;
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.lineTo(wx + 26, wy - 3); ctx.stroke();
      }
    }
  };

  function drawIsland(ctx, cam, isl) {
    var centre = cam.project(isl.x, isl.y, 0);
    if (!centre || centre.forward > 5200) return;
    var rx = isl.radius * centre.scale;
    if (rx < 3 || centre.x + rx < -80 || centre.x - rx > cam.width + 80) return;
    var ry = rx * 0.30;
    /* Beach ring, then grass dome. */
    ctx.beginPath(); ctx.ellipse(centre.x, centre.y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#ecd29a'; ctx.fill();
    ctx.beginPath(); ctx.ellipse(centre.x, centre.y - ry * 0.10, rx * 0.9, ry * 0.9, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'hsl(' + isl.hue + ',42%,' + (34 + Math.min(14, isl.peak / 22)) + '%)';
    ctx.fill();
    ctx.beginPath(); ctx.ellipse(centre.x - rx * 0.12, centre.y - ry * 0.24, rx * 0.62, ry * 0.62, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'hsl(' + isl.hue + ',46%,42%)'; ctx.fill();
    /* Mountain cone with a snow cap on the tall islands. */
    if (isl.peak > 120) {
      var summit = cam.project(isl.x, isl.y, isl.peak);
      if (summit) {
        var baseHalf = rx * 0.52;
        polygon(ctx, [
          { x: centre.x - baseHalf, y: centre.y - ry * 0.15 },
          { x: summit.x, y: summit.y },
          { x: centre.x + baseHalf, y: centre.y - ry * 0.15 }
        ], 'hsl(' + (isl.hue - 18) + ',24%,38%)');
        polygon(ctx, [
          { x: centre.x, y: centre.y - ry * 0.15 },
          { x: summit.x, y: summit.y },
          { x: centre.x + baseHalf, y: centre.y - ry * 0.15 }
        ], 'hsl(' + (isl.hue - 18) + ',22%,30%)');
        var capHalf = baseHalf * 0.30;
        var capY = summit.y + (centre.y - summit.y) * 0.30;
        polygon(ctx, [
          { x: summit.x - capHalf, y: capY },
          { x: summit.x, y: summit.y },
          { x: summit.x + capHalf, y: capY },
          { x: summit.x, y: capY + (centre.y - summit.y) * 0.07 }
        ], '#f4f8ff');
      }
    }
  }

  function drawRunway(ctx, cam, elapsed) {
    var rw = ARC.WORLD.runway;
    var hw = rw.width / 2, hl = rw.length / 2;
    var corners = [
      cam.project(rw.x - hw, rw.y - hl, 6), cam.project(rw.x + hw, rw.y - hl, 6),
      cam.project(rw.x + hw, rw.y + hl, 6), cam.project(rw.x - hw, rw.y + hl, 6)
    ];
    if (corners.some(function missing(p) { return !p; })) return;
    if (corners[2].forward > 4200) return;
    polygon(ctx, corners, '#4b4f57');
    /* Threshold piano keys at the near end. */
    for (var k = 0; k < 6; k++) {
      var tx = rw.x - hw + 6 + k * (rw.width - 12) / 6;
      var a = cam.project(tx, rw.y - hl + 8, 7);
      var b = cam.project(tx + 6, rw.y - hl + 8, 7);
      var c = cam.project(tx + 6, rw.y - hl + 58, 7);
      var d = cam.project(tx, rw.y - hl + 58, 7);
      if (a && b && c && d) polygon(ctx, [a, b, c, d], '#f7f3e2');
    }
    /* Centreline dashes. */
    for (var i = 0; i < 9; i++) {
      var y0 = rw.y - hl + 110 + i * 72;
      var p1 = cam.project(rw.x - 2.4, y0, 7), p2 = cam.project(rw.x + 2.4, y0, 7);
      var p3 = cam.project(rw.x + 2.4, y0 + 38, 7), p4 = cam.project(rw.x - 2.4, y0 + 38, 7);
      if (p1 && p2 && p3 && p4) polygon(ctx, [p1, p2, p3, p4], '#ffe9a8');
    }
    /* Edge lamps, twinkling. */
    ARC.SCENERY.lamps.forEach(function drawLamp(lamp, i) {
      var p = cam.project(lamp.x, lamp.y, 12);
      if (!p || p.forward > 2600) return;
      var r = Math.max(1.6, 5 * p.scale);
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = Math.sin(elapsed * 3 + i) > 0 ? '#ffd166' : '#c98f2e';
      ctx.fill();
    });
  }

  function drawBoxBuilding(ctx, cam, x, y, w, depth, height, wall, roof) {
    var base = ARC.groundHeightAt(x, y);
    var hw = w / 2, hd = depth / 2;
    var fl = cam.project(x - hw, y - hd, base), fr = cam.project(x + hw, y - hd, base);
    var br = cam.project(x + hw, y + hd, base), bl = cam.project(x - hw, y + hd, base);
    var tl = cam.project(x - hw, y - hd, base + height), tr = cam.project(x + hw, y - hd, base + height);
    var tbr = cam.project(x + hw, y + hd, base + height), tbl = cam.project(x - hw, y + hd, base + height);
    if (!fl || !fr || !br || !bl || !tl || !tr || !tbr || !tbl) return null;
    polygon(ctx, [fr, br, tbr, tr], shade(wall, -18));
    polygon(ctx, [fl, fr, tr, tl], wall);
    polygon(ctx, [tl, tr, tbr, tbl], roof);
    return { front: fl, frontRight: fr, topLeft: tl, topRight: tr, scale: fl.scale };
  }
  function shade(hex, amount) {
    var n = parseInt(hex.slice(1), 16);
    var r = ARC.clamp((n >> 16) + amount, 0, 255);
    var g = ARC.clamp(((n >> 8) & 255) + amount, 0, 255);
    var b = ARC.clamp((n & 255) + amount, 0, 255);
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  function drawTownAndLandmarks(ctx, cam, elapsed) {
    var houses = ARC.SCENERY.houses.slice().sort(function farFirst(a, b) {
      var pa = cam.project(a.x, a.y, 0), pb = cam.project(b.x, b.y, 0);
      return (pb ? pb.forward : 0) - (pa ? pa.forward : 0);
    });
    houses.forEach(function drawHouse(house) {
      var probe = cam.project(house.x, house.y, 0);
      if (!probe || probe.forward > 3000) return;
      var walls = ['#f2e3c6', '#e8cfae', '#dfe6ea', '#f0d4c0'];
      var roofs = ['#b5523c', '#8c4a3a', '#5d6d7e', '#a03d31'];
      var drawn = drawBoxBuilding(ctx, cam, house.x, house.y, house.w, house.w * 0.85,
        house.h, walls[Math.floor(house.roof * 4) % 4], roofs[Math.floor(house.roof * 7) % 4]);
      if (!drawn || drawn.scale < 0.12) return;
      /* Lit windows: dawn in the harbour town. */
      ctx.fillStyle = house.lit > 0.35 ? '#ffd97a' : '#40506a';
      var ww = Math.max(1.5, 5 * drawn.scale), wh = Math.max(2, 7 * drawn.scale);
      for (var wy = 0; wy < 2; wy++) {
        for (var wx = 0; wx < 3; wx++) {
          var px = drawn.front.x + (drawn.frontRight.x - drawn.front.x) * (0.18 + wx * 0.3);
          var py = drawn.topLeft.y + (drawn.front.y - drawn.topLeft.y) * (0.3 + wy * 0.38);
          ctx.fillRect(px, py, ww, wh);
        }
      }
    });

    /* Hangar beside the strip. */
    var hangar = ARC.WORLD.hangar;
    drawBoxBuilding(ctx, cam, hangar.x, hangar.y, 120, 90, 46, '#7d8a96', '#54626e');

    /* Striped lighthouse with a sweeping beam. */
    var lh = ARC.WORLD.lighthouse;
    var lhBase = cam.project(lh.x, lh.y, 10);
    var lhTop = cam.project(lh.x, lh.y, lh.height);
    if (lhBase && lhTop && lhBase.forward < 3400) {
      var halfW = Math.max(2, 13 * lhBase.scale);
      for (var band = 0; band < 5; band++) {
        var y0 = lhBase.y + (lhTop.y - lhBase.y) * band / 5;
        var y1 = lhBase.y + (lhTop.y - lhBase.y) * (band + 1) / 5;
        ctx.fillStyle = band % 2 ? '#f4efe2' : '#c6453a';
        ctx.fillRect(lhBase.x - halfW * (1 - band * 0.07), y1, halfW * 2 * (1 - band * 0.07), y0 - y1);
      }
      ctx.beginPath(); ctx.arc(lhTop.x, lhTop.y, Math.max(2.5, 9 * lhBase.scale), 0, Math.PI * 2);
      ctx.fillStyle = '#ffe9a8'; ctx.fill();
      ctx.save();
      ctx.globalAlpha = 0.20 + 0.1 * Math.sin(elapsed * 1.4);
      ctx.fillStyle = '#fff2bf';
      var beamAngle = elapsed * 0.55;
      ctx.beginPath();
      ctx.moveTo(lhTop.x, lhTop.y);
      ctx.lineTo(lhTop.x + Math.cos(beamAngle) * 330, lhTop.y + Math.sin(beamAngle) * 60 + 40);
      ctx.lineTo(lhTop.x + Math.cos(beamAngle) * 330, lhTop.y + Math.sin(beamAngle) * 60 + 96);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    }

    /* Windsock showing the breeze. */
    var ws = ARC.WORLD.windsock;
    var wsBase = cam.project(ws.x, ws.y, 8);
    var wsTop = cam.project(ws.x, ws.y, 42);
    if (wsBase && wsTop && wsBase.forward < 2200) {
      ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1, 3 * wsBase.scale);
      ctx.beginPath(); ctx.moveTo(wsBase.x, wsBase.y); ctx.lineTo(wsTop.x, wsTop.y); ctx.stroke();
      var flap = Math.sin(elapsed * 6) * 4 * wsBase.scale;
      polygon(ctx, [
        { x: wsTop.x, y: wsTop.y - 5 * wsBase.scale },
        { x: wsTop.x + 34 * wsBase.scale, y: wsTop.y + flap },
        { x: wsTop.x, y: wsTop.y + 5 * wsBase.scale }
      ], '#ff8c42');
    }
  }

  function drawTreesRocksBoats(ctx, cam, elapsed) {
    ARC.SCENERY.rocks.forEach(function drawRock(rock) {
      var p = cam.project(rock.x, rock.y, 4);
      if (!p || p.forward > 2600) return;
      var r = rock.size * p.scale;
      if (r < 1) return;
      ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.45, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#6d7683'; ctx.fill();
      ctx.beginPath(); ctx.ellipse(p.x - r * 0.2, p.y - r * 0.22, r * 0.55, r * 0.3, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#8b95a3'; ctx.fill();
    });
    var trees = ARC.SCENERY.trees;
    for (var i = 0; i < trees.length; i++) {
      var tree = trees[i];
      var ground = ARC.groundHeightAt(tree.x, tree.y);
      var p = cam.project(tree.x, tree.y, ground);
      if (!p || p.forward > 2400 || p.forward < 30) continue;
      var size = tree.size * p.scale;
      if (size < 1.4) continue;
      ctx.fillStyle = '#5d4630';
      ctx.fillRect(p.x - size * 0.06, p.y - size * 0.5, size * 0.12, size * 0.5);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - size * 1.7);
      ctx.lineTo(p.x - size * 0.55, p.y - size * 0.42);
      ctx.lineTo(p.x + size * 0.55, p.y - size * 0.42);
      ctx.closePath();
      ctx.fillStyle = tree.tone > 0.5 ? '#2e6b3e' : '#3a7d46';
      ctx.fill();
    }
    ARC.SCENERY.boats.forEach(function drawBoat(boat) {
      var p = cam.project(boat.x, boat.y, 3);
      if (!p || p.forward > 3000) return;
      var s = 26 * p.scale;
      if (s < 2) return;
      var bob = Math.sin(elapsed * 1.6 + boat.sail * 8) * s * 0.06;
      polygon(ctx, [
        { x: p.x - s, y: p.y + bob }, { x: p.x + s, y: p.y + bob },
        { x: p.x + s * 0.6, y: p.y + s * 0.4 + bob }, { x: p.x - s * 0.6, y: p.y + s * 0.4 + bob }
      ], '#7a4a34');
      polygon(ctx, [
        { x: p.x, y: p.y - s * 1.7 + bob }, { x: p.x, y: p.y + bob },
        { x: p.x + s * 0.85, y: p.y + bob }
      ], '#fdf6e3');
    });
  }

  ARC.drawTerrain = function drawTerrain(ctx, cam, elapsed) {
    var islands = ARC.WORLD.islands.slice().sort(function farIslandFirst(a, b) {
      var pa = cam.project(a.x, a.y, 0), pb = cam.project(b.x, b.y, 0);
      return (pb ? pb.forward : 0) - (pa ? pa.forward : 0);
    });
    islands.forEach(function paintIsland(isl) { drawIsland(ctx, cam, isl); });
    drawTreesRocksBoats(ctx, cam, elapsed);
    drawRunway(ctx, cam, elapsed);
    drawTownAndLandmarks(ctx, cam, elapsed);
  };

  /* Glowing courier rings; the next one pulses and carries a distance tag. */
  ARC.drawRings = function drawRings(ctx, cam, rings, nextIndex, elapsed, plane) {
    var order = rings.map(function tag(ring, i) {
      var p = cam.project(ring.x, ring.y, ring.z);
      return { ring: ring, i: i, p: p };
    }).filter(function visible(item) { return item.p && item.p.forward < 4200; })
      .sort(function farFirst(a, b) { return b.p.forward - a.p.forward; });

    order.forEach(function drawOneRing(item) {
      var ring = item.ring, p = item.p;
      var isNext = item.i === nextIndex;
      var radiusPx = ring.radius * p.scale;
      if (radiusPx < 3) return;
      var pulse = isNext ? 1 + Math.sin(elapsed * 4.5) * 0.05 : 1;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1, 0.94);
      ctx.beginPath(); ctx.arc(0, 0, radiusPx * pulse, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(2, radiusPx * 0.09);
      ctx.strokeStyle = ring.done ? 'rgba(120,220,150,.55)'
        : isNext ? '#ffd166' : 'rgba(140,220,255,.75)';
      ctx.shadowColor = ring.done ? '#58c77c' : isNext ? '#ffb703' : '#4cc9f0';
      ctx.shadowBlur = isNext ? 26 : 12;
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, radiusPx * pulse * 0.86, 0, Math.PI * 2);
      ctx.lineWidth = Math.max(1, radiusPx * 0.03);
      ctx.strokeStyle = 'rgba(255,255,255,.85)';
      ctx.shadowBlur = 0;
      ctx.stroke();
      /* Rotating chevrons on the target ring. */
      if (isNext) {
        ctx.fillStyle = '#fff3cf';
        for (var c = 0; c < 4; c++) {
          var a = elapsed * 1.6 + c * Math.PI / 2;
          var cx = Math.cos(a) * radiusPx, cy = Math.sin(a) * radiusPx;
          ctx.beginPath(); ctx.arc(cx, cy, Math.max(2.5, radiusPx * 0.07), 0, Math.PI * 2); ctx.fill();
        }
      }
      ctx.restore();
      if (isNext && plane) {
        var dist = Math.round(Math.hypot(ring.x - plane.x, ring.y - plane.y, ring.z - plane.z));
        ctx.font = '700 17px "Trebuchet MS", Verdana, sans-serif';
        ctx.textAlign = 'center';
        var label = 'RING ' + (item.i + 1) + ' · ' + dist + ' m';
        var tw = ctx.measureText(label).width + 18;
        ctx.fillStyle = 'rgba(16,24,46,.78)';
        ctx.beginPath(); ctx.roundRect(p.x - tw / 2, p.y - radiusPx - 40, tw, 26, 8); ctx.fill();
        ctx.fillStyle = '#ffd166';
        ctx.fillText(label, p.x, p.y - radiusPx - 22);
      }
    });
  };

  /* Parcel target zones painted on the ground with a beacon of light. */
  ARC.drawDropZones = function drawDropZones(ctx, cam, drops, elapsed, plane) {
    drops.forEach(function drawZone(zone) {
      var ground = Math.max(4, ARC.groundHeightAt(zone.x, zone.y));
      var centre = cam.project(zone.x, zone.y, ground + 2);
      if (!centre || centre.forward > 4200) return;
      var rx = zone.radius * centre.scale;
      if (rx < 3) return;
      ctx.save();
      ctx.beginPath(); ctx.ellipse(centre.x, centre.y, rx, rx * 0.32, 0, 0, Math.PI * 2);
      ctx.fillStyle = zone.done ? 'rgba(110,220,150,.4)' : 'rgba(255,140,66,.38)';
      ctx.fill();
      ctx.lineWidth = Math.max(2, rx * 0.05);
      ctx.strokeStyle = zone.done ? '#6ee7a0' : '#ff8c42';
      ctx.setLineDash([10, 7]); ctx.lineDashOffset = -elapsed * 30;
      ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.ellipse(centre.x, centre.y, rx * 0.45, rx * 0.15, 0, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
      if (!zone.done) {
        var beamTop = cam.project(zone.x, zone.y, ground + 260);
        if (beamTop) {
          var grad = ctx.createLinearGradient(0, beamTop.y, 0, centre.y);
          grad.addColorStop(0, 'rgba(255,170,80,0)');
          grad.addColorStop(1, 'rgba(255,170,80,.4)');
          ctx.fillStyle = grad;
          ctx.fillRect(centre.x - rx * 0.16, beamTop.y, rx * 0.32, centre.y - beamTop.y);
        }
        var dist = Math.round(Math.hypot(zone.x - plane.x, zone.y - plane.y));
        ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#fff3cf';
        ctx.fillText('DROP · ' + zone.label + ' · ' + dist + ' m', centre.x, centre.y - rx * 0.4 - 8);
      }
      ctx.restore();
    });
  };

  ARC.drawCloudsBirdsParticles = function drawCloudsBirdsParticles(ctx, cam, field, elapsed) {
    field.clouds.forEach(function drawCloud(cloud) {
      var p = cam.project(cloud.x, cloud.y, cloud.z);
      if (!p || p.forward > 5200 || p.forward < 420) return;
      var r = cloud.radius * p.scale;
      if (r < 6) return;
      ctx.save();
      ctx.globalAlpha = 0.82;
      for (var i = 0; i < cloud.puffs; i++) {
        var off = (i - cloud.puffs / 2) * r * 0.42;
        var puffR = r * (0.42 - Math.abs(i - cloud.puffs / 2) * 0.05);
        ctx.beginPath();
        ctx.ellipse(p.x + off, p.y - Math.sin(i * 1.7 + cloud.shade * 6) * r * 0.12,
          puffR, puffR * 0.52, 0, 0, Math.PI * 2);
        ctx.fillStyle = cloud.shade > 0.6 ? '#f6e8dd' : '#ffffff';
        ctx.fill();
      }
      ctx.restore();
    });
    field.birds.forEach(function drawBird(bird) {
      var p = cam.project(bird.x, bird.y, bird.z);
      if (!p || p.forward > 2600 || p.forward < 40) return;
      var s = Math.max(2, 9 * p.scale);
      var flap = Math.sin(bird.phase) * s * 0.7;
      ctx.strokeStyle = '#2c3e57'; ctx.lineWidth = Math.max(1.2, s * 0.22);
      ctx.beginPath();
      ctx.moveTo(p.x - s, p.y - flap);
      ctx.quadraticCurveTo(p.x - s * 0.3, p.y + s * 0.3, p.x, p.y);
      ctx.quadraticCurveTo(p.x + s * 0.3, p.y + s * 0.3, p.x + s, p.y - flap);
      ctx.stroke();
    });
    /* Particles, far to near. */
    var items = field.items.map(function tagParticle(particle) {
      return { particle: particle, p: cam.project(particle.x, particle.y, particle.z) };
    }).filter(function visible(item) { return item.p && item.p.forward > 85; })
      .sort(function farFirst(a, b) { return b.p.forward - a.p.forward; });
    items.forEach(function drawParticle(item) {
      var particle = item.particle, p = item.p;
      var lifeT = particle.life / particle.maxLife;
      var r = Math.min(26, Math.max(1, particle.size * p.scale * (particle.kind === 'contrail' ? (1.6 - lifeT) : 1)));
      var colours = {
        contrail: 'rgba(255,255,255,', smoke: 'rgba(70,70,78,',
        sparkle: 'rgba(255,209,102,', flame: 'rgba(255,140,66,',
        spray: 'rgba(210,240,255,', confetti: 'rgba(110,231,160,'
      };
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      ctx.fillStyle = (colours[particle.kind] || colours.sparkle) + (lifeT * 0.75) + ')';
      ctx.fill();
    });
    field.parcels.forEach(function drawParcel(parcel) {
      var p = cam.project(parcel.x, parcel.y, parcel.z);
      if (!p) return;
      var s = Math.max(3, 11 * p.scale);
      ctx.save();
      ctx.translate(p.x, p.y); ctx.rotate(parcel.landed ? 0 : Math.sin(parcel.spin) * 0.4);
      ctx.fillStyle = '#c98d54'; ctx.fillRect(-s / 2, -s / 2, s, s * 0.8);
      ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = Math.max(1, s * 0.12);
      ctx.strokeRect(-s / 2, -s / 2, s, s * 0.8);
      ctx.beginPath(); ctx.moveTo(-s / 2, -s * 0.1); ctx.lineTo(s / 2, -s * 0.1); ctx.stroke();
      if (!parcel.landed) {
        ctx.beginPath(); ctx.arc(0, -s * 0.9, s * 0.85, Math.PI, 0);
        ctx.fillStyle = '#ff8c42'; ctx.fill();
        ctx.strokeStyle = 'rgba(60,40,20,.7)'; ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(-s * 0.85, -s * 0.9); ctx.lineTo(0, -s * 0.4);
        ctx.moveTo(s * 0.85, -s * 0.9); ctx.lineTo(0, -s * 0.4);
        ctx.stroke();
      }
      ctx.restore();
    });
  };

  /* Rain streaks for the storm sortie. */
  ARC.drawRain = function drawRain(ctx, width, height, elapsed, intensity) {
    if (intensity <= 0.05) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(210,230,250,' + (0.35 * intensity) + ')';
    ctx.lineWidth = 1.6;
    var count = Math.floor(130 * intensity);
    for (var i = 0; i < count; i++) {
      var x = ((i * 197 + elapsed * 620) % (width + 120)) - 60;
      var y = ((i * 131 + elapsed * 980) % (height + 60)) - 30;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 26); ctx.stroke();
    }
    ctx.restore();
  };
})();
