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

    if (HB.PlaytestRunner) {
      game.playtest = new HB.PlaytestRunner(game);
      const ptBtn = document.getElementById('btn-landing-playtest');
      if (ptBtn) {
        ptBtn.addEventListener('click', () => {
          game.playtest.openLauncherModal();
        });
      }
      const mobPtBtn = document.getElementById('btn-mobile-playtest');
      if (mobPtBtn) {
        mobPtBtn.addEventListener('click', () => {
          if (game.audio && typeof game.audio.unlock === 'function') {
            game.audio.unlock();
          }
          game.playtest.openLauncherModal();
        });
      }
      document.addEventListener('keydown', (ev) => {
        if (ev.key === 'F9') {
          ev.preventDefault();
          if (game.playtest.active) {
            game.playtest.openQuestionnaireModal(false);
          } else {
            game.playtest.openLauncherModal();
          }
        }
      });
      game.playtest.checkAutoStartFromUrl();
    }

    if (HB.RangeFinder) {
      game.rangeFinder = new HB.RangeFinder(game);
      const rfLandingBtn = document.getElementById('btn-landing-range-finder');
      if (rfLandingBtn) {
        rfLandingBtn.addEventListener('click', () => {
          game.rangeFinder.open();
        });
      }
      const rfTopbarBtn = document.getElementById('btn-toggle-range-finder');
      if (rfTopbarBtn) {
        rfTopbarBtn.addEventListener('click', () => {
          const leftId = game.playerShipClass && HB.Data && HB.Data.SHIPS && HB.Data.SHIPS[game.playerShipClass]
            ? game.playerShipClass
            : undefined;
          game.rangeFinder.open(leftId ? { leftId } : undefined);
        });
      }
      game.rangeFinder.checkAutoOpenFromUrl();
    }

    if (HB.BugCapture) {
      game.bugCapture = new HB.BugCapture(game);
      const pauseBugBtn = document.getElementById('btn-pause-bug-capture');
      if (pauseBugBtn) {
        pauseBugBtn.addEventListener('click', () => {
          game.bugCapture.open();
        });
      }
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootHullbreaker);
  } else {
    bootHullbreaker();
  }
})(window);
