(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * 1980s Hand-Inked OVA Sprite Atlas Loader.
   * Supports both live relative PNGs (`assets/sprites/*.png`) and inlined
   * data-URI sprites (`HB.INLINE_SPRITE_URLS`) in strict-CSP standalone builds.
   * Safely degrades to null in headless Node.js VM simulations.
   */
  const ASSET_VERSION = 'v13';

  const SPRITE_MANIFEST = {
    fighter_ally_0: 'assets/sprites/fighter_ally_0.png',
    fighter_ally_l20: 'assets/sprites/fighter_ally_l20.png',
    fighter_ally_r20: 'assets/sprites/fighter_ally_r20.png',
    fighter_ally_l30: 'assets/sprites/fighter_ally_l30.png',
    fighter_ally_r30: 'assets/sprites/fighter_ally_r30.png',
    fighter_wing_0: 'assets/sprites/fighter_wing_0.png',
    fighter_wing_l20: 'assets/sprites/fighter_wing_l20.png',
    fighter_wing_r20: 'assets/sprites/fighter_wing_r20.png',
    fighter_wing_l30: 'assets/sprites/fighter_wing_l30.png',
    fighter_wing_r30: 'assets/sprites/fighter_wing_r30.png',
    fighter_enemy_0: 'assets/sprites/fighter_enemy_0.png',
    fighter_enemy_l20: 'assets/sprites/fighter_enemy_l20.png',
    fighter_enemy_r20: 'assets/sprites/fighter_enemy_r20.png',
    bomber_ally: 'assets/sprites/bomber_ally.png',
    bomber_wing: 'assets/sprites/bomber_wing.png',
    bomber_enemy: 'assets/sprites/bomber_enemy.png',
    bomber_concord: 'assets/sprites/bomber_concord.png',
    bomber_freehold: 'assets/sprites/bomber_freehold.png',
    bomber_union: 'assets/sprites/bomber_union.png',
    corvette_ally: 'assets/sprites/corvette_ally.png',
    corvette_wing: 'assets/sprites/corvette_wing.png',
    corvette_enemy: 'assets/sprites/corvette_enemy.png',
    frigate_ally: 'assets/sprites/frigate_ally.png',
    frigate_wing: 'assets/sprites/frigate_wing.png',
    frigate_enemy: 'assets/sprites/frigate_enemy.png',
    cruiser_ally: 'assets/sprites/cruiser_ally.png',
    cruiser_wing: 'assets/sprites/cruiser_wing.png',
    cruiser_enemy: 'assets/sprites/cruiser_enemy.png',
    fighter_concord_0: 'assets/sprites/fighter_concord_0.png',
    corvette_concord: 'assets/sprites/corvette_concord.png',
    frigate_concord: 'assets/sprites/frigate_concord.png',
    cruiser_concord: 'assets/sprites/cruiser_concord.png',
    fighter_freehold_0: 'assets/sprites/fighter_freehold_0.png',
    corvette_freehold: 'assets/sprites/corvette_freehold.png',
    frigate_freehold: 'assets/sprites/frigate_freehold.png',
    cruiser_freehold: 'assets/sprites/cruiser_freehold.png',
    fighter_union_0: 'assets/sprites/fighter_union_0.png',
    corvette_union: 'assets/sprites/corvette_union.png',
    frigate_union: 'assets/sprites/frigate_union.png',
    cruiser_union: 'assets/sprites/cruiser_union.png',
    platform_union: 'assets/sprites/platform_union.png',
    freighter: 'assets/sprites/freighter.png',
    asteroid_monolith_1: 'assets/sprites/asteroid_monolith_1.png',
    asteroid_monolith_2: 'assets/sprites/asteroid_monolith_2.png',
    asteroid_fractured_1: 'assets/sprites/asteroid_fractured_1.png',
    asteroid_fractured_2: 'assets/sprites/asteroid_fractured_2.png',
    asteroid_chunk_1: 'assets/sprites/asteroid_chunk_1.png',
    asteroid_chunk_2: 'assets/sprites/asteroid_chunk_2.png'
  };

  // World-space draw dimensions aligned tightly to each hull's collision radius & hardpoints
  const HULL_DRAW_SIZE = {
    fighter_mk1: 68,       // radius 22 -> ~3.1x radius covers full swept wingspan
    bomber_mk1: 104,       // radius 32 -> 1.5x Fighter heavy strike bomber wingspan & strike bay
    corvette_mk1: 164,     // radius 56 -> ~2.93x radius covers twin prow & sponsons
    frigate_mk1: 312,      // radius 108 -> ~2.89x radius covers broadside decks & capital thrusters
    cruiser_mk1: 432,      // radius 154 -> ~2.81x radius covers monumental broadside barbettes & stern bells
    freighter_mk1: 108,    // radius 36 -> ~3.0x radius covers 4 cargo pods & tug prow
    orbital_base_mk1: 316  // radius 142 -> octagonal Aravel Union Orbital Defense Platform
  };

  const images = {};
  const mipPyramids = {};
  const readyListeners = [];
  let initialized = false;
  let notifyScheduled = false;

  /**
   * Applies a light, alpha-safe 3x3 unsharp kernel to a downscaled mip canvas so
   * hand-inked 1984 OVA outlines stay razor crisp instead of turning hazy.
   */
  function sharpenMipCanvas(canvas, ctx, strength) {
    if (!ctx || typeof ctx.getImageData !== 'function' || typeof ctx.putImageData !== 'function') {
      return;
    }
    const w = canvas.width;
    const h = canvas.height;
    if (w < 8 || h < 8) return;
    let imgData;
    try {
      imgData = ctx.getImageData(0, 0, w, h);
    } catch (_) {
      // Cross-origin or tainted canvas safeguard
      return;
    }
    const src = imgData.data;
    if (!src || src.length !== w * h * 4) return;
    const out = new Uint8ClampedArray(src);
    const s = strength || 0.28;

    for (let y = 1; y < h - 1; y++) {
      const row = y * w;
      for (let x = 1; x < w - 1; x++) {
        const idx = (row + x) * 4;
        const a = src[idx + 3];
        // Preserve crisp dark ink outlines while avoiding transparent outer halo
        if (a < 150) continue;
        const aL = src[idx - 1];
        const aR = src[idx + 7];
        const aU = src[idx - w * 4 + 3];
        const aD = src[idx + w * 4 + 3];
        if (aL < 100 || aR < 100 || aU < 100 || aD < 100) continue;

        for (let c = 0; c < 3; c++) {
          const center = src[idx + c];
          const avg =
            (src[idx - 4 + c] +
              src[idx + 4 + c] +
              src[idx - w * 4 + c] +
              src[idx + w * 4 + c]) *
            0.25;
          const v = center + (center - avg) * s;
          out[idx + c] = v < 0 ? 0 : v > 255 ? 255 : v;
        }
      }
    }
    imgData.data.set(out);
    ctx.putImageData(imgData, 0, 0);
  }

  /**
   * Builds a progressive 50% step-down mipmap pyramid for a loaded sprite so
   * HTML5 2D Canvas never crushes 4x-6x in a single blurry drawImage pass.
   */
  function buildMipPyramid(key, img) {
    if (!img || !img.naturalWidth || !img.naturalHeight) return;
    if (typeof global.document === 'undefined' || typeof global.document.createElement !== 'function') {
      return;
    }
    const levels = [{ source: img, size: Math.max(img.naturalWidth, img.naturalHeight) }];
    let prevSource = img;
    let curW = img.naturalWidth;
    let curH = img.naturalHeight;

    while (curW >= 96 && curH >= 96) {
      const nextW = Math.max(48, Math.round(curW * 0.5));
      const nextH = Math.max(48, Math.round(curH * 0.5));
      const c = global.document.createElement('canvas');
      c.width = nextW;
      c.height = nextH;
      const cctx = c.getContext && c.getContext('2d');
      if (!cctx || typeof cctx.drawImage !== 'function') break;
      cctx.imageSmoothingEnabled = true;
      cctx.imageSmoothingQuality = 'high';
      cctx.clearRect(0, 0, nextW, nextH);
      cctx.drawImage(prevSource, 0, 0, nextW, nextH);
      // Preserve crisp black anime ink lines at smaller mip levels
      sharpenMipCanvas(c, cctx, nextW <= 120 ? 0.34 : 0.24);
      levels.push({ source: c, size: Math.max(nextW, nextH) });
      prevSource = c;
      curW = nextW;
      curH = nextH;
    }
    mipPyramids[key] = levels;
  }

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
      const hasInline = Boolean(inlineMap && inlineMap[k]);
      const src = hasInline ? inlineMap[k] : `${SPRITE_MANIFEST[k]}?v=${ASSET_VERSION}`;
      const im = new global.Image();
      im.decoding = 'async';
      im.onload = () => {
        buildMipPyramid(k, im);
        notifyListeners();
      };
      im.src = src;
      images[k] = im;
      if (im.complete && im.naturalWidth > 0) {
        buildMipPyramid(k, im);
      }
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

  /**
   * Selects the sharpest mipmap level for the requested on-screen device pixel size
   * so drawImage always samples near 1.0x-1.75x instead of crushing 4x-6x in one pass.
   */
  function getMipImage(key, targetDevicePx) {
    const base = getImage(key);
    if (!base) return null;
    if (!targetDevicePx || targetDevicePx <= 0) return base;
    let levels = mipPyramids[key];
    if (!levels) {
      buildMipPyramid(key, base);
      levels = mipPyramids[key];
    }
    if (!levels || levels.length <= 1) return base;

    // Pick the smallest mip whose resolution is still >= targetDevicePx * 1.85
    // (keeps rotated/scaled warship ink lines razor sharp without dropping to a soft mip)
    const desired = targetDevicePx * 1.85;
    let best = levels[0].source;
    for (let i = 1; i < levels.length; i++) {
      if (levels[i].size >= desired) {
        best = levels[i].source;
      } else {
        break;
      }
    }
    return best;
  }

  function getSpriteByKey(key, targetDevicePx) {
    return targetDevicePx ? getMipImage(key, targetDevicePx) : getImage(key);
  }

  function resolveTeamVariant(ship) {
    if (!ship) return 'ally';
    const fid = ship.factionId || (ship.def && ship.def.factionId) || null;
    if (fid === 'concord' || fid === 'freehold' || fid === 'union') {
      return fid;
    }
    if (fid === 'treaty') {
      return ship.team === 'player' && !ship.isPlayer ? 'wing' : 'ally';
    }
    if (ship.team === 'union') return 'union';
    if (ship.team === 'enemy') return 'concord';
    if (ship.isPlayer) return 'ally';
    return 'wing';
  }

  /**
   * Returns { img, drawSize, key } for UI preview & blueprint canvases.
   * Supports hullId: 'fighter_mk1' | 'corvette_mk1' | 'frigate_mk1' | 'freighter_mk1' | 'orbital_base_mk1'
   * and variant: 'ally' | 'wing' | 'enemy' | 'treaty' | 'concord' | 'freehold' | 'union'.
   */
  function getPreviewSprite(hullId, variant, targetDevicePx) {
    const drawSize = HULL_DRAW_SIZE[hullId];
    if (!drawSize) return null;
    let v = 'ally';
    if (variant === 'concord' || variant === 'freehold' || variant === 'union') {
      v = variant;
    } else if (variant === 'treaty') {
      v = 'ally';
    } else if (variant === 'enemy') {
      v = 'concord';
    } else if (variant === 'wing') {
      v = 'wing';
    }
    let key = null;
    if (hullId === 'freighter_mk1') {
      key = 'freighter';
    } else if (hullId === 'orbital_base_mk1') {
      key = v === 'union' ? 'platform_union' : null;
    } else if (hullId === 'fighter_mk1') {
      key = `fighter_${v}_0`;
    } else if (hullId === 'bomber_mk1') {
      key = `bomber_${v}`;
    } else if (hullId === 'corvette_mk1') {
      key = `corvette_${v}`;
    } else if (hullId === 'frigate_mk1') {
      key = `frigate_${v}`;
    } else if (hullId === 'cruiser_mk1') {
      key = `cruiser_${v}`;
    }
    if (!key) return null;
    const img = targetDevicePx ? getMipImage(key, targetDevicePx) : getImage(key);
    if (!img) return null;
    return { img, drawSize, key };
  }

  /**
   * Returns { img, size, key, bankStage } for the given ship & normalized bank (-1..+1),
   * or null if the ship uses procedural OVA rendering (e.g. non-Union Orbital Bases) or sprite isn't ready.
   * Pass targetDevicePx = size * camera.zoom * renderer.dpr for crisp mipmapped rendering.
   */
  function getShipSprite(ship, bankNorm, targetDevicePx) {
    if (!ship || !ship.def) return null;
    const defId = ship.def.id;
    const size = HULL_DRAW_SIZE[defId];
    if (!size) return null;

    let key = null;
    let bankStage = 0; // 0 | 20 | 30 degrees baked into sprite art
    if (defId === 'freighter_mk1') {
      key = 'freighter';
    } else if (defId === 'orbital_base_mk1') {
      const fid = ship.factionId || (ship.team === 'union' ? 'union' : null);
      if (fid === 'union') {
        key = 'platform_union';
      } else {
        return null;
      }
    } else {
      const variant = resolveTeamVariant(ship);
      if (defId === 'fighter_mk1') {
        const b = bankNorm || 0;
        const absB = Math.abs(b);
        const dir = b < 0 ? 'l' : 'r';
        const key30 = `fighter_${variant}_${dir}30`;
        const key20 = `fighter_${variant}_${dir}20`;
        const key0 = `fighter_${variant}_0`;
        if (absB >= 0.56 && SPRITE_MANIFEST[key30] && getImage(key30)) {
          key = key30;
          bankStage = 30;
        } else if (absB >= 0.2 && SPRITE_MANIFEST[key20] && getImage(key20)) {
          key = key20;
          bankStage = 20;
        } else {
          key = key0;
          bankStage = 0;
        }
      } else if (defId === 'bomber_mk1') {
        key = `bomber_${variant}`;
      } else if (defId === 'corvette_mk1') {
        key = `corvette_${variant}`;
      } else if (defId === 'frigate_mk1') {
        key = `frigate_${variant}`;
      } else if (defId === 'cruiser_mk1') {
        key = `cruiser_${variant}`;
      }
    }
    if (!key) return null;
    const img = targetDevicePx ? getMipImage(key, targetDevicePx) : getImage(key);
    if (!img) return null;
    return { img, size, key, bankStage };
  }

  /**
   * Returns { img, key, flipX, drawScale } for the given Asteroid tier & deterministic seed,
   * using the mipmap pyramid for crisp rendering at any zoom level.
   */
  function getAsteroidSprite(asteroid, targetDevicePx) {
    if (!asteroid) return null;
    const tier = asteroid.indestructible
      ? 'monolith'
      : asteroid.tier === 'chunk'
        ? 'chunk'
        : 'fractured';
    const seed = Math.abs(Math.floor(asteroid.seed || 1));
    const variant = (seed % 2) + 1;
    const flipX = ((seed >> 2) & 1) === 1 ? -1 : 1;
    const key = `asteroid_${tier}_${variant}`;
    const img = targetDevicePx ? getMipImage(key, targetDevicePx) : getImage(key);
    if (!img) return null;
    const drawScale = tier === 'monolith' && variant === 2 ? 2.34 : tier === 'chunk' ? 2.24 : 2.16;
    return { img, key, flipX, drawScale };
  }

  // Eagerly begin loading in browser environments
  init();

  HB.Sprites = {
    ASSET_VERSION,
    MANIFEST: SPRITE_MANIFEST,
    HULL_DRAW_SIZE,
    init,
    onReady,
    getImage,
    getMipImage,
    getSpriteByKey,
    getPreviewSprite,
    getShipSprite,
    getAsteroidSprite
  };
})(window);
