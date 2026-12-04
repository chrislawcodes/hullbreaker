(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  function bootHullbreaker() {
    if (HB.instance) return;
    const canvas = document.getElementById('game-canvas');
    if (!canvas) {
      throw new Error('Hullbreaker: #game-canvas element not found.');
    }

    const game = new HB.Game(canvas);
    HB.instance = game;
    if (game.hud && typeof game.hud.redrawAllBlueprints === 'function') {
      game.hud.redrawAllBlueprints();
    }
    game.start();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootHullbreaker);
  } else {
    bootHullbreaker();
  }
})(window);
