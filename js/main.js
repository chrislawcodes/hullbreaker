(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  document.addEventListener('DOMContentLoaded', () => {
    const canvas = document.getElementById('game-canvas');
    if (!canvas) {
      throw new Error('Hullbreaker: #game-canvas element not found.');
    }

    const game = new HB.Game(canvas);
    HB.instance = game;
    game.start();
  });
})(window);
