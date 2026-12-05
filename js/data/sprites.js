(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * 1980s Hand-Inked OVA Sprite Atlas Loader.
   * Supports both live relative PNGs (`assets/sprites/*.png`) and inlined
   * data-URI sprites (`HB.INLINE_SPRITE_URLS`) in strict-CSP standalone builds.
   * Safely degrades to null in headless Node.js VM simulations.
   */
  const SPRITE_MANIFEST = {
    fighter_ally_0: 'assets/sprites/fighter_ally_0.png',
    fighter_ally_l20: 'assets/sprites/fighter_ally_l20.png',
    fighter_ally_r20: 'assets/sprites/fighter_ally_r20.png',
    fighter_wing_0: 'assets/sprites/fighter_wing_0.png',
    fighter_wing_l20: 'assets/sprites/fighter_wing_l20.png',
    fighter_wing_r20: 'assets/sprites/fighter_wing_r20.png',
    fighter_enemy_0: 'assets/sprites/fighter_enemy_0.png',
    fighter_enemy_l20: 'assets/sprites/fighter_enemy_l20.png',
    fighter_enemy_r20: 'assets/sprites/fighter_enemy_r20.png',
    corvette_ally: 'assets/sprites/corvette_ally.png',
    corvette_wing: 'assets/sprites/corvette_wing.png',
    corvette_enemy: 'assets/sprites/corvette_enemy.png',
    frigate_ally: 'assets/sprites/frigate_ally.png',
    frigate_wing: 'assets/sprites/frigate_wing.png',
    frigate_enemy: 'assets/sprites/frigate_enemy.png',
    freighter: 'assets/sprites/freighter.png'
  };

  // World-space draw dimensions aligned tightly to each hull's collision radius & hardpoints
  const HULL_DRAW_SIZE = {
    fighter_mk1: 68,    // radius 22 -> ~3.1x radius covers full swept wingspan
    corvette_mk1: 164,  // radius 56 -> ~2.93x radius covers twin prow & sponsons
    frigate_mk1: 312,   // radius 108 -> ~2.89x radius covers broadside decks & capital thrusters
    freighter_mk1: 108  // radius 36 -> ~3.0x radius covers 4 cargo pods & tug prow
  };

  const images = {};
  const readyListeners = [];
  let initialized = false;
  let notifyScheduled = false;

  function notifyListeners() {
    if (notifyScheduled || readyListeners.length === 0) return;
    notifyScheduled = true;
    const flush = () => {
      notifyScheduled = false;
      for (let i = 0; i < readyListeners.length; i++) {
        try {
          readyListeners[i]();
        } catch (_) {
          // Keep remaining UI listeners resilient
        }
      }
    };
    if (typeof Promise === 'function') {
      Promise.resolve().then(flush);
    } else {
      setTimeout(flush, 0);
    }
  }

  function areAllLoaded() {
    if (typeof global.Image !== 'function') return false;
    const keys = Object.keys(SPRITE_MANIFEST);
    let anyLoaded = false;
    for (let i = 0; i < keys.length; i++) {
      const im = images[keys[i]];
      if (!im || !im.complete) return false;
      if (im.naturalWidth > 0) anyLoaded = true;
    }
    return anyLoaded;
  }

  function init() {
    if (initialized) return;
    initialized = true;
    if (typeof global.Image !== 'function') return;
    const inlineMap = HB.INLINE_SPRITE_URLS || null;
    const keys = Object.keys(SPRITE_MANIFEST);
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      const src = inlineMap && inlineMap[k] ? inlineMap[k] : SPRITE_MANIFEST[k];
      const im = new global.Image();
      im.decoding = 'async';
      im.onload = () => {
        notifyListeners();
      };
      im.src = src;
      images[k] = im;
    }
  }

  function onReady(callback) {
    if (typeof callback !== 'function') return;
    if (!initialized) init();
    if (readyListeners.indexOf(callback) === -1) {
      readyListeners.push(callback);
    }
    if (areAllLoaded()) {
      const invoke = () => {
        try {
          callback();
        } catch (_) {
          // Ignore callback error
        }
      };
      if (typeof Promise === 'function') {
        Promise.resolve().then(invoke);
      } else {
        setTimeout(invoke, 0);
      }
    }
  }

  function getImage(key) {
    if (!initialized) init();
    const im = images[key];
    if (!im || !im.complete || !im.naturalWidth) return null;
    return im;
  }

  function getSpriteByKey(key) {
    return getImage(key);
  }

  function resolveTeamVariant(ship) {
    if (!ship) return 'ally';
    if (ship.team === 'enemy') return 'enemy';
    if (ship.isPlayer) return 'ally';
    return 'wing';
  }

  /**
   * Returns { img, drawSize, key } for UI preview & blueprint canvases.
   * Supports hullId: 'fighter_mk1' | 'corvette_mk1' | 'frigate_mk1' | 'freighter_mk1'
   * and variant: 'ally' | 'wing' | 'enemy'.
   */
  function getPreviewSprite(hullId, variant) {
    const drawSize = HULL_DRAW_SIZE[hullId];
    if (!drawSize) return null;
    const v = variant === 'enemy' ? 'enemy' : variant === 'wing' ? 'wing' : 'ally';
    let key = null;
    if (hullId === 'freighter_mk1') {
      key = 'freighter';
    } else if (hullId === 'fighter_mk1') {
      key = `fighter_${v}_0`;
    } else if (hullId === 'corvette_mk1') {
      key = `corvette_${v}`;
    } else if (hullId === 'frigate_mk1') {
      key = `frigate_${v}`;
    }
    if (!key) return null;
    const img = getImage(key);
    if (!img) return null;
    return { img, drawSize, key };
  }

  /**
   * Returns { img, size, key } for the given ship & normalized bank (-1..+1),
   * or null if the ship uses procedural OVA rendering (e.g. Orbital Bases) or sprite isn't ready.
   */
  function getShipSprite(ship, bankNorm) {
    if (!ship || !ship.def) return null;
    const defId = ship.def.id;
    const size = HULL_DRAW_SIZE[defId];
    if (!size) return null;

    let key = null;
    if (defId === 'freighter_mk1') {
      key = 'freighter';
    } else {
      const variant = resolveTeamVariant(ship);
      if (defId === 'fighter_mk1') {
        const b = bankNorm || 0;
        const suffix = b < -0.32 ? 'l20' : b > 0.32 ? 'r20' : '0';
        key = `fighter_${variant}_${suffix}`;
      } else if (defId === 'corvette_mk1') {
        key = `corvette_${variant}`;
      } else if (defId === 'frigate_mk1') {
        key = `frigate_${variant}`;
      }
    }
    if (!key) return null;
    const img = getImage(key);
    if (!img) return null;
    return { img, size, key };
  }

  // Eagerly begin loading in browser environments
  init();

  HB.Sprites = {
    MANIFEST: SPRITE_MANIFEST,
    HULL_DRAW_SIZE,
    init,
    onReady,
    getImage,
    getSpriteByKey,
    getPreviewSprite,
    getShipSprite
  };
})(window);
