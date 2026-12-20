/* Keep desk controls stable while allowing live flight instruments to refresh.
   A full panel rebuild must never steal a pointer gesture or reset menu scroll. */
(function (root) {
  'use strict';
  const D = root.LData;
  const paint = root.LHUD.prototype.render;
  let pointerHeld = false;
  let lastPointer = { x: -1, y: -1 };
  let lastKeyboard = 0;

  document.addEventListener('pointerdown', () => {
    pointerHeld = true;
  }, true);

  document.addEventListener('pointerup', () => {
    pointerHeld = false;
  }, true);

  document.addEventListener('pointercancel', () => {
    pointerHeld = false;
  }, true);

  document.addEventListener('pointermove', event => {
    lastPointer = { x: event.clientX, y: event.clientY };
  }, { passive: true });

  document.addEventListener('keydown', () => {
    lastKeyboard = performance.now();
  }, true);

  function controlUnderPointer() {
    if (lastPointer.x < 0) return false;
    const element = document.elementFromPoint(lastPointer.x, lastPointer.y);
    return !!element?.closest('button, select');
  }

  function controlHasFocus() {
    const element = document.activeElement;
    return element && element.matches('button, select') && performance.now() - lastKeyboard < 1000;
  }

  function sizeFlightDeck() {
    const style = document.documentElement.style;
    style.setProperty('--flight-scale-x', innerWidth / 1280);
    style.setProperty('--flight-scale-y', innerHeight / 800);
  }
  window.addEventListener('resize', sizeFlightDeck);
  sizeFlightDeck();

  function closureLabel(game) {
    const target = D.fields[game.destination];
    const seconds = Math.max(0, Math.floor(target.closes - game.elapsed));
    const clock = String(Math.floor(seconds / 60)).padStart(2, '0')
      + ':' + String(seconds % 60).padStart(2, '0');
    return game.freeFlight ? 'PRACTICE / FIELDS REMAIN OPEN' : target.name.toUpperCase()
      + (seconds > 0 ? ' CLOSES IN ' + clock : ' CLOSED / DIVERT NOW');
  }

  root.LHUD.prototype.render = function (force = false) {
    if (!force) {
      // Desk screens change only through explicit actions, not the flight clock.
      if (this.game.mode !== 'flight') return;
      // Shot states are frozen. Their single initial paint is authoritative.
      if (this.game.shot) return;
      // Leave a hovered or focused control in place long enough to activate it.
      if (pointerHeld || controlUnderPointer() || controlHasFocus()) return;
    }
    paint.call(this, force);
    const note = this.root.querySelector('.route-note');
    if (note && !note.querySelector('.closure-label')) {
      const line = document.createElement('div');
      line.className = 'closure-label';
      line.textContent = closureLabel(this.game);
      note.append(line);
    }
    if (this.game.freeFlight) {
      const fields = this.root.querySelector('.clock small');
      if (fields) fields.textContent = `PRACTICE / ${D.fields.length} FIELDS OPEN`;
    }
  };

  window.addEventListener('blur', () => {
    pointerHeld = false;
    lastPointer = { x: -1, y: -1 };
  });
})(window);
