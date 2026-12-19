/* Aurora Ring Courier — title, pause, help, win and loss screens.
   Every screen is drawn over the live scene, never instead of it. */
(function () {
  'use strict';
  var ARC = window.ARC;

  function dimScene(ctx, w, h, alpha) {
    ctx.fillStyle = 'rgba(10,16,34,' + alpha + ')';
    ctx.fillRect(0, 0, w, h);
  }
  function centredPanel(ctx, w, h, pw, ph) {
    var x = w / 2 - pw / 2, y = h / 2 - ph / 2;
    ctx.beginPath(); ctx.roundRect(x, y, pw, ph, 22);
    ctx.fillStyle = 'rgba(15,23,44,.94)'; ctx.fill();
    ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 2.4; ctx.stroke();
    return { x: x, y: y, w: pw, h: ph };
  }
  function text(ctx, value, x, y, font, colour, align) {
    ctx.font = font; ctx.fillStyle = colour;
    ctx.textAlign = align || 'center';
    ctx.fillText(value, x, y);
  }
  var TITLE_FONT = '800 54px "Trebuchet MS", Verdana, sans-serif';
  var HEAD_FONT = '800 34px "Trebuchet MS", Verdana, sans-serif';
  var BODY_FONT = '600 19px "Trebuchet MS", Verdana, sans-serif';
  var SMALL_FONT = '600 16px "Trebuchet MS", Verdana, sans-serif';

  ARC.drawTitleScreen = function drawTitleScreen(ctx, game) {
    var w = game.width, h = game.height;
    dimScene(ctx, w, h, 0.30);
    text(ctx, '✉  AURORA RING COURIER', w / 2, 108, TITLE_FONT, '#fff7e6');
    text(ctx, 'Dawn mail runs over the archipelago — rings, parcels, storms, one small plane.',
      w / 2, 142, BODY_FONT, '#ffd166');

    var panel = centredPanel(ctx, w, h + 90, 860, 330);
    text(ctx, 'CHOOSE YOUR SORTIE  (keys 1–3 or click)', w / 2, panel.y + 44,
      '800 20px "Trebuchet MS", Verdana, sans-serif', '#8cdcff');
    ARC.MISSIONS.forEach(function drawMissionCard(mission, i) {
      var cardW = 258, cardX = panel.x + 28 + i * (cardW + 18), cardY = panel.y + 64;
      var selected = game.pendingMission === i;
      ctx.beginPath(); ctx.roundRect(cardX, cardY, cardW, 168, 16);
      ctx.fillStyle = selected ? 'rgba(255,209,102,.22)' : 'rgba(255,255,255,.07)';
      ctx.fill();
      ctx.strokeStyle = selected ? '#ffd166' : 'rgba(180,200,230,.5)';
      ctx.lineWidth = selected ? 3 : 1.6; ctx.stroke();
      text(ctx, (i + 1) + '', cardX + cardW / 2, cardY + 40, HEAD_FONT, '#ffd166');
      var titleParts = mission.title.split('· ')[1] || mission.title;
      text(ctx, titleParts, cardX + cardW / 2, cardY + 72,
        '800 19px "Trebuchet MS", Verdana, sans-serif', '#ffffff');
      wrapText(ctx, mission.brief, cardX + cardW / 2, cardY + 100, cardW - 28, 21, SMALL_FONT, '#c9d6ea');
      text(ctx, 'Par ' + Math.floor(mission.parTime / 60) + ':' +
        String(mission.parTime % 60).padStart(2, '0'),
        cardX + cardW / 2, cardY + 152, SMALL_FONT, '#8cdcff');
    });
    var difficulty = ARC.DIFFICULTIES[game.pendingDifficulty];
    text(ctx, 'Weather:  ' + difficulty.label + '   (Q to change · score ×' + difficulty.scoreScale + ')',
      w / 2, panel.y + 268, BODY_FONT, '#ffffff');
    text(ctx, 'ENTER  —  take off', w / 2, panel.y + 306,
      '800 25px "Trebuchet MS", Verdana, sans-serif', '#6ee7a0');
  };

  function wrapText(ctx, value, cx, y, maxWidth, lineHeight, font, colour) {
    ctx.font = font; ctx.fillStyle = colour; ctx.textAlign = 'center';
    var words = value.split(' '), line = '', lines = [];
    words.forEach(function addWord(word) {
      var trial = line ? line + ' ' + word : word;
      if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
      else line = trial;
    });
    if (line) lines.push(line);
    lines.forEach(function drawLine(lineText, i) { ctx.fillText(lineText, cx, y + i * lineHeight); });
    return lines.length;
  }
  ARC.wrapScreenText = wrapText;

  ARC.drawPauseScreen = function drawPauseScreen(ctx, game) {
    var w = game.width, h = game.height;
    dimScene(ctx, w, h, 0.5);
    var panel = centredPanel(ctx, w, h, 560, 320);
    text(ctx, '⏸  PAUSED', w / 2, panel.y + 70, HEAD_FONT, '#fff7e6');
    text(ctx, game.mission.title, w / 2, panel.y + 112, BODY_FONT, '#ffd166');
    text(ctx, 'Score ' + Math.round(game.score) + '   ·   ' + game.objectiveText(),
      w / 2, panel.y + 150, BODY_FONT, '#c9d6ea');
    text(ctx, 'P / Esc — resume', w / 2, panel.y + 206, BODY_FONT, '#ffffff');
    text(ctx, 'Enter — restart sortie', w / 2, panel.y + 242, BODY_FONT, '#ffffff');
    text(ctx, 'H — help      M — mute', w / 2, panel.y + 278, BODY_FONT, '#ffffff');
  };

  ARC.drawHelpScreen = function drawHelpScreen(ctx, game) {
    var w = game.width, h = game.height;
    dimScene(ctx, w, h, 0.55);
    var panel = centredPanel(ctx, w, h, 760, 520);
    text(ctx, '✈  HOW TO FLY THE DAWN POST', w / 2, panel.y + 56, HEAD_FONT, '#fff7e6');
    var rows = [
      ['← →  or  A / D', 'Bank left and right — banking is how you turn'],
      ['↑ ↓  or  W / S', 'Pitch: climb and dive (diving builds speed)'],
      ['Shift / R  ·  Ctrl / F', 'Throttle up and down'],
      ['Space (hold)', 'Boost — thirsty, but glorious'],
      ['Space (tap, parcel aboard)', 'Drop a parcel over a lit target zone'],
      ['B', 'Air brake — handy on final approach'],
      ['Mouse hold + move', 'Steer toward the pointer'],
      ['P pause · M mute · H help', 'Enter starts / restarts · 1–3 pick sortie · Q weather']
    ];
    rows.forEach(function drawRow(row, i) {
      var y = panel.y + 104 + i * 38;
      text(ctx, row[0], panel.x + 300, y, '700 18px "Trebuchet MS", Verdana, sans-serif', '#ffd166', 'right');
      text(ctx, row[1], panel.x + 322, y, SMALL_FONT, '#e6eefc', 'left');
    });
    wrapText(ctx,
      'Fly through the gold ring, drop parcels into the orange zones, then land on the Home Isle strip: ' +
      'slow, wings level, gentle descent, lined up with the runway. Watch fuel, hull and the stall warning — ' +
      'below about 65 kt she gets mushy and the nose drops.',
      w / 2, panel.y + 430, 660, 24, SMALL_FONT, '#c9d6ea');
    text(ctx, 'H or P — back to flying', w / 2, panel.y + 492, BODY_FONT, '#6ee7a0');
  };

  ARC.drawWinScreen = function drawWinScreen(ctx, game) {
    var w = game.width, h = game.height;
    dimScene(ctx, w, h, 0.42);
    var panel = centredPanel(ctx, w, h, 700, 540);
    text(ctx, '✉  MISSION COMPLETE', w / 2, panel.y + 62, HEAD_FONT, '#6ee7a0');
    text(ctx, game.mission.title, w / 2, panel.y + 98, BODY_FONT, '#ffd166');
    /* Grade medallion. */
    ctx.beginPath(); ctx.arc(w / 2, panel.y + 168, 46, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd166'; ctx.fill();
    ctx.strokeStyle = '#b97e10'; ctx.lineWidth = 4; ctx.stroke();
    text(ctx, game.finalGrade || 'B', w / 2, panel.y + 188,
      '800 56px "Trebuchet MS", Verdana, sans-serif', '#5c3d00');
    wrapText(ctx, ARC.missionVerdictLine(game), w / 2, panel.y + 242, 600, 24, BODY_FONT, '#ffffff');
    var lines = [
      ['Courier rings', game.breakdown.rings],
      ['Parcel deliveries', game.breakdown.parcels],
      ['Landing (' + (game.landingGrade || '—') + ')', game.breakdown.landing],
      ['Time bonus', game.breakdown.timeBonus],
      ['Fuel remaining bonus', game.breakdown.fuelBonus]
    ];
    lines.forEach(function drawBreakdown(line, i) {
      var y = panel.y + 292 + i * 34;
      text(ctx, line[0], w / 2 - 190, y, BODY_FONT, '#c9d6ea', 'left');
      text(ctx, '+' + line[1], w / 2 + 190, y, '700 19px "Trebuchet MS", Verdana, sans-serif', '#ffffff', 'right');
    });
    ctx.strokeStyle = 'rgba(255,209,102,.6)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(w / 2 - 190, panel.y + 466); ctx.lineTo(w / 2 + 190, panel.y + 466); ctx.stroke();
    text(ctx, 'TOTAL  ' + Math.round(game.score), w / 2, panel.y + 500,
      '800 30px "Trebuchet MS", Verdana, sans-serif', '#ffd166');
    text(ctx, game.missionIndex < 2 ? 'Enter — next sortie      1–3 — pick a sortie'
      : 'Enter — fly it again      1–3 — pick a sortie',
      w / 2, panel.y + 528, SMALL_FONT, '#8cdcff');
  };

  ARC.drawLossScreen = function drawLossScreen(ctx, game) {
    var w = game.width, h = game.height;
    dimScene(ctx, w, h, 0.48);
    var panel = centredPanel(ctx, w, h, 680, 430);
    text(ctx, '💥  SORTIE LOST', w / 2, panel.y + 66, HEAD_FONT, '#ff8f7a');
    text(ctx, game.mission.title, w / 2, panel.y + 102, BODY_FONT, '#ffd166');
    wrapText(ctx, game.lossReason || 'The little plane came to grief.',
      w / 2, panel.y + 148, 560, 26, BODY_FONT, '#ffffff');
    var stats = [
      'Rings cleared:  ' + game.ringsCleared + ' / ' + game.objectives.rings.length,
      'Parcels delivered:  ' + game.dropsDelivered + ' / ' + game.objectives.drops.length,
      'Score banked:  ' + Math.round(game.score) + '      Best combo:  ×' + game.bestCombo
    ];
    stats.forEach(function drawStat(line, i) {
      text(ctx, line, w / 2, panel.y + 226 + i * 36, BODY_FONT, '#c9d6ea');
    });
    text(ctx, 'Enter — retry the sortie', w / 2, panel.y + 356,
      '800 24px "Trebuchet MS", Verdana, sans-serif', '#6ee7a0');
    text(ctx, '1–3 — choose a different sortie', w / 2, panel.y + 392, SMALL_FONT, '#8cdcff');
  };
})();
