(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

  /**
   * 1980s Hand-Inked OVA Sprite Atlas Loader.
   * Supports both live relative PNGs (`assets/sprites/*.png`) and inlined
   * data-URI sprites (`HB.INLINE_SPRITE_URLS`) in strict-CSP standalone builds.
   * Safely degrades to null in headless Node.js VM simulations.
   */
  const ASSET_VERSION = 'v15';

  const SPRITE_KEYS = [
    'fighter_ally_0', 'fighter_ally_l20', 'fighter_ally_r20', 'fighter_ally_l30',
    'fighter_ally_r30', 'fighter_wing_0', 'fighter_wing_l20', 'fighter_wing_r20',
    'fighter_wing_l30', 'fighter_wing_r30', 'fighter_enemy_0', 'fighter_enemy_l20',
    'fighter_enemy_r20', 'bomber_ally', 'bomber_wing', 'bomber_enemy',
    'bomber_concord', 'bomber_freehold', 'bomber_union', 'corvette_ally',
    'corvette_wing', 'corvette_enemy', 'frigate_ally', 'frigate_wing',
    'frigate_enemy', 'cruiser_ally', 'cruiser_wing', 'cruiser_enemy',
    'fighter_concord_0', 'corvette_concord', 'frigate_concord', 'cruiser_concord',
    'fighter_freehold_0', 'corvette_freehold', 'frigate_freehold', 'cruiser_freehold',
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
    frigate_mk1: 640,       // radius 212 -> 7.80x Fighter line frigate
    cruiser_mk1: 1800,      // radius 590 -> 22.0x Fighter (482x area!) colossal capital battleship
    freighter_mk1: 440,     // radius 146 -> massive bulk convoy freighter
    orbital_base_mk1: 1720  // radius 520-680 -> monumental Aravel Union Orbital Defense Fortress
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
    asteroid_monolith_1: { drawScale: 2.538, boundingRadius: 1.357, innerRadius: 0.699, vertices: [[-0.592, -1.167], [-0.349, -1.088], [-0.151, -1.083], [0.087, -0.905], [0.265, -0.647], [0.468, -0.597], [0.711, -0.325], [0.806, -0.072], [1.043, 0.181], [1.038, 0.463], [1.088, 0.637], [0.969, 0.915], [0.771, 1.083], [0.31, 1.108], [0.017, 0.88], [-0.359, 0.81], [-0.597, 0.483], [-0.622, 0.34], [-0.701, 0.196], [-0.865, 0.082], [-1.024, -0.211], [-0.999, -0.468], [-1.038, -0.652], [-0.939, -0.979]] },
    asteroid_monolith_2: { drawScale: 2.678, boundingRadius: 1.232, innerRadius: 0.807, vertices: [[0.165, -0.923], [0.463, -0.787], [0.672, -0.824], [0.923, -0.751], [1.101, -0.39], [1.017, -0.06], [0.85, 0.097], [0.761, 0.269], [0.771, 0.442], [0.636, 0.698], [0.395, 0.876], [0.311, 1.07], [0.008, 1.232], [-0.264, 1.101], [-0.384, 0.871], [-0.615, 0.761], [-0.735, 0.489], [-0.782, 0.217], [-0.955, 0.076], [-0.986, -0.133], [-1.106, -0.4], [-0.934, -0.73], [-0.604, -0.839], [-0.374, -0.782]] },
    asteroid_monolith_3: { drawScale: 2.404, boundingRadius: 1.117, innerRadius: 0.906, vertices: [[0.002, -1.106], [0.575, -0.777], [0.73, -0.599], [0.885, -0.556], [1.054, -0.35], [1.021, -0.049], [0.927, 0.045], [0.899, 0.35], [0.65, 0.909], [0.401, 0.96], [0.261, 0.909], [0.134, 0.97], [-0.063, 0.904], [-0.312, 0.965], [-0.603, 0.923], [-0.768, 0.697], [-0.786, 0.5], [-0.918, 0.298], [-0.894, 0.171], [-1.017, -0.04], [-1.049, -0.345], [-0.613, -0.749]] },
    asteroid_monolith_4: { drawScale: 2.745, boundingRadius: 1.269, innerRadius: 0.66, vertices: [[0.281, -0.925], [0.587, -0.882], [0.78, -0.667], [1.102, -0.539], [1.241, -0.18], [1.134, 0.174], [0.973, 0.265], [0.834, 0.523], [0.625, 0.662], [0.367, 0.63], [0.233, 0.775], [-0.142, 0.952], [-0.973, 0.625], [-1.059, 0.394], [-1.263, 0.126], [-1.161, -0.217], [-0.952, -0.335], [-0.812, -0.56], [-0.614, -0.651], [-0.255, -0.609], [-0.131, -0.748]] },
    asteroid_monolith_5: { drawScale: 2.319, boundingRadius: 1.086, innerRadius: 0.872, vertices: [[0.143, -1.03], [0.677, -0.849], [0.795, -0.659], [0.808, -0.519], [0.976, -0.337], [1.067, -0.075], [0.777, 0.65], [0.564, 0.831], [0.328, 0.808], [-0.197, 1.044], [-0.414, 0.962], [-0.573, 0.804], [-0.754, 0.759], [-0.935, 0.546], [-0.926, 0.269], [-1.012, 0.143], [-1.053, -0.102], [-0.79, -0.442], [-0.709, -0.727], [-0.46, -0.854], [-0.274, -0.854]] },
    asteroid_fractured_1: { drawScale: 2.337, boundingRadius: 1.113, innerRadius: 0.856, vertices: [[0.386, -1.044], [0.624, -0.831], [0.672, -0.66], [0.879, -0.581], [1.05, -0.161], [0.977, 0.186], [0.806, 0.368], [0.782, 0.63], [0.575, 0.831], [0.332, 0.843], [-0.04, 1.074], [-0.764, 0.752], [-1.068, -0.07], [-0.739, -0.685], [-0.417, -0.843], [-0.271, -0.812], [-0.027, -1.013]] },
    asteroid_fractured_2: { drawScale: 2.689, boundingRadius: 1.236, innerRadius: 0.514, vertices: [[0.004, -1.229], [0.13, -1.096], [0.186, -0.494], [0.55, -0.249], [1.138, -0.361], [1.236, 0.004], [0.998, 0.571], [0.816, 0.76], [0.543, 0.823], [0.403, 0.963], [0.151, 1.054], [-0.669, 0.676], [-0.83, 0.494], [-0.823, 0.333], [-1.005, 0.067], [-1.061, -0.165], [-0.865, -0.578], [-0.865, -0.746], [-0.711, -0.928], [-0.298, -1.166]] },
    asteroid_fractured_3: { drawScale: 2.341, boundingRadius: 1.125, innerRadius: 0.817, vertices: [[0.472, -1.021], [0.783, -0.777], [0.82, -0.533], [1.058, -0.186], [0.997, 0.125], [0.826, 0.381], [0.796, 0.594], [0.558, 0.82], [0.265, 0.844], [0.125, 0.96], [-0.174, 1.046], [-0.393, 0.96], [-0.558, 0.789], [-0.668, 0.783], [-0.887, 0.655], [-0.972, 0.466], [-0.96, 0.253], [-1.039, 0.125], [-1.076, -0.107], [-0.869, -0.369], [-0.771, -0.625], [-0.521, -0.735], [-0.332, -0.747], [-0.015, -0.991]] },
    asteroid_fractured_4: { drawScale: 2.648, boundingRadius: 1.333, innerRadius: 0.435, vertices: [[-0.631, -1.093], [-0.245, -1.059], [0.079, -0.838], [0.293, -0.452], [0.293, -0.321], [0.376, -0.39], [0.665, -0.362], [0.921, -0.252], [1.196, 0.203], [1.217, 0.541], [0.872, 0.983], [0.369, 1.1], [-0.1, 0.831], [-0.231, 0.403], [-0.314, 0.459], [-0.631, 0.424], [-0.907, 0.259], [-0.962, 0.052], [-1.148, -0.148], [-1.19, -0.596], [-0.845, -1.031]] },
    asteroid_fractured_5: { drawScale: 2.656, boundingRadius: 1.221, innerRadius: 0.851, vertices: [[-0.017, -1.221], [0.252, -1.082], [0.349, -0.903], [0.564, -0.764], [0.612, -0.605], [0.854, -0.46], [1.048, -0.045], [0.764, 0.605], [0.626, 0.771], [0.439, 0.833], [0.308, 1.048], [0.038, 1.207], [-0.543, 0.833], [-0.612, 0.591], [-0.875, 0.446], [-1.055, 0.024], [-0.958, -0.225], [-0.757, -0.446], [-0.695, -0.681], [-0.46, -0.82], [-0.294, -1.082]] },
    asteroid_chunk_1: { drawScale: 2.476, boundingRadius: 1.217, innerRadius: 0.787, vertices: [[0.556, -1.078], [0.663, -1.02], [0.895, -0.624], [0.875, -0.276], [1.03, 0.073], [1.03, 0.131], [0.885, 0.392], [0.827, 0.604], [0.614, 0.692], [0.382, 0.904], [0.285, 0.953], [-0.092, 0.846], [-0.537, 0.943], [-0.721, 0.846], [-0.779, 0.846], [-0.866, 0.566], [-1.059, 0.382], [-1.136, 0.189], [-0.875, -0.237], [-0.817, -0.556], [-0.692, -0.682], [-0.382, -0.779], [-0.169, -0.769], [0.15, -0.991]] },
    asteroid_chunk_2: { drawScale: 3.208, boundingRadius: 1.472, innerRadius: 0.587, vertices: [[-0.921, -0.783], [-0.633, -0.771], [-0.382, -0.695], [-0.132, -0.708], [0.069, -0.583], [0.721, -0.545], [0.909, -0.432], [1.297, -0.37], [1.472, -0.006], [1.297, 0.445], [1.109, 0.52], [0.971, 0.508], [0.645, 0.633], [0.357, 0.545], [-0.044, 0.62], [-0.169, 0.733], [-0.783, 0.796], [-0.934, 0.645], [-0.971, 0.495], [-1.122, 0.37], [-1.172, 0.219], [-1.147, 0.069], [-1.259, -0.269], [-1.234, -0.407]] },
    asteroid_chunk_3: { drawScale: 2.589, boundingRadius: 1.31, innerRadius: 0.569, vertices: [[0.177, -1.118], [0.743, -1.067], [0.895, -0.875], [0.925, -0.622], [1.047, -0.43], [0.986, -0.066], [0.733, 0.298], [0.683, 0.551], [0.44, 0.774], [0.076, 0.824], [-0.046, 0.966], [-0.359, 1.107], [-0.592, 1.037], [-0.723, 0.915], [-0.966, 0.885], [-1.188, 0.49], [-1.026, 0.025], [-0.784, -0.005], [-0.551, -0.157], [-0.41, -0.49], [-0.47, -0.733], [-0.308, -0.925], [-0.096, -0.956]] },
    asteroid_chunk_4: { drawScale: 2.396, boundingRadius: 1.1, innerRadius: 0.884, vertices: [[-0.023, -1.1], [0.342, -0.95], [0.501, -0.744], [0.819, -0.613], [1.053, -0.295], [0.997, 0.042], [0.856, 0.239], [0.838, 0.566], [0.613, 0.913], [0.267, 0.978], [0.014, 0.884], [-0.304, 0.969], [-0.641, 0.894], [-0.828, 0.576], [-0.819, 0.37], [-0.856, 0.248], [-1.006, 0.042], [-1.062, -0.267], [-1.044, -0.342], [-0.828, -0.576], [-0.548, -0.707], [-0.388, -0.922]] },
    asteroid_chunk_5: { drawScale: 3.247, boundingRadius: 1.49, innerRadius: 0.731, vertices: [[-0.032, -1.49], [0.222, -1.249], [0.298, -0.996], [0.514, -0.805], [0.628, -0.374], [0.894, -0.07], [1.097, 0.564], [0.843, 0.78], [0.653, 0.742], [0.463, 0.805], [0.07, 1.084], [-0.336, 0.907], [-0.488, 0.742], [-0.602, 0.704], [-0.869, 0.755], [-1.122, 0.59], [-0.932, -0.019], [-0.704, -0.209], [-0.59, -0.641], [-0.387, -0.818], [-0.298, -1.135]] }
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
