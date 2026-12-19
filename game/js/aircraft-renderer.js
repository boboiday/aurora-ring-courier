/* Aurora Ring Courier — the mail plane itself, drawn big in the chase view:
   cream fuselage, teal wings, coral tail, spinning prop, mail sacks. */
(function () {
  'use strict';
  var ARC = window.ARC;

  function roundedShape(ctx, points, fill) {
    ctx.beginPath();
    points.forEach(function trace(point, i) {
      if (i === 0) ctx.moveTo(point[0], point[1]); else ctx.lineTo(point[0], point[1]);
    });
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }

  /* Soft shadow blob on whatever is below the plane. */
  ARC.drawAircraftShadow = function drawAircraftShadow(ctx, cam, plane) {
    var ground = Math.max(2, ARC.groundHeightAt(plane.x, plane.y));
    var p = cam.project(plane.x, plane.y, ground);
    if (!p) return;
    var heightAbove = Math.max(0, plane.z - ground);
    var r = Math.max(6, 46 * p.scale * ARC.clamp(1.4 - heightAbove / 420, 0.35, 1.4));
    ctx.save();
    ctx.globalAlpha = ARC.clamp(0.42 - heightAbove / 900, 0.06, 0.42);
    ctx.beginPath(); ctx.ellipse(p.x, p.y, r, r * 0.3, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#10203a'; ctx.fill();
    ctx.restore();
  };

  ARC.drawAircraft = function drawAircraft(ctx, width, height, plane, elapsed, crashed) {
    var cx = width / 2;
    var cy = height * 0.585 + Math.sin(elapsed * 2.1) * 3 - plane.pitch * height * 0.05;
    var scale = height / 720;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(plane.roll * 0.82 + (crashed ? 0.5 : 0));
    ctx.scale(scale, scale);
    if (crashed) ctx.translate(0, 46);

    /* Tailplane and coral fin (behind the fuselage). */
    roundedShape(ctx, [[-86, 26], [-18, 8], [18, 8], [86, 26], [70, 44], [-70, 44]], '#e4572e');
    roundedShape(ctx, [[-9, 30], [-6, -64], [16, -78], [22, 26]], '#e4572e');
    roundedShape(ctx, [[-6, -64], [16, -78], [18, -52], [-4, -42]], '#ffd166');
    ctx.fillStyle = '#fff7e6';
    ctx.font = '700 21px "Trebuchet MS", Verdana, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('✉', 7, -18);

    /* Main wing, teal with cream tips; dihedral follows the bank. */
    var wingLift = Math.abs(plane.roll) * 16;
    roundedShape(ctx, [
      [-252, 6 - wingLift], [-58, -16], [58, -16], [252, 6 - wingLift],
      [238, 34 - wingLift], [52, 22], [-52, 22], [-238, 34 - wingLift]
    ], '#177e89');
    roundedShape(ctx, [[-252, 6 - wingLift], [-196, -2 - wingLift * 0.8], [-192, 28 - wingLift * 0.8], [-238, 34 - wingLift]], '#ffd166');
    roundedShape(ctx, [[252, 6 - wingLift], [196, -2 - wingLift * 0.8], [192, 28 - wingLift * 0.8], [238, 34 - wingLift]], '#ffd166');
    /* Aileron lines and navigation lights. */
    ctx.strokeStyle = 'rgba(8,60,66,.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(-190, 26 - wingLift * 0.8); ctx.lineTo(-70, 16); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(190, 26 - wingLift * 0.8); ctx.lineTo(70, 16); ctx.stroke();
    var blink = Math.sin(elapsed * 5) > 0.2;
    ctx.beginPath(); ctx.arc(-248, 18 - wingLift, 7, 0, Math.PI * 2);
    ctx.fillStyle = blink ? '#ff4757' : '#8c2b36'; ctx.fill();
    ctx.beginPath(); ctx.arc(248, 18 - wingLift, 7, 0, Math.PI * 2);
    ctx.fillStyle = blink ? '#2ee66b' : '#1d7a42'; ctx.fill();

    /* Fuselage: a plump cream teardrop seen from behind-above. */
    var bodyGrad = ctx.createLinearGradient(-58, 0, 58, 0);
    bodyGrad.addColorStop(0, '#e8dcc0'); bodyGrad.addColorStop(0.5, '#fff7e6');
    bodyGrad.addColorStop(1, '#d9c9a4');
    ctx.beginPath();
    ctx.moveTo(0, -118);
    ctx.bezierCurveTo(40, -104, 56, -52, 52, 6);
    ctx.bezierCurveTo(48, 58, 26, 92, 0, 98);
    ctx.bezierCurveTo(-26, 92, -48, 58, -52, 6);
    ctx.bezierCurveTo(-56, -52, -40, -104, 0, -118);
    ctx.fillStyle = bodyGrad; ctx.fill();
    ctx.strokeStyle = 'rgba(120,96,58,.5)'; ctx.lineWidth = 2.5; ctx.stroke();
    /* Coral cheatline along the body. */
    ctx.beginPath();
    ctx.moveTo(-50, 30); ctx.quadraticCurveTo(0, 48, 50, 30);
    ctx.lineTo(46, 52); ctx.quadraticCurveTo(0, 70, -46, 52);
    ctx.closePath(); ctx.fillStyle = '#e4572e'; ctx.fill();

    /* Canopy with a glint and the pilot's scarf. */
    ctx.beginPath(); ctx.ellipse(0, -58, 30, 42, 0, 0, Math.PI * 2);
    var glass = ctx.createLinearGradient(-30, -100, 30, -16);
    glass.addColorStop(0, '#bfe6f5'); glass.addColorStop(0.55, '#5d97bd'); glass.addColorStop(1, '#33526e');
    ctx.fillStyle = glass; ctx.fill();
    ctx.strokeStyle = '#27455e'; ctx.lineWidth = 3; ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-11, -76, 9, 17, -0.4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fill();
    ctx.beginPath(); ctx.arc(0, -52, 13, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c49b'; ctx.fill();           /* pilot's head */
    ctx.beginPath(); ctx.arc(0, -58, 13.5, Math.PI, 0);
    ctx.fillStyle = '#7a4a34'; ctx.fill();           /* leather helmet */
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(10, -44);
    ctx.quadraticCurveTo(34 + Math.sin(elapsed * 9) * 6, -30, 44 + Math.sin(elapsed * 7) * 8, -8);
    ctx.stroke();                                    /* fluttering scarf */

    /* Mail sacks strapped behind the canopy. */
    [-24, 24].forEach(function drawSack(offsetX) {
      ctx.beginPath(); ctx.ellipse(offsetX, 66, 17, 21, offsetX * 0.006, 0, Math.PI * 2);
      ctx.fillStyle = '#c98d54'; ctx.fill();
      ctx.strokeStyle = '#8a5a30'; ctx.lineWidth = 2; ctx.stroke();
      ctx.fillStyle = '#fff7e6';
      ctx.font = '700 15px "Trebuchet MS", Verdana, sans-serif';
      ctx.fillText('✉', offsetX, 72);
    });

    /* Fixed landing gear with spats. */
    [-58, 58].forEach(function drawGear(offsetX) {
      ctx.strokeStyle = '#3c4654'; ctx.lineWidth = 7;
      ctx.beginPath(); ctx.moveTo(offsetX * 0.55, 34); ctx.lineTo(offsetX, 84); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(offsetX, 92, 15, 19, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#232a33'; ctx.fill();
      ctx.beginPath(); ctx.arc(offsetX, 92, 6, 0, Math.PI * 2);
      ctx.fillStyle = '#c8cfd8'; ctx.fill();
    });

    /* Propeller blur disc at the nose (top of frame in chase view). */
    ctx.save();
    ctx.translate(0, -122);
    ctx.globalAlpha = 0.20 + plane.throttle * 0.16;
    ctx.beginPath(); ctx.ellipse(0, 0, 92, 15, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#eef4fa'; ctx.fill();
    ctx.globalAlpha = 0.85;
    for (var blade = 0; blade < 2; blade++) {
      var a = plane.propAngle + blade * Math.PI;
      ctx.save(); ctx.rotate(Math.sin(a) * 0.12);
      ctx.fillStyle = '#4a3423';
      var bx = Math.cos(a) * 86;
      ctx.beginPath(); ctx.ellipse(bx / 2, Math.sin(a) * 5, Math.abs(bx) / 2 + 4, 6.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.beginPath(); ctx.arc(0, 0, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#e4572e'; ctx.fill();
    ctx.restore();

    /* Damage smoke tint and stall shudder cues. */
    if (plane.hull < 45 && !crashed) {
      ctx.globalAlpha = 0.16;
      ctx.beginPath(); ctx.ellipse(0, -20, 56, 84, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#3a3a40'; ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };
})();
