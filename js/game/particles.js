(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const HullParts = HB.HullParts;
  const INK = HB.Palette.INK;
  const rgba = HB.Color.rgba;

  const TRAIL_PRESETS = {
    rocket: {
      angleJitter: 0.14,
      cold: { spd: [12, 30], spdMult: 1, drag: 2.0, size: [1.4, 2.2], endSize: 3.0, life: [0.16, 0.24], color: '#9aaac0', alpha: 0.15 },
      hotSpd: [55, 115],
      spark: { drag: 3.0, size: [2.0, 3.2], endSize: 0.5, life: [0.11, 0.18], hotChance: 0.35, hotColor: '#fff1b5', baseColor: '#ff7b3a', alpha: 0.85 },
      puff: { spdMult: 0.36, drag: 1.8, size: [2.2, 3.4], endSize: 5.5, life: [0.26, 0.42], color: '#8fa0b5', alpha: 0.18 }
    },
    thermite: {
      angleJitter: 0.24,
      cold: { spd: [12, 30], spdMult: 1, drag: 2.0, size: [1.6, 2.4], endSize: 3.4, life: [0.16, 0.24], color: '#94a3b8', alpha: 0.18 },
      hotSpd: [65, 130],
      spark: { drag: 3.1, size: [2.1, 3.6], endSize: 0.4, life: [0.14, 0.26], hotChance: 0.36, hotColor: '#fff7ed', baseColor: '#ff5c28', alpha: 0.94 },
      puff: { spdMult: 0.32, drag: 1.9, size: [2.8, 4.2], endSize: 7.4, life: [0.28, 0.46], color: '#64748b', alpha: 0.22 }
    },
    torpedo: {
      angleJitter: 0.15,
      cold: { spd: [12, 32], spdMult: 1, drag: 1.9, size: [2.0, 3.0], endSize: 4.5, life: [0.18, 0.3], color: '#9aaac0', alpha: 0.18 },
      hotSpd: [60, 130],
      spark: { drag: 2.8, size: [3.0, 4.4], endSize: 0.8, life: [0.14, 0.22], hotChance: 0.38, hotColor: '#fff4c8', baseColor: '#ff662e', alpha: 0.88 },
      puff: { spdMult: 0.34, drag: 1.6, size: [3.4, 5.0], endSize: 8.5, life: [0.32, 0.52], color: '#8090a4', alpha: 0.2 }
    },
    mlrs: {
      angleJitter: 0.12,
      puffAlways: true,
      coldSpd: [12, 28],
      hotSpd: [45, 95],
      spark: { drag: 3.1, size: [1.6, 2.6], endSize: 0.4, life: [0.1, 0.17], hotChance: 0.4, hotColor: '#fff5d4', baseColor: '#ff7a33', alpha: 0.82 },
      puff: { spdMult: 0.3, drag: 1.7, size: [1.8, 2.8], endSize: 4.8, life: [0.25, 0.42], color: '#c6d2e0', alpha: 0.16, coldAlpha: 0.12 }
    }
  };

  const EXPLOSION_PRESETS = {
    plasmaOrb: {
      defaultRadius: 56,
      defaultColor: '#25b8d9',
      rings: (r, sc, c) => [
        [8, r, c, 0.34, 3.0],
        [4, r * 0.58, '#b8f3ff', 0.22, 1.9]
      ],
      bursts: (r, sc, c) => [
        {
          count: 18,
          spd: [65, 255],
          jitter: 6,
          drag: 3.1,
          size: [2.2, 4.6],
          endSize: 0.4,
          life: [0.2, 0.44],
          color: (i) => (i % 3 === 0 ? '#d8f9ff' : i % 2 === 0 ? c : '#5ce1ff'),
          alpha: 0.88,
          shape: (i) => (i % 2 === 0 ? 'spark' : 'circle'),
          additive: true
        }
      ]
    },
    mine: {
      defaultRadius: 72,
      rings: (r) => [
        [8, r, '#ff7b38', 0.38, 3.6],
        [5, r * 0.58, '#fff0b8', 0.24, 2.2]
      ],
      bursts: () => [
        {
          count: 7,
          evenAngleSpread: 0.3,
          spd: [26, 98],
          jitter: 5,
          drag: 2.5,
          size: [7, 12],
          endSize: [12, 18],
          life: [0.32, 0.58],
          color: (i) => (i % 2 === 0 ? '#ff7b38' : '#ef5350'),
          coreColor: '#fff5cc',
          strokeColor: '#0b0e16',
          alpha: 0.9,
          shape: 'cel_puff'
        },
        {
          count: 18,
          spd: [75, 310],
          jitter: 5,
          drag: [2.2, 3.6],
          size: [2.2, 4.8],
          endSize: 0.4,
          life: [0.24, 0.54],
          colors: ['#fff5cc', '#ffb84d', '#ff7b38', '#ef5350'],
          alpha: 0.96,
          shape: 'spark',
          additive: true
        }
      ]
    },
    mineFizzle: {
      rings: () => [[4, 20, rgba(255, 168, 92, 0.72), 0.22, 1.5]],
      bursts: () => [
        {
          count: 7,
          spd: [24, 92],
          drag: 3.4,
          size: [1.6, 3.0],
          endSize: 0.3,
          life: [0.16, 0.3],
          color: (i) => (i % 2 === 0 ? '#ffd8a8' : '#ff8c42'),
          alpha: 0.8
        }
      ]
    },
    flakAirburst: {
      defaultRadius: 90,
      lightFlash: (r) => [r * 1.45, '#ffb14a', 0.14, 0.56],
      rings: (r) => [
        [8, r, rgba(255, 168, 72, 0.92), 0.34, 3.4],
        [4, r * 0.52, '#fff7dc', 0.16, 2.6]
      ],
      bursts: (r) => [
        {
          count: 12,
          evenAngleSpread: 0.22,
          distOff: r * 0.36,
          spd: [18, 86],
          drag: 2.8,
          size: [7.5, 13.0],
          endSize: [14, 22],
          life: [0.42, 0.74],
          color: (i) => (i < 4 ? '#5c4034' : i % 2 === 0 ? '#2b2e37' : '#3a3e49'),
          coreColor: (i) => (i < 4 ? '#ffb14a' : '#585c6a'),
          strokeColor: INK,
          alpha: (i) => (i < 4 ? 0.76 : 0.68),
          shape: 'cel_puff'
        },
        {
          count: 22,
          evenAngleSpread: 0.12,
          spd: [195, 420],
          drag: 4.1,
          size: [2.1, 3.9],
          endSize: 0.4,
          life: [0.18, 0.36],
          color: (i) => (i % 3 === 0 ? '#fff7dc' : i % 2 === 0 ? '#ffb14a' : '#ff6438'),
          alpha: 0.96,
          shape: 'spark',
          additive: true
        }
      ]
    },
    siegeTorpedo: {
      defaultRadius: 112,
      scale: (r) => HB.Math.clamp(r / 112, 1.0, 2.8),
      lightFlash: (r) => [r * 2.2, '#ff9842', 0.30, 0.72],
      rings: (r, sc) => [
        [12 * sc, r, '#ff5232', 0.56, 4.8 * sc],
        [8 * sc, r * 0.72, '#ffb347', 0.42, 3.6 * sc],
        [5 * sc, r * 0.42, '#fff7d6', 0.26, 2.8 * sc]
      ],
      bursts: (r, sc) => [
        {
          count: 12,
          evenAngleSpread: 0.25,
          spd: [28, 138],
          spdScale: Math.min(2.1, sc),
          jitter: 10 * sc,
          drag: (i) => (i % 3 === 2 ? 1.8 : 2.3),
          size: (i) => (i % 3 === 2 ? [10, 16] : [9, 15]),
          endSize: (i) => (i % 3 === 2 ? [18, 26] : [14, 22]),
          sizeScale: sc,
          life: (i) => (i % 3 === 2 ? [0.55, 0.95] : [0.42, 0.78]),
          color: (i) => (i % 3 === 2 ? '#494d5c' : i % 2 === 0 ? '#ff7a33' : '#ef4444'),
          coreColor: (i) => (i % 3 === 2 ? '#9ea5b8' : '#fff5cc'),
          strokeColor: '#0b0e16',
          alpha: (i) => (i % 3 === 2 ? 0.62 : 0.94),
          shape: 'cel_puff'
        },
        {
          count: 28,
          spd: [95, 410],
          spdScale: Math.min(2.1, sc),
          jitter: 8 * sc,
          drag: [1.8, 3.2],
          size: [2.8, 5.8],
          endSize: 0.5,
          sizeScale: sc,
          life: [0.3, 0.72],
          colors: ['#fff8dc', '#ffd166', '#ff8c38', '#ff5232'],
          alpha: 0.98,
          shape: 'spark',
          additive: true
        }
      ]
    },
    photonTorpedo: {
      defaultRadius: 280,
      scale: (r) => HB.Math.clamp(r / 120, 1.4, 2.8),
      lightFlash: (r) => [r * 2.4, '#ff2438', 0.34, 0.92],
      rings: (r, sc) => [
        [16 * sc, r, '#ff1f3d', 0.58, 7.5],
        [10 * sc, r * 0.72, '#ff6b7a', 0.42, 5.5],
        [6 * sc, r * 0.44, '#fff2f5', 0.24, 4.2]
      ],
      bursts: (r, sc) => [
        {
          count: 12,
          evenAngleSpread: 0.22,
          spd: [45, 220],
          spdScale: Math.min(1.8, sc),
          jitter: 14 * sc,
          drag: 2.2,
          size: [11, 18],
          endSize: [20, 30],
          sizeScale: sc,
          life: [0.38, 0.68],
          color: (i) => (i % 3 === 0 ? '#ff6b7a' : i % 2 === 0 ? '#ff2438' : '#b91c1c'),
          coreColor: '#fff0f3',
          strokeColor: '#1a060a',
          alpha: 0.95,
          shape: 'cel_puff'
        },
        {
          count: 32,
          spd: [140, 560],
          spdScale: Math.min(1.9, sc),
          jitter: 10 * sc,
          drag: [1.7, 3.0],
          size: [3.4, 7.2],
          endSize: 0.6,
          sizeScale: sc,
          life: [0.28, 0.66],
          colors: ['#fff5f7', '#ff99a8', '#ff2438', '#ff4d6d'],
          alpha: 0.98,
          shape: 'spark',
          additive: true
        }
      ]
    },
    mlrs: {
      defaultRadius: 42,
      rings: (r) => [
        [5, r, '#ff7a33', 0.28, 2.8],
        [3, r * 0.56, '#fff4cc', 0.18, 1.8]
      ],
      bursts: () => [
        {
          count: 4,
          evenAngleSpread: 0.4,
          spd: [18, 65],
          jitter: 3,
          drag: 2.8,
          size: [5, 8.5],
          endSize: [8.5, 13],
          life: [0.24, 0.42],
          color: (i) => (i % 2 === 0 ? '#ff7a33' : '#ef5350'),
          coreColor: '#fff5d4',
          strokeColor: '#0b0e16',
          alpha: 0.88,
          shape: 'cel_puff'
        },
        {
          count: 11,
          spd: [60, 240],
          jitter: 4,
          drag: 3.1,
          size: [2.0, 4.2],
          endSize: 0.4,
          life: [0.18, 0.42],
          colors: ['#fff5d4', '#ffb84d', '#ff7a33', '#ef5350'],
          alpha: 0.96,
          shape: 'spark',
          additive: true
        }
      ]
    }
  };

  function _muzzleRailgun(fx, ctx) {
    const { x, y, angle, svx, svy, dx, dy, px, py, isLarge, sc } = ctx;
    // Sabot-Peel Kinetic Flechette discharge: electromagnetic flash, elliptical Mach ring & 2 tumbling cel-inked sabot petals!
    fx.spawnLightFlash(x, y, 126 * sc, '#93c5fd', 0.16, isLarge ? 0.90 : 0.76);
    fx.spawnParticle({
      x: x + dx * 8 * sc,
      y: y + dy * 8 * sc,
      vx: svx * 0.18,
      vy: svy * 0.18,
      drag: 1.4,
      size: 7 * sc,
      endSize: (isLarge ? 32 : 22) * sc,
      life: 0.28,
      angle,
      color: '#e0f2fe',
      alpha: 0.92,
      shape: 'mach_ring',
      additive: true
    });

    // Two physical cel-inked tungsten sabot petals peeling symmetrically off the muzzle!
    const perpX = px !== undefined ? px : -dy;
    const perpY = py !== undefined ? py : dx;
    for (let sIdx = 0; sIdx < 2; sIdx++) {
      const side = sIdx === 0 ? -1 : 1;
      const fwdSpd = HB.RNG.vfxRange(155, 230) * Math.min(1.6, sc);
      const latSpd = side * HB.RNG.vfxRange(78, 124) * Math.min(1.6, sc);
      fx.spawnParticle({
        x: x + dx * 5 * sc + perpX * side * 3.5 * sc,
        y: y + dy * 5 * sc + perpY * side * 3.5 * sc,
        vx: svx * 0.55 + dx * fwdSpd + perpX * latSpd,
        vy: svy * 0.55 + dy * fwdSpd + perpY * latSpd,
        drag: 1.45,
        size: (isLarge ? 6.2 : 4.6) * Math.min(1.4, sc),
        endSize: (isLarge ? 5.6 : 4.2) * Math.min(1.4, sc),
        life: HB.RNG.vfxRange(0.56, 0.78),
        angle: angle + side * 0.24,
        spin: side * HB.RNG.vfxRange(9.5, 15.5),
        color: '#94a3b8',
        coreColor: '#fb923c',
        strokeColor: INK,
        alpha: 0.96,
        shape: 'sabot'
      });
    }

    const cnt = isLarge ? 16 : 11;
    for (let i = 0; i < cnt; i++) {
      const forward = i < Math.ceil(cnt * 0.55);
      const a = forward
        ? angle + HB.RNG.vfxRange(-0.18, 0.18)
        : angle + (i % 2 === 0 ? 1 : -1) * HB.RNG.vfxRange(0.7, 1.38);
      const spd = (forward ? HB.RNG.vfxRange(260, 520) : HB.RNG.vfxRange(110, 260)) * Math.min(2.0, sc);
      fx.spawnParticle({
        x: x + dx * (forward ? 8 * sc : 0),
        y: y + dy * (forward ? 8 * sc : 0),
        vx: svx * 0.25 + Math.cos(a) * spd,
        vy: svy * 0.25 + Math.sin(a) * spd,
        drag: forward ? 4.4 : 3.8,
        size: (forward ? HB.RNG.vfxRange(3.6, 6.2) : HB.RNG.vfxRange(2.4, 4.2)) * Math.min(2.2, sc),
        endSize: 0.6,
        life: HB.RNG.vfxRange(0.14, 0.30),
        color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? '#bae6fd' : '#60a5fa',
        alpha: 0.98,
        shape: 'spark',
        additive: true
      });
    }
  }

  function _muzzlePhotonTorpedo(fx, ctx) {
    const { x, y, angle, svx, svy, dx, dy } = ctx;
    // Iconic Star Trek shiny crimson-red photon torpedo launch flare + twin ruby shock rings
    fx.spawnLightFlash(x, y, 240, '#ff2438', 0.20, 0.88);
    fx.spawnRing(x + dx * 10, y + dy * 10, 10, 96, '#ff2438', 0.26, 6.2);
    fx.spawnRing(x + dx * 14, y + dy * 14, 6, 56, '#fff0f3', 0.16, 4.4);
    for (let i = 0; i < 14; i++) {
      const a = angle + HB.RNG.vfxRange(-0.65, 0.65);
      const spd = HB.RNG.vfxRange(160, 460);
      fx.spawnParticle({
        x: x + dx * 8,
        y: y + dy * 8,
        vx: svx * 0.3 + Math.cos(a) * spd,
        vy: svy * 0.3 + Math.sin(a) * spd,
        drag: 4.2,
        size: HB.RNG.vfxRange(5.5, 11.5),
        endSize: 0.8,
        life: HB.RNG.vfxRange(0.16, 0.34),
        color: i % 3 === 0 ? '#fff2f5' : i % 2 === 0 ? '#ff2438' : '#ff6b7a',
        alpha: 0.98,
        shape: 'spark',
        additive: true
      });
    }
  }

  function _muzzleArtillery(fx, ctx) {
    const { id, x, y, angle, svx, svy, dx, dy, px, py, sc } = ctx;
    // Heavy 1984 OVA naval artillery muzzle cone + cel smoke puff + ejected brass shell casings
    fx.spawnLightFlash(x, y, 108 * sc, '#ffb84d', 0.14, 0.72);
    fx.spawnRing(x + dx * 8, y + dy * 8, 5 * sc, 34 * sc, '#ffd480', 0.20, 3.0 * Math.min(2.0, sc));
    fx.spawnParticle({
      x: x + dx * 10,
      y: y + dy * 10,
      vx: svx * 0.45 + dx * 55,
      vy: svy * 0.45 + dy * 55,
      drag: 3.4,
      size: 4.5 * sc,
      endSize: 10.5 * sc,
      life: 0.28,
      color: '#6b7280',
      coreColor: '#ffd480',
      strokeColor: INK,
      alpha: 0.42,
      shape: 'cel_puff'
    });
    if (id === 'twin_cannon') {
      for (let c = 0; c < 2; c++) {
        const side = c === 0 ? 1 : -1;
        const ejSpd = HB.RNG.vfxRange(68, 125);
        fx.spawnParticle({
          x: x - dx * 12 + px * side * 6,
          y: y - dy * 12 + py * side * 6,
          vx: svx * 0.65 + px * side * ejSpd - dx * HB.RNG.vfxRange(18, 48),
          vy: svy * 0.65 + py * side * ejSpd - dy * HB.RNG.vfxRange(18, 48),
          drag: 1.6,
          size: HB.RNG.vfxRange(2.4, 3.4),
          endSize: 2.0,
          life: HB.RNG.vfxRange(0.55, 0.92),
          color: '#f5b841',
          strokeColor: INK,
          alpha: 0.94,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: side * HB.RNG.vfxRange(9, 18)
        });
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = angle + HB.RNG.vfxRange(-0.48, 0.48);
      const spd = HB.RNG.vfxRange(140, 360) * Math.min(1.8, sc);
      fx.spawnParticle({
        x: x + dx * 6,
        y: y + dy * 6,
        vx: svx * 0.3 + Math.cos(a) * spd,
        vy: svy * 0.3 + Math.sin(a) * spd,
        drag: 4.5,
        size: HB.RNG.vfxRange(3.2, 6.4) * Math.min(1.9, sc),
        endSize: 0.6,
        life: HB.RNG.vfxRange(0.12, 0.26),
        color: i % 3 === 0 ? '#fffbeb' : i % 2 === 0 ? '#fbbf24' : '#f97316',
        alpha: 0.96,
        shape: i % 2 === 0 ? 'spark' : 'circle',
        additive: true
      });
    }
  }

  function _muzzlePlasma(fx, ctx) {
    const { id, x, y, angle, weaponDef, svx, svy, dx, dy, sc } = ctx;
    // High-impact emerald-teal / aqua plasma muzzle bloom + expanding energy launch rings
    const isLightPlasma = id === 'plasma_battery' || id === 'plasma_jet';
    const pSc = isLightPlasma ? sc * 0.72 : sc;
    const pCol = (weaponDef && weaponDef.color) || '#4ade80';
    const pCore = id === 'hellbore' ? '#fff7d6' : id === 'shield_disruptor' ? '#ecfeff' : '#f0fdf4';
    fx.spawnLightFlash(x, y, 128 * pSc, pCol, isLightPlasma ? 0.14 : 0.20, isLightPlasma ? 0.68 : 0.84);
    fx.spawnRing(x + dx * 8, y + dy * 8, 6 * pSc, 42 * pSc, pCol, isLightPlasma ? 0.18 : 0.25, 3.6 * Math.min(2.2, pSc));
    fx.spawnRing(x + dx * 12, y + dy * 12, 3 * pSc, 24 * pSc, pCore, 0.16, 2.6 * Math.min(2.2, pSc));
    const sparkCnt = isLightPlasma ? 8 : 12;
    for (let i = 0; i < sparkCnt; i++) {
      const a = angle + HB.RNG.vfxRange(-0.68, 0.68);
      const spd = HB.RNG.vfxRange(140, 360) * Math.min(1.8, pSc);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.28 + Math.cos(a) * spd,
        vy: svy * 0.28 + Math.sin(a) * spd,
        drag: 4.2,
        size: HB.RNG.vfxRange(3.6, 7.6) * Math.min(2.0, pSc),
        endSize: 0.8,
        life: HB.RNG.vfxRange(0.14, 0.30),
        color: i % 3 === 0 ? pCore : pCol,
        alpha: 0.96,
        shape: 'spark',
        additive: true
      });
    }
  }

  function _muzzleSiegeTorpedo(fx, ctx) {
    const { x, y, svx, svy, dx, dy, px, py, sc } = ctx;
    // Cold-launch pressurized bay vent clouds + warm ignition flare
    fx.spawnLightFlash(x, y, 88 * sc, '#ff9852', 0.16, 0.56);
    fx.spawnRing(x, y, 5 * sc, 30 * sc, '#ffd4a3', 0.22, 2.4 * Math.min(2.0, sc));
    for (let i = 0; i < 8; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const ventSpd = HB.RNG.vfxRange(45, 118) * Math.min(1.6, sc);
      const backSpd = HB.RNG.vfxRange(-25, 45);
      fx.spawnParticle({
        x: x + px * side * HB.RNG.vfxRange(2, 6),
        y: y + py * side * HB.RNG.vfxRange(2, 6),
        vx: svx * 0.5 + px * side * ventSpd - dx * backSpd,
        vy: svy * 0.5 + py * side * ventSpd - dy * backSpd,
        drag: 2.6,
        size: HB.RNG.vfxRange(3.6, 6.2) * Math.min(1.8, sc),
        endSize: HB.RNG.vfxRange(9.5, 14.5) * Math.min(1.8, sc),
        life: HB.RNG.vfxRange(0.32, 0.56),
        color: i < 2 ? '#ffd29a' : '#cbd5e1',
        alpha: i < 2 ? 0.72 : 0.42
      });
    }
  }

  function _muzzlePlasmaMortar(fx, ctx) {
    const { x, y, angle, svx, svy, dx, dy, sc } = ctx;
    // Heavy emerald-teal artillery recoil ring + lobbed embers
    fx.spawnLightFlash(x, y, 108 * sc, '#2ee8d4', 0.15, 0.64);
    fx.spawnRing(x + dx * 4, y + dy * 4, 5 * sc, 34 * sc, '#5ff5e6', 0.22, 2.8 * Math.min(1.8, sc));
    for (let i = 0; i < 10; i++) {
      const a = angle + HB.RNG.vfxRange(-0.55, 0.55);
      const spd = HB.RNG.vfxRange(95, 265) * Math.min(1.6, sc);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.3 + Math.cos(a) * spd,
        vy: svy * 0.3 + Math.sin(a) * spd,
        drag: 4.5,
        size: HB.RNG.vfxRange(2.8, 5.4) * Math.min(1.8, sc),
        endSize: 0.5,
        life: HB.RNG.vfxRange(0.14, 0.28),
        color: i % 3 === 0 ? '#e6fffc' : '#26e2cf',
        alpha: 0.94,
        additive: true
      });
    }
  }

  function _muzzlePincerCruise(fx, ctx) {
    const { x, y, angle, svx, svy, dx, dy, sc } = ctx;
    // Two-stage Pincer Cruise Stage-1 golden solid-booster VLS flash + cel-inked Macross launch smoke puffs
    fx.spawnLightFlash(x, y, 66 * sc, '#fbbf24', 0.10, 0.46);
    fx.spawnRing(x + dx * 4, y + dy * 4, 4 * sc, 24 * sc, '#fbbf24', 0.15, 2.2);
    for (let i = 0; i < 6; i++) {
      const isBackSmoke = i >= 3;
      const a = isBackSmoke
        ? angle + Math.PI + HB.RNG.vfxRange(-0.8, 0.8)
        : angle + HB.RNG.vfxRange(-0.55, 0.55);
      const spd = isBackSmoke ? HB.RNG.vfxRange(30, 88) : HB.RNG.vfxRange(110, 260);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.38 + Math.cos(a) * spd,
        vy: svy * 0.38 + Math.sin(a) * spd,
        drag: isBackSmoke ? 2.4 : 4.4,
        size: isBackSmoke ? HB.RNG.vfxRange(4.0, 6.2) * sc : HB.RNG.vfxRange(2.6, 4.8),
        endSize: isBackSmoke ? HB.RNG.vfxRange(11.5, 16.0) * sc : 0.45,
        life: isBackSmoke ? HB.RNG.vfxRange(0.42, 0.68) : HB.RNG.vfxRange(0.11, 0.22),
        color: isBackSmoke ? '#94a3b8' : i === 0 ? '#fffbeb' : '#fbbf24',
        coreColor: isBackSmoke ? '#f8fafc' : null,
        strokeColor: isBackSmoke ? '#090d16' : null,
        alpha: isBackSmoke ? 0.84 : 0.96,
        shape: isBackSmoke ? 'cel_puff' : 'spark',
        additive: !isBackSmoke
      });
    }
  }

  function _muzzleMlrsBarrage(fx, ctx) {
    const { x, y, angle, svx, svy, sc } = ctx;
    // Crisp compact VLS smoke puff + orange launch glint per missile
    fx.spawnLightFlash(x, y, 42 * sc, '#ff9442', 0.07, 0.30);
    for (let i = 0; i < 3; i++) {
      const back = angle + Math.PI + HB.RNG.vfxRange(-0.65, 0.65);
      const spd = HB.RNG.vfxRange(35, 95);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.45 + Math.cos(back) * spd,
        vy: svy * 0.45 + Math.sin(back) * spd,
        drag: 3.0,
        size: i === 0 ? 3.0 : HB.RNG.vfxRange(3.6, 5.8),
        endSize: i === 0 ? 0.5 : 9.5,
        life: i === 0 ? 0.12 : HB.RNG.vfxRange(0.24, 0.4),
        color: i === 0 ? '#ffb35c' : '#cbd5e1',
        alpha: i === 0 ? 0.9 : 0.34
      });
    }
  }

  function _muzzleThermiteRockets(fx, ctx) {
    const { x, y, dx, dy, angle, svx, svy, sc } = ctx;
    // Bomber Thermite Assault Rocket bay launch: pressurized lateral bay vent smoke + sizzling vermilion thermite flash
    fx.spawnLightFlash(x, y, 56 * sc, '#ff6428', 0.095, 0.42);
    fx.spawnRing(x + dx * 4, y + dy * 4, 3 * sc, 20 * sc, '#ff7a2b', 0.14, 2.0);
    for (let i = 0; i < 6; i++) {
      const isVent = i >= 4;
      const side = i % 2 === 0 ? 1 : -1;
      const a = isVent
        ? angle + Math.PI + side * HB.RNG.vfxRange(0.45, 0.95)
        : angle + HB.RNG.vfxRange(-0.48, 0.48);
      const spd = isVent ? HB.RNG.vfxRange(38, 92) : HB.RNG.vfxRange(115, 250);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.4 + Math.cos(a) * spd,
        vy: svy * 0.4 + Math.sin(a) * spd,
        drag: isVent ? 2.5 : 4.2,
        size: isVent ? HB.RNG.vfxRange(4.0, 6.4) : HB.RNG.vfxRange(2.4, 4.4),
        endSize: isVent ? 11.0 : 0.45,
        life: isVent ? HB.RNG.vfxRange(0.24, 0.42) : HB.RNG.vfxRange(0.11, 0.22),
        color: isVent ? '#94a3b8' : i === 0 ? '#fff7ed' : '#ff6428',
        alpha: isVent ? 0.36 : 0.96,
        shape: isVent ? 'circle' : 'spark',
        additive: !isVent
      });
    }
  }

  const HEAVY_MUZZLE_HANDLERS = {
    railgun: _muzzleRailgun,
    heavy_railgun: _muzzleRailgun,
    photon_torpedo: _muzzlePhotonTorpedo,
    twin_cannon: _muzzleArtillery,
    airburst_howitzer: _muzzleArtillery,
    plasma_torpedo: _muzzlePlasma,
    hellbore: _muzzlePlasma,
    shield_disruptor: _muzzlePlasma,
    plasma_cannon: _muzzlePlasma,
    plasma_jet: _muzzlePlasma,
    plasma_battery: _muzzlePlasma,
    siege_torpedo: _muzzleSiegeTorpedo,
    plasma_mortar: _muzzlePlasmaMortar,
    pincer_cruise: _muzzlePincerCruise,
    thermite_rockets: _muzzleThermiteRockets,
    mlrs_barrage: _muzzleMlrsBarrage
  };

  /**
   * Lightweight visual effects manager:
   * - Exhaust/thruster/hit sparks/debris particles
   * - Expanding impact/explosion shockwave rings
   * - Crisp floating combat callouts (SHIELD, RESISTED, SHIELD BREAK!, hull damage)
   */
  class EffectsManager {
    constructor() {
      this.particles = [];
      this.rings = [];
      this.callouts = [];
      this.lightningBolts = [];
      this.coneWaves = [];
      this.flashLances = [];
      this.shieldShards = [];
      this.deathCascades = [];
      this.hulks = [];
      this.lightFlashes = [];
      this.maxParticles = 760;
    }

    clear() {
      this.particles.length = 0;
      this.rings.length = 0;
      this.callouts.length = 0;
      this.lightningBolts.length = 0;
      this.coneWaves.length = 0;
      this.flashLances.length = 0;
      this.shieldShards.length = 0;
      this.deathCascades.length = 0;
      this.hulks.length = 0;
      this.lightFlashes.length = 0;
    }

    /** Brief 2-6 frame additive world light wash (casts weapon/explosion glow across hulls & asteroids) */
    spawnLightFlash(x, y, radius, color, life, intensity) {
      if (this.lightFlashes.length >= 42) {
        this.lightFlashes.shift();
      }
      const dur = life || 0.085;
      this.lightFlashes.push({
        x,
        y,
        radius: radius || 55,
        color: color || '#ffd699',
        life: dur,
        maxLife: dur,
        intensity: intensity !== undefined ? intensity : 0.42
      });
    }

    spawnParticle(opts) {
      if (this.particles.length >= this.maxParticles) {
        this.particles.shift();
      }
      this.particles.push({
        x: opts.x,
        y: opts.y,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        drag: opts.drag !== undefined ? opts.drag : 1.8,
        size: opts.size || 2.5,
        endSize: opts.endSize !== undefined ? opts.endSize : 0.4,
        life: opts.life || 0.4,
        maxLife: opts.life || 0.4,
        color: opts.color || '#ffffff',
        coreColor: opts.coreColor || null,
        strokeColor: opts.strokeColor || null,
        alpha: opts.alpha !== undefined ? opts.alpha : 1,
        shape: opts.shape || 'circle',
        angle: opts.angle !== undefined ? opts.angle : HB.RNG.vfx() * HB.Math.TWO_PI,
        spin: opts.spin || 0,
        additive: Boolean(opts.additive)
      });
    }

    spawnRing(x, y, startRadius, endRadius, color, life, lineWidth) {
      this.rings.push({
        x,
        y,
        startRadius,
        endRadius,
        color,
        life,
        maxLife: life,
        lineWidth: lineWidth || 2
      });
    }

    spawnCallout(x, y, text, color, scale) {
      let spawnY = y - 16;
      for (let attempt = 0; attempt < 4; attempt++) {
        let overlaps = false;
        for (let i = 0; i < this.callouts.length; i++) {
          const c = this.callouts[i];
          if (c.maxLife - c.life > 0.42) continue;
          if (Math.abs(c.x - x) < 110 && Math.abs(c.y - spawnY) < 22) {
            overlaps = true;
            break;
          }
        }
        if (!overlaps) break;
        spawnY -= 22;
      }
      this.callouts.push({
        x: x + HB.RNG.vfxRange(-10, 10),
        y: spawnY,
        vy: -38,
        text,
        color: color || '#e7eef7',
        scale: scale || 1,
        life: 0.95,
        maxLife: 0.95
      });
    }

    spawnThrusterPlume(x, y, backAngle, shipVx, shipVy, isBoosting, accentColor) {
      const spread = isBoosting ? 0.24 : 0.16;
      const angle = backAngle + HB.RNG.vfxRange(-spread, spread);
      const speed = isBoosting ? HB.RNG.vfxRange(145, 255) : HB.RNG.vfxRange(72, 145);
      this.spawnParticle({
        x,
        y,
        vx: shipVx * 0.35 + Math.cos(angle) * speed,
        vy: shipVy * 0.35 + Math.sin(angle) * speed,
        drag: 2.8,
        size: isBoosting ? HB.RNG.vfxRange(2.3, 4.0) : HB.RNG.vfxRange(1.8, 3.0),
        endSize: 0.4,
        life: isBoosting ? HB.RNG.vfxRange(0.17, 0.28) : HB.RNG.vfxRange(0.13, 0.22),
        color: isBoosting ? '#ffd166' : accentColor || '#4cc9f0',
        alpha: isBoosting ? 0.60 : 0.48
      });
    }

    spawnRocketColdDropPuff(x, y, fireAngle, side, svx, svy, isThermite) {
      const sideAng = fireAngle + (side || 1) * (Math.PI * 0.5) + HB.RNG.vfxRange(-0.25, 0.25);
      const backAng = fireAngle + Math.PI;
      const bvx = (svx || 0) * 0.72;
      const bvy = (svy || 0) * 0.72;
      if (isThermite) {
        // Heavy Bomber bay vent: chunky dark charcoal cel smoke lit crimson from inside
        this.spawnParticle({
          x,
          y,
          vx: bvx + Math.cos(backAng) * 34 + Math.cos(sideAng) * 22,
          vy: bvy + Math.sin(backAng) * 34 + Math.sin(sideAng) * 22,
          drag: 2.2,
          size: HB.RNG.vfxRange(3.8, 5.2),
          endSize: HB.RNG.vfxRange(10.5, 13.8),
          life: HB.RNG.vfxRange(0.42, 0.58),
          color: '#1e293b',
          coreColor: 'rgba(220, 38, 38, 0.32)',
          strokeColor: INK,
          alpha: 0.88,
          shape: 'cel_puff'
        });
        return;
      }
      this.spawnParticle({
        x,
        y,
        vx: bvx + Math.cos(backAng) * 32 + Math.cos(sideAng) * 18,
        vy: bvy + Math.sin(backAng) * 32 + Math.sin(sideAng) * 18,
        drag: 2.6,
        size: HB.RNG.vfxRange(2.4, 3.4),
        endSize: HB.RNG.vfxRange(5.8, 7.6),
        life: HB.RNG.vfxRange(0.24, 0.34),
        color: '#94a3b8',
        strokeColor: INK,
        alpha: 0.44,
        shape: 'cel_puff'
      });
    }

    spawnRocketIgnitionFlash(x, y, backAngle, isThermite) {
      const flashCol = isThermite ? '#dc2626' : '#fbbf24';
      const coreCol = isThermite ? 'rgba(239, 68, 68, 0.48)' : '#ffb84d';
      // Backlit optical ignition flash bloom
      this.spawnLightFlash(x, y, isThermite ? 62 : 48, flashCol, 0.20, 0.76);
      this.spawnLightFlash(x, y, isThermite ? 30 : 24, isThermite ? '#fef2f2' : '#fffbeb', 0.14, 0.88);

      // Chunky 1984 OVA cel-inked billowing ignition smoke puffs kicked backward at the ignition point!
      const puffCount = isThermite ? 4 : 3;
      for (let p = 0; p < puffCount; p++) {
        const pa = backAngle + HB.RNG.vfxRange(-0.52, 0.52);
        const pspd = HB.RNG.vfxRange(26, 78);
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-2.5, 2.5),
          y: y + HB.RNG.vfxRange(-2.5, 2.5),
          vx: Math.cos(pa) * pspd,
          vy: Math.sin(pa) * pspd,
          drag: 2.0,
          size: isThermite ? HB.RNG.vfxRange(4.8, 6.8) : HB.RNG.vfxRange(3.4, 5.4),
          endSize: isThermite ? HB.RNG.vfxRange(13.0, 18.5) : HB.RNG.vfxRange(8.8, 13.0),
          life: isThermite ? HB.RNG.vfxRange(0.55, 0.86) : HB.RNG.vfxRange(0.38, 0.62),
          color: isThermite ? (p % 2 === 0 ? '#111827' : '#1f2937') : p === 0 ? '#94a3b8' : '#64748b',
          coreColor: coreCol,
          strokeColor: INK,
          alpha: isThermite ? 0.92 : 0.82,
          shape: 'cel_puff'
        });
      }

      // Hot backlit ignition sparks ripping backward from the booster nozzle
      const sparkCount = isThermite ? 10 : 8;
      for (let i = 0; i < sparkCount; i++) {
        const a = backAngle + HB.RNG.vfxRange(-0.65, 0.65);
        const spd = HB.RNG.vfxRange(90, 230);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isThermite ? 2.4 : 3.6,
          size: HB.RNG.vfxRange(2.2, 4.0),
          endSize: 0.5,
          life: isThermite ? HB.RNG.vfxRange(0.22, 0.42) : HB.RNG.vfxRange(0.14, 0.28),
          color: isThermite
            ? i % 3 === 0
              ? '#fb923c'
              : '#ef4444'
            : i % 3 === 0
              ? '#fffbeb'
              : '#fbbf24',
          alpha: 0.96,
          shape: 'spark',
          additive: true
        });
      }
    }

    _spawnTrail(x, y, backAngle, ignited, preset) {
      const a = backAngle + HB.RNG.vfxRange(-preset.angleJitter, preset.angleJitter);
      if (preset.puffAlways) {
        const spdRange = ignited ? preset.hotSpd : preset.coldSpd;
        const spd = HB.RNG.vfxRange(spdRange[0], spdRange[1]);
        if (ignited) {
          const sp = preset.spark;
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: sp.drag,
            size: HB.RNG.vfxRange(sp.size[0], sp.size[1]),
            endSize: sp.endSize,
            life: HB.RNG.vfxRange(sp.life[0], sp.life[1]),
            color: HB.RNG.vfx() < sp.hotChance ? sp.hotColor : sp.baseColor,
            alpha: sp.alpha
          });
        }
        const pf = preset.puff;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * (spd * pf.spdMult),
          vy: Math.sin(a) * (spd * pf.spdMult),
          drag: pf.drag,
          size: HB.RNG.vfxRange(pf.size[0], pf.size[1]),
          endSize: pf.endSize,
          life: HB.RNG.vfxRange(pf.life[0], pf.life[1]),
          color: pf.color,
          alpha: ignited ? pf.alpha : pf.coldAlpha
        });
        return;
      }

      if (!ignited) {
        const c = preset.cold;
        const spd = HB.RNG.vfxRange(c.spd[0], c.spd[1]);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * (spd * c.spdMult),
          vy: Math.sin(a) * (spd * c.spdMult),
          drag: c.drag,
          size: HB.RNG.vfxRange(c.size[0], c.size[1]),
          endSize: c.endSize,
          life: HB.RNG.vfxRange(c.life[0], c.life[1]),
          color: c.color,
          alpha: c.alpha
        });
        return;
      }

      const spd = HB.RNG.vfxRange(preset.hotSpd[0], preset.hotSpd[1]);
      const sp = preset.spark;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: sp.drag,
        size: HB.RNG.vfxRange(sp.size[0], sp.size[1]),
        endSize: sp.endSize,
        life: HB.RNG.vfxRange(sp.life[0], sp.life[1]),
        color: HB.RNG.vfx() < sp.hotChance ? sp.hotColor : sp.baseColor,
        alpha: sp.alpha
      });
      const pf = preset.puff;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * (spd * pf.spdMult),
        vy: Math.sin(a) * (spd * pf.spdMult),
        drag: pf.drag,
        size: HB.RNG.vfxRange(pf.size[0], pf.size[1]),
        endSize: pf.endSize,
        life: HB.RNG.vfxRange(pf.life[0], pf.life[1]),
        color: pf.color,
        alpha: pf.alpha
      });
    }

    _burst(x, y, cfg) {
      const resolveVal = (v, i) => {
        const raw = typeof v === 'function' ? v(i) : v;
        return Array.isArray(raw) ? HB.RNG.vfxRange(raw[0], raw[1]) : raw;
      };
      const spdScale = cfg.spdScale || 1;
      const sizeScale = cfg.sizeScale || 1;
      for (let i = 0; i < cfg.count; i++) {
        const a =
          cfg.evenAngleSpread !== undefined
            ? (i / cfg.count) * HB.Math.TWO_PI + HB.RNG.vfxRange(-cfg.evenAngleSpread, cfg.evenAngleSpread)
            : HB.RNG.vfx() * HB.Math.TWO_PI;
        const distOff = cfg.distOff ? HB.RNG.vfxRange(0, cfg.distOff) : 0;
        const spd = HB.RNG.vfxRange(cfg.spd[0], cfg.spd[1]) * spdScale;
        const px = cfg.distOff
          ? x + Math.cos(a) * distOff
          : cfg.jitter
            ? x + HB.RNG.vfxRange(-cfg.jitter, cfg.jitter)
            : x;
        const py = cfg.distOff
          ? y + Math.sin(a) * distOff
          : cfg.jitter
            ? y + HB.RNG.vfxRange(-cfg.jitter, cfg.jitter)
            : y;
        const p = {
          x: px,
          y: py,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: resolveVal(cfg.drag, i),
          size: resolveVal(cfg.size, i) * sizeScale,
          endSize: resolveVal(cfg.endSize, i) * sizeScale,
          life: resolveVal(cfg.life, i),
          color:
            typeof cfg.color === 'function'
              ? cfg.color(i)
              : cfg.colors
                ? cfg.colors[i % cfg.colors.length]
                : cfg.color,
          alpha: typeof cfg.alpha === 'function' ? cfg.alpha(i) : cfg.alpha
        };
        if (cfg.coreColor !== undefined) {
          p.coreColor = typeof cfg.coreColor === 'function' ? cfg.coreColor(i) : cfg.coreColor;
        }
        if (cfg.strokeColor !== undefined) {
          p.strokeColor = typeof cfg.strokeColor === 'function' ? cfg.strokeColor(i) : cfg.strokeColor;
        }
        if (cfg.shape !== undefined) {
          p.shape = typeof cfg.shape === 'function' ? cfg.shape(i) : cfg.shape;
        }
        if (cfg.additive !== undefined) {
          p.additive = typeof cfg.additive === 'function' ? cfg.additive(i) : cfg.additive;
        }
        this.spawnParticle(p);
      }
    }

    _spawnExplosionPreset(x, y, splashRadius, color, preset) {
      const r = splashRadius || preset.defaultRadius || 0;
      const sc = preset.scale ? preset.scale(r) : 1;
      const c = color || preset.defaultColor;
      if (preset.lightFlash) {
        const lf = preset.lightFlash(r, sc, c);
        this.spawnLightFlash(x, y, lf[0], lf[1], lf[2], lf[3]);
      }
      if (preset.rings) {
        const rings = preset.rings(r, sc, c);
        for (let i = 0; i < rings.length; i++) {
          const rg = rings[i];
          this.spawnRing(x, y, rg[0], rg[1], rg[2], rg[3], rg[4]);
        }
      }
      if (preset.bursts) {
        const bursts = preset.bursts(r, sc, c);
        for (let i = 0; i < bursts.length; i++) {
          this._burst(x, y, bursts[i]);
        }
      }
    }

    spawnRocketTrail(x, y, backAngle, ignited, isThermite, latVx, latVy) {
      if (isThermite && ignited) {
        // Chunky overlapping cel-inked charcoal smoke coils lit crimson from inside!
        const backSpd = HB.RNG.vfxRange(22, 52);
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-1.8, 1.8),
          y: y + HB.RNG.vfxRange(-1.8, 1.8),
          vx: Math.cos(backAngle) * backSpd + HB.RNG.vfxRange(-10, 10),
          vy: Math.sin(backAngle) * backSpd + HB.RNG.vfxRange(-10, 10),
          drag: 2.0,
          size: HB.RNG.vfxRange(4.0, 5.6),
          endSize: HB.RNG.vfxRange(10.5, 14.8),
          life: HB.RNG.vfxRange(0.42, 0.68),
          color: HB.RNG.vfx() < 0.56 ? '#111827' : '#1f2937',
          coreColor: HB.RNG.vfx() < 0.68 ? 'rgba(239, 68, 68, 0.38)' : 'rgba(251, 146, 60, 0.32)',
          strokeColor: INK,
          alpha: 0.90,
          shape: 'cel_puff'
        });

        // Centrifugal hot crimson/orange slag droplet flung off corkscrew bends
        if (HB.RNG.vfx() < 0.72) {
          const sAng = backAngle + HB.RNG.vfxRange(-0.55, 0.55);
          const sSpd = HB.RNG.vfxRange(30, 75);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(sAng) * sSpd + (latVx || 0) * 0.42 + HB.RNG.vfxRange(-18, 18),
            vy: Math.sin(sAng) * sSpd + (latVy || 0) * 0.42 + HB.RNG.vfxRange(-18, 18),
            drag: 1.75,
            size: HB.RNG.vfxRange(2.2, 3.4),
            endSize: 0.6,
            life: HB.RNG.vfxRange(0.26, 0.48),
            color: HB.RNG.vfx() < 0.36 ? '#fb923c' : '#ef4444',
            alpha: 0.95,
            shape: 'spark',
            additive: true
          });
        }
        return;
      }
      this._spawnTrail(x, y, backAngle, ignited, isThermite ? TRAIL_PRESETS.thermite : TRAIL_PRESETS.rocket);
    }

    spawnThermiteSlagBurst(x, y, normalAngle) {
      this.spawnLightFlash(x, y, 54, '#dc2626', 0.18, 0.78);
      for (let k = 0; k < 4; k++) {
        const a = (normalAngle || 0) + HB.RNG.vfxRange(-1.3, 1.3);
        const spd = HB.RNG.vfxRange(16, 48);
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-3.5, 3.5),
          y: y + HB.RNG.vfxRange(-3.5, 3.5),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 1.9,
          size: HB.RNG.vfxRange(5.0, 7.6),
          endSize: HB.RNG.vfxRange(14.5, 21.0),
          life: HB.RNG.vfxRange(0.62, 1.02),
          color: k % 2 === 0 ? '#111827' : '#1f2937',
          coreColor: 'rgba(239, 68, 68, 0.46)',
          strokeColor: INK,
          alpha: 0.92,
          shape: 'cel_puff'
        });
      }
      for (let s = 0; s < 10; s++) {
        const a = (normalAngle || 0) + HB.RNG.vfxRange(-1.4, 1.4);
        const spd = HB.RNG.vfxRange(42, 140);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 1.5,
          size: HB.RNG.vfxRange(2.4, 3.8),
          endSize: 0.6,
          life: HB.RNG.vfxRange(0.36, 0.72),
          color: s % 3 === 0 ? '#fb923c' : '#ef4444',
          alpha: 0.96,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnPlasmaGlobuleSparks(x, y, backAngle, isHeavy) {
      // Sideways spitting crackling Viridian sparks & tiny viscous plasma droplets mid-flight!
      const side = HB.RNG.vfx() < 0.5 ? -1 : 1;
      const m = isHeavy ? 1.0 : 0.62;
      const perpX = -Math.sin(backAngle);
      const perpY = Math.cos(backAngle);
      const backSpd = HB.RNG.vfxRange(24, 92);
      const sideSpd = side * HB.RNG.vfxRange(30, 96) * m;
      const isStreak = HB.RNG.vfx() < 0.56;
      this.spawnParticle({
        x: x + HB.RNG.vfxRange(-3, 3) * m,
        y: y + side * HB.RNG.vfxRange(1, 5) * m,
        vx: Math.cos(backAngle) * backSpd + perpX * sideSpd,
        vy: Math.sin(backAngle) * backSpd + perpY * sideSpd,
        drag: 2.8,
        size: HB.RNG.vfxRange(1.7, 3.1) * m,
        endSize: 0.4,
        life: HB.RNG.vfxRange(0.16, 0.34),
        color: HB.RNG.vfx() < 0.42 ? '#ecfccb' : '#4ade80',
        alpha: 0.94,
        shape: isStreak ? 'spark' : 'circle',
        additive: true
      });
    }

    spawnPlasmaSplatter(x, y, normalAngle, isHeavy, onShield, svx, svy) {
      // Volatile Reactor Viridian Emerald corrosive splatter on Shield OR Steel Hull!
      const m = isHeavy ? 1.0 : 0.64;
      const bvx = (svx || 0) * 0.78;
      const bvy = (svy || 0) * 0.78;
      this.spawnLightFlash(x, y, (isHeavy ? 62 : 38), '#4ade80', 0.18, isHeavy ? 0.84 : 0.68);
      this.spawnLightFlash(x, y, (isHeavy ? 28 : 18), '#f0fdf4', 0.13, 0.90);

      // Clinging sizzling Viridian plasma globs lingering along the hit surface (saturated under-glow + bright core!)
      const globCount = isHeavy ? 5 : 3;
      const tangAng = (normalAngle || 0) + Math.PI * 0.5;
      for (let g = 0; g < globCount; g++) {
        const tangOff = HB.RNG.vfxRange(-16, 16) * m;
        const gx = x + Math.cos(tangAng) * tangOff + HB.RNG.vfxRange(-3, 3);
        const gy = y + Math.sin(tangAng) * tangOff + HB.RNG.vfxRange(-3, 3);
        const driftSpd = HB.RNG.vfxRange(-26, 26) * m;
        const vx = bvx + Math.cos(tangAng) * driftSpd;
        const vy = bvy + Math.sin(tangAng) * driftSpd;
        const life = HB.RNG.vfxRange(0.46, 0.84);
        const sz = HB.RNG.vfxRange(4.2, 7.2) * m;
        // Saturated soft radial Viridian under-glow (stays vivid over bright cyan shields AND gray steel armor)
        this.spawnParticle({
          x: gx,
          y: gy,
          vx,
          vy,
          drag: 3.4,
          size: sz * 1.15,
          endSize: sz * 0.55,
          life,
          color: '#16a34a',
          coreColor: '#22c55e',
          alpha: 0.68,
          shape: 'plasma_glow'
        });
        // Incandescent additive sizzling glob core
        this.spawnParticle({
          x: gx,
          y: gy,
          vx,
          vy,
          drag: 3.4,
          size: sz * 1.08,
          endSize: 0.8,
          life,
          color: '#4ade80',
          coreColor: g % 2 === 0 ? '#ffffff' : '#f0fdf4',
          alpha: 0.96,
          shape: 'plasma_glow',
          additive: true
        });
      }

      // Violent outward corrosive splash sparks & droplets
      const sparkCount = isHeavy ? 14 : 8;
      for (let s = 0; s < sparkCount; s++) {
        const a = (normalAngle || 0) + HB.RNG.vfxRange(-1.45, 1.45);
        const spd = HB.RNG.vfxRange(52, onShield ? 195 : 165) * m;
        this.spawnParticle({
          x,
          y,
          vx: bvx * 0.4 + Math.cos(a) * spd,
          vy: bvy * 0.4 + Math.sin(a) * spd,
          drag: 2.7,
          size: HB.RNG.vfxRange(1.8, 3.4) * m,
          endSize: 0.5,
          life: HB.RNG.vfxRange(0.20, 0.44),
          color: s % 3 === 0 ? '#ecfccb' : s % 3 === 1 ? '#4ade80' : '#16a34a',
          alpha: 0.96,
          shape: s % 2 === 1 ? 'spark' : 'circle',
          additive: true
        });
      }
    }

    spawnRailgunMachRing(x, y, angle, isLarge) {
      // Spaced elliptical hypersonic Mach shock disc torn open behind the Sabot-Peel Flechette
      this.spawnParticle({
        x,
        y,
        vx: 0,
        vy: 0,
        drag: 1.0,
        size: isLarge ? 7.5 : 4.8,
        endSize: isLarge ? 26.0 : 16.5,
        life: 0.28,
        angle,
        color: '#bae6fd',
        alpha: 0.84,
        shape: 'mach_ring',
        additive: true
      });
    }

    spawnRailgunSpallBurst(x, y, travelAngle, onShield, svx, svy) {
      // Hypervelocity tungsten armor-crack spall cone (molten orange-gold spall shards on hull; crisp shockwave on shield!)
      const bvx = (svx || 0) * 0.65;
      const bvy = (svy || 0) * 0.65;
      const flashCol = onShield ? '#7dd3fc' : '#fb923c';
      this.spawnLightFlash(x, y, onShield ? 54 : 68, flashCol, 0.20, 0.86);
      this.spawnLightFlash(x, y, 30, '#ffffff', 0.14, 0.94);

      this.spawnParticle({
        x,
        y,
        vx: bvx * 0.4,
        vy: bvy * 0.4,
        drag: 1.4,
        size: 8.5,
        endSize: 38.0,
        life: 0.28,
        angle: travelAngle,
        color: onShield ? '#bae6fd' : '#fed7aa',
        alpha: 0.92,
        shape: 'mach_ring',
        additive: true
      });

      const spallCount = onShield ? 14 : 20;
      for (let s = 0; s < spallCount; s++) {
        const isBackSpray = onShield || s < 15;
        const a = travelAngle + (isBackSpray ? Math.PI + HB.RNG.vfxRange(-1.05, 1.05) : HB.RNG.vfxRange(-0.42, 0.42));
        const spd = HB.RNG.vfxRange(95, isBackSpray ? 285 : 155);
        this.spawnParticle({
          x: x + (isBackSpray ? 0 : Math.cos(travelAngle) * 10),
          y: y + (isBackSpray ? 0 : Math.sin(travelAngle) * 10),
          vx: bvx * 0.35 + Math.cos(a) * spd,
          vy: bvy * 0.35 + Math.sin(a) * spd,
          drag: 2.2,
          size: HB.RNG.vfxRange(2.0, 3.6),
          endSize: 0.5,
          life: HB.RNG.vfxRange(0.24, 0.54),
          color: onShield
            ? s % 2 === 0
              ? '#ffffff'
              : '#7dd3fc'
            : s % 3 === 0
              ? '#ffffff'
              : s % 3 === 1
                ? '#fde047'
                : '#f97316',
          alpha: 0.98,
          shape: 'spark',
          additive: true
        });
      }

      // Lingering molten crater glow on bare armor punch
      if (!onShield) {
        this.spawnParticle({
          x: x + Math.cos(travelAngle) * 4,
          y: y + Math.sin(travelAngle) * 4,
          vx: bvx,
          vy: bvy,
          drag: 2.5,
          size: 8.5,
          endSize: 3.5,
          life: 0.92,
          color: '#f97316',
          coreColor: '#ffffff',
          alpha: 0.88,
          shape: 'plasma_glow',
          additive: true
        });
      }
    }

    spawnCruiseMacrossPuff(x, y, angle, pSc) {
      // Iconic 1984 Macross 2-tone cel-shaded ivory/slate smoke knuckle along Stage-1 pincer climb-out
      const sc = pSc || 1.0;
      const backX = -Math.cos(angle);
      const backY = -Math.sin(angle);
      this.spawnParticle({
        x: x + HB.RNG.vfxRange(-2.4, 2.4),
        y: y + HB.RNG.vfxRange(-2.4, 2.4),
        vx: backX * HB.RNG.vfxRange(12, 26) + HB.RNG.vfxRange(-14, 14),
        vy: backY * HB.RNG.vfxRange(12, 26) + HB.RNG.vfxRange(-14, 14),
        drag: 2.1,
        size: HB.RNG.vfxRange(3.2, 4.6) * sc,
        endSize: HB.RNG.vfxRange(9.8, 13.8) * sc,
        life: HB.RNG.vfxRange(0.58, 0.88),
        color: '#94a3b8',
        coreColor: '#f8fafc',
        strokeColor: '#090d16',
        alpha: 0.78,
        shape: 'cel_puff'
      });
    }

    spawnCruiseBoosterDrop(x, y, angle, mvx, mvy, sideSign) {
      // Mid-flight stage separation at the pincer elbow:
      // 1) Tumbling cel-inked spent solid booster canister spinning outward on inertia
      const side = sideSign || (HB.RNG.vfx() < 0.5 ? -1 : 1);
      const perpX = -Math.sin(angle) * side;
      const perpY = Math.cos(angle) * side;
      this.spawnParticle({
        x,
        y,
        vx: (mvx || 0) * 0.44 + perpX * HB.RNG.vfxRange(28, 52) + HB.RNG.vfxRange(-14, 14),
        vy: (mvy || 0) * 0.44 + perpY * HB.RNG.vfxRange(28, 52) + HB.RNG.vfxRange(-14, 14),
        drag: 0.55,
        size: 8.6,
        endSize: 8.2,
        life: HB.RNG.vfxRange(1.55, 2.05),
        angle,
        spin: side * HB.RNG.vfxRange(5.8, 9.6),
        color: '#94a3b8',
        coreColor: '#f59e0b',
        strokeColor: '#090d16',
        alpha: 0.96,
        shape: 'booster_canister'
      });

      // 2) Crimson-rose ramjet ignition shock ring + backlit flash
      this.spawnRing(x, y, 3.0, 24.0, '#fb7185', 0.24, 2.2);
      this.spawnLightFlash(x, y, 42, '#f43f5e', 0.14, 0.74);

      // 3) Cel-inked staging separation smoke + dark charcoal soot burst
      for (let i = 0; i < 4; i++) {
        const isSoot = i >= 2;
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-4, 4),
          y: y + HB.RNG.vfxRange(-4, 4),
          vx: (mvx || 0) * 0.22 + HB.RNG.vfxRange(-34, 34),
          vy: (mvy || 0) * 0.22 + HB.RNG.vfxRange(-34, 34),
          drag: 2.3,
          size: HB.RNG.vfxRange(3.6, 5.4),
          endSize: HB.RNG.vfxRange(11.0, 15.5),
          life: HB.RNG.vfxRange(0.48, 0.74),
          color: isSoot ? '#334155' : '#94a3b8',
          coreColor: isSoot ? '#475569' : '#f8fafc',
          strokeColor: '#090d16',
          alpha: 0.84,
          shape: 'cel_puff'
        });
      }
    }

    spawnSwarmContrail(x, y, backAngle, accentColor) {
      // Clean Butterfly-Bloom contrail: crisp additive directional motor spark needle (zero blurry smoke!)
      const a = backAngle + HB.RNG.vfxRange(-0.28, 0.28);
      const spd = HB.RNG.vfxRange(48, 105);
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 3.4,
        size: HB.RNG.vfxRange(1.2, 1.8),
        endSize: 0.2,
        life: HB.RNG.vfxRange(0.11, 0.18),
        color: HB.RNG.vfx() < 0.45 ? '#ffffff' : accentColor || '#7dd3fc',
        alpha: 0.92,
        shape: 'spark',
        additive: true
      });
    }

    spawnInterceptorLaunch(x, y, angle) {
      // Crisp electric-cyan wingtip Butterfly-Bloom launch pop & micro shock ring
      this.spawnRing(x, y, 2.0, 14.0, '#7dd3fc', 0.15, 1.6);
      this.spawnLightFlash(x, y, 24, '#38bdf8', 0.10, 0.72);
      for (let i = 0; i < 3; i++) {
        const a = angle + Math.PI + HB.RNG.vfxRange(-0.55, 0.55);
        const spd = HB.RNG.vfxRange(45, 95);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.RNG.vfxRange(1.3, 2.0),
          endSize: 0.2,
          life: HB.RNG.vfxRange(0.10, 0.17),
          color: i === 0 ? '#ffffff' : '#7dd3fc',
          alpha: 0.92,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnInterceptorStarburst(x, y) {
      // Sharp anti-fighter proximity-fuse starburst ring + radial ice-cyan/white/gold needles
      this.spawnRing(x, y, 3.0, 26.0, '#7dd3fc', 0.22, 2.0);
      this.spawnLightFlash(x, y, 36, '#38bdf8', 0.14, 0.85);
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * HB.Math.TWO_PI + HB.RNG.vfxRange(-0.22, 0.22);
        const spd = HB.RNG.vfxRange(75, 175);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.0,
          size: HB.RNG.vfxRange(1.5, 2.5),
          endSize: 0.25,
          life: HB.RNG.vfxRange(0.16, 0.28),
          color: i % 3 === 0 ? '#ffffff' : i % 3 === 1 ? '#7dd3fc' : '#fde047',
          alpha: 0.96,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnInterceptPop(x, y, accentColor) {
      const popColor = accentColor || '#ffd166';
      this.spawnRing(x, y, 4, 26, popColor, 0.22, 2.2);
      for (let i = 0; i < 10; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(50, 175);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.2,
          size: HB.RNG.vfxRange(2.0, 3.8),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.18, 0.34),
          color: i % 2 === 0 ? '#fff5d6' : popColor,
          alpha: 0.95
        });
      }
    }

    spawnMuzzleFlash(x, y, angle, color, size, opts) {
      const o = opts || {};
      const isPD = Boolean(o.isPD);
      const sz = size || 8;
      const sc = Math.max(1.0, sz / 14);
      if (!isPD) {
        const lRad =
          sz <= 10 && !o.heavy
            ? Math.max(16, sz * 2.6)
            : Math.max(38, sz * (o.heavy ? 6.8 : 4.8));
        const lInt = o.heavy ? 0.62 : sz <= 10 ? 0.32 : o.steady ? 0.34 : 0.42;
        this.spawnLightFlash(x, y, lRad, color || '#ffd699', o.heavy ? 0.14 : sz <= 10 ? 0.065 : 0.085, lInt);
        if (sz >= 18 || o.heavy) {
          this.spawnRing(x, y, 4 * sc, Math.min(95, sz * 1.35), color || '#ffd699', 0.15, Math.min(5.5, 1.8 * sc));
        }
      }
      const count = isPD ? 2 : o.heavy ? 9 : sz >= 16 ? 6 : 4;
      const szScale = isPD ? 0.62 : 1.0;
      for (let i = 0; i < count; i++) {
        const a = angle + HB.RNG.vfxRange(-0.42, 0.42);
        const spd = HB.RNG.vfxRange(isPD ? 60 : 95, isPD ? 135 : 240) * Math.min(2.4, sc);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 5.4,
          size: sz * szScale * HB.RNG.vfxRange(0.28, 0.52),
          endSize: 0.4,
          life: HB.RNG.vfxRange(isPD ? 0.05 : 0.09, isPD ? 0.09 : 0.19),
          color: i === 0 ? '#ffffff' : color,
          alpha: isPD ? 0.72 : 0.94,
          shape: i % 2 === 0 ? 'spark' : 'circle',
          additive: !isPD
        });
      }
    }

    /** Bespoke high-impact muzzle signatures for Heavy LMB & Tactical RMB weapons */
    spawnHeavyMuzzle(x, y, angle, weaponDef, shipVx, shipVy, visualScale) {
      const id = (weaponDef && weaponDef.id) || '';
      const svx = shipVx || 0;
      const svy = shipVy || 0;
      const dx = Math.cos(angle);
      const dy = Math.sin(angle);
      const px = -dy;
      const py = dx;
      const isLarge = Boolean(weaponDef && weaponDef.mountSize === 'large');
      const vMult = HB.Math.clamp(visualScale || 1.0, 1.0, 1.85);
      const sc = isLarge ? 2.6 : 1.25 * vMult;

      const handler = HEAVY_MUZZLE_HANDLERS[id];
      if (handler) {
        handler(this, { id, x, y, angle, weaponDef, svx, svy, dx, dy, px, py, isLarge, sc });
        return;
      }

      if (weaponDef && weaponDef.isIon) {
        // Crackling electric-violet ion emitter spark burst
        this.spawnLightFlash(x, y, 72 * sc, '#a78bfa', 0.11, 0.50);
        this.spawnRing(x, y, 3 * sc, 24 * sc, '#c4b5fd', 0.16, 2.2 * Math.min(2.0, sc));
        for (let i = 0; i < 8; i++) {
          const a = angle + HB.RNG.vfxRange(-0.75, 0.75);
          const spd = HB.RNG.vfxRange(105, 260) * Math.min(1.8, sc);
          this.spawnParticle({
            x,
            y,
            vx: svx * 0.25 + Math.cos(a) * spd,
            vy: svy * 0.25 + Math.sin(a) * spd,
            drag: 5.5,
            size: HB.RNG.vfxRange(2.2, 4.0) * Math.min(2.0, sc),
            endSize: 0.4,
            life: HB.RNG.vfxRange(0.09, 0.19),
            color: i % 2 === 0 ? '#ffffff' : '#a78bfa',
            alpha: 0.96,
            shape: 'spark',
            additive: true
          });
        }
        return;
      }

      this.spawnMuzzleFlash(x, y, angle, (weaponDef && weaponDef.color) || '#ffd699', (weaponDef && weaponDef.muzzleFlashSize) || 12, { heavy: true });
    }

    spawnBallisticMuzzle(x, y, angle, shipVx, shipVy, sideSign, isPD) {
      // Hard-Sci-Fi Needle Stitch muzzle: surgical forward lance spark + fast directional tungsten-orange spray (zero clunky bloom)
      if (!isPD) {
        this.spawnLightFlash(x, y, 22, '#fb923c', 0.045, 0.24);
      }
      // Crisp forward muzzle-lance core streak
      const lanceSpd = isPD ? 180 : 280;
      this.spawnParticle({
        x: x + Math.cos(angle) * 2,
        y: y + Math.sin(angle) * 2,
        vx: shipVx * 0.25 + Math.cos(angle) * lanceSpd,
        vy: shipVy * 0.25 + Math.sin(angle) * lanceSpd,
        drag: 11.0,
        size: isPD ? 1.5 : 2.1,
        endSize: 0.25,
        life: isPD ? 0.04 : 0.052,
        color: '#fffbeb',
        alpha: isPD ? 0.84 : 0.96,
        shape: 'spark',
        additive: true
      });
      const sparkCount = isPD ? 2 : 4;
      for (let i = 0; i < sparkCount; i++) {
        const a = angle + HB.RNG.vfxRange(-0.24, 0.24);
        const spd = HB.RNG.vfxRange(isPD ? 95 : 145, isPD ? 195 : 295);
        this.spawnParticle({
          x,
          y,
          vx: shipVx * 0.2 + Math.cos(a) * spd,
          vy: shipVy * 0.2 + Math.sin(a) * spd,
          drag: 7.5,
          size: isPD ? HB.RNG.vfxRange(1.0, 1.5) : HB.RNG.vfxRange(1.2, 1.9),
          endSize: 0.2,
          life: HB.RNG.vfxRange(0.055, isPD ? 0.085 : 0.105),
          color: i === 0 ? '#ffffff' : i === 1 ? '#fde047' : '#fb923c',
          alpha: isPD ? 0.80 : 0.94,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnNeedleStitchImpact(x, y, normalAngle, isArmorGlance) {
      // Intense welding-arc orange-white spark shower (wider grazing hot-slag ricochets on armored warship plate!)
      this.spawnLightFlash(x, y, isArmorGlance ? 22 : 28, '#fb923c', 0.09, 0.72);
      const count = isArmorGlance ? 7 : 8;
      const cone = isArmorGlance ? 1.65 : 1.15;
      for (let i = 0; i < count; i++) {
        const a = normalAngle + HB.RNG.vfxRange(-cone, cone);
        const spd = HB.RNG.vfxRange(105, isArmorGlance ? 285 : 235);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: HB.RNG.vfxRange(1.2, 2.1),
          endSize: 0.2,
          life: HB.RNG.vfxRange(0.14, 0.28),
          color: i < 2 ? '#ffffff' : i < 5 ? '#fde047' : '#f97316',
          alpha: 0.98,
          shape: 'spark',
          additive: true
        });
      }
    }

    /**
     * Distinct Front Shield impact visuals:
     * - resisted = true (Kinetic/Explosive 0.75x): muted steel-amber tangential glancing ricochet sparks
     * - resisted = false (Energy 1.5x): bright electric cyan/white crackling plasma flare
     */
    spawnShieldDeflect(x, y, normalAngle, resisted, shieldColor, ringRadius) {
      const rr = ringRadius || 22;
      const sc = HB.Math.clamp(rr / 24, 1.0, 3.0);
      const col = resisted ? '#93c5fd' : shieldColor || '#5ce1ff';
      this.spawnLightFlash(x, y, Math.max(46, rr * 2.8), col, 0.15, resisted ? 0.38 : 0.72);
      if (resisted) {
        for (let i = 0; i < 9; i++) {
          // Glancing tangential bounce off the electromagnetic repulsor arc
          const side = i % 2 === 0 ? 1 : -1;
          const a = normalAngle + side * HB.RNG.vfxRange(0.85, 1.45);
          const spd = HB.RNG.vfxRange(95, 225) * Math.min(1.8, sc);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 3.8,
            size: HB.RNG.vfxRange(1.8, 3.4) * Math.min(2.0, sc),
            endSize: 0.35,
            life: HB.RNG.vfxRange(0.16, 0.30),
            color: i % 3 === 0 ? '#e0f2fe' : '#93c5fd',
            alpha: 0.88,
            shape: 'spark',
            additive: true
          });
        }
        if (ringRadius > 0) {
          this.spawnRing(x, y, 4 * sc, Math.max(18, rr * 0.85), '#93c5fd', 0.22, Math.min(4.8, 2.0 * sc));
        }
      } else {
        // High-energy resonant shield impact flare right on the shield wall
        const sparkN = Math.round(12 + (sc - 1) * 6);
        for (let i = 0; i < sparkN; i++) {
          const a = normalAngle + HB.RNG.vfxRange(-1.25, 1.25);
          const spd = HB.RNG.vfxRange(90, 290) * Math.min(2.1, sc);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 2.8,
            size: HB.RNG.vfxRange(2.4, 4.8) * Math.min(2.2, sc),
            endSize: 0.45,
            life: HB.RNG.vfxRange(0.18, 0.40),
            color: i % 3 === 0 ? '#ffffff' : col,
            alpha: 0.98,
            shape: i % 2 === 0 ? 'spark' : 'circle',
            additive: true
          });
        }
        if (ringRadius > 0) {
          this.spawnRing(x, y, 5 * sc, rr + 6, col, 0.28, Math.min(6.4, 2.6 * sc));
        }
      }
    }

    spawnBeamSizzle(x, y, normalAngle, color) {
      for (let i = 0; i < 4; i++) {
        const a = normalAngle + HB.RNG.vfxRange(-1.15, 1.15);
        const spd = HB.RNG.vfxRange(85, 250);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.4,
          size: HB.RNG.vfxRange(1.8, 3.6),
          endSize: 0.35,
          life: HB.RNG.vfxRange(0.10, 0.22),
          color: i === 0 ? '#ffffff' : color || '#5ce1ff',
          alpha: 0.96,
          shape: 'spark',
          additive: true
        });
      }
    }

    /**
     * Spawn a brief jagged electric lightning bolt with forked tendrils (Arc Emitter).
     */
    spawnLightningBolt(x1, y1, x2, y2, color, coreColor, life, width, isChain) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.max(1, Math.hypot(dx, dy));
      const nx = -dy / dist;
      const ny = dx / dist;
      const segments = HB.Math.clamp(Math.round(dist / 26), 5, 12);
      const jitterMag = isChain ? Math.min(18, dist * 0.14) : Math.min(24, dist * 0.12);

      const points = [{ x: x1, y: y1 }];
      for (let i = 1; i < segments; i++) {
        const t = i / segments;
        const envelope = Math.sin(t * Math.PI);
        const offset = HB.RNG.vfxRange(-jitterMag, jitterMag) * (0.45 + 0.55 * envelope);
        points.push({
          x: x1 + dx * t + nx * offset,
          y: y1 + dy * t + ny * offset
        });
      }
      points.push({ x: x2, y: y2 });

      // Forked side tendrils for crisp electric readability (heavier Multi-Arc gets richer branching)
      const forks = [];
      const isHeavy = (width || 0) >= 3.3;
      const forkCount = isHeavy ? (isChain ? 2 : 3) : isChain ? 1 : 2;
      for (let f = 0; f < forkCount; f++) {
        if (points.length < 4) break;
        const startIdx = Math.floor(HB.RNG.vfxRange(1, points.length - 2));
        const origin = points[startIdx];
        const baseAngle = Math.atan2(dy, dx) + (f % 2 === 0 ? 1 : -1) * HB.RNG.vfxRange(0.4, 0.98);
        const forkLen = HB.RNG.vfxRange(isHeavy ? 24 : 18, Math.min(isHeavy ? 64 : 48, dist * 0.32));
        const midX = origin.x + Math.cos(baseAngle) * forkLen * 0.5 + HB.RNG.vfxRange(-7, 7);
        const midY = origin.y + Math.sin(baseAngle) * forkLen * 0.5 + HB.RNG.vfxRange(-7, 7);
        const endX = origin.x + Math.cos(baseAngle) * forkLen;
        const endY = origin.y + Math.sin(baseAngle) * forkLen;
        forks.push([origin, { x: midX, y: midY }, { x: endX, y: endY }]);
      }

      if (isHeavy) {
        for (let sp = 0; sp < 5; sp++) {
          const a = HB.RNG.vfx() * HB.Math.TWO_PI;
          const spd = HB.RNG.vfxRange(65, 195);
          this.spawnParticle({
            x: x2,
            y: y2,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 4.2,
            size: HB.RNG.vfxRange(1.8, 3.6),
            endSize: 0.3,
            life: HB.RNG.vfxRange(0.14, 0.28),
            color: sp % 2 === 0 ? '#ffffff' : color || '#8f6bff',
            alpha: 0.95
          });
        }
      }

      this.lightningBolts.push({
        points,
        forks,
        color: color || '#9b7bff',
        coreColor: coreColor || '#f2f6ff',
        life: life || 0.15,
        maxLife: life || 0.15,
        width: width || (isChain ? 2.1 : 2.8)
      });
    }

    spawnHitBurst(x, y, normalAngle, color, count, ringRadius) {
      const rr = ringRadius || 20;
      const sc = HB.Math.clamp(rr / 26, 1.0, 5.2);
      const puffSc = Math.min(4.8, sc);
      const fireCol = color || '#ffb84d';
      this.spawnLightFlash(x, y, Math.max(58, rr * 2.8), fireCol, 0.16 + Math.min(0.14, (sc - 1) * 0.03), Math.min(0.95, 0.52 + (sc - 1) * 0.12));
      for (let i = 0; i < count; i++) {
        const a = normalAngle + HB.RNG.vfxRange(-1.25, 1.25);
        const spd = HB.RNG.vfxRange(95, 310) * Math.min(3.2, sc);
        const isSpark = i % 2 === 0;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isSpark ? 3.1 : 2.5,
          size: (isSpark ? HB.RNG.vfxRange(2.8, 5.2) : HB.RNG.vfxRange(2.6, 5.0)) * Math.min(3.8, sc),
          endSize: 0.5 * Math.min(3.2, sc),
          life: HB.RNG.vfxRange(0.24, 0.54),
          color: i % 4 === 0 ? '#fff6d6' : fireCol,
          alpha: 0.98,
          shape: isSpark ? 'spark' : 'circle',
          additive: isSpark
        });
      }
      // 1984 OVA fiery hull surface explosion bloom (incandescent fireball + cel-inked structural smoke + hull shards)
      if (count >= 8) {
        // Inner fiery orange-white blast core puffs right on the hull
        const blastPuffs = count >= 18 ? 3 : count >= 12 ? 2 : 1;
        for (let f = 0; f < blastPuffs; f++) {
          const fa = normalAngle + HB.RNG.vfxRange(-1.5, 1.5);
          const fSpd = HB.RNG.vfxRange(16, 62) * Math.min(2.6, sc);
          this.spawnParticle({
            x: x + HB.RNG.vfxRange(-7, 7) * puffSc,
            y: y + HB.RNG.vfxRange(-7, 7) * puffSc,
            vx: Math.cos(fa) * fSpd,
            vy: Math.sin(fa) * fSpd,
            drag: 3.2,
            size: HB.RNG.vfxRange(8.0, 14.0) * puffSc,
            endSize: HB.RNG.vfxRange(14.5, 24.0) * puffSc,
            life: HB.RNG.vfxRange(0.28, 0.52),
            color: f === 0 ? '#ff6b22' : '#fbbf24',
            coreColor: '#fffbeb',
            strokeColor: INK,
            alpha: 0.95,
            shape: 'cel_puff'
          });
        }
        const puffN = count >= 18 ? 3 : 2;
        for (let k = 0; k < puffN; k++) {
          const pa = normalAngle + HB.RNG.vfxRange(-1.0, 1.0);
          const pSpd = HB.RNG.vfxRange(24, 78) * Math.min(2.6, sc);
          this.spawnParticle({
            x: x + HB.RNG.vfxRange(-7, 7) * puffSc,
            y: y + HB.RNG.vfxRange(-7, 7) * puffSc,
            vx: Math.cos(pa) * pSpd,
            vy: Math.sin(pa) * pSpd,
            drag: 2.5,
            size: HB.RNG.vfxRange(6.8, 11.2) * puffSc,
            endSize: HB.RNG.vfxRange(13.0, 21.0) * puffSc,
            life: HB.RNG.vfxRange(0.36, 0.64),
            color: k === 0 ? '#3a3f4b' : '#574a42',
            coreColor: fireCol,
            strokeColor: INK,
            alpha: 0.78,
            shape: 'cel_puff'
          });
        }
        const shardN = count >= 18 ? 3 : 1;
        for (let s = 0; s < shardN; s++) {
          const da = normalAngle + HB.RNG.vfxRange(-1.2, 1.2);
          const dSpd = HB.RNG.vfxRange(80, 210) * Math.min(2.6, sc);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(da) * dSpd,
            vy: Math.sin(da) * dSpd,
            drag: 1.8,
            size: HB.RNG.vfxRange(3.2, 5.6) * Math.min(3.2, sc),
            endSize: 2.0 * Math.min(2.6, sc),
            life: HB.RNG.vfxRange(0.45, 0.85),
            color: s === 0 ? '#cbd5e1' : '#94a3b8',
            strokeColor: INK,
            alpha: 0.94,
            shape: 'debris',
            angle: HB.RNG.vfx() * HB.Math.TWO_PI,
            spin: HB.RNG.vfxRange(-14, 14)
          });
        }
      }
      if (ringRadius > 0) {
        this.spawnRing(x, y, 6 * puffSc, ringRadius, fireCol, 0.34, Math.min(11.0, 3.0 * puffSc));
      }
    }

    spawnShipExplosion(x, y, primaryColor, shipScale) {
      const sc = HB.Math.clamp(shipScale || 1.0, 1.0, 6.0);
      const radMult = 1 + (sc - 1) * 0.42; // 1.0x Fighter, 1.84x Corvette, 3.1x Frigate
      this.spawnLightFlash(x, y, 165 * radMult, '#ffb85c', 0.26 + (sc - 1) * 0.04, 0.62);
      const sparkCount = Math.round(28 + (sc - 1) * 9);
      const puffCount = Math.round(11 + (sc - 1) * 4);
      const debrisCount = Math.round(10 + (sc - 1) * 4);

      this.spawnRing(x, y, 10 * radMult, 114 * radMult, '#ffd166', 0.56 + (sc - 1) * 0.06, 3.6 + (sc - 1) * 0.45);
      this.spawnRing(x, y, 6 * radMult, 76 * radMult, primaryColor || '#ef5350', 0.42 + (sc - 1) * 0.05, 2.6 + (sc - 1) * 0.35);
      if (sc >= 3.0) {
        this.spawnRing(x, y, 16 * radMult, 154 * radMult, '#fff5d6', 0.72, 4.4);
      }

      // 1. Classic 1984 OVA billowing dark-inked cel-shaded fireball puffs (warm cream -> amber -> vermilion)
      const spread = 9 * radMult;
      for (let i = 0; i < puffCount; i++) {
        const a = (i / puffCount) * HB.Math.TWO_PI + HB.RNG.vfxRange(-0.28, 0.28);
        const spd = HB.RNG.vfxRange(22, 128) * (1 + (sc - 1) * 0.18);
        const isHot = i % 3 !== 2;
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-spread, spread),
          y: y + HB.RNG.vfxRange(-spread, spread),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(2.1, 3.2),
          size: HB.RNG.vfxRange(8.5, 16) * (1 + (sc - 1) * 0.28),
          endSize: HB.RNG.vfxRange(14, 24) * (1 + (sc - 1) * 0.3),
          life: HB.RNG.vfxRange(0.46, 0.96) * (1 + (sc - 1) * 0.14),
          color: isHot ? (i % 2 === 0 ? '#ff8b38' : '#ef4b3c') : '#454856',
          coreColor: isHot ? '#fff3c4' : '#9499a8',
          strokeColor: '#0b0e16',
          alpha: isHot ? 0.92 : 0.68,
          shape: 'cel_puff'
        });
      }

      // 2. Blazing additive 1980s Macross radial velocity sparks
      const sparkColors = ['#fff5cc', '#ffd166', '#ff8c38', primaryColor || '#ff5c4d'];
      for (let i = 0; i < sparkCount; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(95, 390) * (1 + (sc - 1) * 0.16);
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-spread * 0.6, spread * 0.6),
          y: y + HB.RNG.vfxRange(-spread * 0.6, spread * 0.6),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(1.4, 2.6),
          size: HB.RNG.vfxRange(2.4, 5.2) * (1 + (sc - 1) * 0.14),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.32, 0.84) * (1 + (sc - 1) * 0.12),
          color: sparkColors[i % sparkColors.length],
          alpha: 0.98,
          shape: 'spark',
          additive: true
        });
      }

      // 3. Tumbling hand-inked angular hull plating shards
      for (let i = 0; i < debrisCount; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(55, 225) * (1 + (sc - 1) * 0.14);
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-spread * 0.8, spread * 0.8),
          y: y + HB.RNG.vfxRange(-spread * 0.8, spread * 0.8),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.85, 1.55),
          size: HB.RNG.vfxRange(3.2, 6.8) * (1 + (sc - 1) * 0.18),
          endSize: HB.RNG.vfxRange(1.6, 3.2),
          life: HB.RNG.vfxRange(0.65, 1.35) * (1 + (sc - 1) * 0.1),
          color: i % 3 === 0 ? (primaryColor || '#b8c4d4') : i % 2 === 0 ? '#cfd9e6' : '#586475',
          strokeColor: INK,
          alpha: 0.94,
          shape: 'debris',
          spin: HB.RNG.vfxRange(-9, 9)
        });
      }
    }

    spawnShrapnelMuzzle(x, y, angle) {
      // Compact heavy cannon thump at barrel mouth (main airburst crack pops ~35px ahead!)
      this.spawnLightFlash(x, y, 28, '#fbbf24', 0.08, 0.55);
      for (let i = 0; i < 6; i++) {
        const a = angle + HB.RNG.vfxRange(-0.34, 0.34);
        const spd = HB.RNG.vfxRange(120, 260);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 7.5,
          size: HB.RNG.vfxRange(1.5, 2.8),
          endSize: 0.25,
          life: HB.RNG.vfxRange(0.06, 0.12),
          color: i < 2 ? '#fffbeb' : '#fbbf24',
          alpha: 0.94,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnCanisterCrack(x, y, angle, mvx, mvy, coneHalfAngle) {
      // Iconic "Canister Crack" airburst ~35px off the nose: crisp ring, orange-gold flash, 2 split cel shell halves & 12 sparks!
      const half = coneHalfAngle || 0.24;
      this.spawnRing(x, y, 3.5, 28.0, '#fde68a', 0.18, 2.3);
      this.spawnLightFlash(x, y, 48, '#f97316', 0.12, 0.86);

      // Two cel-inked tumbling split canister shell halves peeling off port & starboard
      for (let side = -1; side <= 1; side += 2) {
        const sa = angle + side * HB.RNG.vfxRange(0.88, 1.18);
        const spd = HB.RNG.vfxRange(125, 185);
        this.spawnParticle({
          x,
          y,
          vx: (mvx || 0) * 0.28 + Math.cos(sa) * spd,
          vy: (mvy || 0) * 0.28 + Math.sin(sa) * spd,
          drag: 1.6,
          size: 3.8,
          endSize: 3.4,
          life: HB.RNG.vfxRange(0.50, 0.72),
          angle,
          spin: side * HB.RNG.vfxRange(12.0, 18.5),
          color: '#94a3b8',
          coreColor: '#f97316',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'canister_half'
        });
      }

      // Cone-spanning hot canister ignition sparks
      for (let i = 0; i < 12; i++) {
        const a = angle + HB.RNG.vfxRange(-half * 1.25, half * 1.25);
        const spd = HB.RNG.vfxRange(140, 310);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 5.4,
          size: HB.RNG.vfxRange(1.8, 3.2),
          endSize: 0.25,
          life: HB.RNG.vfxRange(0.09, 0.18),
          color: i < 3 ? '#ffffff' : i % 2 === 0 ? '#fbbf24' : '#f97316',
          alpha: 0.96,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnShrapnelCoolSlag(x, y, vx, vy, angle, spin) {
      // Brief harmless dark tumbling steel shard at max 340m range so misses visually cool out cleanly
      this.spawnParticle({
        x,
        y,
        vx: (vx || 0) * 0.34,
        vy: (vy || 0) * 0.34,
        drag: 2.2,
        size: 3.6,
        endSize: 2.2,
        life: 0.26,
        angle: angle || 0,
        spin: (spin || 10) * 0.8,
        color: '#475569',
        strokeColor: INK,
        alpha: 0.82,
        shape: 'debris'
      });
    }

    spawnShrapnelImpact(x, y, normalAngle) {
      // Punchy close-quarters buckshot crunch: tight gold ring + directional white-amber spark spray
      this.spawnRing(x, y, 2.5, 18.0, '#fbbf24', 0.15, 2.0);
      this.spawnLightFlash(x, y, 28, '#fb923c', 0.10, 0.78);
      for (let i = 0; i < 6; i++) {
        const a = normalAngle + HB.RNG.vfxRange(-1.35, 1.35);
        const spd = HB.RNG.vfxRange(90, 210);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.RNG.vfxRange(1.5, 2.5),
          endSize: 0.25,
          life: HB.RNG.vfxRange(0.12, 0.22),
          color: i === 0 ? '#ffffff' : i < 4 ? '#fbbf24' : '#f97316',
          alpha: 0.96,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnConeWave(x, y, angle, halfAngle, range, color, coreColor, life) {
      const dur = life || 0.24;
      this.coneWaves.push({
        x,
        y,
        angle,
        halfAngle,
        range,
        color: color || '#48d6ff',
        coreColor: coreColor || '#ebfcff',
        life: dur,
        maxLife: dur
      });

      // Shimmering electromagnetic spark spray along the forward wave cone
      for (let i = 0; i < 14; i++) {
        const a = angle + HB.RNG.vfxRange(-halfAngle, halfAngle);
        const spd = HB.RNG.vfxRange(180, 420);
        this.spawnParticle({
          x: x + Math.cos(a) * 14,
          y: y + Math.sin(a) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: HB.RNG.vfxRange(1.8, 3.6),
          endSize: 0.3,
          life: HB.RNG.vfxRange(0.16, 0.32),
          color: i % 3 === 0 ? '#ffffff' : color || '#48d6ff',
          alpha: 0.92,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnOrbWake(x, y, color, radius) {
      const r = radius || 15;
      const a = HB.RNG.vfx() * HB.Math.TWO_PI;
      const offsetR = HB.RNG.vfxRange(0, r * 0.6);
      const spd = HB.RNG.vfxRange(10, 36);
      this.spawnParticle({
        x: x + Math.cos(a) * offsetR,
        y: y + Math.sin(a) * offsetR,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.3,
        size: HB.RNG.vfxRange(1.8, 3.4),
        endSize: 0.3,
        life: HB.RNG.vfxRange(0.2, 0.38),
        color: HB.RNG.vfx() < 0.25 ? '#b8f3ff' : color || '#25b8d9',
        alpha: 0.56
      });
    }

    spawnPlasmaOrbBurst(x, y, splashRadius, color) {
      this._spawnExplosionPreset(x, y, splashRadius, color, EXPLOSION_PRESETS.plasmaOrb);
    }

    spawnMineExplosion(x, y, splashRadius) {
      this._spawnExplosionPreset(x, y, splashRadius, null, EXPLOSION_PRESETS.mine);
    }

    spawnMineFizzle(x, y) {
      this._spawnExplosionPreset(x, y, 0, null, EXPLOSION_PRESETS.mineFizzle);
    }

    spawnFlakAirburst(x, y, splashRadius) {
      this._spawnExplosionPreset(x, y, splashRadius, null, EXPLOSION_PRESETS.flakAirburst);
    }

    /** Matte Slate AA Flak detonation: crisp readable naval shrapnel wall (controlled alpha so multi-turret bursts never white out) */
    spawnMatteSlateFlak(x, y, splashRadius) {
      const r = splashRadius || 62;
      // Crisp bright amber-gold shockwave contour (unmistakable AA flak ring against deep space)
      this.spawnRing(x, y, 8, r * 0.96, 'rgba(251, 191, 36, 0.86)', 0.28, 2.4);
      if (typeof this.spawnLightFlash === 'function') {
        this.spawnLightFlash(x, y, r * 1.05, '#fbbf24', 0.22, 0.26);
      }

      // 6 lingering naval flak smoke puffs (classic OVA/WWII flak cloud read)
      for (let i = 0; i < 6; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const dist = HB.RNG.vfxRange(0, r * 0.28);
        const spd = HB.RNG.vfxRange(16, 36);
        this.spawnParticle({
          x: x + Math.cos(a) * dist,
          y: y + Math.sin(a) * dist,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.0,
          size: HB.RNG.vfxRange(14.0, 21.0),
          endSize: HB.RNG.vfxRange(30.0, 46.0),
          life: HB.RNG.vfxRange(0.85, 1.25),
          color: i % 2 === 0 ? '#64748b' : '#475569',
          alpha: 0.72,
          shape: 'flak_wisp'
        });
      }

      // Crisp bright amber-white core crack (non-additive so overlapping bursts stay clean)
      this.spawnParticle({
        x,
        y,
        vx: 0,
        vy: 0,
        drag: 1.0,
        size: r * 0.56,
        endSize: r * 0.78,
        life: 0.20,
        color: '#fbbf24',
        coreColor: '#ffffff',
        alpha: 0.94,
        shape: 'flak_core'
      });

      // 10 tumbling angular matte iron/steel shrapnel chips cooling from hot amber -> slate
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * HB.Math.TWO_PI + HB.RNG.vfxRange(-0.34, 0.34);
        const spd = HB.RNG.vfxRange(62, 152);
        this.spawnParticle({
          x: x + Math.cos(a) * 4,
          y: y + Math.sin(a) * 4,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.5,
          size: HB.RNG.vfxRange(3.0, 5.0),
          endSize: HB.RNG.vfxRange(1.8, 3.2),
          life: HB.RNG.vfxRange(0.54, 0.90),
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-13, 13),
          color: i % 2 === 0 ? '#64748b' : '#94a3b8',
          coreColor: '#f59e0b',
          alpha: 0.94,
          shape: 'flak_chip'
        });
      }

      // 9 bright amber-gold shrapnel sparks
      for (let i = 0; i < 9; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(125, 220);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.5,
          size: HB.RNG.vfxRange(1.7, 2.7),
          endSize: 0.35,
          life: HB.RNG.vfxRange(0.18, 0.32),
          color: i < 3 ? '#fef3c7' : '#f59e0b',
          alpha: 0.90,
          shape: 'spark',
          additive: false
        });
      }
    }

    /** Compact metallic shrapnel hit sparks for Matte Slate Flak ticks (replaces giant orange cel_puff fireballs) */
    spawnMatteSlateImpact(x, y, normalAngle) {
      for (let i = 0; i < 4; i++) {
        const a = normalAngle + HB.RNG.vfxRange(-1.25, 1.25);
        const spd = HB.RNG.vfxRange(75, 165);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.2,
          size: HB.RNG.vfxRange(1.3, 2.2),
          endSize: 0.25,
          life: HB.RNG.vfxRange(0.11, 0.20),
          color: i === 0 ? '#fed7aa' : i < 3 ? '#d97706' : '#94a3b8',
          alpha: 0.80,
          shape: 'spark',
          additive: false
        });
      }
    }

    spawnVortexBloom(x, y, radius) {
      const r = radius || 145;
      this.spawnRing(x, y, r * 0.95, 16, '#9b7bff', 0.38, 3.2);
      this.spawnRing(x, y, 8, r * 0.72, rgba(176, 138, 255, 0.78), 0.32, 2.2);
      for (let i = 0; i < 18; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const startR = HB.RNG.vfxRange(r * 0.35, r * 0.9);
        const px = x + Math.cos(a) * startR;
        const py = y + Math.sin(a) * startR;
        const spd = HB.RNG.vfxRange(90, 210);
        this.spawnParticle({
          x: px,
          y: py,
          vx: -Math.cos(a) * spd + Math.sin(a) * spd * 0.45,
          vy: -Math.sin(a) * spd - Math.cos(a) * spd * 0.45,
          drag: 1.8,
          size: HB.RNG.vfxRange(2.2, 4.4),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.28, 0.56),
          color: i % 3 === 0 ? '#f0e8ff' : i % 2 === 0 ? '#9b7bff' : '#5ce1ff',
          alpha: 0.9,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnTetherSnap(x, y) {
      this.spawnRing(x, y, 4, 28, '#9b7bff', 0.2, 2.0);
      for (let i = 0; i < 10; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(60, 180);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.RNG.vfxRange(1.8, 3.4),
          endSize: 0.3,
          life: HB.RNG.vfxRange(0.16, 0.3),
          color: i % 2 === 0 ? '#b8f4ff' : '#9b7bff',
          alpha: 0.92,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnRockImpact(x, y, normalAngle, isMonolith) {
      const count = isMonolith ? 7 : 9;
      const colors = isMonolith
        ? ['#a8b6c7', '#6d7b8c', '#dce6f2']
        : ['#b8a58e', '#8e7d69', '#ffd18a'];
      for (let i = 0; i < count; i++) {
        const a = normalAngle + HB.RNG.vfxRange(-1.15, 1.15);
        const spd = HB.RNG.vfxRange(55, 195);
        const isChip = i % 2 === 0;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isChip ? 2.4 : 3.4,
          size: isChip ? HB.RNG.vfxRange(2.4, 4.4) : HB.RNG.vfxRange(1.8, 3.4),
          endSize: 0.6,
          life: HB.RNG.vfxRange(0.2, 0.46),
          color: colors[i % colors.length],
          strokeColor: isChip ? '#0a0d14' : null,
          alpha: 0.92,
          shape: isChip ? 'debris' : 'spark',
          spin: isChip ? HB.RNG.vfxRange(-8, 8) : 0,
          additive: !isChip
        });
      }
      this.spawnRing(x, y, 3, isMonolith ? 18 : 22, isMonolith ? '#8b99ac' : '#c9b498', 0.18, 1.6);
    }

    spawnAsteroidSplit(x, y, radius) {
      const r = radius || 80;
      this.spawnRing(x, y, 10, r * 1.45, '#d6bf9e', 0.45, 2.8);
      const colors = ['#c4b197', '#8f7f6b', '#6d6256', '#ffd28a', '#9eaab8'];
      for (let i = 0; i < 28; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(35, 210);
        const isDust = i % 3 === 0;
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-r * 0.35, r * 0.35),
          y: y + HB.RNG.vfxRange(-r * 0.35, r * 0.35),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isDust ? 1.5 : 1.7,
          size: isDust ? HB.RNG.vfxRange(6, 11) : HB.RNG.vfxRange(3.2, 6.2),
          endSize: isDust ? HB.RNG.vfxRange(13, 20) : 1.2,
          life: isDust ? HB.RNG.vfxRange(0.55, 1.0) : HB.RNG.vfxRange(0.45, 0.88),
          color: colors[i % colors.length],
          coreColor: isDust ? '#d8c5aa' : null,
          strokeColor: '#0a0d14',
          alpha: isDust ? 0.42 : 0.94,
          shape: isDust ? 'cel_puff' : 'debris',
          spin: isDust ? 0 : HB.RNG.vfxRange(-7, 7)
        });
      }
    }

    spawnAsteroidShatter(x, y, radius) {
      const r = radius || 42;
      this.spawnRing(x, y, 6, r * 1.7, '#bda88e', 0.38, 2.2);
      const colors = ['#b4a28b', '#7f7160', '#5c544b', '#d9c6ab'];
      for (let i = 0; i < 22; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(30, 185);
        const isDust = i % 2 === 0;
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-r * 0.3, r * 0.3),
          y: y + HB.RNG.vfxRange(-r * 0.3, r * 0.3),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isDust ? 1.6 : 1.9,
          size: isDust ? HB.RNG.vfxRange(5, 9.5) : HB.RNG.vfxRange(2.6, 5.2),
          endSize: isDust ? HB.RNG.vfxRange(11, 17) : 1.0,
          life: isDust ? HB.RNG.vfxRange(0.48, 0.88) : HB.RNG.vfxRange(0.38, 0.72),
          color: colors[i % colors.length],
          coreColor: isDust ? '#d4c0a4' : null,
          strokeColor: '#0a0d14',
          alpha: isDust ? 0.4 : 0.92,
          shape: isDust ? 'cel_puff' : 'debris',
          spin: isDust ? 0 : HB.RNG.vfxRange(-8, 8)
        });
      }
    }

    spawnDockWarpFlash(x, y) {
      this.spawnRing(x, y, 8, 92, '#52e5b7', 0.55, 3.2);
      this.spawnRing(x, y, 4, 56, '#d9fff3', 0.36, 2.0);
      for (let i = 0; i < 22; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(45, 220);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.6,
          size: HB.RNG.vfxRange(2.2, 4.8),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.28, 0.62),
          color: i % 3 === 0 ? '#ffffff' : '#52e5b7',
          alpha: 0.94
        });
      }
    }

    /** Blinding cyan-white Tachyon Flash Lance with radial lens burst & lingering dissipation trail */
    spawnFlashLance(x1, y1, x2, y2, color, coreColor, life, width, hitType) {
      const dur = life || 0.28;
      this.flashLances.push({
        x1,
        y1,
        x2,
        y2,
        color: color || '#62e8ff',
        coreColor: coreColor || '#ffffff',
        life: dur,
        maxLife: dur,
        width: width || 9.0,
        hitType: hitType || 'none'
      });

      // Radial lens-burst ring & 3-frame dynamic light wash at aperture + impact
      this.spawnLightFlash(x1, y1, 86, color || '#62e8ff', 0.14, 0.50);
      this.spawnLightFlash(x2, y2, 108, color || '#62e8ff', 0.16, 0.55);
      this.spawnRing(x1, y1, 5, 42, '#9cf4ff', 0.22, 2.8);
      this.spawnRing(x1, y1, 3, 24, '#ffffff', 0.14, 2.0);
      const beamAngle = Math.atan2(y2 - y1, x2 - x1);
      for (let i = 0; i < 12; i++) {
        const a = beamAngle + HB.RNG.vfxRange(-0.85, 0.85);
        const spd = HB.RNG.vfxRange(80, 260);
        this.spawnParticle({
          x: x1,
          y: y1,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.5,
          size: HB.RNG.vfxRange(2.0, 4.2),
          endSize: 0.3,
          life: HB.RNG.vfxRange(0.14, 0.3),
          color: i % 2 === 0 ? '#ffffff' : color || '#62e8ff',
          alpha: 0.95
        });
      }

      // Impact radial lens burst when lance terminates on ship, shield, or rock
      if (hitType && hitType !== 'none') {
        this.spawnRing(x2, y2, 6, hitType === 'shield' ? 56 : 44, '#7beeff', 0.28, 3.2);
        this.spawnRing(x2, y2, 3, 28, '#ffffff', 0.16, 2.2);
        for (let i = 0; i < 16; i++) {
          const a = HB.RNG.vfx() * HB.Math.TWO_PI;
          const spd = HB.RNG.vfxRange(75, 290);
          this.spawnParticle({
            x: x2,
            y: y2,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 3.4,
            size: HB.RNG.vfxRange(2.0, 4.6),
            endSize: 0.3,
            life: HB.RNG.vfxRange(0.18, 0.38),
            color: i % 3 === 0 ? '#ffffff' : '#62e8ff',
            alpha: 0.96
          });
        }
      }
    }

    /** Trailing glowing teal-cyan embers behind MK-II Plasma Mortar shell */
    spawnMortarEmber(x, y, backAngle, color) {
      const a = backAngle + HB.RNG.vfxRange(-0.5, 0.5);
      const spd = HB.RNG.vfxRange(24, 88);
      this.spawnParticle({
        x: x + HB.RNG.vfxRange(-5, 5),
        y: y + HB.RNG.vfxRange(-5, 5),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.0,
        size: HB.RNG.vfxRange(2.2, 4.6),
        endSize: 0.4,
        life: HB.RNG.vfxRange(0.26, 0.5),
        color: HB.RNG.vfx() < 0.35 ? '#ebfffe' : color || '#22e3d0',
        alpha: 0.84
      });
    }

    /** Expanding double-ring cyan-teal shield-shock wave for MK-II Plasma Mortar (82m) */
    spawnPlasmaMortarBurst(x, y, splashRadius, color) {
      const r = splashRadius || 82;
      const c = color || '#22e3d0';
      this.spawnLightFlash(x, y, r * 1.9, c, 0.22, 0.54);
      this.spawnRing(x, y, 10, r, c, 0.42, 4.0);
      this.spawnRing(x, y, 6, r * 0.72, '#8ef8ff', 0.32, 2.8);
      this.spawnRing(x, y, 4, r * 0.42, '#ffffff', 0.2, 2.2);
      for (let i = 0; i < 28; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(70, 320);
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-7, 7),
          y: y + HB.RNG.vfxRange(-7, 7),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.8,
          size: HB.RNG.vfxRange(2.4, 5.8),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.24, 0.54),
          color: i % 3 === 0 ? '#ffffff' : i % 2 === 0 ? c : '#5ce1ff',
          alpha: 0.96
        });
      }
    }

    /** Sideways pale-steel metallic ricochet sparks when light shots glance off thick armor (pen < 35%) */
    spawnArmorGlance(x, y, normalAngle) {
      const tangentA = (normalAngle || 0) + Math.PI * 0.5;
      for (let i = 0; i < 7; i++) {
        const side = i % 2 === 0 ? 1 : -1;
        const a = tangentA + (side > 0 ? 0 : Math.PI) + HB.RNG.vfxRange(-0.28, 0.28);
        const spd = HB.RNG.vfxRange(115, 250);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.RNG.vfxRange(1.5, 2.5),
          endSize: 0.3,
          life: HB.RNG.vfxRange(0.14, 0.28),
          color: i % 3 === 0 ? '#ffffff' : '#cbd5e1',
          alpha: 0.9
        });
      }
    }

    /** Heavy amber slag burst + cel-shaded steel armor chips when heavy hits crack intact armor (pen >= 35%) */
    spawnArmorCrack(x, y, normalAngle, isHeavy) {
      const baseA = normalAngle || 0;
      const count = isHeavy ? 20 : 11;
      this.spawnLightFlash(x, y, isHeavy ? 72 : 42, '#fbbf24', isHeavy ? 0.14 : 0.09, isHeavy ? 0.46 : 0.30);
      this.spawnRing(x, y, 4, isHeavy ? 42 : 24, '#fbbf24', isHeavy ? 0.28 : 0.20, isHeavy ? 3.2 : 2.2);
      for (let i = 0; i < count; i++) {
        const a = baseA + HB.RNG.vfxRange(-1.15, 1.15);
        const spd = HB.RNG.vfxRange(isHeavy ? 75 : 55, isHeavy ? 245 : 165);
        const isChip = i % 3 === 0;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isChip ? 2.1 : 3.2,
          size: isChip ? HB.RNG.vfxRange(3.2, 5.0) : HB.RNG.vfxRange(1.8, 3.4),
          endSize: isChip ? 2.2 : 0.3,
          life: HB.RNG.vfxRange(0.24, isChip ? 0.56 : 0.40),
          color: isChip ? '#f59e0b' : i % 2 === 0 ? '#fef08a' : '#fb923c',
          alpha: 0.95
        });
      }
    }

    /** Restrained low-glare naval flak muzzle pop + ejected brass casing for Flak Cannon */
    spawnRotaryMuzzle(x, y, angle, shipVx, shipVy, sideSign, spoolLevel) {
      const sp = HB.Math.clamp(spoolLevel || 0, 0, 1);
      this.spawnLightFlash(x, y, 22 + sp * 10, '#c25e1a', 0.055, 0.18 + sp * 0.08);
      const count = sp > 0.5 ? 4 : 3;
      for (let i = 0; i < count; i++) {
        const a = angle + HB.RNG.vfxRange(-0.38, 0.38);
        const spd = HB.RNG.vfxRange(95, 210 + sp * 60);
        this.spawnParticle({
          x,
          y,
          vx: shipVx * 0.2 + Math.cos(a) * spd,
          vy: shipVy * 0.2 + Math.sin(a) * spd,
          drag: 7.5,
          size: HB.RNG.vfxRange(1.5, 2.8 + sp * 0.8),
          endSize: 0.25,
          life: HB.RNG.vfxRange(0.045, 0.09),
          color: i === 0 ? '#fed7aa' : i % 2 === 0 ? '#d97706' : '#9a5425',
          alpha: 0.80,
          additive: false
        });
      }
      // Ejected matte brass shell casing glinting outward
      const ejectAngle = angle + (sideSign || 1) * HB.RNG.vfxRange(1.4, 2.0);
      const ejectSpd = HB.RNG.vfxRange(55, 105);
      this.spawnParticle({
        x,
        y,
        vx: shipVx * 0.5 + Math.cos(ejectAngle) * ejectSpd,
        vy: shipVy * 0.5 + Math.sin(ejectAngle) * ejectSpd,
        drag: 1.4,
        size: 2.1,
        endSize: 1.4,
        life: HB.RNG.vfxRange(0.28, 0.46),
        color: '#ca8a42',
        alpha: 0.72
      });
    }

    /** Crisp slender booster contrail for MK-II Siege Torpedo */
    spawnTorpedoTrail(x, y, backAngle, ignited) {
      this._spawnTrail(x, y, backAngle, ignited, TRAIL_PRESETS.torpedo);
    }

    /** Massive fiery seismic explosion for MK-II Siege Torpedo */
    spawnSiegeTorpedoExplosion(x, y, splashRadius) {
      this._spawnExplosionPreset(x, y, splashRadius, null, EXPLOSION_PRESETS.siegeTorpedo);
    }

    /** Star Trek shiny crimson-red antimatter detonation for Capital Photon Torpedo */
    spawnPhotonTorpedoExplosion(x, y, splashRadius) {
      this._spawnExplosionPreset(x, y, splashRadius, null, EXPLOSION_PRESETS.photonTorpedo);
    }

    /** Crisp slender white-orange contrail exhaust for MK-II MLRS Barrage */
    spawnMlrsTrail(x, y, backAngle, ignited) {
      this._spawnTrail(x, y, backAngle, ignited, TRAIL_PRESETS.mlrs);
    }

    /** Snappy fiery 42m corridor explosion for MK-II MLRS Barrage */
    spawnMlrsExplosion(x, y, splashRadius) {
      this._spawnExplosionPreset(x, y, splashRadius, null, EXPLOSION_PRESETS.mlrs);
    }

    /** Fiery orange-white re-entry plasma streaks peeling off a ship's velocity leading edge inside upper atmosphere */
    spawnReentryStreak(x, y, velAngle, shipVx, shipVy, shipRadius, intensity) {
      const inten = HB.Math.clamp(intensity || 0.5, 0.1, 1);
      const rad = shipRadius || 24;
      const fwdX = Math.cos(velAngle);
      const fwdY = Math.sin(velAngle);
      const perpX = -fwdY;
      const perpY = fwdX;
      const count = inten > 0.65 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const sideOff = HB.RNG.vfxRange(-rad * 0.82, rad * 0.82);
        const leadOff = rad * (0.45 + HB.RNG.vfx() * 0.45);
        const px = x + fwdX * leadOff + perpX * sideOff;
        const py = y + fwdY * leadOff + perpY * sideOff;
        const backAng = velAngle + Math.PI + HB.RNG.vfxRange(-0.26, 0.26);
        const spd = HB.RNG.vfxRange(120, 260) * (0.7 + inten * 0.5);
        this.spawnParticle({
          x: px,
          y: py,
          vx: shipVx * 0.25 + Math.cos(backAng) * spd,
          vy: shipVy * 0.25 + Math.sin(backAng) * spd,
          drag: 2.2,
          size: HB.RNG.vfxRange(2.2, 4.6) * (0.75 + inten * 0.45),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.16, 0.34),
          color: i === 0 ? '#fff5d6' : HB.RNG.vfx() < 0.5 ? '#ffaa44' : '#ff6b2b',
          alpha: 0.82 + inten * 0.16,
          shape: 'spark',
          additive: true
        });
      }
    }

    /** Dramatic atmospheric scorch burst when a ship bounces off the planetary surface */
    spawnPlanetSurfaceImpact(x, y, outNormalAngle, shipScale) {
      const sc = HB.Math.clamp(shipScale || 1.0, 1.0, 6.0);
      const radMult = 1 + (sc - 1) * 0.28;
      this.spawnRing(x, y, 8 * radMult, 78 * radMult, '#ff8a3d', 0.44, 3.4);
      this.spawnRing(x, y, 5 * radMult, 46 * radMult, '#fff2c2', 0.26, 2.2);
      const colors = ['#fff5d6', '#ffb84d', '#ff7b38', '#ff5232', '#64d2ff'];
      for (let i = 0; i < 26; i++) {
        const a = outNormalAngle + HB.RNG.vfxRange(-1.25, 1.25);
        const spd = HB.RNG.vfxRange(70, 310) * (1 + (sc - 1) * 0.12);
        this.spawnParticle({
          x: x + HB.RNG.vfxRange(-8, 8),
          y: y + HB.RNG.vfxRange(-8, 8),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(1.8, 3.2),
          size: HB.RNG.vfxRange(2.4, 5.8) * (1 + (sc - 1) * 0.1),
          endSize: 0.5,
          life: HB.RNG.vfxRange(0.28, 0.72),
          color: colors[i % colors.length],
          alpha: 0.94,
          shape: i % 3 === 0 ? 'cel_puff' : 'spark',
          coreColor: i % 3 === 0 ? '#fff5d6' : null,
          strokeColor: i % 3 === 0 ? '#0b0e16' : null,
          additive: i % 3 !== 0
        });
      }
    }

    /** Crisp atmospheric entry burn-up flash when a projectile strikes the planet surface */
    spawnPlanetEntryBurn(x, y, outNormalAngle, accentColor) {
      this.spawnRing(x, y, 4, 32, '#ff9848', 0.26, 2.2);
      for (let i = 0; i < 10; i++) {
        const a = outNormalAngle + HB.RNG.vfxRange(-1.1, 1.1);
        const spd = HB.RNG.vfxRange(55, 195);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.0,
          size: HB.RNG.vfxRange(1.8, 3.8),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.16, 0.38),
          color: i % 3 === 0 ? '#fff5d6' : i % 2 === 0 ? '#ff8438' : accentColor || '#ffb84d',
          alpha: 0.92,
          shape: 'spark',
          additive: true
        });
      }
    }

    /** Burst glowing curved barrier shards radially outward when a Q-Shield breaks */
    spawnShieldShatter(x, y, shipAngle, shieldRadius, frontHalfRad, shieldColor, dualArcs) {
      const sr = shieldRadius || 48;
      const half = frontHalfRad || Math.PI * 0.5;
      const arcOffsets = dualArcs ? [0, Math.PI] : [0];
      const pieces = sr > 95 ? 9 : sr > 60 ? 7 : 6;
      const pieceSpan = (half * 2) / pieces;
      const col = shieldColor || '#4cc9f0';
      for (let ai = 0; ai < arcOffsets.length; ai++) {
        const baseA = shipAngle + arcOffsets[ai];
        for (let i = 0; i < pieces; i++) {
          const midA = baseA - half + (i + 0.5) * pieceSpan;
          const spd = HB.RNG.vfxRange(95, 225);
          this.shieldShards.push({
            x: x + Math.cos(midA) * sr,
            y: y + Math.sin(midA) * sr,
            vx: Math.cos(midA) * spd + HB.RNG.vfxRange(-28, 28),
            vy: Math.sin(midA) * spd + HB.RNG.vfxRange(-28, 28),
            angle: midA,
            spin: HB.RNG.vfxRange(-5.5, 5.5),
            radius: sr,
            arcSpan: pieceSpan * HB.RNG.vfxRange(0.58, 0.86),
            color: col,
            life: HB.RNG.vfxRange(0.36, 0.62),
            maxLife: 0.62
          });
        }
      }
      this.spawnRing(x, y, sr * 0.92, sr * 1.48, '#ffffff', 0.24, 3.0);
    }

    /** Capital ECM Countermeasure Pulse: concentric indigo/cyan interference rings + static sparks */
    spawnEcmPulse(x, y, radius) {
      const r = radius || 860;
      this.spawnRing(x, y, 42, r, '#38bdf8', 0.62, 5.5);
      this.spawnRing(x, y, 28, r * 0.82, '#818cf8', 0.48, 3.5);
      this.spawnRing(x, y, 18, r * 0.56, '#e0f2fe', 0.34, 2.5);
      for (let i = 0; i < 32; i++) {
        const a = (i / 32) * HB.Math.TWO_PI + HB.RNG.vfxRange(-0.08, 0.08);
        const spd = HB.RNG.vfxRange(220, 560);
        this.spawnParticle({
          x: x + Math.cos(a) * 34,
          y: y + Math.sin(a) * 34,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 1.8,
          size: HB.RNG.vfxRange(3.2, 6.4),
          endSize: 0.6,
          life: HB.RNG.vfxRange(0.32, 0.64),
          color: i % 2 === 0 ? '#38bdf8' : '#a5b4fc',
          alpha: 0.88
        });
      }
    }

    /** Stealth Cloak Field phase shimmer ripple (violet-cyan refraction burst on cloak / decloak) */
    spawnCloakRipple(x, y, radius, engaging) {
      const r = radius || 130;
      const colA = engaging ? '#a78bfa' : '#f472b6';
      const colB = engaging ? '#38bdf8' : '#fde68a';
      this.spawnRing(x, y, engaging ? r * 1.15 : 18, engaging ? 16 : r * 1.25, colA, 0.36, 3.2);
      this.spawnRing(x, y, engaging ? r * 0.78 : 28, engaging ? 10 : r * 0.92, colB, 0.28, 2.0);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * HB.Math.TWO_PI + HB.RNG.vfxRange(-0.1, 0.1);
        const spd = engaging ? HB.RNG.vfxRange(-140, -55) : HB.RNG.vfxRange(95, 220);
        const startR = engaging ? r * 0.95 : r * 0.32;
        this.spawnParticle({
          x: x + Math.cos(a) * startR,
          y: y + Math.sin(a) * startR,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.4,
          size: HB.RNG.vfxRange(2.4, 4.6),
          endSize: 0.4,
          life: HB.RNG.vfxRange(0.24, 0.44),
          color: i % 2 === 0 ? colA : colB,
          alpha: 0.78
        });
      }
    }

    /** Multi-stage critical death cascade for Corvettes, Frigates, Destroyers, Cruisers & Freighters culminating in chunky split hulks */
    spawnCapitalDeathCascade(ship, spriteSnap, onFinalDetonate, attacker) {
      if (!ship) return;
      const isCruiser = ship.def.shipClass === 'Cruiser';
      const isDestroyer = ship.def.shipClass === 'Destroyer';
      const isFreighter = Boolean(ship.isFreighter || ship.def.shipClass === 'Freighter');
      const isFrigate = isCruiser || isDestroyer || ship.def.shipClass === 'Frigate' || ship.def.shipClass === 'Bastion';
      const duration = isCruiser ? 1.62 : isDestroyer ? 1.32 : isFrigate ? 1.18 : isFreighter ? 1.05 : 0.82;
      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[ship.def.id]) ||
        Math.round((ship.body.radius || 90) * 2.9);

      const detachedMap = {};
      if (ship.detachedParts) {
        const ks = Object.keys(ship.detachedParts);
        for (let i = 0; i < ks.length; i++) {
          if (ship.detachedParts[ks[i]]) detachedMap[ks[i]] = true;
        }
      }
      const shatteredMap = {};
      if (ship.shatteredParts) {
        const sk = Object.keys(ship.shatteredParts);
        for (let i = 0; i < sk.length; i++) {
          if (ship.shatteredParts[sk[i]]) shatteredMap[sk[i]] = true;
        }
      }

      const mountSnaps = HB.HullParts ? HB.HullParts.snapshotMounts(ship) : [];
      const layout = HB.HullParts
        ? HB.HullParts.getShipLayout(ship.def.id, ship.def.shipClass, ship.hullBreakSeed || 1, ship.factionId)
        : null;

      // Pick 1-2 still-attached outer chunks to shear off mid-cascade for dramatic progressive breakup!
      const midShearQueue = [];
      if (layout && (isCruiser || isFrigate || isFreighter)) {
        const detKeys = layout.detachableKeys || ['left', 'right', 'front', 'rear'];
        const candidates = detKeys.filter((k) => layout.parts[k] && !detachedMap[k]);
        const wantCount = isCruiser ? 2 : isDestroyer ? 2 : 1;
        for (let si = 0; si < wantCount && candidates.length > 0; si++) {
          const pickIdx = Math.floor(HB.RNG.vfx() * candidates.length);
          const pickKey = candidates.splice(pickIdx, 1)[0];
          midShearQueue.push({
            key: pickKey,
            atFrac: wantCount === 2 ? (si === 0 ? 0.34 : 0.68) : 0.48,
            done: false
          });
        }
      }

      const cascade = {
        x: ship.body.x,
        y: ship.body.y,
        vx: ship.body.vx * 0.68,
        vy: ship.body.vy * 0.68,
        angle: ship.body.angle,
        spin:
          (ship.body.angularVelocity || 0) * 0.52 +
          (HB.RNG.vfx() < 0.5 ? -1 : 1) * (isCruiser ? 0.14 : isDestroyer ? 0.22 : isFrigate ? 0.24 : 0.44),
        radius: ship.body.radius || (isCruiser ? 590 : isDestroyer ? 320 : isFrigate ? 212 : 92),
        scale: ship.def.scale || (isCruiser ? 22 : isDestroyer ? 11.7 : isFrigate ? 7.8 : 3.4),
        sourceShipId: ship.id || null,
        sourceTeam: ship.team || null,
        sourceAttacker: attacker && attacker !== ship ? attacker : null,
        shipDefId: ship.def.id,
        shipClass: ship.def.shipClass,
        factionId: ship.factionId || 'treaty',
        hullBreakSeed: ship.hullBreakSeed || 1,
        layout,
        detachedParts: detachedMap,
        shatteredParts: shatteredMap,
        midShearQueue,
        mounts: mountSnaps,
        spriteImg: spriteSnap && spriteSnap.img ? spriteSnap.img : null,
        spriteSize: drawSize,
        hullColor: (ship.colors && ship.colors.hull) || '#94a3b8',
        trimColor: (ship.colors && ship.colors.trim) || '#ff7043',
        elapsed: 0,
        duration,
        nextPopAt: 0.04,
        flashTimer: 0.14,
        popsDone: 0,
        onFinalDetonate: typeof onFinalDetonate === 'function' ? onFinalDetonate : null
      };
      this.deathCascades.push(cascade);
      // Immediate first rupture blast so the kill moment feels instantly responsive
      this.spawnHitBurst(
        ship.body.x,
        ship.body.y,
        HB.RNG.vfx() * HB.Math.TWO_PI,
        '#ffd166',
        isCruiser ? 26 : isDestroyer ? 22 : 18,
        isCruiser ? 110 : isDestroyer ? 84 : isFrigate ? 72 : 46
      );
    }

    /** Derive physical hitbox radius, mass, structural HP, and grace timers for a solid drifting hull chunk */
    _initChunkPhysics(chunk) {
      if (!chunk) return chunk;
      const half = (chunk.spriteSize || 120) * 0.5;
      const partDef = chunk.partDef || null;
      const isBite = Boolean(chunk.isBite);

      // Compute tight collision radius matching visible sprite polygon extents (clamped inside opaque hull bounds)
      if (chunk.hitRadius === undefined) {
        let computedR = Math.max(10, (chunk.radius || 40) * (isBite ? 0.24 : 0.34));
        if (partDef && Array.isArray(partDef.poly) && partDef.poly.length >= 3) {
          const cx = HB.Math.clamp(partDef.cx || 0, -0.82, 0.82);
          const cy = HB.Math.clamp(partDef.cy || 0, -0.82, 0.82);
          let distSum = 0;
          for (let i = 0; i < partDef.poly.length; i++) {
            const vx = HB.Math.clamp(partDef.poly[i][0], -0.85, 0.85);
            const vy = HB.Math.clamp(partDef.poly[i][1], -0.85, 0.85);
            distSum += Math.hypot(vx - cx, vy - cy);
          }
          const meanNormR = distSum / partDef.poly.length;
          computedR = meanNormR * half * (isBite ? 0.78 : 0.82);
        }
        chunk.hitRadius = HB.Math.clamp(computedR, 10, Math.max(14, half * 0.44));
      }

      const sc = chunk.shipClass || 'Corvette';
      const isCore = chunk.partKey === 'core_fore' || chunk.partKey === 'core_aft';
      if (chunk.mass === undefined) {
        let baseMass = 95;
        if (sc === 'Cruiser' || (chunk.radius || 0) >= 480) baseMass = 420;
        else if (sc === 'Destroyer') baseMass = 260;
        else if (sc === 'Frigate' || sc === 'Bastion') baseMass = 210;
        else if (sc === 'Freighter') baseMass = 90;
        else if (sc === 'Corvette') baseMass = 95;
        else if (sc === 'Bomber') baseMass = 64;
        else if (sc === 'Fighter') baseMass = 26;
        const sizeMult = isBite ? 0.48 : isCore ? 1.18 : 1.0;
        chunk.mass = Math.max(16, Math.round(baseMass * sizeMult));
      }
      chunk.invMass = chunk.mass > 0 ? 1 / chunk.mass : 0;

      if (chunk.maxHp === undefined) {
        let baseHp = 95;
        if (sc === 'Cruiser' || (chunk.radius || 0) >= 480) baseHp = 340;
        else if (sc === 'Destroyer') baseHp = 240;
        else if (sc === 'Frigate' || sc === 'Bastion') baseHp = 190;
        else if (sc === 'Freighter') baseHp = 95;
        else if (sc === 'Corvette') baseHp = 95;
        else if (sc === 'Bomber') baseHp = 48;
        else if (sc === 'Fighter') baseHp = 24;
        chunk.maxHp = Math.max(14, Math.round(baseHp * (isBite ? 0.52 : isCore ? 1.2 : 1.0)));
      }
      if (chunk.hp === undefined) {
        chunk.hp = chunk.maxHp;
      }

      if (chunk.ownerGraceTimer === undefined) {
        chunk.ownerGraceTimer = (chunk.radius || 0) >= 140 ? 1.15 : 0.85;
      }
      if (chunk.spawnGraceTimer === undefined) {
        chunk.spawnGraceTimer = 0.07;
      }
      if (!chunk.hitCooldowns) {
        chunk.hitCooldowns = Object.create(null);
      }
      if (chunk.hitFlashTimer === undefined) {
        chunk.hitFlashTimer = 0;
      }
      if (chunk.solidCutoffFrac === undefined) {
        chunk.solidCutoffFrac = 0.22;
      }
      return chunk;
    }

    /** Push a chunky broken hull section into the drifting hulks list with cap enforcement */
    _pushHullChunk(chunk) {
      this._initChunkPhysics(chunk);
      const maxHulks = 84;
      if (this.hulks.length >= maxHulks) {
        let oldestIdx = 0;
        let lowestFrac = 2;
        for (let i = 0; i < this.hulks.length; i++) {
          const f = this.hulks[i].life / Math.max(0.1, this.hulks[i].maxLife);
          if (f < lowestFrac) {
            lowestFrac = f;
            oldestIdx = i;
          }
        }
        this.hulks.splice(oldestIdx, 1);
      }
      this.hulks.push(chunk);
    }

    /** Shatter a damaged/slammed drifting hull chunk into flying steel plates, sparks, and a crunch ring */
    shatterHullChunk(index, impactX, impactY, audio, camera) {
      if (index < 0 || index >= this.hulks.length) return false;
      const h = this.hulks[index];
      this.hulks.splice(index, 1);
      if (!h) return false;

      const cx = impactX !== undefined && impactX !== null ? h.x * 0.65 + impactX * 0.35 : h.x;
      const cy = impactY !== undefined && impactY !== null ? h.y * 0.65 + impactY * 0.35 : h.y;
      const hitR = h.hitRadius || 28;
      const isHeavy = hitR >= 65;
      const blastR = HB.Math.clamp(hitR * 1.15, 22, 115);

      this.spawnHitBurst(cx, cy, HB.RNG.vfx() * HB.Math.TWO_PI, '#ff9f43', isHeavy ? 18 : 11, blastR);
      this.spawnRing(cx, cy, blastR * 0.18, blastR * 1.15, '#ffd166', 0.32, isHeavy ? 3.4 : 2.2);

      const shardCount = HB.Math.clamp(Math.round(hitR / 10) + 4, 6, 16);
      const szScale = HB.Math.clamp(hitR / 42, 0.7, 2.3);
      for (let i = 0; i < shardCount; i++) {
        const a = HB.RNG.vfx() * HB.Math.TWO_PI;
        const spd = HB.RNG.vfxRange(85, 240) * Math.min(1.6, 0.75 + szScale * 0.35);
        this.spawnParticle({
          x: cx + HB.RNG.vfxRange(-hitR * 0.32, hitR * 0.32),
          y: cy + HB.RNG.vfxRange(-hitR * 0.32, hitR * 0.32),
          vx: (h.vx || 0) * 0.55 + Math.cos(a) * spd,
          vy: (h.vy || 0) * 0.55 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.75, 1.45),
          size: HB.RNG.vfxRange(3.6, 7.4) * szScale,
          endSize: 1.8,
          life: HB.RNG.vfxRange(0.55, 1.35),
          color: i % 3 === 0 ? h.trimColor || '#ff7043' : i % 2 === 0 ? h.hullColor || '#cbd5e1' : '#475569',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-14, 14)
        });
      }

      if (audio && typeof audio.playExplosion === 'function') {
        audio.playExplosion(HB.Math.clamp(hitR / 95, 0.45, 1.35), cx, cy, camera);
      }
      return true;
    }

    /** Spawn a single chunky sheared-off side part flying off a still-living ship (or mid-cascade) */
    spawnDetachedHullPart(source, partKey, spriteSnap, impactX, impactY, attacker) {
      if (!source || !partKey || !HB.HullParts) return;
      const isShip = Boolean(source.body && source.def);
      const x = isShip ? source.body.x : source.x;
      const y = isShip ? source.body.y : source.y;
      const vx = isShip ? source.body.vx : source.vx || 0;
      const vy = isShip ? source.body.vy : source.vy || 0;
      const angle = isShip ? source.body.angle : source.angle || 0;
      const angVel = isShip ? source.body.angularVelocity || 0 : source.spin || 0;
      const defId = isShip ? source.def.id : source.shipDefId;
      const shipClass = isShip ? source.def.shipClass : source.shipClass;
      const radius = isShip ? source.body.radius : source.radius || 90;
      const sourceShipId = isShip ? source.id || null : source.sourceShipId || null;
      const sourceTeam = isShip ? source.team || null : source.sourceTeam || null;
      const sourceAttacker =
        attacker && attacker !== source ? attacker : !isShip ? source.sourceAttacker || null : null;
      const trimColor = isShip ? (source.colors && source.colors.trim) || '#ff7043' : source.trimColor || '#ff7043';
      const hullColor = isShip ? (source.colors && source.colors.hull) || '#94a3b8' : source.hullColor || '#94a3b8';
      const seed = source.hullBreakSeed || 1;
      const layout = source.layout || HB.HullParts.getShipLayout(defId, shipClass, seed, source.factionId);
      const partDef = layout && layout.parts ? layout.parts[partKey] : null;
      if (!partDef) return;

      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        source.spriteSize ||
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[defId]) ||
        Math.round(radius * 2.8);
      const half = drawSize * 0.5;
      const spriteImg = (spriteSnap && spriteSnap.img) || source.spriteImg || null;

      const cosA = Math.cos(angle);
      const sinA = Math.sin(angle);
      // Part center of mass in local world units (shifted to origin of chunk so it spins around its own center!)
      const pivotLX = partDef.cx * half;
      const pivotLY = partDef.cy * half;
      const worldX = x + cosA * pivotLX - sinA * pivotLY;
      const worldY = y + sinA * pivotLX + cosA * pivotLY;

      // Outward shear direction in ship-local space
      const outLen = Math.max(0.01, Math.hypot(partDef.pushX, partDef.pushY));
      const locPushX = partDef.pushX / outLen;
      const locPushY = partDef.pushY / outLen;
      const wPushX = cosA * locPushX - sinA * locPushY;
      const wPushY = sinA * locPushX + cosA * locPushY;

      const isCruiser = shipClass === 'Cruiser';
      const isDestroyer = shipClass === 'Destroyer';
      const isFrigate = shipClass === 'Frigate';
      const isBomber = shipClass === 'Bomber';
      // Scale separation speed with actual hull half-size so large warships (Frigate 640px, Cruiser 1800px)
      // visibly kick detached flanks well clear of their own shield rings instead of hugging the hull!
      const sizeKick = HB.Math.clamp(half * 0.78, 85, 440);
      const sepSpeed = sizeKick * HB.RNG.vfxRange(0.86, 1.22);
      const spinMag = isCruiser
        ? HB.RNG.vfxRange(0.32, 0.65)
        : isDestroyer
          ? HB.RNG.vfxRange(0.48, 0.92)
          : isFrigate
            ? HB.RNG.vfxRange(0.58, 1.15)
            : isBomber
              ? HB.RNG.vfxRange(1.5, 3.0)
              : HB.RNG.vfxRange(0.75, 1.45);
      const partArc = (partDef && partDef.arc) || partKey;
      const spinSign =
        partArc === 'left' ? -1 : partArc === 'right' ? 1 : HB.RNG.vfx() < 0.5 ? -1 : 1;

      // Collect any mounts sitting physically on this sheared chunk
      const allMounts = isShip ? HB.HullParts.snapshotMounts(source) : source.mounts || [];
      const partMounts = HB.HullParts.filterMountsInPart(allMounts, partDef, half);

      const life = isCruiser ? 14.0 : isDestroyer ? 11.5 : isFrigate ? 11.0 : isBomber ? 5.6 : 7.8;
      this._pushHullChunk({
        x: worldX,
        y: worldY,
        vx: vx * 0.84 + wPushX * sepSpeed + HB.RNG.vfxRange(-18, 18),
        vy: vy * 0.84 + wPushY * sepSpeed + HB.RNG.vfxRange(-18, 18),
        angle,
        spin: angVel * 0.65 + spinSign * spinMag,
        drag: isCruiser ? 0.16 : isFrigate || isDestroyer ? 0.20 : 0.30,
        sourceShipId,
        sourceTeam,
        sourceAttacker,
        partKey,
        partDef,
        shattered: Boolean(source.shatteredParts && source.shatteredParts[partKey]),
        pivotLX,
        pivotLY,
        shipClass,
        spriteImg,
        spriteSize: drawSize,
        radius,
        hullColor,
        trimColor,
        mounts: partMounts,
        smokeTimer: HB.RNG.vfxRange(0.02, 0.08),
        sparkTimer: HB.RNG.vfxRange(0.08, 0.25),
        cookoffTimer: isCruiser || isFrigate || isDestroyer ? HB.RNG.vfxRange(0.75, 2.2) : -1,
        cookoffsLeft: isCruiser ? 2 : isFrigate || isDestroyer ? 1 : 0,
        heatLife: 4.2,
        maxHeatLife: 4.2,
        life,
        maxLife: life
      });

      // Explosive tear right along the fracture seam!
      const seamMidLX = partDef.seamMidX * half;
      const seamMidLY = partDef.seamMidY * half;
      const seamWX = impactX !== undefined && impactX !== null ? (x + cosA * seamMidLX - sinA * seamMidLY) * 0.65 + impactX * 0.35 : x + cosA * seamMidLX - sinA * seamMidLY;
      const seamWY = impactY !== undefined && impactY !== null ? (y + sinA * seamMidLX + cosA * seamMidLY) * 0.65 + impactY * 0.35 : y + sinA * seamMidLX + cosA * seamMidLY;
      const outAng = Math.atan2(wPushY, wPushX);
      const blastR = HB.Math.clamp(radius * 0.36, 26, 130);
      this.spawnHitBurst(seamWX, seamWY, outAng, '#ff8b38', isCruiser ? 22 : isFrigate || isDestroyer ? 18 : 14, blastR);
      this.spawnRing(seamWX, seamWY, blastR * 0.2, blastR * 1.15, '#ffd166', 0.36, isCruiser ? 4.2 : 2.8);

      // Extra chunky metal rivets/plates bursting from the sheared bulkhead seam
      const shardCount = isCruiser ? 10 : isFrigate || isDestroyer ? 8 : 6;
      for (let i = 0; i < shardCount; i++) {
        const a = outAng + HB.RNG.vfxRange(-1.15, 1.15);
        const spd = HB.RNG.vfxRange(sepSpeed * 0.85, sepSpeed * 2.25);
        this.spawnParticle({
          x: seamWX + HB.RNG.vfxRange(-blastR * 0.25, blastR * 0.25),
          y: seamWY + HB.RNG.vfxRange(-blastR * 0.25, blastR * 0.25),
          vx: vx * 0.55 + Math.cos(a) * spd,
          vy: vy * 0.55 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.75, 1.35),
          size: HB.RNG.vfxRange(3.4, 6.8) * HB.Math.clamp(radius / 90, 0.75, 2.4),
          endSize: 2.0,
          life: HB.RNG.vfxRange(0.65, 1.45),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? '#cbd5e1' : '#64748b',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-12, 12)
        });
      }
    }

    /** Chunky armor-plate shatter burst when outer armor hits 0 on a side whose hull slabs all hold guns */
    spawnArmorBreachPlates(ship, arcKey, impactX, impactY) {
      if (!ship || !ship.body) return;
      const radius = ship.body.radius || 48;
      const hullColor = (ship.colors && ship.colors.hull) || '#cbd5e1';
      const trimColor = (ship.colors && ship.colors.trim) || '#38bdf8';
      const arcAngleOff =
        arcKey === 'left' ? -Math.PI * 0.5 : arcKey === 'right' ? Math.PI * 0.5 : arcKey === 'rear' ? Math.PI : 0;
      const outAng = ship.body.angle + arcAngleOff;
      const ox =
        impactX !== undefined && impactX !== null
          ? impactX
          : ship.body.x + Math.cos(outAng) * radius * 0.72;
      const oy =
        impactY !== undefined && impactY !== null
          ? impactY
          : ship.body.y + Math.sin(outAng) * radius * 0.72;
      const szScale = HB.Math.clamp(radius / 95, 0.75, 2.5);
      const count = ship.def.shipClass === 'Cruiser' ? 10 : ship.def.shipClass === 'Destroyer' || ship.def.shipClass === 'Frigate' ? 8 : 6;
      this.spawnRing(ox, oy, Math.max(8, radius * 0.12), Math.max(36, radius * 0.62), '#ff9f43', 0.30, 2.6);
      for (let i = 0; i < count; i++) {
        const a = outAng + HB.RNG.vfxRange(-0.95, 0.95);
        const spd = HB.RNG.vfxRange(110, 260) * HB.Math.clamp(radius / 110, 0.75, 2.0);
        this.spawnParticle({
          x: ox + HB.RNG.vfxRange(-radius * 0.18, radius * 0.18),
          y: oy + HB.RNG.vfxRange(-radius * 0.18, radius * 0.18),
          vx: (ship.body.vx || 0) * 0.6 + Math.cos(a) * spd,
          vy: (ship.body.vy || 0) * 0.6 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.45, 0.95),
          size: HB.RNG.vfxRange(5.5, 10.5) * szScale,
          endSize: 3.2 * szScale,
          life: HB.RNG.vfxRange(1.2, 2.4),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? hullColor : '#64748b',
          strokeColor: INK,
          alpha: 0.98,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-10, 10)
        });
      }
    }

    /** Blast the exact sprite-clipped bite chunks off a shattered bow or stern without decapitating or stripping all engines */
    spawnShatteredProwDebris(ship, partKey, spriteSnap, impactX, impactY, attacker) {
      if (!ship || !ship.body || !HB.HullParts) return;
      const defId = ship.def.id;
      const shipClass = ship.def.shipClass;
      const layout = HB.HullParts.getShipLayout(defId, shipClass, ship.hullBreakSeed || 1, ship.factionId);
      const partDef = layout && layout.parts ? layout.parts[partKey] : null;
      if (!partDef) return;

      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        (typeof ship.getHullDrawSize === 'function' ? ship.getHullDrawSize() : Math.round((ship.body.radius || 60) * 2.8));
      const half = drawSize * 0.5;
      const spriteImg = (spriteSnap && spriteSnap.img) || null;
      const radius = ship.body.radius || 60;
      const hullColor = (ship.colors && ship.colors.hull) || '#cbd5e1';
      const trimColor = (ship.colors && ship.colors.trim) || '#38bdf8';
      const sourceShipId = ship.id || null;
      const sourceTeam = ship.team || null;
      const sourceAttacker = attacker && attacker !== ship ? attacker : null;
      const cosA = Math.cos(ship.body.angle);
      const sinA = Math.sin(ship.body.angle);
      const isCruiser = shipClass === 'Cruiser';
      const isBig = isCruiser || shipClass === 'Destroyer' || shipClass === 'Frigate';
      const isRear = partDef.arc === 'rear';
      const sizeKick = HB.Math.clamp(half * 0.78, 95, 420);

      // Spawn the EXACT bite polygons carved out of the living ship silhouette so every missing piece physically tumbles away!
      const bites = HB.HullParts.getShatterBites(partDef);
      if (bites.length > 0) {
        const allMounts = HB.HullParts.snapshotMounts(ship);
        for (let i = 0; i < bites.length; i++) {
          const bite = bites[i];
          const pivotLX = (bite.cx || partDef.cx || 0) * half;
          const pivotLY = (bite.cy || partDef.cy || 0) * half;
          const wx = ship.body.x + cosA * pivotLX - sinA * pivotLY;
          const wy = ship.body.y + sinA * pivotLX + cosA * pivotLY;
          const pLen = Math.max(0.01, Math.hypot(bite.pushX || 1, bite.pushY || 0));
          const locPX = (bite.pushX || (isRear ? -1 : 1)) / pLen;
          const locPY = (bite.pushY || 0) / pLen;
          const wPushX = cosA * locPX - sinA * locPY;
          const wPushY = sinA * locPX + cosA * locPY;
          const sepSpd = sizeKick * HB.RNG.vfxRange(0.86, 1.26);
          const life = isCruiser ? 12.5 : isBig ? 9.8 : 7.0;
          const spinSign = (bite.pushY || 0) < 0 ? -1 : 1;

          this._pushHullChunk({
            x: wx,
            y: wy,
            vx: (ship.body.vx || 0) * 0.82 + wPushX * sepSpd + HB.RNG.vfxRange(-20, 20),
            vy: (ship.body.vy || 0) * 0.82 + wPushY * sepSpd + HB.RNG.vfxRange(-20, 20),
            angle: ship.body.angle,
            spin: (ship.body.angularVelocity || 0) * 0.55 + spinSign * HB.RNG.vfxRange(0.75, 1.75),
            drag: isCruiser ? 0.18 : isBig ? 0.22 : 0.30,
            sourceShipId,
            sourceTeam,
            sourceAttacker,
            isBite: true,
            partKey: bite.key || `${partKey}_bite_${i}`,
            partDef: bite,
            pivotLX,
            pivotLY,
            shipClass,
            spriteImg,
            spriteSize: drawSize,
            radius: radius * 0.55,
            hullColor,
            trimColor,
            mounts: HB.HullParts.filterMountsInPart(allMounts, bite, half),
            smokeTimer: HB.RNG.vfxRange(0.03, 0.10),
            sparkTimer: HB.RNG.vfxRange(0.08, 0.24),
            cookoffTimer: isBig ? HB.RNG.vfxRange(0.6, 1.8) : -1,
            cookoffsLeft: isBig ? 1 : 0,
            heatLife: isBig ? 4.4 : 3.4,
            maxHeatLife: isBig ? 4.4 : 3.4,
            life,
            maxLife: life
          });
        }
      } else {
        const baseCX = partDef.cx || (isRear ? -0.56 : 0.56);
        const baseCY = partDef.cy || 0;
        const dirX = isRear ? -1 : 1;
        const chunkDefs = [
          { ox: baseCX + dirX * 0.08, oy: baseCY - 0.16, r: 0.17, pushX: dirX * 0.82, pushY: -0.68 },
          { ox: baseCX + dirX * 0.08, oy: baseCY + 0.16, r: 0.17, pushX: dirX * 0.82, pushY: 0.68 }
        ];
        for (let i = 0; i < chunkDefs.length; i++) {
          const cd = chunkDefs[i];
          const poly = [];
          const sides = 6;
          for (let s = 0; s < sides; s++) {
            const ang = (s / sides) * HB.Math.TWO_PI;
            const rad = cd.r * HB.RNG.vfxRange(0.72, 1.18);
            poly.push([cd.ox + Math.cos(ang) * rad, cd.oy + Math.sin(ang) * rad]);
          }
          const pivotLX = cd.ox * half;
          const pivotLY = cd.oy * half;
          const wx = ship.body.x + cosA * pivotLX - sinA * pivotLY;
          const wy = ship.body.y + sinA * pivotLX + cosA * pivotLY;
          const wPushX = cosA * cd.pushX - sinA * cd.pushY;
          const wPushY = sinA * cd.pushX + cosA * cd.pushY;
          const sepSpd = sizeKick * HB.RNG.vfxRange(0.82, 1.25);
          const life = isCruiser ? 11.0 : isBig ? 8.5 : 6.2;

          this._pushHullChunk({
            x: wx,
            y: wy,
            vx: (ship.body.vx || 0) * 0.8 + wPushX * sepSpd + HB.RNG.vfxRange(-24, 24),
            vy: (ship.body.vy || 0) * 0.8 + wPushY * sepSpd + HB.RNG.vfxRange(-24, 24),
            angle: ship.body.angle,
            spin: (ship.body.angularVelocity || 0) * 0.5 + (i % 2 === 0 ? -1 : 1) * HB.RNG.vfxRange(1.1, 2.4),
            drag: 0.24,
            sourceShipId,
            sourceTeam,
            sourceAttacker,
            isBite: true,
            partKey: `${partKey}_plate_${i}`,
            partDef: {
              key: `${partKey}_plate_${i}`,
              arc: partDef.arc || 'front',
              poly,
              seam: [poly[0], poly[1], poly[2], poly[3]],
              cx: cd.ox,
              cy: cd.oy,
              seamMidX: cd.ox,
              seamMidY: cd.oy,
              pushX: cd.pushX,
              pushY: cd.pushY,
              ribs: []
            },
            pivotLX,
            pivotLY,
            shipClass,
            spriteImg,
            spriteSize: drawSize,
            radius: radius * 0.5,
            hullColor,
            trimColor,
            mounts: [],
            smokeTimer: HB.RNG.vfxRange(0.04, 0.12),
            sparkTimer: HB.RNG.vfxRange(0.10, 0.28),
            cookoffTimer: -1,
            cookoffsLeft: 0,
            heatLife: 3.6,
            maxHeatLife: 3.6,
            life,
            maxLife: life
          });
        }
      }

      // Explosive fracture burst right across the shattered bow or stern
      const baseCX = partDef.cx || (isRear ? -0.56 : 0.56);
      const baseCY = partDef.cy || 0;
      const partWX = ship.body.x + cosA * (baseCX * half) - sinA * (baseCY * half);
      const partWY = ship.body.y + sinA * (baseCX * half) + cosA * (baseCY * half);
      const fxX = impactX !== undefined && impactX !== null ? partWX * 0.6 + impactX * 0.4 : partWX;
      const fxY = impactY !== undefined && impactY !== null ? partWY * 0.6 + impactY * 0.4 : partWY;
      const blastR = HB.Math.clamp(radius * 0.38, 28, 125);
      const burstAngle = ship.body.angle + (isRear ? Math.PI : 0);
      this.spawnHitBurst(fxX, fxY, burstAngle, '#ff8b38', isCruiser ? 22 : isBig ? 18 : 14, blastR);
      this.spawnRing(fxX, fxY, blastR * 0.22, blastR * 1.15, '#ffd166', 0.36, isCruiser ? 4.0 : 2.8);

      const shardCount = isCruiser ? 12 : isBig ? 9 : 7;
      for (let i = 0; i < shardCount; i++) {
        const a = burstAngle + HB.RNG.vfxRange(-1.25, 1.25);
        const spd = HB.RNG.vfxRange(sizeKick * 0.8, sizeKick * 2.1);
        this.spawnParticle({
          x: fxX + HB.RNG.vfxRange(-blastR * 0.3, blastR * 0.3),
          y: fxY + HB.RNG.vfxRange(-blastR * 0.3, blastR * 0.3),
          vx: (ship.body.vx || 0) * 0.55 + Math.cos(a) * spd,
          vy: (ship.body.vy || 0) * 0.55 + Math.sin(a) * spd,
          drag: HB.RNG.vfxRange(0.7, 1.3),
          size: HB.RNG.vfxRange(3.6, 7.2) * HB.Math.clamp(radius / 90, 0.75, 2.3),
          endSize: 2.0,
          life: HB.RNG.vfxRange(0.7, 1.5),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? hullColor : '#475569',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: HB.RNG.vfx() * HB.Math.TWO_PI,
          spin: HB.RNG.vfxRange(-12, 12)
        });
      }
    }

    /** Immediate chunky breakup for Fighters, Bombers, Orbital Satellites & non-cascade ships */
    spawnDirectShipBreakup(ship, spriteSnap, attacker) {
      if (!ship || !HB.HullParts) return;
      const defId = ship.def.id;
      const shipClass = ship.def.shipClass;
      const layout = HB.HullParts.getShipLayout(defId, shipClass, ship.hullBreakSeed || 1, ship.factionId);
      if (!layout || !layout.parts) return;

      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[defId]) ||
        Math.round((ship.body.radius || 24) * 3.4);
      const half = drawSize * 0.5;
      const spriteImg = (spriteSnap && spriteSnap.img) || null;
      const sourceShipId = ship.id || null;
      const sourceTeam = ship.team || null;
      const sourceAttacker = attacker && attacker !== ship ? attacker : null;
      const cosA = Math.cos(ship.body.angle);
      const sinA = Math.sin(ship.body.angle);
      const isFighter = shipClass === 'Fighter';
      const isBomber = shipClass === 'Bomber';
      const isBase = Boolean(ship.isOrbitalBase);
      const allMounts = HB.HullParts.snapshotMounts(ship);

      const partKeys = layout.allKeys || Object.keys(layout.parts);
      for (let i = 0; i < partKeys.length; i++) {
        const key = partKeys[i];
        // Skip any wing/part that already flew off earlier in the fight!
        if (ship.detachedParts && ship.detachedParts[key]) continue;
        const partDef = layout.parts[key];
        if (!partDef) continue;

        const pivotLX = partDef.cx * half;
        const pivotLY = partDef.cy * half;
        const wx = ship.body.x + cosA * pivotLX - sinA * pivotLY;
        const wy = ship.body.y + sinA * pivotLX + cosA * pivotLY;

        const outLen = Math.max(0.01, Math.hypot(partDef.pushX, partDef.pushY));
        const wPushX = cosA * (partDef.pushX / outLen) - sinA * (partDef.pushY / outLen);
        const wPushY = sinA * (partDef.pushX / outLen) + cosA * (partDef.pushY / outLen);

        const sepSpeed = isFighter
          ? HB.RNG.vfxRange(105, 185)
          : isBomber
            ? HB.RNG.vfxRange(105, 175)
            : isBase
              ? HB.RNG.vfxRange(Math.max(110, half * 0.42), Math.max(190, half * 0.68))
              : HB.RNG.vfxRange(95, 165);
        const spinMag = isFighter
          ? HB.RNG.vfxRange(2.4, 5.6)
          : isBomber
            ? HB.RNG.vfxRange(1.5, 3.4)
            : isBase
              ? HB.RNG.vfxRange(0.25, 0.62)
              : HB.RNG.vfxRange(0.9, 2.1);
        const spinSign = (i % 2 === 0 ? -1 : 1) * (partDef.pushY < 0 ? 1 : -1);
        const life = isFighter
          ? HB.RNG.vfxRange(3.4, 4.6)
          : isBomber
            ? HB.RNG.vfxRange(4.4, 5.8)
            : isBase
              ? HB.RNG.vfxRange(8.5, 11.5)
              : HB.RNG.vfxRange(5.0, 6.8);

        this._pushHullChunk({
          x: wx,
          y: wy,
          vx: ship.body.vx * 0.78 + wPushX * sepSpeed + HB.RNG.vfxRange(-26, 26),
          vy: ship.body.vy * 0.78 + wPushY * sepSpeed + HB.RNG.vfxRange(-26, 26),
          angle: ship.body.angle,
          spin: (ship.body.angularVelocity || 0) * 0.45 + spinSign * spinMag,
          drag: isFighter ? 0.50 : isBomber ? 0.40 : 0.22,
          sourceShipId,
          sourceTeam,
          sourceAttacker,
          partKey: key,
          partDef,
          shattered: Boolean(ship.shatteredParts && ship.shatteredParts[key]),
          pivotLX,
          pivotLY,
          shipClass,
          spriteImg,
          spriteSize: drawSize,
          radius: ship.body.radius || 22,
          hullColor: (ship.colors && ship.colors.hull) || '#cbd5e1',
          trimColor: (ship.colors && ship.colors.trim) || '#ff7043',
          mounts: HB.HullParts.filterMountsInPart(allMounts, partDef, half),
          smokeTimer: HB.RNG.vfxRange(0.02, 0.10),
          sparkTimer: HB.RNG.vfxRange(0.08, 0.28),
          cookoffTimer: isBase ? HB.RNG.vfxRange(0.8, 2.4) : -1,
          cookoffsLeft: isBase ? 2 : 0,
          heatLife: isFighter ? 2.4 : 3.4,
          maxHeatLife: isFighter ? 2.4 : 3.4,
          life,
          maxLife: life
        });
      }
    }

    _spawnSplitHulksFromCascade(c) {
      const isCruiser = c.shipClass === 'Cruiser';
      const isDestroyer = c.shipClass === 'Destroyer';
      const isFrigate =
        isCruiser || isDestroyer || c.shipClass === 'Frigate' || c.shipClass === 'Bastion';
      const isFreighter = c.shipClass === 'Freighter';
      const layout =
        c.layout ||
        (HB.HullParts ? HB.HullParts.getShipLayout(c.shipDefId, c.shipClass, c.hullBreakSeed || 1, c.factionId) : null);

      const cosA = Math.cos(c.angle);
      const sinA = Math.sin(c.angle);
      const half = (c.spriteSize || 280) * 0.5;
      // Scale separation impulse with real world half-size so Frigate (640px) & Cruiser (1800px) chunks
      // visibly blast clear of the detonation fireball instead of overlapping in place!
      const sepBase = HB.Math.clamp(half * 0.72, 115, 395);
      const baseLife = isCruiser ? 14.2 : isDestroyer ? 11.5 : isFrigate ? 11.0 : isFreighter ? 9.0 : 7.8;

      if (layout && layout.parts) {
        const partKeys = layout.allKeys || Object.keys(layout.parts);
        for (let i = 0; i < partKeys.length; i++) {
          const key = partKeys[i];
          // Do NOT respawn parts that already sheared off mid-combat or mid-cascade!
          if (c.detachedParts && c.detachedParts[key]) continue;
          const partDef = layout.parts[key];
          if (!partDef) continue;

          const pivotLX = partDef.cx * half;
          const pivotLY = partDef.cy * half;
          const wx = c.x + cosA * pivotLX - sinA * pivotLY;
          const wy = c.y + sinA * pivotLX + cosA * pivotLY;

          const outLen = Math.max(0.01, Math.hypot(partDef.pushX, partDef.pushY));
          const wPushX = cosA * (partDef.pushX / outLen) - sinA * (partDef.pushY / outLen);
          const wPushY = sinA * (partDef.pushX / outLen) + cosA * (partDef.pushY / outLen);

          const isCore = key === 'core_fore' || key === 'core_aft';
          const spdMult = (isCore ? 0.68 : 1.12) * HB.RNG.vfxRange(0.86, 1.24);
          const spinBase = isCruiser ? 0.42 : isDestroyer ? 0.62 : isFrigate ? 0.72 : 0.95;
          const spinSign =
            key === 'left' || key === 'core_fore'
              ? -1
              : key === 'right' || key === 'core_aft'
                ? 1
                : i % 2 === 0
                  ? -1
                  : 1;
          const life = baseLife * HB.RNG.vfxRange(0.88, 1.14);

          this._pushHullChunk({
            x: wx,
            y: wy,
            vx: c.vx * 0.76 + wPushX * sepBase * spdMult + HB.RNG.vfxRange(-18, 18),
            vy: c.vy * 0.76 + wPushY * sepBase * spdMult + HB.RNG.vfxRange(-18, 18),
            angle: c.angle,
            spin: c.spin * 0.7 + spinSign * spinBase * HB.RNG.vfxRange(0.68, 1.35) * (isCore ? 0.72 : 1.15),
            drag: isCruiser ? 0.15 : isFrigate || isDestroyer ? 0.20 : 0.28,
            sourceShipId: c.sourceShipId || null,
            sourceTeam: c.sourceTeam || null,
            sourceAttacker: c.sourceAttacker || null,
            partKey: key,
            partDef,
            shattered: Boolean(c.shatteredParts && c.shatteredParts[key]),
            pivotLX,
            pivotLY,
            shipClass: c.shipClass,
            spriteImg: c.spriteImg,
            spriteSize: c.spriteSize,
            radius: c.radius,
            hullColor: c.hullColor,
            trimColor: c.trimColor,
            mounts: HB.HullParts.filterMountsInPart(c.mounts || [], partDef, half),
            smokeTimer: HB.RNG.vfxRange(0, 0.14),
            sparkTimer: HB.RNG.vfxRange(0.08, 0.35),
            cookoffTimer: isCruiser || isFrigate || isDestroyer ? HB.RNG.vfxRange(0.55, 2.4) : -1,
            cookoffsLeft: isCruiser ? (isCore ? 3 : 2) : isFrigate || isDestroyer ? 1 : 0,
            heatLife: isCruiser ? 5.6 : 4.4,
            maxHeatLife: isCruiser ? 5.6 : 4.4,
            life,
            maxLife: life
          });
        }
      }
    }

    update(dt, audio, camera) {
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.life -= dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-p.drag * dt);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.spin) {
          p.angle += p.spin * dt;
        }
      }

      for (let i = this.rings.length - 1; i >= 0; i--) {
        const r = this.rings[i];
        r.life -= dt;
        if (r.life <= 0) {
          this.rings.splice(i, 1);
        }
      }

      for (let i = this.callouts.length - 1; i >= 0; i--) {
        const c = this.callouts[i];
        c.life -= dt;
        if (c.life <= 0) {
          this.callouts.splice(i, 1);
          continue;
        }
        c.y += c.vy * dt;
        c.vy *= Math.exp(-2.2 * dt);
      }

      for (let i = this.lightningBolts.length - 1; i >= 0; i--) {
        const b = this.lightningBolts[i];
        b.life -= dt;
        if (b.life <= 0) {
          this.lightningBolts.splice(i, 1);
        }
      }

      for (let i = this.coneWaves.length - 1; i >= 0; i--) {
        const w = this.coneWaves[i];
        w.life -= dt;
        if (w.life <= 0) {
          this.coneWaves.splice(i, 1);
        }
      }

      for (let i = this.flashLances.length - 1; i >= 0; i--) {
        const fl = this.flashLances[i];
        fl.life -= dt;
        if (fl.life <= 0) {
          this.flashLances.splice(i, 1);
        }
      }

      for (let i = this.shieldShards.length - 1; i >= 0; i--) {
        const sh = this.shieldShards[i];
        sh.life -= dt;
        if (sh.life <= 0) {
          this.shieldShards.splice(i, 1);
          continue;
        }
        const damp = Math.exp(-2.4 * dt);
        sh.vx *= damp;
        sh.vy *= damp;
        sh.x += sh.vx * dt;
        sh.y += sh.vy * dt;
        sh.angle += sh.spin * dt;
      }

      for (let i = this.deathCascades.length - 1; i >= 0; i--) {
        const c = this.deathCascades[i];
        c.elapsed += dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.vx *= Math.exp(-0.85 * dt);
        c.vy *= Math.exp(-0.85 * dt);
        c.angle += c.spin * dt;
        if (c.flashTimer > 0) c.flashTimer = Math.max(0, c.flashTimer - dt);

        // Mid-cascade progressive chunk shears: blow 1-2 outer sections off before final reactor split!
        if (Array.isArray(c.midShearQueue)) {
          for (let mq = 0; mq < c.midShearQueue.length; mq++) {
            const item = c.midShearQueue[mq];
            if (item && !item.done && c.elapsed >= c.duration * item.atFrac) {
              item.done = true;
              c.detachedParts[item.key] = true;
              c.flashTimer = 0.11;
              this.spawnDetachedHullPart(c, item.key, null);
              if (audio && typeof audio.playHullShear === 'function') {
                audio.playHullShear(c.scale * 0.55, c.x, c.y, camera);
              } else if (audio && typeof audio.playExplosion === 'function') {
                audio.playExplosion(Math.max(0.85, c.scale * 0.4), c.x, c.y, camera);
              }
              if (camera && typeof camera.addShake === 'function') {
                camera.addShake(c.shipClass === 'Cruiser' ? 0.36 : 0.24);
              }
            }
          }
        }

        if (c.elapsed >= c.nextPopAt && c.elapsed < c.duration) {
          const isFrig =
            c.shipClass === 'Cruiser' || c.shipClass === 'Destroyer' || c.shipClass === 'Frigate' || c.shipClass === 'Bastion';
          c.nextPopAt = c.elapsed + (isFrig ? HB.RNG.vfxRange(0.14, 0.21) : HB.RNG.vfxRange(0.13, 0.19));
          c.popsDone += 1;
          c.flashTimer = 0.085;
          const lx = HB.RNG.vfxRange(-c.radius * 0.68, c.radius * 0.68);
          const ly = HB.RNG.vfxRange(-c.radius * 0.32, c.radius * 0.32);
          const cosA = Math.cos(c.angle);
          const sinA = Math.sin(c.angle);
          const px = c.x + cosA * lx - sinA * ly;
          const py = c.y + sinA * lx + cosA * ly;
          this.spawnHitBurst(px, py, HB.RNG.vfx() * HB.Math.TWO_PI, '#ff9f43', isFrig ? 16 : 12, isFrig ? 52 : 32);
          this.spawnParticle({
            x: px,
            y: py,
            vx: c.vx * 0.4 + HB.RNG.vfxRange(-40, 40),
            vy: c.vy * 0.4 + HB.RNG.vfxRange(-40, 40),
            drag: 2.2,
            size: isFrig ? HB.RNG.vfxRange(16, 28) : HB.RNG.vfxRange(10, 18),
            endSize: isFrig ? 38 : 24,
            life: HB.RNG.vfxRange(0.42, 0.72),
            color: c.popsDone % 2 === 0 ? '#ff8b38' : '#ef4b3c',
            coreColor: '#fff3c4',
            strokeColor: '#0b0e16',
            alpha: 0.94,
            shape: 'cel_puff'
          });
          if (audio && typeof audio.playExplosion === 'function') {
            audio.playExplosion(Math.max(0.8, c.scale * 0.35), px, py, camera);
          }
          if (camera && typeof camera.addShake === 'function') {
            camera.addShake(isFrig ? 0.18 : 0.12);
          }
        }

        if (c.elapsed >= c.duration) {
          this.deathCascades.splice(i, 1);
          this.spawnShipExplosion(c.x, c.y, c.trimColor, Math.min(6.0, c.scale * 0.65 + 1.0));
          this.spawnRing(c.x, c.y, c.radius * 0.35, c.radius * 1.9, '#fffaf0', 0.55, 5.2);
          this._spawnSplitHulksFromCascade(c);
          if (audio && typeof audio.playExplosion === 'function') {
            audio.playExplosion(c.scale * 1.15, c.x, c.y, camera);
          }
          if (c.onFinalDetonate) {
            c.onFinalDetonate(c);
          }
        }
      }

      for (let i = this.hulks.length - 1; i >= 0; i--) {
        const h = this.hulks[i];
        h.life -= dt;
        if (h.life <= 0) {
          this.hulks.splice(i, 1);
          continue;
        }
        if (h.heatLife > 0) {
          h.heatLife = Math.max(0, h.heatLife - dt);
        }
        if (h.ownerGraceTimer > 0) {
          h.ownerGraceTimer = Math.max(0, h.ownerGraceTimer - dt);
        }
        if (h.spawnGraceTimer > 0) {
          h.spawnGraceTimer = Math.max(0, h.spawnGraceTimer - dt);
        }
        if (h.hitFlashTimer > 0) {
          h.hitFlashTimer = Math.max(0, h.hitFlashTimer - dt);
        }
        if (h.hitCooldowns) {
          for (const shipKey in h.hitCooldowns) {
            const rem = h.hitCooldowns[shipKey] - dt;
            if (rem <= 0) {
              delete h.hitCooldowns[shipKey];
            } else {
              h.hitCooldowns[shipKey] = rem;
            }
          }
        }
        const damp = Math.exp(-(h.drag !== undefined ? h.drag : 0.32) * dt);
        h.vx *= damp;
        h.vy *= damp;
        h.x += h.vx * dt;
        h.y += h.vy * dt;
        h.angle += h.spin * dt;
        h.spin *= Math.exp(-0.08 * dt);

        // Compute world position of the exposed fracture seam for authentic smoke/spark venting
        const half = (h.spriteSize || 120) * 0.5;
        const seamOffLX = h.partDef ? h.partDef.seamMidX * half - (h.pivotLX || 0) : 0;
        const seamOffLY = h.partDef ? h.partDef.seamMidY * half - (h.pivotLY || 0) : 0;
        const cosA = Math.cos(h.angle);
        const sinA = Math.sin(h.angle);
        const seamWX = h.x + cosA * seamOffLX - sinA * seamOffLY;
        const seamWY = h.y + sinA * seamOffLX + cosA * seamOffLY;
        const sizeScale = HB.Math.clamp(half / 120, 0.42, 3.2);
        const lifeFrac = HB.Math.clamp(h.life / Math.max(0.1, h.maxLife), 0, 1);

        h.smokeTimer -= dt;
        if (h.smokeTimer <= 0 && h.life > 0.7) {
          h.smokeTimer = h.shipClass === 'Fighter' ? 0.19 : h.shipClass === 'Cruiser' ? 0.13 : 0.16;
          const jitter = 10 * sizeScale;
          const isHot = (h.heatLife || 0) > 0.35;
          this.spawnParticle({
            x: seamWX + HB.RNG.vfxRange(-jitter, jitter),
            y: seamWY + HB.RNG.vfxRange(-jitter, jitter),
            vx: h.vx * 0.25 + HB.RNG.vfxRange(-22, 22),
            vy: h.vy * 0.25 + HB.RNG.vfxRange(-22, 22),
            drag: 1.5,
            size: HB.RNG.vfxRange(5.5, 10.5) * Math.min(2.4, sizeScale),
            endSize: HB.RNG.vfxRange(12, 20) * Math.min(2.4, sizeScale),
            life: HB.RNG.vfxRange(0.55, 0.92),
            color: isHot ? '#3c3d49' : '#2a2e38',
            coreColor: isHot ? '#ff8a4c' : '#586070',
            strokeColor: INK,
            alpha: (isHot ? 0.52 : 0.34) * lifeFrac,
            shape: 'cel_puff'
          });
        }

        if (h.sparkTimer !== undefined) {
          h.sparkTimer -= dt;
          if (h.sparkTimer <= 0 && (h.heatLife || 0) > 0.15 && h.life > 0.8) {
            h.sparkTimer = HB.RNG.vfxRange(0.18, 0.45);
            const a = HB.RNG.vfx() * HB.Math.TWO_PI;
            const spd = HB.RNG.vfxRange(35, 115) * Math.min(1.8, sizeScale);
            this.spawnParticle({
              x: seamWX,
              y: seamWY,
              vx: h.vx * 0.45 + Math.cos(a) * spd,
              vy: h.vy * 0.45 + Math.sin(a) * spd,
              drag: 2.6,
              size: HB.RNG.vfxRange(1.8, 3.6) * Math.min(1.8, sizeScale),
              endSize: 0.35,
              life: HB.RNG.vfxRange(0.22, 0.45),
              color: HB.RNG.vfx() < 0.35 ? '#fff5cc' : '#ff9442',
              alpha: 0.92 * lifeFrac,
              shape: 'spark',
              additive: true
            });
          }
        }

        // Secondary ammunition/conduit cook-off pops on drifting capital slabs
        if (h.cookoffsLeft > 0 && h.cookoffTimer !== undefined) {
          h.cookoffTimer -= dt;
          if (h.cookoffTimer <= 0 && h.life > 1.2) {
            h.cookoffsLeft -= 1;
            h.cookoffTimer = HB.RNG.vfxRange(1.1, 2.8);
            h.heatLife = Math.min(h.maxHeatLife || 4.0, (h.heatLife || 0) + 1.1);
            const popR = HB.Math.clamp(half * 0.22, 20, 72);
            this.spawnHitBurst(seamWX, seamWY, HB.RNG.vfx() * HB.Math.TWO_PI, '#ff8b38', 10, popR);
            if (audio && typeof audio.playExplosion === 'function') {
              audio.playExplosion(0.65, seamWX, seamWY, camera);
            }
          }
        }
      }
      for (let i = this.lightFlashes.length - 1; i >= 0; i--) {
        this.lightFlashes[i].life -= dt;
        if (this.lightFlashes[i].life <= 0) {
          this.lightFlashes.splice(i, 1);
        }
      }
    }
  }

  HB.EffectsManager = EffectsManager;
})(window);
