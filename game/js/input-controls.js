/* Aurora Ring Courier — keyboard, mouse steering and touch buttons. */
(function () {
  'use strict';
  var ARC = window.ARC;

  ARC.createInputControls = function createInputControls(canvas, callbacks) {
    var held = {};
    var pointer = { active: false, x: 0.5, y: 0.5, seen: false };
    var touchHeld = {};

    var KEYMAP = {
      ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
      ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
      ShiftLeft: 'throttleUp', ShiftRight: 'throttleUp', KeyR: 'throttleUp',
      ControlLeft: 'throttleDown', ControlRight: 'throttleDown', KeyF: 'throttleDown',
      Space: 'action', KeyB: 'brake', KeyX: 'drop'
    };

    window.addEventListener('keydown', function onKeyDown(event) {
      if (event.code === 'Space' || event.code.indexOf('Arrow') === 0) event.preventDefault();
      var action = KEYMAP[event.code];
      if (action) held[action] = true;
      if (event.repeat) return;
      if (event.code === 'KeyP' || event.code === 'Escape') callbacks.onPause();
      if (event.code === 'KeyM') callbacks.onMute();
      if (event.code === 'KeyH') callbacks.onHelp();
      if (event.code === 'Enter') callbacks.onConfirm();
      if (event.code === 'Digit1') callbacks.onSelect(0);
      if (event.code === 'Digit2') callbacks.onSelect(1);
      if (event.code === 'Digit3') callbacks.onSelect(2);
      if (event.code === 'KeyQ') callbacks.onCycleDifficulty();
      if (event.code === 'Space' || event.code === 'KeyX') callbacks.onDropPressed();
    });
    window.addEventListener('keyup', function onKeyUp(event) {
      var action = KEYMAP[event.code];
      if (action) held[action] = false;
    });
    window.addEventListener('blur', function onBlur() { held = {}; touchHeld = {}; });

    function pointerPosition(event) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height
      };
    }
    canvas.addEventListener('pointermove', function onPointerMove(event) {
      var pos = pointerPosition(event);
      pointer.x = pos.x; pointer.y = pos.y; pointer.seen = true;
    });
    canvas.addEventListener('pointerdown', function onPointerDown(event) {
      var pos = pointerPosition(event);
      pointer.x = pos.x; pointer.y = pos.y;
      pointer.active = true; pointer.seen = true;
      callbacks.onCanvasTap(pos.x, pos.y);
    });
    window.addEventListener('pointerup', function onPointerUp() { pointer.active = false; });

    document.querySelectorAll('.touch-btn').forEach(function bindTouchButton(button) {
      var name = button.getAttribute('data-hold');
      function press(event) {
        event.preventDefault();
        document.body.classList.add('touch-used');
        touchHeld[name] = true;
        if (name === 'drop') callbacks.onDropPressed();
      }
      function release() { touchHeld[name] = false; }
      button.addEventListener('pointerdown', press);
      button.addEventListener('pointerup', release);
      button.addEventListener('pointerleave', release);
      button.addEventListener('pointercancel', release);
    });
    window.addEventListener('touchstart', function markTouch() {
      document.body.classList.add('touch-used');
    }, { passive: true });

    function isHeld(name) { return !!(held[name] || touchHeld[name]); }

    return {
      /* Fold every device into one control sample for the flight model. */
      sampleControls: function sampleControls() {
        var roll = (isHeld('right') ? 1 : 0) - (isHeld('left') ? 1 : 0);
        var pitch = (isHeld('up') ? 1 : 0) - (isHeld('down') ? 1 : 0);
        if (pointer.active && roll === 0 && pitch === 0) {
          roll = ARC.clamp((pointer.x - 0.5) * 2.8, -1, 1);
          pitch = ARC.clamp((0.5 - pointer.y) * 2.6, -1, 1);
          if (Math.abs(roll) < 0.08) roll = 0;
          if (Math.abs(pitch) < 0.08) pitch = 0;
        }
        return {
          roll: roll, pitch: pitch,
          throttleDelta: (isHeld('throttleUp') ? 1 : 0) - (isHeld('throttleDown') ? 1 : 0),
          boost: isHeld('action'), brake: isHeld('brake')
        };
      },
      pointer: pointer
    };
  };
})();
