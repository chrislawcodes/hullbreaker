(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * 1980s Hand-Inked OVA Sprite Atlas Loader.
   * Supports both live relative PNGs (`assets/sprites/*.png`) and inlined
   * data-URI sprites (`HB.INLINE_SPRITE_URLS`) in strict-CSP standalone builds.
   * Safely degrades to null in headless Node.js VM simulations.
   */
  const ASSET_VERSION = 'v18';

  const SPRITE_KEYS = [
    'fighter_ally_0', 'fighter_ally_l20', 'fighter_ally_r20', 'fighter_ally_l30',
    'fighter_ally_r30', 'fighter_wing_0', 'fighter_wing_l20', 'fighter_wing_r20',
    'fighter_wing_l30', 'fighter_wing_r30', 'fighter_enemy_0', 'fighter_enemy_l20',
    'fighter_enemy_r20', 'bomber_ally', 'bomber_wing', 'bomber_enemy',
    'bomber_concord', 'bomber_farline', 'bomber_union', 'corvette_ally',
    'corvette_wing', 'corvette_enemy', 'frigate_ally', 'frigate_wing',
    'frigate_enemy', 'cruiser_ally', 'cruiser_wing', 'cruiser_enemy',
    'fighter_concord_0', 'corvette_concord', 'frigate_concord', 'cruiser_concord',
    'fighter_farline_0', 'corvette_farline', 'frigate_farline', 'cruiser_farline',
    'fighter_union_0', 'corvette_union', 'frigate_union', 'cruiser_union',
    'platform_union', 'freighter',
    'asteroid_monolith_1', 'asteroid_monolith_2', 'asteroid_monolith_3', 'asteroid_monolith_4', 'asteroid_monolith_5',
    'asteroid_fractured_1', 'asteroid_fractured_2', 'asteroid_fractured_3', 'asteroid_fractured_4', 'asteroid_fractured_5',
    'asteroid_chunk_1', 'asteroid_chunk_2', 'asteroid_chunk_3', 'asteroid_chunk_4', 'asteroid_chunk_5'
  ];

  const SPRITE_MANIFEST = {};
  for (let i = 0; i < SPRITE_KEYS.length; i++) {
    const key = SPRITE_KEYS[i];
    SPRITE_MANIFEST[key] = `assets/sprites/${key}.png`;
  }

  // World-space draw dimensions aligned tightly to each hull's collision radius & hardpoints
  const HULL_DRAW_SIZE = {
    fighter_mk1: 82,        // radius 22 -> normal full-size hero dogfighter (1.0x anchor)
    bomber_mk1: 124,        // radius 35 -> 1.51x Fighter heavy armored strike bomber
    corvette_mk1: 280,      // radius 92 -> 3.41x Fighter agile escort warship
    frigate_mk1: 768,       // radius 254 -> 9.36x Fighter (2.76x Corvette) imposing line frigate
    cruiser_mk1: 1800,      // radius 590 -> 22.0x Fighter (482x area!) colossal capital battleship
    freighter_mk1: 440,     // radius 146 -> massive bulk convoy freighter
    orbital_bastion_mk1: 1720  // radius 520-680 -> monumental Aravel Union Orbital Defense Fortress
  };

  /**
   * Canonical world-space square draw size for a hull (single source of truth).
   * Hulls without a HULL_DRAW_SIZE entry derive it from radius: Destroyers at 2.3x
   * their def radius, everything else at 2.8x the live body radius.
   * @param {object} def Ship def (needs id / shipClass / radius) or `{ id, shipClass }`.
   * @param {number} [bodyRadius] Live physics body radius, when known.
   */
  function getHullDrawSize(def, bodyRadius) {
    const id = def && def.id;
    if (id && HULL_DRAW_SIZE[id]) return HULL_DRAW_SIZE[id];
    if (def && def.shipClass === 'Destroyer') {
      return Math.round((def.radius || bodyRadius || 320) * 2.3);
    }
    return Math.round((bodyRadius || 60) * 2.8);
  }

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
      if (HB.INLINE_SPRITES_ONLY && !hasInline) continue;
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
    if (fid === 'concord' || fid === 'farline' || fid === 'union') {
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
   * Supports hullId: 'fighter_mk1' | 'corvette_mk1' | 'frigate_mk1' | 'freighter_mk1' | 'orbital_bastion_mk1'
   * and variant: 'ally' | 'wing' | 'enemy' | 'treaty' | 'concord' | 'farline' | 'union'.
   */
  function getPreviewSprite(hullId, variant, targetDevicePx) {
    const drawSize = HULL_DRAW_SIZE[hullId];
    if (!drawSize) return null;
    let v = 'ally';
    if (variant === 'concord' || variant === 'farline' || variant === 'union') {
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
    } else if (hullId === 'orbital_bastion_mk1') {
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
    } else if (defId === 'orbital_bastion_mk1') {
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
        if (absB >= 0.48 && SPRITE_MANIFEST[key30] && getImage(key30)) {
          key = key30;
          bankStage = 30;
        } else if (absB >= 0.16 && SPRITE_MANIFEST[key20] && getImage(key20)) {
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

  const ASTEROID_VARIANT_COUNTS = {
    monolith: 5,
    fractured: 5,
    chunk: 5
  };

  /**
   * Exact alpha-extracted silhouette hulls for all 15 oil-impasto asteroid sprites.
   * Coordinates are centered on the sprite's opaque area centroid and normalized to
   * `asteroid.radius = 1.0`, matching `drawSize = asteroid.radius * drawScale`.
   */
  const ASTEROID_HULLS = {
    asteroid_monolith_1: { drawScale: 2.538, boundingRadius: 1.357, innerRadius: 0.699, vertices: [[-0.592, -1.167], [-0.349, -1.088], [-0.151, -1.083], [0.087, -0.905], [0.265, -0.647], [0.468, -0.597], [0.711, -0.325], [0.731, -0.201], [0.806, -0.072], [0.88, -0.027], [1.043, 0.181], [1.038, 0.463], [1.088, 0.637], [0.969, 0.915], [0.771, 1.083], [0.31, 1.108], [0.017, 0.88], [-0.359, 0.81], [-0.597, 0.483], [-0.622, 0.34], [-0.701, 0.196], [-0.865, 0.082], [-1.024, -0.211], [-0.999, -0.468], [-1.038, -0.652], [-0.939, -0.979]] },
    asteroid_monolith_2: { drawScale: 3.391, boundingRadius: 1.908, innerRadius: 0.228, vertices: [[-0.427, -1.189], [-0.248, -1.182], [-0.083, -0.851], [0.162, -0.666], [0.513, -0.599], [0.626, -0.381], [0.626, -0.116], [0.917, 0.176], [0.977, 0.672], [1.149, 0.825], [1.222, 1.202], [1.162, 1.513], [0.957, 1.56], [0.679, 1.46], [0.467, 1.142], [0.248, 1.07], [0.116, 0.931], [0.129, 0.527], [-0.076, 0.215], [-0.354, 0.169], [-0.573, -0.003], [-0.884, 0.063], [-1.222, -0.242], [-1.195, -0.474], [-1.394, -0.811], [-1.262, -1.037]] },
    asteroid_monolith_3: { drawScale: 2.379, boundingRadius: 1.272, innerRadius: 0.677, vertices: [[-0.513, -1.08], [-0.342, -1.08], [0.053, -0.955], [0.193, -0.834], [0.309, -0.648], [0.676, -0.472], [0.829, -0.286], [0.904, -0.072], [1.006, 0.026], [1.057, 0.156], [1.08, 0.458], [0.908, 0.862], [0.778, 0.978], [0.407, 1.094], [-0.026, 1.011], [-0.29, 0.802], [-0.379, 0.583], [-0.462, 0.495], [-0.802, 0.304], [-0.913, 0.151], [-0.955, -0.044], [-1.076, -0.258], [-1.085, -0.486], [-0.978, -0.797], [-0.881, -0.918]] },
    asteroid_monolith_4: { drawScale: 2.745, boundingRadius: 1.269, innerRadius: 0.66, vertices: [[0.281, -0.925], [0.587, -0.882], [0.78, -0.667], [1.102, -0.539], [1.241, -0.18], [1.134, 0.174], [0.973, 0.265], [0.834, 0.523], [0.625, 0.662], [0.367, 0.63], [0.233, 0.775], [-0.142, 0.952], [-0.432, 0.871], [-0.609, 0.726], [-0.743, 0.743], [-0.973, 0.625], [-1.059, 0.394], [-1.171, 0.308], [-1.263, 0.126], [-1.161, -0.217], [-0.952, -0.335], [-0.812, -0.56], [-0.614, -0.651], [-0.255, -0.609], [-0.131, -0.748]] },
    asteroid_monolith_5: { drawScale: 3.262, boundingRadius: 1.512, innerRadius: 0.303, vertices: [[-0.284, -1.226], [-0.131, -1.093], [-0.067, -0.908], [0.08, -0.819], [0.182, -0.526], [0.143, -0.347], [0.271, -0.137], [0.468, -0.048], [0.685, -0.099], [0.825, -0.277], [1.277, -0.456], [1.5, -0.194], [1.265, 0.233], [0.729, 0.519], [0.634, 0.812], [0.08, 1.169], [-0.111, 1.048], [-0.36, 1.042], [-0.462, 0.8], [-0.679, 0.589], [-0.685, 0.264], [-0.952, 0.035], [-1.003, -0.188], [-1.016, -0.882], [-0.557, -1.163]] },
    asteroid_fractured_1: { drawScale: 3.333, boundingRadius: 1.541, innerRadius: 0.667, vertices: [[-0.299, -0.907], [-0.056, -0.864], [0.195, -0.638], [0.551, -0.56], [0.647, -0.404], [0.82, -0.325], [1.133, -0.265], [1.254, -0.03], [1.445, 0.074], [1.506, 0.325], [1.384, 0.43], [1.15, 0.447], [1.063, 0.586], [0.812, 0.638], [0.542, 0.551], [0.352, 0.699], [-0.178, 0.881], [-0.438, 0.786], [-0.69, 0.577], [-0.846, 0.577], [-1.02, 0.421], [-1.185, 0.074], [-1.185, -0.308], [-0.916, -0.742], [-0.716, -0.846], [-0.49, -0.829]] },
    asteroid_fractured_2: { drawScale: 2.689, boundingRadius: 1.236, innerRadius: 0.491, vertices: [[0.004, -1.229], [0.13, -1.096], [0.102, -0.914], [0.186, -0.494], [0.41, -0.291], [0.55, -0.249], [1.138, -0.361], [1.208, -0.263], [1.236, 0.004], [1.019, 0.41], [0.998, 0.571], [0.816, 0.76], [0.543, 0.823], [0.403, 0.963], [0.151, 1.054], [-0.669, 0.676], [-0.83, 0.494], [-0.823, 0.333], [-1.005, 0.067], [-1.061, -0.165], [-0.865, -0.578], [-0.865, -0.746], [-0.711, -0.928], [-0.515, -0.991], [-0.298, -1.166]] },
    asteroid_fractured_3: { drawScale: 2.536, boundingRadius: 1.611, innerRadius: 0.769, vertices: [[0.789, -1.093], [0.987, -0.862], [0.994, -0.624], [1.1, -0.4], [0.987, -0.069], [0.849, 0.05], [0.763, 0.261], [0.756, 0.452], [0.571, 0.644], [0.248, 0.822], [0.017, 0.769], [-0.551, 1.06], [-0.75, 1.034], [-1.126, 1.152], [-1.166, 1.1], [-1.047, 0.75], [-1.067, 0.578], [-0.954, 0.32], [-0.802, 0.175], [-0.822, -0.287], [-0.598, -0.532], [-0.512, -0.723], [-0.241, -0.855], [-0.069, -0.822], [0.129, -0.895], [0.267, -1.014]] },
    asteroid_fractured_4: { drawScale: 2.648, boundingRadius: 1.333, innerRadius: 0.435, vertices: [[-0.631, -1.093], [-0.245, -1.059], [-0.086, -0.9], [0.079, -0.838], [0.19, -0.548], [0.293, -0.452], [0.293, -0.321], [0.376, -0.39], [0.665, -0.362], [0.921, -0.252], [1.196, 0.203], [1.217, 0.541], [0.872, 0.983], [0.672, 0.983], [0.369, 1.1], [-0.1, 0.831], [-0.245, 0.521], [-0.231, 0.403], [-0.314, 0.459], [-0.445, 0.397], [-0.631, 0.424], [-0.907, 0.259], [-0.962, 0.052], [-1.148, -0.148], [-1.19, -0.596], [-0.845, -1.031]] },
    asteroid_fractured_5: { drawScale: 2.42, boundingRadius: 1.271, innerRadius: 0.675, vertices: [[0.274, -1.112], [0.69, -0.923], [0.816, -0.602], [0.961, -0.47], [1.024, -0.236], [0.942, 0.035], [0.722, 0.369], [0.98, 0.81], [0.816, 0.829], [0.381, 0.69], [0.117, 0.892], [0.016, 0.873], [-0.488, 1.049], [-0.898, 0.715], [-1.112, 0.098], [-0.911, -0.28], [-0.753, -0.262], [-0.57, -0.362], [-0.501, -0.476], [-0.564, -0.772], [-0.482, -0.867]] },
    asteroid_chunk_1: { drawScale: 2.476, boundingRadius: 1.217, innerRadius: 0.787, vertices: [[0.556, -1.078], [0.663, -1.02], [0.895, -0.624], [0.875, -0.276], [1.03, 0.073], [1.03, 0.131], [0.885, 0.392], [0.827, 0.604], [0.614, 0.692], [0.382, 0.904], [0.285, 0.953], [-0.092, 0.846], [-0.537, 0.943], [-0.721, 0.846], [-0.779, 0.846], [-0.866, 0.566], [-1.059, 0.382], [-1.136, 0.189], [-0.875, -0.237], [-0.817, -0.556], [-0.692, -0.682], [-0.382, -0.779], [-0.169, -0.769], [0.044, -0.895], [0.15, -0.991]] },
    asteroid_chunk_2: { drawScale: 3.208, boundingRadius: 1.472, innerRadius: 0.587, vertices: [[-0.921, -0.783], [-0.633, -0.771], [-0.382, -0.695], [-0.132, -0.708], [0.069, -0.583], [0.721, -0.545], [0.909, -0.432], [1.297, -0.37], [1.472, -0.006], [1.297, 0.445], [1.109, 0.52], [0.971, 0.508], [0.645, 0.633], [0.357, 0.545], [-0.044, 0.62], [-0.169, 0.733], [-0.432, 0.733], [-0.783, 0.796], [-0.934, 0.645], [-0.971, 0.495], [-1.122, 0.37], [-1.172, 0.219], [-1.147, 0.069], [-1.259, -0.269], [-1.234, -0.407]] },
    asteroid_chunk_3: { drawScale: 2.589, boundingRadius: 1.31, innerRadius: 0.569, vertices: [[0.177, -1.118], [0.743, -1.067], [0.895, -0.875], [0.925, -0.622], [1.047, -0.43], [0.986, -0.066], [0.733, 0.298], [0.683, 0.551], [0.44, 0.774], [0.076, 0.824], [-0.046, 0.966], [-0.359, 1.107], [-0.592, 1.037], [-0.723, 0.915], [-0.966, 0.885], [-1.188, 0.49], [-1.026, 0.025], [-0.784, -0.005], [-0.551, -0.157], [-0.41, -0.49], [-0.47, -0.733], [-0.308, -0.925], [-0.096, -0.956]] },
    asteroid_chunk_4: { drawScale: 2.738, boundingRadius: 1.574, innerRadius: 0.677, vertices: [[0.947, -1.257], [1.032, -1.171], [1.032, -0.818], [1.096, -0.615], [0.84, -0.155], [0.85, 0.048], [0.604, 0.305], [0.54, 0.54], [0.326, 0.765], [-0.048, 0.85], [-0.219, 1.043], [-0.369, 1.107], [-0.604, 1.107], [-0.775, 1.214], [-1, 1.214], [-1.086, 0.84], [-1, 0.604], [-1.021, 0.241], [-0.743, -0.048], [-0.668, -0.369], [-0.38, -0.679], [-0.048, -0.754], [0.187, -1.011], [0.369, -1.118], [0.572, -1.118]] },
    asteroid_chunk_5: { drawScale: 2.403, boundingRadius: 1.105, innerRadius: 0.885, vertices: [[0.108, -1.084], [0.455, -0.981], [0.596, -0.681], [0.765, -0.587], [0.859, -0.324], [1.094, -0.136], [1.103, -0.061], [1.009, 0.268], [0.859, 0.418], [0.756, 0.671], [0.559, 0.812], [0.352, 0.812], [0.033, 1], [-0.268, 1.047], [-0.483, 0.915], [-0.596, 0.896], [-0.737, 0.746], [-0.765, 0.568], [-0.972, 0.277], [-1.028, -0.014], [-0.981, -0.183], [-0.878, -0.286], [-0.812, -0.53], [-0.671, -0.756]] }
  };

  /**
   * Synchronously resolves deterministic variant, flip, drawScale, and exact polygon hull
   * for an Asteroid in both browser and headless Node.js simulations.
   */
  function getAsteroidVariantInfo(asteroid) {
    if (!asteroid) return null;
    const tier = asteroid.indestructible
      ? 'monolith'
      : asteroid.tier === 'chunk'
        ? 'chunk'
        : 'fractured';
    const count = ASTEROID_VARIANT_COUNTS[tier] || 5;
    const seed = Math.abs(Math.floor(asteroid.seed || 1));
    const variant =
      asteroid.variant >= 1 && asteroid.variant <= count
        ? Math.floor(asteroid.variant)
        : (seed % count) + 1;
    const flipX =
      asteroid.flipX === -1 || asteroid.flipX === 1
        ? asteroid.flipX
        : ((seed >> 3) & 1) === 1
          ? -1
          : 1;
    const key = `asteroid_${tier}_${variant}`;
    const hull = ASTEROID_HULLS[key] || null;
    return {
      tier,
      variant,
      key,
      flipX,
      drawScale: hull ? hull.drawScale : 2.4,
      boundingRadius: hull ? hull.boundingRadius : 1.15,
      innerRadius: hull ? hull.innerRadius : 0.85,
      vertices: hull ? hull.vertices : null
    };
  }

  /**
   * Returns { img, key, flipX, drawScale, boundingRadius } for the given Asteroid tier & deterministic seed,
   * using the mipmap pyramid for crisp rendering at any zoom level.
   */
  function getAsteroidSprite(asteroid, targetDevicePx) {
    const info = getAsteroidVariantInfo(asteroid);
    if (!info) return null;
    const img = targetDevicePx ? getMipImage(info.key, targetDevicePx) : getImage(info.key);
    if (!img) return null;
    return {
      img,
      key: info.key,
      flipX: info.flipX,
      drawScale: info.drawScale,
      boundingRadius: info.boundingRadius
    };
  }

  // Eagerly begin loading in browser environments
  init();

  HB.Sprites = {
    ASSET_VERSION,
    MANIFEST: SPRITE_MANIFEST,
    HULL_DRAW_SIZE,
    getHullDrawSize,
    ASTEROID_VARIANT_COUNTS,
    ASTEROID_HULLS,
    init,
    onReady,
    getImage,
    getMipImage,
    getSpriteByKey,
    getPreviewSprite,
    getShipSprite,
    getAsteroidVariantInfo,
    getAsteroidSprite
  };
})(window);
