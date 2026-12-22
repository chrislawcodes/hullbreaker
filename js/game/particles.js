(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});
  const INK = (HB.Palette && HB.Palette.INK) || '#090d16';

  const TRAIL_PRESETS = {
    rocket: {
      angleJitter: 0.14,
      cold: { spd: [12, 30], spdMult: 1, drag: 2.0, size: [1.4, 2.2], endSize: 3.0, life: [0.16, 0.24], color: '#9aaac0', alpha: 0.15 },
      hotSpd: [55, 115],
      spark: { drag: 3.0, size: [2.0, 3.2], endSize: 0.5, life: [0.11, 0.18], hotChance: 0.35, hotColor: '#fff1b5', baseColor: '#ff7b3a', alpha: 0.85 },
      puff: { spdMult: 0.36, drag: 1.8, size: [2.2, 3.4], endSize: 5.5, life: [0.26, 0.42], color: '#8fa0b5', alpha: 0.18 }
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
      rings: () => [[4, 20, 'rgba(255, 168, 92, 0.72)', 0.22, 1.5]],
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
        [8, r, 'rgba(255, 168, 72, 0.92)', 0.34, 3.4],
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
    const { x, y, angle, svx, svy, dx, dy, isLarge, sc } = ctx;
    // Electromagnetic silver-white & ice-blue Railgun shock rings + ionized accelerator sparks
    fx.spawnLightFlash(x, y, 118 * sc, '#93c5fd', 0.16, isLarge ? 0.88 : 0.72);
    fx.spawnRing(x + dx * 6 * sc, y + dy * 6 * sc, 6 * sc, 44 * sc, '#bae6fd', 0.22, 3.2 * Math.min(2.2, sc));
    fx.spawnRing(x + dx * 14 * sc, y + dy * 14 * sc, 4 * sc, 28 * sc, '#ffffff', 0.15, 2.5 * Math.min(2.2, sc));
    const cnt = isLarge ? 16 : 11;
    for (let i = 0; i < cnt; i++) {
      const forward = i < Math.ceil(cnt * 0.55);
      const a = forward
        ? angle + HB.Math.randRange(-0.18, 0.18)
        : angle + (i % 2 === 0 ? 1 : -1) * HB.Math.randRange(0.7, 1.38);
      const spd = (forward ? HB.Math.randRange(260, 520) : HB.Math.randRange(110, 260)) * Math.min(2.0, sc);
      fx.spawnParticle({
        x: x + dx * (forward ? 8 * sc : 0),
        y: y + dy * (forward ? 8 * sc : 0),
        vx: svx * 0.25 + Math.cos(a) * spd,
        vy: svy * 0.25 + Math.sin(a) * spd,
        drag: forward ? 4.4 : 3.8,
        size: (forward ? HB.Math.randRange(3.6, 6.2) : HB.Math.randRange(2.4, 4.2)) * Math.min(2.2, sc),
        endSize: 0.6,
        life: HB.Math.randRange(0.14, 0.30),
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
      const a = angle + HB.Math.randRange(-0.65, 0.65);
      const spd = HB.Math.randRange(160, 460);
      fx.spawnParticle({
        x: x + dx * 8,
        y: y + dy * 8,
        vx: svx * 0.3 + Math.cos(a) * spd,
        vy: svy * 0.3 + Math.sin(a) * spd,
        drag: 4.2,
        size: HB.Math.randRange(5.5, 11.5),
        endSize: 0.8,
        life: HB.Math.randRange(0.16, 0.34),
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
        const ejSpd = HB.Math.randRange(68, 125);
        fx.spawnParticle({
          x: x - dx * 12 + px * side * 6,
          y: y - dy * 12 + py * side * 6,
          vx: svx * 0.65 + px * side * ejSpd - dx * HB.Math.randRange(18, 48),
          vy: svy * 0.65 + py * side * ejSpd - dy * HB.Math.randRange(18, 48),
          drag: 1.6,
          size: HB.Math.randRange(2.4, 3.4),
          endSize: 2.0,
          life: HB.Math.randRange(0.55, 0.92),
          color: '#f5b841',
          strokeColor: INK,
          alpha: 0.94,
          shape: 'debris',
          angle: Math.random() * HB.Math.TWO_PI,
          spin: side * HB.Math.randRange(9, 18)
        });
      }
    }
    for (let i = 0; i < 12; i++) {
      const a = angle + HB.Math.randRange(-0.48, 0.48);
      const spd = HB.Math.randRange(140, 360) * Math.min(1.8, sc);
      fx.spawnParticle({
        x: x + dx * 6,
        y: y + dy * 6,
        vx: svx * 0.3 + Math.cos(a) * spd,
        vy: svy * 0.3 + Math.sin(a) * spd,
        drag: 4.5,
        size: HB.Math.randRange(3.2, 6.4) * Math.min(1.9, sc),
        endSize: 0.6,
        life: HB.Math.randRange(0.12, 0.26),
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
    const pCol = (weaponDef && weaponDef.color) || '#2be4c8';
    const pCore = id === 'hellbore' ? '#fff7d6' : id === 'shield_disruptor' ? '#ecfeff' : '#ecfffb';
    fx.spawnLightFlash(x, y, 128 * pSc, pCol, isLightPlasma ? 0.14 : 0.20, isLightPlasma ? 0.68 : 0.84);
    fx.spawnRing(x + dx * 8, y + dy * 8, 6 * pSc, 42 * pSc, pCol, isLightPlasma ? 0.18 : 0.25, 3.6 * Math.min(2.2, pSc));
    fx.spawnRing(x + dx * 12, y + dy * 12, 3 * pSc, 24 * pSc, pCore, 0.16, 2.6 * Math.min(2.2, pSc));
    const sparkCnt = isLightPlasma ? 8 : 12;
    for (let i = 0; i < sparkCnt; i++) {
      const a = angle + HB.Math.randRange(-0.68, 0.68);
      const spd = HB.Math.randRange(140, 360) * Math.min(1.8, pSc);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.28 + Math.cos(a) * spd,
        vy: svy * 0.28 + Math.sin(a) * spd,
        drag: 4.2,
        size: HB.Math.randRange(3.6, 7.6) * Math.min(2.0, pSc),
        endSize: 0.8,
        life: HB.Math.randRange(0.14, 0.30),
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
      const ventSpd = HB.Math.randRange(45, 118) * Math.min(1.6, sc);
      const backSpd = HB.Math.randRange(-25, 45);
      fx.spawnParticle({
        x: x + px * side * HB.Math.randRange(2, 6),
        y: y + py * side * HB.Math.randRange(2, 6),
        vx: svx * 0.5 + px * side * ventSpd - dx * backSpd,
        vy: svy * 0.5 + py * side * ventSpd - dy * backSpd,
        drag: 2.6,
        size: HB.Math.randRange(3.6, 6.2) * Math.min(1.8, sc),
        endSize: HB.Math.randRange(9.5, 14.5) * Math.min(1.8, sc),
        life: HB.Math.randRange(0.32, 0.56),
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
      const a = angle + HB.Math.randRange(-0.55, 0.55);
      const spd = HB.Math.randRange(95, 265) * Math.min(1.6, sc);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.3 + Math.cos(a) * spd,
        vy: svy * 0.3 + Math.sin(a) * spd,
        drag: 4.5,
        size: HB.Math.randRange(2.8, 5.4) * Math.min(1.8, sc),
        endSize: 0.5,
        life: HB.Math.randRange(0.14, 0.28),
        color: i % 3 === 0 ? '#e6fffc' : '#26e2cf',
        alpha: 0.94,
        additive: true
      });
    }
  }

  function _muzzleFlankerMissiles(fx, ctx) {
    const { x, y, angle, svx, svy, dx, dy, sc } = ctx;
    // Punchy golden VLS twin-wing ripple flash + launch sparks + lateral exhaust puff
    fx.spawnLightFlash(x, y, 68 * sc, '#facc15', 0.10, 0.48);
    fx.spawnRing(x + dx * 4, y + dy * 4, 4 * sc, 24 * sc, '#fde047', 0.14, 2.2);
    for (let i = 0; i < 5; i++) {
      const isBackSmoke = i >= 3;
      const a = isBackSmoke
        ? angle + Math.PI + HB.Math.randRange(-0.7, 0.7)
        : angle + HB.Math.randRange(-0.55, 0.55);
      const spd = isBackSmoke ? HB.Math.randRange(40, 110) : HB.Math.randRange(110, 270);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.4 + Math.cos(a) * spd,
        vy: svy * 0.4 + Math.sin(a) * spd,
        drag: isBackSmoke ? 2.6 : 4.6,
        size: isBackSmoke ? HB.Math.randRange(4.2, 7.0) : HB.Math.randRange(2.8, 5.2),
        endSize: isBackSmoke ? 12.0 : 0.5,
        life: isBackSmoke ? HB.Math.randRange(0.24, 0.42) : HB.Math.randRange(0.11, 0.22),
        color: isBackSmoke ? '#e2e8f0' : i === 0 ? '#fffbeb' : '#facc15',
        alpha: isBackSmoke ? 0.38 : 0.96,
        shape: isBackSmoke ? 'circle' : 'spark',
        additive: !isBackSmoke
      });
    }
  }

  function _muzzleMlrsBarrage(fx, ctx) {
    const { x, y, angle, svx, svy, sc } = ctx;
    // Crisp compact VLS smoke puff + orange launch glint per missile
    fx.spawnLightFlash(x, y, 42 * sc, '#ff9442', 0.07, 0.30);
    for (let i = 0; i < 3; i++) {
      const back = angle + Math.PI + HB.Math.randRange(-0.65, 0.65);
      const spd = HB.Math.randRange(35, 95);
      fx.spawnParticle({
        x,
        y,
        vx: svx * 0.45 + Math.cos(back) * spd,
        vy: svy * 0.45 + Math.sin(back) * spd,
        drag: 3.0,
        size: i === 0 ? 3.0 : HB.Math.randRange(3.6, 5.8),
        endSize: i === 0 ? 0.5 : 9.5,
        life: i === 0 ? 0.12 : HB.Math.randRange(0.24, 0.4),
        color: i === 0 ? '#ffb35c' : '#cbd5e1',
        alpha: i === 0 ? 0.9 : 0.34
      });
    }
  }

  const HEAVY_MUZZLE_HANDLERS = {
    railgun: _muzzleRailgun,
    mass_driver: _muzzleRailgun,
    photon_torpedo: _muzzlePhotonTorpedo,
    twin_cannon: _muzzleArtillery,
    airburst_howitzer: _muzzleArtillery,
    plasma_torpedo: _muzzlePlasma,
    hellbore: _muzzlePlasma,
    shield_disruptor: _muzzlePlasma,
    plasma_bolt: _muzzlePlasma,
    plasma_jet: _muzzlePlasma,
    plasma_battery: _muzzlePlasma,
    siege_torpedo: _muzzleSiegeTorpedo,
    plasma_mortar: _muzzlePlasmaMortar,
    flanker_missiles: _muzzleFlankerMissiles,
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
        angle: opts.angle !== undefined ? opts.angle : Math.random() * HB.Math.TWO_PI,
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
        x: x + HB.Math.randRange(-10, 10),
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
      const angle = backAngle + HB.Math.randRange(-spread, spread);
      const speed = isBoosting ? HB.Math.randRange(145, 255) : HB.Math.randRange(72, 145);
      this.spawnParticle({
        x,
        y,
        vx: shipVx * 0.35 + Math.cos(angle) * speed,
        vy: shipVy * 0.35 + Math.sin(angle) * speed,
        drag: 2.8,
        size: isBoosting ? HB.Math.randRange(2.3, 4.0) : HB.Math.randRange(1.6, 2.8),
        endSize: 0.4,
        life: isBoosting ? HB.Math.randRange(0.17, 0.28) : HB.Math.randRange(0.11, 0.19),
        color: isBoosting ? '#ffd166' : accentColor || '#4cc9f0',
        alpha: isBoosting ? 0.60 : 0.40
      });
    }

    spawnRocketIgnitionFlash(x, y, backAngle) {
      this.spawnRing(x, y, 3, 16, '#ff8a3d', 0.22, 1.8);
      for (let i = 0; i < 12; i++) {
        const a = backAngle + HB.Math.randRange(-0.55, 0.55);
        const spd = HB.Math.randRange(90, 240);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: HB.Math.randRange(2.5, 5.2),
          endSize: 0.6,
          life: HB.Math.randRange(0.18, 0.34),
          color: i % 3 === 0 ? '#fff4c2' : '#ff6b35',
          alpha: 0.95
        });
      }
    }

    _spawnTrail(x, y, backAngle, ignited, preset) {
      const a = backAngle + HB.Math.randRange(-preset.angleJitter, preset.angleJitter);
      if (preset.puffAlways) {
        const spdRange = ignited ? preset.hotSpd : preset.coldSpd;
        const spd = HB.Math.randRange(spdRange[0], spdRange[1]);
        if (ignited) {
          const sp = preset.spark;
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: sp.drag,
            size: HB.Math.randRange(sp.size[0], sp.size[1]),
            endSize: sp.endSize,
            life: HB.Math.randRange(sp.life[0], sp.life[1]),
            color: Math.random() < sp.hotChance ? sp.hotColor : sp.baseColor,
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
          size: HB.Math.randRange(pf.size[0], pf.size[1]),
          endSize: pf.endSize,
          life: HB.Math.randRange(pf.life[0], pf.life[1]),
          color: pf.color,
          alpha: ignited ? pf.alpha : pf.coldAlpha
        });
        return;
      }

      if (!ignited) {
        const c = preset.cold;
        const spd = HB.Math.randRange(c.spd[0], c.spd[1]);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * (spd * c.spdMult),
          vy: Math.sin(a) * (spd * c.spdMult),
          drag: c.drag,
          size: HB.Math.randRange(c.size[0], c.size[1]),
          endSize: c.endSize,
          life: HB.Math.randRange(c.life[0], c.life[1]),
          color: c.color,
          alpha: c.alpha
        });
        return;
      }

      const spd = HB.Math.randRange(preset.hotSpd[0], preset.hotSpd[1]);
      const sp = preset.spark;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: sp.drag,
        size: HB.Math.randRange(sp.size[0], sp.size[1]),
        endSize: sp.endSize,
        life: HB.Math.randRange(sp.life[0], sp.life[1]),
        color: Math.random() < sp.hotChance ? sp.hotColor : sp.baseColor,
        alpha: sp.alpha
      });
      const pf = preset.puff;
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * (spd * pf.spdMult),
        vy: Math.sin(a) * (spd * pf.spdMult),
        drag: pf.drag,
        size: HB.Math.randRange(pf.size[0], pf.size[1]),
        endSize: pf.endSize,
        life: HB.Math.randRange(pf.life[0], pf.life[1]),
        color: pf.color,
        alpha: pf.alpha
      });
    }

    _burst(x, y, cfg) {
      const resolveVal = (v, i) => {
        const raw = typeof v === 'function' ? v(i) : v;
        return Array.isArray(raw) ? HB.Math.randRange(raw[0], raw[1]) : raw;
      };
      const spdScale = cfg.spdScale || 1;
      const sizeScale = cfg.sizeScale || 1;
      for (let i = 0; i < cfg.count; i++) {
        const a =
          cfg.evenAngleSpread !== undefined
            ? (i / cfg.count) * HB.Math.TWO_PI + HB.Math.randRange(-cfg.evenAngleSpread, cfg.evenAngleSpread)
            : Math.random() * HB.Math.TWO_PI;
        const distOff = cfg.distOff ? HB.Math.randRange(0, cfg.distOff) : 0;
        const spd = HB.Math.randRange(cfg.spd[0], cfg.spd[1]) * spdScale;
        const px = cfg.distOff
          ? x + Math.cos(a) * distOff
          : cfg.jitter
            ? x + HB.Math.randRange(-cfg.jitter, cfg.jitter)
            : x;
        const py = cfg.distOff
          ? y + Math.sin(a) * distOff
          : cfg.jitter
            ? y + HB.Math.randRange(-cfg.jitter, cfg.jitter)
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

    spawnRocketTrail(x, y, backAngle, ignited) {
      this._spawnTrail(x, y, backAngle, ignited, TRAIL_PRESETS.rocket);
    }

    spawnSwarmContrail(x, y, backAngle, accentColor) {
      const a = backAngle + HB.Math.randRange(-0.1, 0.1);
      const spd = HB.Math.randRange(12, 36);
      // Tiny crisp thruster spark
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.6,
        size: HB.Math.randRange(1.2, 1.9),
        endSize: 0.3,
        life: HB.Math.randRange(0.1, 0.17),
        color: accentColor || '#52e5b7',
        alpha: 0.78
      });
      // Slender pale-silver anime contrail wisp
      this.spawnParticle({
        x,
        y,
        vx: Math.cos(a) * (spd * 0.28),
        vy: Math.sin(a) * (spd * 0.28),
        drag: 1.6,
        size: HB.Math.randRange(1.3, 2.1),
        endSize: 3.2,
        life: HB.Math.randRange(0.3, 0.48),
        color: '#c4d4e6',
        alpha: 0.15
      });
    }

    spawnInterceptPop(x, y, accentColor) {
      const popColor = accentColor || '#ffd166';
      this.spawnRing(x, y, 4, 26, popColor, 0.22, 2.2);
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(50, 175);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.2,
          size: HB.Math.randRange(2.0, 3.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.18, 0.34),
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
        const a = angle + HB.Math.randRange(-0.42, 0.42);
        const spd = HB.Math.randRange(isPD ? 60 : 95, isPD ? 135 : 240) * Math.min(2.4, sc);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 5.4,
          size: sz * szScale * HB.Math.randRange(0.28, 0.52),
          endSize: 0.4,
          life: HB.Math.randRange(isPD ? 0.05 : 0.09, isPD ? 0.09 : 0.19),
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
          const a = angle + HB.Math.randRange(-0.75, 0.75);
          const spd = HB.Math.randRange(105, 260) * Math.min(1.8, sc);
          this.spawnParticle({
            x,
            y,
            vx: svx * 0.25 + Math.cos(a) * spd,
            vy: svy * 0.25 + Math.sin(a) * spd,
            drag: 5.5,
            size: HB.Math.randRange(2.2, 4.0) * Math.min(2.0, sc),
            endSize: 0.4,
            life: HB.Math.randRange(0.09, 0.19),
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
      // Strictly restrain PD turrets so rapid point-defense never saturates lightFlashes or drowns out Heavy LMB
      if (!isPD) {
        this.spawnLightFlash(x, y, 26, '#ffbe66', 0.05, 0.16);
      }
      const sparkCount = isPD ? 2 : 3;
      for (let i = 0; i < sparkCount; i++) {
        const a = angle + HB.Math.randRange(-0.26, 0.26);
        const spd = HB.Math.randRange(isPD ? 75 : 95, isPD ? 155 : 210);
        this.spawnParticle({
          x,
          y,
          vx: shipVx * 0.2 + Math.cos(a) * spd,
          vy: shipVy * 0.2 + Math.sin(a) * spd,
          drag: 8.5,
          size: isPD ? HB.Math.randRange(1.2, 2.1) : HB.Math.randRange(1.8, 3.2),
          endSize: 0.25,
          life: HB.Math.randRange(0.04, isPD ? 0.075 : 0.095),
          color: i === 0 ? '#fff6d8' : '#ffb84d',
          alpha: isPD ? 0.78 : 0.92
        });
      }
      // Subtle ejected brass casing glint drifting laterally off the mount
      if (!isPD || Math.random() < 0.45) {
        const ejectAngle = angle + (sideSign || 1) * HB.Math.randRange(1.45, 2.05);
        const ejectSpd = HB.Math.randRange(36, 68);
        this.spawnParticle({
          x,
          y,
          vx: shipVx * 0.55 + Math.cos(ejectAngle) * ejectSpd,
          vy: shipVy * 0.55 + Math.sin(ejectAngle) * ejectSpd,
          drag: 1.5,
          size: isPD ? 1.3 : 1.65,
          endSize: 0.9,
          life: HB.Math.randRange(0.2, 0.36),
          color: '#e6c278',
          alpha: isPD ? 0.52 : 0.72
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
          const a = normalAngle + side * HB.Math.randRange(0.85, 1.45);
          const spd = HB.Math.randRange(95, 225) * Math.min(1.8, sc);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 3.8,
            size: HB.Math.randRange(1.8, 3.4) * Math.min(2.0, sc),
            endSize: 0.35,
            life: HB.Math.randRange(0.16, 0.30),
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
          const a = normalAngle + HB.Math.randRange(-1.25, 1.25);
          const spd = HB.Math.randRange(90, 290) * Math.min(2.1, sc);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 2.8,
            size: HB.Math.randRange(2.4, 4.8) * Math.min(2.2, sc),
            endSize: 0.45,
            life: HB.Math.randRange(0.18, 0.40),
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
        const a = normalAngle + HB.Math.randRange(-1.15, 1.15);
        const spd = HB.Math.randRange(85, 250);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.4,
          size: HB.Math.randRange(1.8, 3.6),
          endSize: 0.35,
          life: HB.Math.randRange(0.10, 0.22),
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
        const offset = HB.Math.randRange(-jitterMag, jitterMag) * (0.45 + 0.55 * envelope);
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
        const startIdx = Math.floor(HB.Math.randRange(1, points.length - 2));
        const origin = points[startIdx];
        const baseAngle = Math.atan2(dy, dx) + (f % 2 === 0 ? 1 : -1) * HB.Math.randRange(0.4, 0.98);
        const forkLen = HB.Math.randRange(isHeavy ? 24 : 18, Math.min(isHeavy ? 64 : 48, dist * 0.32));
        const midX = origin.x + Math.cos(baseAngle) * forkLen * 0.5 + HB.Math.randRange(-7, 7);
        const midY = origin.y + Math.sin(baseAngle) * forkLen * 0.5 + HB.Math.randRange(-7, 7);
        const endX = origin.x + Math.cos(baseAngle) * forkLen;
        const endY = origin.y + Math.sin(baseAngle) * forkLen;
        forks.push([origin, { x: midX, y: midY }, { x: endX, y: endY }]);
      }

      if (isHeavy) {
        for (let sp = 0; sp < 5; sp++) {
          const a = Math.random() * HB.Math.TWO_PI;
          const spd = HB.Math.randRange(65, 195);
          this.spawnParticle({
            x: x2,
            y: y2,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 4.2,
            size: HB.Math.randRange(1.8, 3.6),
            endSize: 0.3,
            life: HB.Math.randRange(0.14, 0.28),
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
        const a = normalAngle + HB.Math.randRange(-1.25, 1.25);
        const spd = HB.Math.randRange(95, 310) * Math.min(3.2, sc);
        const isSpark = i % 2 === 0;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isSpark ? 3.1 : 2.5,
          size: (isSpark ? HB.Math.randRange(2.8, 5.2) : HB.Math.randRange(2.6, 5.0)) * Math.min(3.8, sc),
          endSize: 0.5 * Math.min(3.2, sc),
          life: HB.Math.randRange(0.24, 0.54),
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
          const fa = normalAngle + HB.Math.randRange(-1.5, 1.5);
          const fSpd = HB.Math.randRange(16, 62) * Math.min(2.6, sc);
          this.spawnParticle({
            x: x + HB.Math.randRange(-7, 7) * puffSc,
            y: y + HB.Math.randRange(-7, 7) * puffSc,
            vx: Math.cos(fa) * fSpd,
            vy: Math.sin(fa) * fSpd,
            drag: 3.2,
            size: HB.Math.randRange(8.0, 14.0) * puffSc,
            endSize: HB.Math.randRange(14.5, 24.0) * puffSc,
            life: HB.Math.randRange(0.28, 0.52),
            color: f === 0 ? '#ff6b22' : '#fbbf24',
            coreColor: '#fffbeb',
            strokeColor: INK,
            alpha: 0.95,
            shape: 'cel_puff'
          });
        }
        const puffN = count >= 18 ? 3 : 2;
        for (let k = 0; k < puffN; k++) {
          const pa = normalAngle + HB.Math.randRange(-1.0, 1.0);
          const pSpd = HB.Math.randRange(24, 78) * Math.min(2.6, sc);
          this.spawnParticle({
            x: x + HB.Math.randRange(-7, 7) * puffSc,
            y: y + HB.Math.randRange(-7, 7) * puffSc,
            vx: Math.cos(pa) * pSpd,
            vy: Math.sin(pa) * pSpd,
            drag: 2.5,
            size: HB.Math.randRange(6.8, 11.2) * puffSc,
            endSize: HB.Math.randRange(13.0, 21.0) * puffSc,
            life: HB.Math.randRange(0.36, 0.64),
            color: k === 0 ? '#3a3f4b' : '#574a42',
            coreColor: fireCol,
            strokeColor: INK,
            alpha: 0.78,
            shape: 'cel_puff'
          });
        }
        const shardN = count >= 18 ? 3 : 1;
        for (let s = 0; s < shardN; s++) {
          const da = normalAngle + HB.Math.randRange(-1.2, 1.2);
          const dSpd = HB.Math.randRange(80, 210) * Math.min(2.6, sc);
          this.spawnParticle({
            x,
            y,
            vx: Math.cos(da) * dSpd,
            vy: Math.sin(da) * dSpd,
            drag: 1.8,
            size: HB.Math.randRange(3.2, 5.6) * Math.min(3.2, sc),
            endSize: 2.0 * Math.min(2.6, sc),
            life: HB.Math.randRange(0.45, 0.85),
            color: s === 0 ? '#cbd5e1' : '#94a3b8',
            strokeColor: INK,
            alpha: 0.94,
            shape: 'debris',
            angle: Math.random() * HB.Math.TWO_PI,
            spin: HB.Math.randRange(-14, 14)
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
        const a = (i / puffCount) * HB.Math.TWO_PI + HB.Math.randRange(-0.28, 0.28);
        const spd = HB.Math.randRange(22, 128) * (1 + (sc - 1) * 0.18);
        const isHot = i % 3 !== 2;
        this.spawnParticle({
          x: x + HB.Math.randRange(-spread, spread),
          y: y + HB.Math.randRange(-spread, spread),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(2.1, 3.2),
          size: HB.Math.randRange(8.5, 16) * (1 + (sc - 1) * 0.28),
          endSize: HB.Math.randRange(14, 24) * (1 + (sc - 1) * 0.3),
          life: HB.Math.randRange(0.46, 0.96) * (1 + (sc - 1) * 0.14),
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
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(95, 390) * (1 + (sc - 1) * 0.16);
        this.spawnParticle({
          x: x + HB.Math.randRange(-spread * 0.6, spread * 0.6),
          y: y + HB.Math.randRange(-spread * 0.6, spread * 0.6),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(1.4, 2.6),
          size: HB.Math.randRange(2.4, 5.2) * (1 + (sc - 1) * 0.14),
          endSize: 0.4,
          life: HB.Math.randRange(0.32, 0.84) * (1 + (sc - 1) * 0.12),
          color: sparkColors[i % sparkColors.length],
          alpha: 0.98,
          shape: 'spark',
          additive: true
        });
      }

      // 3. Tumbling hand-inked angular hull plating shards
      for (let i = 0; i < debrisCount; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(55, 225) * (1 + (sc - 1) * 0.14);
        this.spawnParticle({
          x: x + HB.Math.randRange(-spread * 0.8, spread * 0.8),
          y: y + HB.Math.randRange(-spread * 0.8, spread * 0.8),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(0.85, 1.55),
          size: HB.Math.randRange(3.2, 6.8) * (1 + (sc - 1) * 0.18),
          endSize: HB.Math.randRange(1.6, 3.2),
          life: HB.Math.randRange(0.65, 1.35) * (1 + (sc - 1) * 0.1),
          color: i % 3 === 0 ? (primaryColor || '#b8c4d4') : i % 2 === 0 ? '#cfd9e6' : '#586475',
          strokeColor: INK,
          alpha: 0.94,
          shape: 'debris',
          spin: HB.Math.randRange(-9, 9)
        });
      }
    }

    spawnShrapnelMuzzle(x, y, angle, coneHalfAngle) {
      const half = coneHalfAngle || 0.34;
      this.spawnRing(x, y, 4, 24, '#ffd27d', 0.14, 2.2);
      for (let i = 0; i < 14; i++) {
        const a = angle + HB.Math.randRange(-half * 1.05, half * 1.05);
        const spd = HB.Math.randRange(140, 350);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 7.0,
          size: HB.Math.randRange(2.0, 4.2),
          endSize: 0.3,
          life: HB.Math.randRange(0.07, 0.16),
          color: i % 3 === 0 ? '#fff9e0' : i % 2 === 0 ? '#ffaa44' : '#ff7b38',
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
        const a = angle + HB.Math.randRange(-halfAngle, halfAngle);
        const spd = HB.Math.randRange(180, 420);
        this.spawnParticle({
          x: x + Math.cos(a) * 14,
          y: y + Math.sin(a) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.4,
          size: HB.Math.randRange(1.8, 3.6),
          endSize: 0.3,
          life: HB.Math.randRange(0.16, 0.32),
          color: i % 3 === 0 ? '#ffffff' : color || '#48d6ff',
          alpha: 0.92,
          shape: 'spark',
          additive: true
        });
      }
    }

    spawnOrbWake(x, y, color, radius) {
      const r = radius || 15;
      const a = Math.random() * HB.Math.TWO_PI;
      const offsetR = HB.Math.randRange(0, r * 0.6);
      const spd = HB.Math.randRange(10, 36);
      this.spawnParticle({
        x: x + Math.cos(a) * offsetR,
        y: y + Math.sin(a) * offsetR,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.3,
        size: HB.Math.randRange(1.8, 3.4),
        endSize: 0.3,
        life: HB.Math.randRange(0.2, 0.38),
        color: Math.random() < 0.25 ? '#b8f3ff' : color || '#25b8d9',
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

    spawnVortexBloom(x, y, radius) {
      const r = radius || 145;
      this.spawnRing(x, y, r * 0.95, 16, '#9b7bff', 0.38, 3.2);
      this.spawnRing(x, y, 8, r * 0.72, 'rgba(176, 138, 255, 0.78)', 0.32, 2.2);
      for (let i = 0; i < 18; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const startR = HB.Math.randRange(r * 0.35, r * 0.9);
        const px = x + Math.cos(a) * startR;
        const py = y + Math.sin(a) * startR;
        const spd = HB.Math.randRange(90, 210);
        this.spawnParticle({
          x: px,
          y: py,
          vx: -Math.cos(a) * spd + Math.sin(a) * spd * 0.45,
          vy: -Math.sin(a) * spd - Math.cos(a) * spd * 0.45,
          drag: 1.8,
          size: HB.Math.randRange(2.2, 4.4),
          endSize: 0.4,
          life: HB.Math.randRange(0.28, 0.56),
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
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(60, 180);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.Math.randRange(1.8, 3.4),
          endSize: 0.3,
          life: HB.Math.randRange(0.16, 0.3),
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
        const a = normalAngle + HB.Math.randRange(-1.15, 1.15);
        const spd = HB.Math.randRange(55, 195);
        const isChip = i % 2 === 0;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isChip ? 2.4 : 3.4,
          size: isChip ? HB.Math.randRange(2.4, 4.4) : HB.Math.randRange(1.8, 3.4),
          endSize: 0.6,
          life: HB.Math.randRange(0.2, 0.46),
          color: colors[i % colors.length],
          strokeColor: isChip ? '#0a0d14' : null,
          alpha: 0.92,
          shape: isChip ? 'debris' : 'spark',
          spin: isChip ? HB.Math.randRange(-8, 8) : 0,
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
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(35, 210);
        const isDust = i % 3 === 0;
        this.spawnParticle({
          x: x + HB.Math.randRange(-r * 0.35, r * 0.35),
          y: y + HB.Math.randRange(-r * 0.35, r * 0.35),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isDust ? 1.5 : 1.7,
          size: isDust ? HB.Math.randRange(6, 11) : HB.Math.randRange(3.2, 6.2),
          endSize: isDust ? HB.Math.randRange(13, 20) : 1.2,
          life: isDust ? HB.Math.randRange(0.55, 1.0) : HB.Math.randRange(0.45, 0.88),
          color: colors[i % colors.length],
          coreColor: isDust ? '#d8c5aa' : null,
          strokeColor: '#0a0d14',
          alpha: isDust ? 0.42 : 0.94,
          shape: isDust ? 'cel_puff' : 'debris',
          spin: isDust ? 0 : HB.Math.randRange(-7, 7)
        });
      }
    }

    spawnAsteroidShatter(x, y, radius) {
      const r = radius || 42;
      this.spawnRing(x, y, 6, r * 1.7, '#bda88e', 0.38, 2.2);
      const colors = ['#b4a28b', '#7f7160', '#5c544b', '#d9c6ab'];
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(30, 185);
        const isDust = i % 2 === 0;
        this.spawnParticle({
          x: x + HB.Math.randRange(-r * 0.3, r * 0.3),
          y: y + HB.Math.randRange(-r * 0.3, r * 0.3),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isDust ? 1.6 : 1.9,
          size: isDust ? HB.Math.randRange(5, 9.5) : HB.Math.randRange(2.6, 5.2),
          endSize: isDust ? HB.Math.randRange(11, 17) : 1.0,
          life: isDust ? HB.Math.randRange(0.48, 0.88) : HB.Math.randRange(0.38, 0.72),
          color: colors[i % colors.length],
          coreColor: isDust ? '#d4c0a4' : null,
          strokeColor: '#0a0d14',
          alpha: isDust ? 0.4 : 0.92,
          shape: isDust ? 'cel_puff' : 'debris',
          spin: isDust ? 0 : HB.Math.randRange(-8, 8)
        });
      }
    }

    spawnDockWarpFlash(x, y) {
      this.spawnRing(x, y, 8, 92, '#52e5b7', 0.55, 3.2);
      this.spawnRing(x, y, 4, 56, '#d9fff3', 0.36, 2.0);
      for (let i = 0; i < 22; i++) {
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(45, 220);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.6,
          size: HB.Math.randRange(2.2, 4.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.28, 0.62),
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
        const a = beamAngle + HB.Math.randRange(-0.85, 0.85);
        const spd = HB.Math.randRange(80, 260);
        this.spawnParticle({
          x: x1,
          y: y1,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 4.5,
          size: HB.Math.randRange(2.0, 4.2),
          endSize: 0.3,
          life: HB.Math.randRange(0.14, 0.3),
          color: i % 2 === 0 ? '#ffffff' : color || '#62e8ff',
          alpha: 0.95
        });
      }

      // Impact radial lens burst when lance terminates on ship, shield, or rock
      if (hitType && hitType !== 'none') {
        this.spawnRing(x2, y2, 6, hitType === 'shield' ? 56 : 44, '#7beeff', 0.28, 3.2);
        this.spawnRing(x2, y2, 3, 28, '#ffffff', 0.16, 2.2);
        for (let i = 0; i < 16; i++) {
          const a = Math.random() * HB.Math.TWO_PI;
          const spd = HB.Math.randRange(75, 290);
          this.spawnParticle({
            x: x2,
            y: y2,
            vx: Math.cos(a) * spd,
            vy: Math.sin(a) * spd,
            drag: 3.4,
            size: HB.Math.randRange(2.0, 4.6),
            endSize: 0.3,
            life: HB.Math.randRange(0.18, 0.38),
            color: i % 3 === 0 ? '#ffffff' : '#62e8ff',
            alpha: 0.96
          });
        }
      }
    }

    /** Trailing glowing teal-cyan embers behind MK-II Plasma Mortar shell */
    spawnMortarEmber(x, y, backAngle, color) {
      const a = backAngle + HB.Math.randRange(-0.5, 0.5);
      const spd = HB.Math.randRange(24, 88);
      this.spawnParticle({
        x: x + HB.Math.randRange(-5, 5),
        y: y + HB.Math.randRange(-5, 5),
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd,
        drag: 2.0,
        size: HB.Math.randRange(2.2, 4.6),
        endSize: 0.4,
        life: HB.Math.randRange(0.26, 0.5),
        color: Math.random() < 0.35 ? '#ebfffe' : color || '#22e3d0',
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
        const a = Math.random() * HB.Math.TWO_PI;
        const spd = HB.Math.randRange(70, 320);
        this.spawnParticle({
          x: x + HB.Math.randRange(-7, 7),
          y: y + HB.Math.randRange(-7, 7),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.8,
          size: HB.Math.randRange(2.4, 5.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.24, 0.54),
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
        const a = tangentA + (side > 0 ? 0 : Math.PI) + HB.Math.randRange(-0.28, 0.28);
        const spd = HB.Math.randRange(115, 250);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.6,
          size: HB.Math.randRange(1.5, 2.5),
          endSize: 0.3,
          life: HB.Math.randRange(0.14, 0.28),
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
        const a = baseA + HB.Math.randRange(-1.15, 1.15);
        const spd = HB.Math.randRange(isHeavy ? 75 : 55, isHeavy ? 245 : 165);
        const isChip = i % 3 === 0;
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: isChip ? 2.1 : 3.2,
          size: isChip ? HB.Math.randRange(3.2, 5.0) : HB.Math.randRange(1.8, 3.4),
          endSize: isChip ? 2.2 : 0.3,
          life: HB.Math.randRange(0.24, isChip ? 0.56 : 0.40),
          color: isChip ? '#f59e0b' : i % 2 === 0 ? '#fef08a' : '#fb923c',
          alpha: 0.95
        });
      }
    }

    /** Hot amber-white spinning-barrel muzzle flash + heavy brass sparks for MK-II Heavy Rotary */
    spawnRotaryMuzzle(x, y, angle, shipVx, shipVy, sideSign, spoolLevel) {
      const sp = HB.Math.clamp(spoolLevel || 0, 0, 1);
      this.spawnLightFlash(x, y, 46 + sp * 22, '#ffae4c', 0.065, 0.28 + sp * 0.14);
      const count = sp > 0.5 ? 5 : 3;
      for (let i = 0; i < count; i++) {
        const a = angle + HB.Math.randRange(-0.42, 0.42);
        const spd = HB.Math.randRange(110, 260 + sp * 90);
        this.spawnParticle({
          x,
          y,
          vx: shipVx * 0.2 + Math.cos(a) * spd,
          vy: shipVy * 0.2 + Math.sin(a) * spd,
          drag: 7.0,
          size: HB.Math.randRange(2.2, 4.4 + sp * 1.4),
          endSize: 0.3,
          life: HB.Math.randRange(0.05, 0.11),
          color: i === 0 ? '#fff9e6' : i % 2 === 0 ? '#ff9e3b' : '#ff6b2b',
          alpha: 0.96
        });
      }
      // Heavy ejected brass casing glinting outward
      const ejectAngle = angle + (sideSign || 1) * HB.Math.randRange(1.4, 2.0);
      const ejectSpd = HB.Math.randRange(55, 105);
      this.spawnParticle({
        x,
        y,
        vx: shipVx * 0.5 + Math.cos(ejectAngle) * ejectSpd,
        vy: shipVy * 0.5 + Math.sin(ejectAngle) * ejectSpd,
        drag: 1.3,
        size: 2.2,
        endSize: 1.4,
        life: HB.Math.randRange(0.26, 0.45),
        color: '#f0cb78',
        alpha: 0.78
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
        const sideOff = HB.Math.randRange(-rad * 0.82, rad * 0.82);
        const leadOff = rad * (0.45 + Math.random() * 0.45);
        const px = x + fwdX * leadOff + perpX * sideOff;
        const py = y + fwdY * leadOff + perpY * sideOff;
        const backAng = velAngle + Math.PI + HB.Math.randRange(-0.26, 0.26);
        const spd = HB.Math.randRange(120, 260) * (0.7 + inten * 0.5);
        this.spawnParticle({
          x: px,
          y: py,
          vx: shipVx * 0.25 + Math.cos(backAng) * spd,
          vy: shipVy * 0.25 + Math.sin(backAng) * spd,
          drag: 2.2,
          size: HB.Math.randRange(2.2, 4.6) * (0.75 + inten * 0.45),
          endSize: 0.4,
          life: HB.Math.randRange(0.16, 0.34),
          color: i === 0 ? '#fff5d6' : Math.random() < 0.5 ? '#ffaa44' : '#ff6b2b',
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
        const a = outNormalAngle + HB.Math.randRange(-1.25, 1.25);
        const spd = HB.Math.randRange(70, 310) * (1 + (sc - 1) * 0.12);
        this.spawnParticle({
          x: x + HB.Math.randRange(-8, 8),
          y: y + HB.Math.randRange(-8, 8),
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: HB.Math.randRange(1.8, 3.2),
          size: HB.Math.randRange(2.4, 5.8) * (1 + (sc - 1) * 0.1),
          endSize: 0.5,
          life: HB.Math.randRange(0.28, 0.72),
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
        const a = outNormalAngle + HB.Math.randRange(-1.1, 1.1);
        const spd = HB.Math.randRange(55, 195);
        this.spawnParticle({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 3.0,
          size: HB.Math.randRange(1.8, 3.8),
          endSize: 0.4,
          life: HB.Math.randRange(0.16, 0.38),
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
          const spd = HB.Math.randRange(95, 225);
          this.shieldShards.push({
            x: x + Math.cos(midA) * sr,
            y: y + Math.sin(midA) * sr,
            vx: Math.cos(midA) * spd + HB.Math.randRange(-28, 28),
            vy: Math.sin(midA) * spd + HB.Math.randRange(-28, 28),
            angle: midA,
            spin: HB.Math.randRange(-5.5, 5.5),
            radius: sr,
            arcSpan: pieceSpan * HB.Math.randRange(0.58, 0.86),
            color: col,
            life: HB.Math.randRange(0.36, 0.62),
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
        const a = (i / 32) * HB.Math.TWO_PI + HB.Math.randRange(-0.08, 0.08);
        const spd = HB.Math.randRange(220, 560);
        this.spawnParticle({
          x: x + Math.cos(a) * 34,
          y: y + Math.sin(a) * 34,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 1.8,
          size: HB.Math.randRange(3.2, 6.4),
          endSize: 0.6,
          life: HB.Math.randRange(0.32, 0.64),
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
        const a = (i / 18) * HB.Math.TWO_PI + HB.Math.randRange(-0.1, 0.1);
        const spd = engaging ? HB.Math.randRange(-140, -55) : HB.Math.randRange(95, 220);
        const startR = engaging ? r * 0.95 : r * 0.32;
        this.spawnParticle({
          x: x + Math.cos(a) * startR,
          y: y + Math.sin(a) * startR,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd,
          drag: 2.4,
          size: HB.Math.randRange(2.4, 4.6),
          endSize: 0.4,
          life: HB.Math.randRange(0.24, 0.44),
          color: i % 2 === 0 ? colA : colB,
          alpha: 0.78
        });
      }
    }

    /** Multi-stage critical death cascade for Corvettes, Frigates, Destroyers, Cruisers & Freighters culminating in chunky split hulks */
    spawnCapitalDeathCascade(ship, spriteSnap, onFinalDetonate) {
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

      const mountSnaps = HB.HullParts ? HB.HullParts.snapshotMounts(ship) : [];
      const layout = HB.HullParts
        ? HB.HullParts.getShipLayout(ship.def.id, ship.def.shipClass, ship.hullBreakSeed || 1)
        : null;

      // Pick 1-2 still-attached outer chunks to shear off mid-cascade for dramatic progressive breakup!
      const midShearQueue = [];
      if (layout && (isCruiser || isFrigate || isFreighter)) {
        const detKeys = layout.detachableKeys || ['left', 'right', 'front', 'rear'];
        const candidates = detKeys.filter((k) => layout.parts[k] && !detachedMap[k]);
        const wantCount = isCruiser ? 2 : isDestroyer ? 2 : 1;
        for (let si = 0; si < wantCount && candidates.length > 0; si++) {
          const pickIdx = Math.floor(Math.random() * candidates.length);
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
          (Math.random() < 0.5 ? -1 : 1) * (isCruiser ? 0.14 : isDestroyer ? 0.22 : isFrigate ? 0.24 : 0.44),
        radius: ship.body.radius || (isCruiser ? 590 : isDestroyer ? 320 : isFrigate ? 212 : 92),
        scale: ship.def.scale || (isCruiser ? 22 : isDestroyer ? 11.7 : isFrigate ? 7.8 : 3.4),
        shipDefId: ship.def.id,
        shipClass: ship.def.shipClass,
        factionId: ship.factionId || 'treaty',
        hullBreakSeed: ship.hullBreakSeed || 1,
        layout,
        detachedParts: detachedMap,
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
        Math.random() * HB.Math.TWO_PI,
        '#ffd166',
        isCruiser ? 26 : isDestroyer ? 22 : 18,
        isCruiser ? 110 : isDestroyer ? 84 : isFrigate ? 72 : 46
      );
    }

    /** Push a chunky broken hull section into the drifting hulks list with cap enforcement */
    _pushHullChunk(chunk) {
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

    /** Spawn a single chunky sheared-off side part flying off a still-living ship (or mid-cascade) */
    spawnDetachedHullPart(source, partKey, spriteSnap, impactX, impactY) {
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
      const trimColor = isShip ? (source.colors && source.colors.trim) || '#ff7043' : source.trimColor || '#ff7043';
      const hullColor = isShip ? (source.colors && source.colors.hull) || '#94a3b8' : source.hullColor || '#94a3b8';
      const seed = source.hullBreakSeed || 1;
      const layout = source.layout || HB.HullParts.getShipLayout(defId, shipClass, seed);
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
      const sepSpeed = sizeKick * HB.Math.randRange(0.86, 1.22);
      const spinMag = isCruiser
        ? HB.Math.randRange(0.32, 0.65)
        : isDestroyer
          ? HB.Math.randRange(0.48, 0.92)
          : isFrigate
            ? HB.Math.randRange(0.58, 1.15)
            : isBomber
              ? HB.Math.randRange(1.5, 3.0)
              : HB.Math.randRange(0.75, 1.45);
      const partArc = (partDef && partDef.arc) || partKey;
      const spinSign =
        partArc === 'left' ? -1 : partArc === 'right' ? 1 : Math.random() < 0.5 ? -1 : 1;

      // Collect any mounts sitting physically on this sheared chunk
      const allMounts = isShip ? HB.HullParts.snapshotMounts(source) : source.mounts || [];
      const partMounts = HB.HullParts.filterMountsInPart(allMounts, partDef, half);

      const life = isCruiser ? 14.0 : isDestroyer ? 11.5 : isFrigate ? 11.0 : isBomber ? 5.6 : 7.8;
      this._pushHullChunk({
        x: worldX,
        y: worldY,
        vx: vx * 0.84 + wPushX * sepSpeed + HB.Math.randRange(-18, 18),
        vy: vy * 0.84 + wPushY * sepSpeed + HB.Math.randRange(-18, 18),
        angle,
        spin: angVel * 0.65 + spinSign * spinMag,
        drag: isCruiser ? 0.16 : isFrigate || isDestroyer ? 0.20 : 0.30,
        partKey,
        partDef,
        pivotLX,
        pivotLY,
        shipClass,
        spriteImg,
        spriteSize: drawSize,
        radius,
        hullColor,
        trimColor,
        mounts: partMounts,
        smokeTimer: HB.Math.randRange(0.02, 0.08),
        sparkTimer: HB.Math.randRange(0.08, 0.25),
        cookoffTimer: isCruiser || isFrigate || isDestroyer ? HB.Math.randRange(0.75, 2.2) : -1,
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
        const a = outAng + HB.Math.randRange(-1.15, 1.15);
        const spd = HB.Math.randRange(sepSpeed * 0.85, sepSpeed * 2.25);
        this.spawnParticle({
          x: seamWX + HB.Math.randRange(-blastR * 0.25, blastR * 0.25),
          y: seamWY + HB.Math.randRange(-blastR * 0.25, blastR * 0.25),
          vx: vx * 0.55 + Math.cos(a) * spd,
          vy: vy * 0.55 + Math.sin(a) * spd,
          drag: HB.Math.randRange(0.75, 1.35),
          size: HB.Math.randRange(3.4, 6.8) * HB.Math.clamp(radius / 90, 0.75, 2.4),
          endSize: 2.0,
          life: HB.Math.randRange(0.65, 1.45),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? '#cbd5e1' : '#64748b',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: Math.random() * HB.Math.TWO_PI,
          spin: HB.Math.randRange(-12, 12)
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
        const a = outAng + HB.Math.randRange(-0.95, 0.95);
        const spd = HB.Math.randRange(110, 260) * HB.Math.clamp(radius / 110, 0.75, 2.0);
        this.spawnParticle({
          x: ox + HB.Math.randRange(-radius * 0.18, radius * 0.18),
          y: oy + HB.Math.randRange(-radius * 0.18, radius * 0.18),
          vx: (ship.body.vx || 0) * 0.6 + Math.cos(a) * spd,
          vy: (ship.body.vy || 0) * 0.6 + Math.sin(a) * spd,
          drag: HB.Math.randRange(0.45, 0.95),
          size: HB.Math.randRange(5.5, 10.5) * szScale,
          endSize: 3.2 * szScale,
          life: HB.Math.randRange(1.2, 2.4),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? hullColor : '#64748b',
          strokeColor: INK,
          alpha: 0.98,
          shape: 'debris',
          angle: Math.random() * HB.Math.TWO_PI,
          spin: HB.Math.randRange(-10, 10)
        });
      }
    }

    /** Blast chunky sprite-clipped prow armor cowling chunks & charred turret shrapnel off a shattered bow without decapitating the hull */
    spawnShatteredProwDebris(ship, partKey, spriteSnap, impactX, impactY) {
      if (!ship || !ship.body || !HB.HullParts) return;
      const defId = ship.def.id;
      const shipClass = ship.def.shipClass;
      const layout = HB.HullParts.getShipLayout(defId, shipClass, ship.hullBreakSeed || 1);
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
      const cosA = Math.cos(ship.body.angle);
      const sinA = Math.sin(ship.body.angle);
      const isCruiser = shipClass === 'Cruiser';
      const isBig = isCruiser || shipClass === 'Destroyer' || shipClass === 'Frigate';

      // Spawn 3 chunky jagged armor-cowling chunks sliced from the prow edges so real hull plating tumbles away!
      const baseCX = partDef.cx || 0.56;
      const baseCY = partDef.cy || 0;
      const chunkDefs = [
        { ox: baseCX + 0.08, oy: baseCY - 0.16, r: 0.17, pushX: 0.82, pushY: -0.68 },
        { ox: baseCX + 0.08, oy: baseCY + 0.16, r: 0.17, pushX: 0.82, pushY: 0.68 },
        { ox: baseCX - 0.04, oy: baseCY + (Math.random() < 0.5 ? -0.06 : 0.06), r: 0.15, pushX: 0.96, pushY: (Math.random() - 0.5) * 0.5 }
      ];
      const sizeKick = HB.Math.clamp(half * 0.72, 90, 380);
      for (let i = 0; i < chunkDefs.length; i++) {
        const cd = chunkDefs[i];
        const poly = [];
        const sides = 6;
        for (let s = 0; s < sides; s++) {
          const ang = (s / sides) * HB.Math.TWO_PI;
          const rad = cd.r * HB.Math.randRange(0.72, 1.18);
          poly.push([cd.ox + Math.cos(ang) * rad, cd.oy + Math.sin(ang) * rad]);
        }
        const pivotLX = cd.ox * half;
        const pivotLY = cd.oy * half;
        const wx = ship.body.x + cosA * pivotLX - sinA * pivotLY;
        const wy = ship.body.y + sinA * pivotLX + cosA * pivotLY;
        const wPushX = cosA * cd.pushX - sinA * cd.pushY;
        const wPushY = sinA * cd.pushX + cosA * cd.pushY;
        const sepSpd = sizeKick * HB.Math.randRange(0.82, 1.25);
        const life = isCruiser ? 11.0 : isBig ? 8.5 : 6.2;

        this._pushHullChunk({
          x: wx,
          y: wy,
          vx: (ship.body.vx || 0) * 0.8 + wPushX * sepSpd + HB.Math.randRange(-24, 24),
          vy: (ship.body.vy || 0) * 0.8 + wPushY * sepSpd + HB.Math.randRange(-24, 24),
          angle: ship.body.angle,
          spin: (ship.body.angVel || 0) * 0.5 + (i % 2 === 0 ? -1 : 1) * HB.Math.randRange(1.1, 2.4),
          drag: 0.24,
          partKey: `${partKey}_plate_${i}`,
          partDef: {
            key: `${partKey}_plate_${i}`,
            arc: 'front',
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
          smokeTimer: HB.Math.randRange(0.04, 0.12),
          sparkTimer: HB.Math.randRange(0.10, 0.28),
          cookoffTimer: -1,
          cookoffsLeft: 0,
          heatLife: 3.6,
          maxHeatLife: 3.6,
          life,
          maxLife: life
        });
      }

      // Explosive fracture burst right across the shattered bow
      const bowWX = ship.body.x + cosA * (baseCX * half) - sinA * (baseCY * half);
      const bowWY = ship.body.y + sinA * (baseCX * half) + cosA * (baseCY * half);
      const fxX = impactX !== undefined && impactX !== null ? bowWX * 0.6 + impactX * 0.4 : bowWX;
      const fxY = impactY !== undefined && impactY !== null ? bowWY * 0.6 + impactY * 0.4 : bowWY;
      const blastR = HB.Math.clamp(radius * 0.36, 26, 120);
      this.spawnHitBurst(fxX, fxY, ship.body.angle, '#ff8b38', isCruiser ? 22 : isBig ? 18 : 14, blastR);
      this.spawnRing(fxX, fxY, blastR * 0.22, blastR * 1.15, '#ffd166', 0.36, isCruiser ? 4.0 : 2.8);

      const shardCount = isCruiser ? 12 : isBig ? 9 : 7;
      for (let i = 0; i < shardCount; i++) {
        const a = ship.body.angle + HB.Math.randRange(-1.25, 1.25);
        const spd = HB.Math.randRange(sizeKick * 0.8, sizeKick * 2.1);
        this.spawnParticle({
          x: fxX + HB.Math.randRange(-blastR * 0.3, blastR * 0.3),
          y: fxY + HB.Math.randRange(-blastR * 0.3, blastR * 0.3),
          vx: (ship.body.vx || 0) * 0.55 + Math.cos(a) * spd,
          vy: (ship.body.vy || 0) * 0.55 + Math.sin(a) * spd,
          drag: HB.Math.randRange(0.7, 1.3),
          size: HB.Math.randRange(3.6, 7.2) * HB.Math.clamp(radius / 90, 0.75, 2.3),
          endSize: 2.0,
          life: HB.Math.randRange(0.7, 1.5),
          color: i % 3 === 0 ? trimColor : i % 2 === 0 ? hullColor : '#475569',
          strokeColor: INK,
          alpha: 0.96,
          shape: 'debris',
          angle: Math.random() * HB.Math.TWO_PI,
          spin: HB.Math.randRange(-12, 12)
        });
      }
    }

    /** Immediate chunky breakup for Fighters, Bombers, Orbital Satellites & non-cascade ships */
    spawnDirectShipBreakup(ship, spriteSnap) {
      if (!ship || !HB.HullParts) return;
      const defId = ship.def.id;
      const shipClass = ship.def.shipClass;
      const layout = HB.HullParts.getShipLayout(defId, shipClass, ship.hullBreakSeed || 1);
      if (!layout || !layout.parts) return;

      const drawSize =
        (spriteSnap && spriteSnap.size) ||
        (HB.Sprites && HB.Sprites.HULL_DRAW_SIZE && HB.Sprites.HULL_DRAW_SIZE[defId]) ||
        Math.round((ship.body.radius || 24) * 3.4);
      const half = drawSize * 0.5;
      const spriteImg = (spriteSnap && spriteSnap.img) || null;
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
          ? HB.Math.randRange(105, 185)
          : isBomber
            ? HB.Math.randRange(105, 175)
            : isBase
              ? HB.Math.randRange(Math.max(110, half * 0.42), Math.max(190, half * 0.68))
              : HB.Math.randRange(95, 165);
        const spinMag = isFighter
          ? HB.Math.randRange(2.4, 5.6)
          : isBomber
            ? HB.Math.randRange(1.5, 3.4)
            : isBase
              ? HB.Math.randRange(0.25, 0.62)
              : HB.Math.randRange(0.9, 2.1);
        const spinSign = (i % 2 === 0 ? -1 : 1) * (partDef.pushY < 0 ? 1 : -1);
        const life = isFighter
          ? HB.Math.randRange(3.4, 4.6)
          : isBomber
            ? HB.Math.randRange(4.4, 5.8)
            : isBase
              ? HB.Math.randRange(8.5, 11.5)
              : HB.Math.randRange(5.0, 6.8);

        this._pushHullChunk({
          x: wx,
          y: wy,
          vx: ship.body.vx * 0.78 + wPushX * sepSpeed + HB.Math.randRange(-26, 26),
          vy: ship.body.vy * 0.78 + wPushY * sepSpeed + HB.Math.randRange(-26, 26),
          angle: ship.body.angle,
          spin: (ship.body.angularVelocity || 0) * 0.45 + spinSign * spinMag,
          drag: isFighter ? 0.50 : isBomber ? 0.40 : 0.22,
          partKey: key,
          partDef,
          pivotLX,
          pivotLY,
          shipClass,
          spriteImg,
          spriteSize: drawSize,
          radius: ship.body.radius || 22,
          hullColor: (ship.colors && ship.colors.hull) || '#cbd5e1',
          trimColor: (ship.colors && ship.colors.trim) || '#ff7043',
          mounts: HB.HullParts.filterMountsInPart(allMounts, partDef, half),
          smokeTimer: HB.Math.randRange(0.02, 0.10),
          sparkTimer: HB.Math.randRange(0.08, 0.28),
          cookoffTimer: isBase ? HB.Math.randRange(0.8, 2.4) : -1,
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
        (HB.HullParts ? HB.HullParts.getShipLayout(c.shipDefId, c.shipClass, c.hullBreakSeed || 1) : null);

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
          const spdMult = (isCore ? 0.68 : 1.12) * HB.Math.randRange(0.86, 1.24);
          const spinBase = isCruiser ? 0.42 : isDestroyer ? 0.62 : isFrigate ? 0.72 : 0.95;
          const spinSign =
            key === 'left' || key === 'core_fore'
              ? -1
              : key === 'right' || key === 'core_aft'
                ? 1
                : i % 2 === 0
                  ? -1
                  : 1;
          const life = baseLife * HB.Math.randRange(0.88, 1.14);

          this._pushHullChunk({
            x: wx,
            y: wy,
            vx: c.vx * 0.76 + wPushX * sepBase * spdMult + HB.Math.randRange(-18, 18),
            vy: c.vy * 0.76 + wPushY * sepBase * spdMult + HB.Math.randRange(-18, 18),
            angle: c.angle,
            spin: c.spin * 0.7 + spinSign * spinBase * HB.Math.randRange(0.68, 1.35) * (isCore ? 0.72 : 1.15),
            drag: isCruiser ? 0.15 : isFrigate || isDestroyer ? 0.20 : 0.28,
            partKey: key,
            partDef,
            pivotLX,
            pivotLY,
            shipClass: c.shipClass,
            spriteImg: c.spriteImg,
            spriteSize: c.spriteSize,
            radius: c.radius,
            hullColor: c.hullColor,
            trimColor: c.trimColor,
            mounts: HB.HullParts.filterMountsInPart(c.mounts || [], partDef, half),
            smokeTimer: HB.Math.randRange(0, 0.14),
            sparkTimer: HB.Math.randRange(0.08, 0.35),
            cookoffTimer: isCruiser || isFrigate || isDestroyer ? HB.Math.randRange(0.55, 2.4) : -1,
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
          c.nextPopAt = c.elapsed + (isFrig ? HB.Math.randRange(0.14, 0.21) : HB.Math.randRange(0.13, 0.19));
          c.popsDone += 1;
          c.flashTimer = 0.085;
          const lx = HB.Math.randRange(-c.radius * 0.68, c.radius * 0.68);
          const ly = HB.Math.randRange(-c.radius * 0.32, c.radius * 0.32);
          const cosA = Math.cos(c.angle);
          const sinA = Math.sin(c.angle);
          const px = c.x + cosA * lx - sinA * ly;
          const py = c.y + sinA * lx + cosA * ly;
          this.spawnHitBurst(px, py, Math.random() * HB.Math.TWO_PI, '#ff9f43', isFrig ? 16 : 12, isFrig ? 52 : 32);
          this.spawnParticle({
            x: px,
            y: py,
            vx: c.vx * 0.4 + HB.Math.randRange(-40, 40),
            vy: c.vy * 0.4 + HB.Math.randRange(-40, 40),
            drag: 2.2,
            size: isFrig ? HB.Math.randRange(16, 28) : HB.Math.randRange(10, 18),
            endSize: isFrig ? 38 : 24,
            life: HB.Math.randRange(0.42, 0.72),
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
            x: seamWX + HB.Math.randRange(-jitter, jitter),
            y: seamWY + HB.Math.randRange(-jitter, jitter),
            vx: h.vx * 0.25 + HB.Math.randRange(-22, 22),
            vy: h.vy * 0.25 + HB.Math.randRange(-22, 22),
            drag: 1.5,
            size: HB.Math.randRange(5.5, 10.5) * Math.min(2.4, sizeScale),
            endSize: HB.Math.randRange(12, 20) * Math.min(2.4, sizeScale),
            life: HB.Math.randRange(0.55, 0.92),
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
            h.sparkTimer = HB.Math.randRange(0.18, 0.45);
            const a = Math.random() * HB.Math.TWO_PI;
            const spd = HB.Math.randRange(35, 115) * Math.min(1.8, sizeScale);
            this.spawnParticle({
              x: seamWX,
              y: seamWY,
              vx: h.vx * 0.45 + Math.cos(a) * spd,
              vy: h.vy * 0.45 + Math.sin(a) * spd,
              drag: 2.6,
              size: HB.Math.randRange(1.8, 3.6) * Math.min(1.8, sizeScale),
              endSize: 0.35,
              life: HB.Math.randRange(0.22, 0.45),
              color: Math.random() < 0.35 ? '#fff5cc' : '#ff9442',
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
            h.cookoffTimer = HB.Math.randRange(1.1, 2.8);
            h.heatLife = Math.min(h.maxHeatLife || 4.0, (h.heatLife || 0) + 1.1);
            const popR = HB.Math.clamp(half * 0.22, 20, 72);
            this.spawnHitBurst(seamWX, seamWY, Math.random() * HB.Math.TWO_PI, '#ff8b38', 10, popR);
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

  /**
   * Deterministic Chunky Hull-Part Partitioning System (HB.HullParts)
   *
   * Partitions each ship's normalized [-1.08..+1.08]^2 sprite/hull space into
   * strictly disjoint, jagged structural polygons (left/right/front/rear/core_fore/core_aft)
   * so mid-combat directional part detachment and full-ship destruction use the exact
   * same puzzle-piece seams with zero overlap artifacts under evenodd clipping.
   */
  const HullParts = (function () {
    const B = 1.08;

    function seededRng(seed) {
      let s = (Math.floor(seed || 1) >>> 0) || 1337;
      return function () {
        s = (Math.imul(s ^ (s >>> 15), 1 | s) + 0x6d2b79f5) >>> 0;
        let t = Math.imul(s ^ (s >>> 7), 61 | s) ^ s;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    }

    /** Subdivide segment A->B into chunky jagged armor-plate fracture steps */
    function makeJaggedEdge(ax, ay, bx, by, steps, amp, rand) {
      const pts = [[ax, ay]];
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      if (len < 1e-4 || steps <= 1) {
        pts.push([bx, by]);
        return pts;
      }
      const nx = -dy / len;
      const ny = dx / len;
      for (let i = 1; i < steps; i++) {
        const t = i / steps;
        const env = Math.sin(t * Math.PI);
        // Alternating angular steel-plate shear jag
        const sign = i % 2 === 1 ? 1 : -1;
        const jitter = (0.45 + rand() * 0.72) * sign * amp * (0.45 + 0.55 * env);
        const along = (rand() - 0.5) * (0.16 / steps);
        const tt = Math.max(0.08, Math.min(0.92, t + along));
        pts.push([ax + dx * tt + nx * jitter, ay + dy * tt + ny * jitter]);
      }
      pts.push([bx, by]);
      return pts;
    }

    function rev(pts) {
      const out = new Array(pts.length);
      for (let i = 0; i < pts.length; i++) {
        out[i] = pts[pts.length - 1 - i];
      }
      return out;
    }

    function concatChains(chains) {
      const out = [];
      for (let c = 0; c < chains.length; c++) {
        const ch = chains[c];
        for (let i = 0; i < ch.length; i++) {
          const p = ch[i];
          if (out.length > 0) {
            const prev = out[out.length - 1];
            if (Math.abs(prev[0] - p[0]) < 1e-5 && Math.abs(prev[1] - p[1]) < 1e-5) continue;
          }
          out.push(p);
        }
      }
      if (out.length > 1) {
        const first = out[0];
        const last = out[out.length - 1];
        if (Math.abs(first[0] - last[0]) < 1e-5 && Math.abs(first[1] - last[1]) < 1e-5) {
          out.pop();
        }
      }
      return out;
    }

    /** Compute area-weighted centroid of a polygon clamped to ship silhouette bounds */
    function computeCentroid(poly, fallbackX, fallbackY) {
      let sx = 0;
      let sy = 0;
      let count = 0;
      for (let i = 0; i < poly.length; i++) {
        sx += Math.max(-0.85, Math.min(0.85, poly[i][0]));
        sy += Math.max(-0.85, Math.min(0.85, poly[i][1]));
        count++;
      }
      if (!count) return { x: fallbackX || 0, y: fallbackY || 0 };
      return { x: sx / count, y: sy / count };
    }

    /** Build internal girder/rib ticks along a fracture seam for chunky 1980s OVA cutaway detail */
    function buildRibs(seam, inwardSignX, inwardSignY, ribCount, rand) {
      const ribs = [];
      if (!seam || seam.length < 2) return ribs;
      const total = seam.length - 1;
      for (let i = 0; i < ribCount; i++) {
        const idx = Math.min(total - 1, Math.floor(((i + 0.5) / ribCount) * total));
        const a = seam[idx];
        const b = seam[idx + 1];
        const t = 0.25 + rand() * 0.5;
        const px = a[0] + (b[0] - a[0]) * t;
        const py = a[1] + (b[1] - a[1]) * t;
        // Skip extreme outer transparent margins
        if (Math.abs(px) > 0.86 || Math.abs(py) > 0.72) continue;
        const dx = b[0] - a[0];
        const dy = b[1] - a[1];
        const len = Math.max(1e-4, Math.hypot(dx, dy));
        let nx = -dy / len;
        let ny = dx / len;
        // Orient normal outward from the seam toward the break gap
        if (nx * inwardSignX + ny * inwardSignY < 0) {
          nx = -nx;
          ny = -ny;
        }
        ribs.push({
          x: px,
          y: py,
          nx,
          ny,
          len: 0.045 + rand() * 0.055,
          thick: 0.014 + rand() * 0.012,
          bent: (rand() - 0.5) * 0.45
        });
      }
      return ribs;
    }

    function getClassParams(defId, shipClass) {
      if (defId === 'cruiser_mk1' || shipClass === 'Cruiser') {
        return {
          mode: 'warship',
          sideCols: 3, // 3 port + 3 stbd + 2 front + 2 rear + 2 core = 12 chunky pieces!
          splitFront: true,
          splitRear: true,
          xRear: -0.46,
          xRearOuter: -0.64,
          xFront: 0.34,
          xFrontOuter: 0.44,
          xMid: -0.02,
          sideBreaks: [-0.21, 0.06],
          ySide: 0.082,
          amp: 0.034,
          labels: {
            left: 'PORT BROADSIDE SHEARED!',
            left_aft: 'PORT AFT SPONSON SHEARED!',
            left_mid: 'PORT BROADSIDE SHEARED!',
            left_fore: 'PORT FORE FLANK SHEARED!',
            right: 'STBD BROADSIDE SHEARED!',
            right_aft: 'STBD AFT SPONSON SHEARED!',
            right_mid: 'STBD BROADSIDE SHEARED!',
            right_fore: 'STBD FORE FLANK SHEARED!',
            front: 'ARMORED PROW SHEARED!',
            front_port: 'PORT RAIL-PROW SHEARED!',
            front_stbd: 'STBD RAIL-PROW SHEARED!',
            rear: 'STERN NACELLE BLOWN OFF!',
            rear_port: 'PORT STERN BANK LOST!',
            rear_stbd: 'STBD STERN BANK LOST!'
          }
        };
      }
      if (defId === 'destroyer_mk1' || shipClass === 'Destroyer') {
        return {
          mode: 'warship',
          sideCols: 2, // 2 port + 2 stbd + 2 twin-prow + 2 twin-nacelle + 2 core = 10 chunky pieces!
          splitFront: true,
          splitRear: true,
          xRear: -0.45,
          xRearOuter: -0.72,
          xFront: 0.28,
          xFrontOuter: 0.48,
          xMid: -0.06,
          sideBreaks: [-0.14],
          ySide: 0.21,
          amp: 0.052,
          labels: {
            left: 'PORT WING SHEARED!',
            left_aft: 'PORT AFT WING SHEARED!',
            left_fore: 'PORT FORE WING SHEARED!',
            right: 'STBD WING SHEARED!',
            right_aft: 'STBD AFT WING SHEARED!',
            right_fore: 'STBD FORE WING SHEARED!',
            front: 'TWIN PROW SHEARED!',
            front_port: 'PORT PROW FANG SHEARED!',
            front_stbd: 'STBD PROW FANG SHEARED!',
            rear: 'AFT NACELLES BLOWN OFF!',
            rear_port: 'PORT NACELLE BLOWN OFF!',
            rear_stbd: 'STBD NACELLE BLOWN OFF!'
          }
        };
      }
      if (defId === 'frigate_mk1' || shipClass === 'Frigate') {
        return {
          mode: 'warship',
          sideCols: 2, // 2 port + 2 stbd + 1 prow + 1 stern + 2 core = 8 chunky pieces!
          splitFront: false,
          splitRear: false,
          xRear: -0.46,
          xRearOuter: -0.64,
          xFront: 0.25,
          xFrontOuter: 0.38,
          xMid: -0.06,
          sideBreaks: [-0.08],
          ySide: 0.165,
          amp: 0.052,
          labels: {
            left: 'PORT SPONSON SHEARED!',
            left_aft: 'PORT SPONSON SHEARED!',
            left_fore: 'PORT BOW FLANK SHEARED!',
            right: 'STBD SPONSON SHEARED!',
            right_aft: 'STBD SPONSON SHEARED!',
            right_fore: 'STBD BOW FLANK SHEARED!',
            front: 'ARMORED PROW SHEARED!',
            rear: 'STERN ENGINES BLOWN OFF!'
          }
        };
      }
      if (defId === 'corvette_mk1' || shipClass === 'Corvette') {
        return {
          mode: 'warship',
          sideCols: 1, // 1 port + 1 stbd + 1 prow + 1 stern + 2 core = 6 chunky pieces!
          splitFront: false,
          splitRear: false,
          xRear: -0.44,
          xRearOuter: -0.78,
          xFront: 0.26,
          xFrontOuter: 0.46,
          xMid: -0.08,
          sideBreaks: [],
          ySide: 0.23,
          amp: 0.068,
          labels: {
            left: 'PORT WING SHEARED!',
            right: 'STBD WING SHEARED!',
            front: 'PROW CAP SHEARED!',
            rear: 'AFT THRUSTERS BLOWN OFF!'
          }
        };
      }
      if (defId === 'freighter_mk1' || shipClass === 'Freighter') {
        return {
          mode: 'warship',
          sideCols: 1, // 6 chunky pieces
          splitFront: false,
          splitRear: false,
          xRear: -0.46,
          xRearOuter: -0.64,
          xFront: 0.36,
          xFrontOuter: 0.48,
          xMid: -0.05,
          sideBreaks: [],
          ySide: 0.24,
          amp: 0.058,
          labels: {
            left: 'PORT CARGO PODS LOST!',
            right: 'STBD CARGO PODS LOST!',
            front: 'FORWARD CAB SHEARED!',
            rear: 'AFT ENGINES BLOWN OFF!'
          }
        };
      }
      if (defId === 'bomber_mk1' || shipClass === 'Bomber') {
        return {
          mode: 'strike4',
          xRear: -0.44,
          xRearOuter: -0.74,
          xFront: 0.24,
          xFrontOuter: 0.46,
          ySide: 0.23,
          xMid: 0.04,
          amp: 0.072,
          labels: {
            left: 'PORT WING SHEARED!',
            right: 'STBD WING SHEARED!',
            front: 'NOSE SHEARED!',
            rear: 'TAIL SHEARED!'
          }
        };
      }
      if (defId === 'fighter_mk1' || shipClass === 'Fighter') {
        return {
          mode: 'strike4',
          xRear: -0.28,
          xRearOuter: -0.74,
          xFront: 0.16,
          xFrontOuter: 0.46,
          ySide: 0.21,
          xMid: 0.02,
          amp: 0.075,
          labels: {
            left: 'PORT WING SHEARED!',
            right: 'STBD WING SHEARED!',
            front: 'NOSE SHEARED!',
            rear: 'TAIL SHEARED!'
          }
        };
      }
      // Orbital Base / Bastion / Satellite -> chunky radial 4-quadrant breakup
      return {
        mode: 'radial4',
        amp: 0.075,
        labels: {}
      };
    }

    function buildLayout(defId, shipClass, seed) {
      const cfg = getClassParams(defId, shipClass);
      const rand = seededRng((seed || 1) * 997 + (defId ? defId.length * 31 : 7));

      if (cfg.mode === 'radial4') {
        const cx = (rand() - 0.5) * 0.14;
        const cy = (rand() - 0.5) * 0.14;
        const eN = makeJaggedEdge(cx, cy, (rand() - 0.5) * 0.2, -B, 4, cfg.amp, rand);
        const eS = makeJaggedEdge(cx, cy, (rand() - 0.5) * 0.2, B, 4, cfg.amp, rand);
        const eW = makeJaggedEdge(cx, cy, -B, (rand() - 0.5) * 0.2, 4, cfg.amp, rand);
        const eE = makeJaggedEdge(cx, cy, B, (rand() - 0.5) * 0.2, 4, cfg.amp, rand);

        const parts = {
          nw: {
            key: 'nw',
            arc: 'core',
            poly: concatChains([rev(eN), eW, [[-B, -B]]]),
            seam: concatChains([rev(eW), eN]),
            cx: -0.42,
            cy: -0.42,
            seamMidX: -0.18,
            seamMidY: -0.18,
            pushX: -0.8,
            pushY: -0.8,
            ribs: buildRibs(concatChains([rev(eW), eN]), 0.7, 0.7, 5, rand)
          },
          ne: {
            key: 'ne',
            arc: 'core',
            poly: concatChains([eN, [[B, -B]], rev(eE)]),
            seam: concatChains([eN, rev(eE)]),
            cx: 0.42,
            cy: -0.42,
            seamMidX: 0.18,
            seamMidY: -0.18,
            pushX: 0.8,
            pushY: -0.8,
            ribs: buildRibs(concatChains([rev(eN), eE]), -0.7, 0.7, 5, rand)
          },
          se: {
            key: 'se',
            arc: 'core',
            poly: concatChains([eE, [[B, B]], rev(eS)]),
            seam: concatChains([eE, rev(eS)]),
            cx: 0.42,
            cy: 0.42,
            seamMidX: 0.18,
            seamMidY: 0.18,
            pushX: 0.8,
            pushY: 0.8,
            ribs: buildRibs(concatChains([rev(eE), eS]), -0.7, -0.7, 5, rand)
          },
          sw: {
            key: 'sw',
            arc: 'core',
            poly: concatChains([eS, [[-B, B]], rev(eW)]),
            seam: concatChains([eS, rev(eW)]),
            cx: -0.42,
            cy: 0.42,
            seamMidX: -0.18,
            seamMidY: 0.18,
            pushX: -0.8,
            pushY: 0.8,
            ribs: buildRibs(concatChains([rev(eS), eW]), 0.7, -0.7, 5, rand)
          }
        };
        return {
          mode: 'radial4',
          parts,
          allKeys: ['nw', 'ne', 'se', 'sw'],
          detachableKeys: [],
          arcParts: { front: [], left: [], right: [], rear: [] },
          labels: cfg.labels
        };
      }

      if (cfg.mode === 'strike4') {
        // 4 chunky disjoint pieces: Port Wing (left), Starboard Wing (right), Cockpit Nose (front), Engine Tail (rear)
        const xM = cfg.xMid + (rand() - 0.5) * 0.08;
        const yS = cfg.ySide;
        const TM = [xM, -yS];
        const BM = [xM, yS];
        const TL_OUT = [cfg.xRearOuter, -B];
        const TR_OUT = [cfg.xFrontOuter, -B];
        const BL_OUT = [cfg.xRearOuter, B];
        const BR_OUT = [cfg.xFrontOuter, B];

        const midSeam = makeJaggedEdge(TM[0], TM[1], BM[0], BM[1], 4, cfg.amp, rand);
        const portAft = makeJaggedEdge(TL_OUT[0], TL_OUT[1], TM[0], TM[1], 4, cfg.amp * 0.85, rand);
        const portFore = makeJaggedEdge(TM[0], TM[1], TR_OUT[0], TR_OUT[1], 4, cfg.amp * 0.85, rand);
        const stbdAft = makeJaggedEdge(BL_OUT[0], BL_OUT[1], BM[0], BM[1], 4, cfg.amp * 0.85, rand);
        const stbdFore = makeJaggedEdge(BM[0], BM[1], BR_OUT[0], BR_OUT[1], 4, cfg.amp * 0.85, rand);

        const leftPoly = concatChains([portAft, portFore, [[TR_OUT[0], -B], [TL_OUT[0], -B]]]);
        const leftSeam = concatChains([portAft, portFore]);
        const rightPoly = concatChains([stbdAft, stbdFore, [[BR_OUT[0], B], [BL_OUT[0], B]]]);
        const rightSeam = concatChains([stbdAft, stbdFore]);
        const frontPoly = concatChains([rev(portFore), midSeam, stbdFore, [[B, B], [B, -B]]]);
        const frontSeam = concatChains([rev(portFore), midSeam, stbdFore]);
        const rearPoly = concatChains([[[-B, -B]], portAft, midSeam, rev(stbdAft), [[-B, B]]]);
        const rearSeam = concatChains([portAft, midSeam, rev(stbdAft)]);

        const parts = {
          left: {
            key: 'left',
            arc: 'left',
            poly: leftPoly,
            seam: leftSeam,
            cx: -0.14,
            cy: -0.54,
            seamMidX: -0.06,
            seamMidY: -yS,
            pushX: -0.15,
            pushY: -1.0,
            ribs: buildRibs(leftSeam, 0, 1, 4, rand)
          },
          right: {
            key: 'right',
            arc: 'right',
            poly: rightPoly,
            seam: rightSeam,
            cx: -0.14,
            cy: 0.54,
            seamMidX: -0.06,
            seamMidY: yS,
            pushX: -0.15,
            pushY: 1.0,
            ribs: buildRibs(rightSeam, 0, -1, 4, rand)
          },
          front: {
            key: 'front',
            arc: 'front',
            poly: frontPoly,
            seam: frontSeam,
            cx: 0.44,
            cy: 0,
            seamMidX: xM,
            seamMidY: 0,
            pushX: 1.0,
            pushY: 0.08,
            ribs: buildRibs(midSeam, -1, 0, 4, rand)
          },
          rear: {
            key: 'rear',
            arc: 'rear',
            poly: rearPoly,
            seam: rearSeam,
            cx: -0.48,
            cy: 0,
            seamMidX: xM,
            seamMidY: 0,
            pushX: -1.0,
            pushY: -0.08,
            ribs: buildRibs(midSeam, 1, 0, 4, rand)
          }
        };
        return {
          mode: 'strike4',
          parts,
          allKeys: ['left', 'right', 'front', 'rear'],
          detachableKeys: ['left', 'right'],
          arcParts: { front: ['front'], left: ['left'], right: ['right'], rear: ['rear'] },
          labels: cfg.labels
        };
      }

      // Generalized strictly disjoint jagged planar partition for Warships & Freighters:
      // - Corvette / Freighter (sideCols=1): 6 pieces
      // - Frigate (sideCols=2):              8 pieces (2 port + 2 stbd + prow + stern + 2 core)
      // - Destroyer (sideCols=2, split F/R): 10 pieces (2 port + 2 stbd + 2 prow + 2 stern + 2 core)
      // - Cruiser (sideCols=3, split F/R):   12 pieces (3 port + 3 stbd + 2 prow + 2 stern + 2 core)
      const sideCols = cfg.sideCols || 1;
      const splitFront = Boolean(cfg.splitFront);
      const splitRear = Boolean(cfg.splitRear);
      const xR = cfg.xRear + (rand() - 0.5) * 0.03;
      const xF = cfg.xFront + (rand() - 0.5) * 0.03;
      const yS = cfg.ySide;

      // Build sorted inner X breakpoints along port/stbd core seams: [xR, ...innerBreaks, xF]
      const xNodes = [xR];
      const rawBreaks = Array.isArray(cfg.sideBreaks) ? cfg.sideBreaks : [];
      for (let i = 0; i < sideCols - 1; i++) {
        const defX =
          rawBreaks[i] !== undefined
            ? rawBreaks[i]
            : xR + ((xF - xR) * (i + 1)) / sideCols;
        xNodes.push(defX + (rand() - 0.5) * 0.025);
      }
      xNodes.push(xF);

      // Determine core split X (xM) cleanly positioned inside one of the sideCols spans
      let xM;
      let coreSplitCol = 0;
      let coreSplitAtNode = false;
      if (sideCols === 2) {
        xM = xNodes[1];
        coreSplitAtNode = true;
      } else if (sideCols === 3) {
        xM = (xNodes[1] + xNodes[2]) * 0.5 + (rand() - 0.5) * 0.02;
        coreSplitCol = 1;
      } else {
        xM = (cfg.xMid !== undefined ? cfg.xMid : (xR + xF) * 0.5) + (rand() - 0.5) * 0.04;
        coreSplitCol = 0;
      }

      // Outer boundary X positions along y = ±B (matching inner nodes smoothly so corner rays never cross!)
      const xOuter = new Array(sideCols + 1);
      xOuter[0] = cfg.xRearOuter;
      xOuter[sideCols] = cfg.xFrontOuter;
      for (let j = 1; j < sideCols; j++) {
        const t = (xNodes[j] - xR) / Math.max(0.05, xF - xR);
        xOuter[j] = cfg.xRearOuter + (cfg.xFrontOuter - cfg.xRearOuter) * t;
      }

      // Vertical/angled divider seams from outer edge y = ±B into core boundary y = ±yS
      const portDivs = new Array(sideCols + 1); // PO[j] -> P[j]
      const stbdDivs = new Array(sideCols + 1); // S[j] -> SO[j]
      for (let j = 0; j <= sideCols; j++) {
        portDivs[j] = makeJaggedEdge(xOuter[j], -B, xNodes[j], -yS, 3, cfg.amp * 0.7, rand);
        stbdDivs[j] = makeJaggedEdge(xNodes[j], yS, xOuter[j], B, 3, cfg.amp * 0.7, rand);
      }

      // Horizontal jagged core boundary segments along y = -yS (port) and y = +yS (stbd)
      const portSegs = new Array(sideCols);
      const stbdSegs = new Array(sideCols);
      const corePortAftChains = [];
      const corePortForeChains = [];
      const coreStbdAftChains = [];
      const coreStbdForeChains = [];

      for (let i = 0; i < sideCols; i++) {
        const ax = xNodes[i];
        const bx = xNodes[i + 1];
        if (!coreSplitAtNode && i === coreSplitCol) {
          const pA = makeJaggedEdge(ax, -yS, xM, -yS, 3, cfg.amp * 0.85, rand);
          const pB = makeJaggedEdge(xM, -yS, bx, -yS, 3, cfg.amp * 0.85, rand);
          const sA = makeJaggedEdge(ax, yS, xM, yS, 3, cfg.amp * 0.85, rand);
          const sB = makeJaggedEdge(xM, yS, bx, yS, 3, cfg.amp * 0.85, rand);
          portSegs[i] = concatChains([pA, pB]);
          stbdSegs[i] = concatChains([sA, sB]);
          corePortAftChains.push(pA);
          corePortForeChains.push(pB);
          coreStbdAftChains.push(sA);
          coreStbdForeChains.push(sB);
        } else {
          const pSeg = makeJaggedEdge(ax, -yS, bx, -yS, 3, cfg.amp * 0.88, rand);
          const sSeg = makeJaggedEdge(ax, yS, bx, yS, 3, cfg.amp * 0.88, rand);
          portSegs[i] = pSeg;
          stbdSegs[i] = sSeg;
          if (coreSplitAtNode ? i < 1 : i < coreSplitCol) {
            corePortAftChains.push(pSeg);
            coreStbdAftChains.push(sSeg);
          } else {
            corePortForeChains.push(pSeg);
            coreStbdForeChains.push(sSeg);
          }
        }
      }

      // Midship vertical fracture seam splitting core_aft and core_fore
      const midSeam = makeJaggedEdge(xM, -yS, xM, yS, 4, cfg.amp * 1.05, rand);

      // Fore & Rear core-wall seams (optionally split at y = 0 for twin-prow / twin-stern hulls!)
      let foreMid;
      let foreMidTop;
      let foreMidBot;
      let foreCenter;
      if (splitFront) {
        const fmY = (rand() - 0.5) * 0.04;
        foreMidTop = makeJaggedEdge(xF, -yS, xF, fmY, 3, cfg.amp * 0.85, rand);
        foreMidBot = makeJaggedEdge(xF, fmY, xF, yS, 3, cfg.amp * 0.85, rand);
        foreMid = concatChains([foreMidTop, foreMidBot]);
        foreCenter = makeJaggedEdge(xF, fmY, B, (rand() - 0.5) * 0.04, 4, cfg.amp * 0.65, rand);
      } else {
        foreMid = makeJaggedEdge(xF, -yS, xF, yS, 4, cfg.amp, rand);
      }

      let rearMid;
      let rearMidTop;
      let rearMidBot;
      let rearCenter;
      if (splitRear) {
        const rmY = (rand() - 0.5) * 0.04;
        rearMidTop = makeJaggedEdge(xR, -yS, xR, rmY, 3, cfg.amp * 0.85, rand);
        rearMidBot = makeJaggedEdge(xR, rmY, xR, yS, 3, cfg.amp * 0.85, rand);
        rearMid = concatChains([rearMidTop, rearMidBot]);
        rearCenter = makeJaggedEdge(xR, rmY, -B, (rand() - 0.5) * 0.04, 4, cfg.amp * 0.65, rand);
      } else {
        rearMid = makeJaggedEdge(xR, -yS, xR, yS, 4, cfg.amp, rand);
      }

      const parts = {};
      const allKeys = [];
      const detachableKeys = [];
      const arcParts = { front: [], left: [], right: [], rear: [] };

      const sideNames =
        sideCols === 1 ? [''] : sideCols === 2 ? ['_aft', '_fore'] : ['_aft', '_mid', '_fore'];

      // 1. Port (left) flank chunks
      for (let i = 0; i < sideCols; i++) {
        const key = `left${sideNames[i]}`;
        const poly = concatChains([
          portDivs[i],
          portSegs[i],
          rev(portDivs[i + 1]),
          [[xOuter[i + 1], -B], [xOuter[i], -B]]
        ]);
        const seam =
          sideCols === 1
            ? portSegs[i]
            : i === 0
              ? concatChains([portSegs[i], rev(portDivs[i + 1])])
              : i === sideCols - 1
                ? concatChains([portDivs[i], portSegs[i]])
                : concatChains([portDivs[i], portSegs[i], rev(portDivs[i + 1])]);
        const segMidX = (xNodes[i] + xNodes[i + 1]) * 0.5;
        const c = computeCentroid(poly, segMidX, -0.54);
        const fanX = sideCols === 1 ? -0.08 : ((i / (sideCols - 1)) - 0.5) * 0.58;
        parts[key] = {
          key,
          arc: 'left',
          poly,
          seam,
          cx: Math.max(-0.62, Math.min(0.48, c.x)),
          cy: Math.min(-0.36, Math.max(-0.74, c.y)),
          seamMidX: segMidX,
          seamMidY: -yS,
          pushX: fanX,
          pushY: -1.0,
          ribs: buildRibs(portSegs[i], 0, 1, sideCols === 1 ? 6 : 4, rand)
        };
        allKeys.push(key);
        detachableKeys.push(key);
        arcParts.left.push(key);
      }

      // 2. Starboard (right) flank chunks
      for (let i = 0; i < sideCols; i++) {
        const key = `right${sideNames[i]}`;
        const poly = concatChains([
          rev(stbdDivs[i]),
          stbdSegs[i],
          stbdDivs[i + 1],
          [[xOuter[i + 1], B], [xOuter[i], B]]
        ]);
        const seam =
          sideCols === 1
            ? stbdSegs[i]
            : i === 0
              ? concatChains([stbdSegs[i], stbdDivs[i + 1]])
              : i === sideCols - 1
                ? concatChains([rev(stbdDivs[i]), stbdSegs[i]])
                : concatChains([rev(stbdDivs[i]), stbdSegs[i], stbdDivs[i + 1]]);
        const segMidX = (xNodes[i] + xNodes[i + 1]) * 0.5;
        const c = computeCentroid(poly, segMidX, 0.54);
        const fanX = sideCols === 1 ? -0.08 : ((i / (sideCols - 1)) - 0.5) * 0.58;
        parts[key] = {
          key,
          arc: 'right',
          poly,
          seam,
          cx: Math.max(-0.62, Math.min(0.48, c.x)),
          cy: Math.max(0.36, Math.min(0.74, c.y)),
          seamMidX: segMidX,
          seamMidY: yS,
          pushX: fanX,
          pushY: 1.0,
          ribs: buildRibs(stbdSegs[i], 0, -1, sideCols === 1 ? 6 : 4, rand)
        };
        allKeys.push(key);
        detachableKeys.push(key);
        arcParts.right.push(key);
      }

      // 3. Front (prow) chunk(s)
      if (splitFront) {
        const fpPoly = concatChains([portDivs[sideCols], foreMidTop, foreCenter, [[B, -B]]]);
        const fpSeam = concatChains([foreMidTop, foreCenter]);
        const fsPoly = concatChains([rev(foreCenter), foreMidBot, stbdDivs[sideCols], [[B, B]]]);
        const fsSeam = concatChains([rev(foreCenter), foreMidBot]);
        const cFP = computeCentroid(fpPoly, (xF + 0.92) * 0.5, -0.22);
        const cFS = computeCentroid(fsPoly, (xF + 0.92) * 0.5, 0.22);

        parts.front_port = {
          key: 'front_port',
          arc: 'front',
          poly: fpPoly,
          seam: fpSeam,
          cx: Math.max(0.42, Math.min(0.78, cFP.x)),
          cy: Math.min(-0.14, Math.max(-0.46, cFP.y)),
          seamMidX: xF,
          seamMidY: -yS * 0.45,
          pushX: 0.95,
          pushY: -0.45,
          ribs: buildRibs(foreMidTop, -1, 0, 4, rand)
        };
        parts.front_stbd = {
          key: 'front_stbd',
          arc: 'front',
          poly: fsPoly,
          seam: fsSeam,
          cx: Math.max(0.42, Math.min(0.78, cFS.x)),
          cy: Math.max(0.14, Math.min(0.46, cFS.y)),
          seamMidX: xF,
          seamMidY: yS * 0.45,
          pushX: 0.95,
          pushY: 0.45,
          ribs: buildRibs(foreMidBot, -1, 0, 4, rand)
        };
        allKeys.push('front_port', 'front_stbd');
        detachableKeys.push('front_port', 'front_stbd');
        arcParts.front.push('front_port', 'front_stbd');
      } else {
        const frontPoly = concatChains([portDivs[sideCols], foreMid, stbdDivs[sideCols], [[B, B], [B, -B]]]);
        const cFront = computeCentroid(frontPoly, (xF + 0.92) * 0.5, 0);
        parts.front = {
          key: 'front',
          arc: 'front',
          poly: frontPoly,
          seam: foreMid,
          cx: Math.max(0.46, Math.min(0.76, cFront.x)),
          cy: 0,
          seamMidX: xF,
          seamMidY: 0,
          pushX: 1.0,
          pushY: (rand() - 0.5) * 0.24,
          ribs: buildRibs(foreMid, -1, 0, 5, rand)
        };
        allKeys.push('front');
        detachableKeys.push('front');
        arcParts.front.push('front');
      }

      // 4. Rear (stern) chunk(s)
      if (splitRear) {
        const rpPoly = concatChains([[[-B, -B]], portDivs[0], rearMidTop, rearCenter]);
        const rpSeam = concatChains([rearMidTop, rearCenter]);
        const rsPoly = concatChains([rev(rearCenter), rearMidBot, stbdDivs[0], [[-B, B]]]);
        const rsSeam = concatChains([rev(rearCenter), rearMidBot]);
        const cRP = computeCentroid(rpPoly, (xR - 0.92) * 0.5, -0.22);
        const cRS = computeCentroid(rsPoly, (xR - 0.92) * 0.5, 0.22);

        parts.rear_port = {
          key: 'rear_port',
          arc: 'rear',
          poly: rpPoly,
          seam: rpSeam,
          cx: Math.min(-0.48, Math.max(-0.80, cRP.x)),
          cy: Math.min(-0.14, Math.max(-0.46, cRP.y)),
          seamMidX: xR,
          seamMidY: -yS * 0.45,
          pushX: -0.95,
          pushY: -0.45,
          ribs: buildRibs(rearMidTop, 1, 0, 4, rand)
        };
        parts.rear_stbd = {
          key: 'rear_stbd',
          arc: 'rear',
          poly: rsPoly,
          seam: rsSeam,
          cx: Math.min(-0.48, Math.max(-0.80, cRS.x)),
          cy: Math.max(0.14, Math.min(0.46, cRS.y)),
          seamMidX: xR,
          seamMidY: yS * 0.45,
          pushX: -0.95,
          pushY: 0.45,
          ribs: buildRibs(rearMidBot, 1, 0, 4, rand)
        };
        allKeys.push('rear_port', 'rear_stbd');
        detachableKeys.push('rear_port', 'rear_stbd');
        arcParts.rear.push('rear_port', 'rear_stbd');
      } else {
        const rearPoly = concatChains([[[-B, -B]], portDivs[0], rearMid, stbdDivs[0], [[-B, B]]]);
        const cRear = computeCentroid(rearPoly, (xR - 0.92) * 0.5, 0);
        parts.rear = {
          key: 'rear',
          arc: 'rear',
          poly: rearPoly,
          seam: rearMid,
          cx: Math.min(-0.52, Math.max(-0.78, cRear.x)),
          cy: 0,
          seamMidX: xR,
          seamMidY: 0,
          pushX: -1.0,
          pushY: (rand() - 0.5) * 0.24,
          ribs: buildRibs(rearMid, 1, 0, 5, rand)
        };
        allKeys.push('rear');
        detachableKeys.push('rear');
        arcParts.rear.push('rear');
      }

      // 5. Central Core (splits cleanly into core_fore + core_aft on destruction)
      const coreForeTop = concatChains(corePortForeChains);
      const coreForeBot = concatChains(coreStbdForeChains);
      const coreAftTop = concatChains(corePortAftChains);
      const coreAftBot = concatChains(coreStbdAftChains);

      const coreForePoly = concatChains([coreForeTop, foreMid, rev(coreForeBot), rev(midSeam)]);
      const coreAftPoly = concatChains([coreAftTop, midSeam, rev(coreAftBot), rev(rearMid)]);

      parts.core_fore = {
        key: 'core_fore',
        arc: 'core',
        poly: coreForePoly,
        seam: midSeam,
        cx: (xM + xF) * 0.5,
        cy: 0,
        seamMidX: xM,
        seamMidY: 0,
        pushX: 0.72,
        pushY: -0.30,
        ribs: buildRibs(midSeam, -1, 0, 5, rand)
      };
      parts.core_aft = {
        key: 'core_aft',
        arc: 'core',
        poly: coreAftPoly,
        seam: midSeam,
        cx: (xR + xM) * 0.5,
        cy: 0,
        seamMidX: xM,
        seamMidY: 0,
        pushX: -0.72,
        pushY: 0.32,
        ribs: buildRibs(midSeam, 1, 0, 5, rand)
      };
      allKeys.push('core_fore', 'core_aft');

      return {
        mode: `warship${allKeys.length}`,
        parts,
        allKeys,
        detachableKeys,
        arcParts,
        labels: cfg.labels
      };
    }

    function getShipLayout(defId, shipClass, seed) {
      return buildLayout(defId, shipClass, seed);
    }

    function pointInPoly(px, py, poly) {
      if (!poly || poly.length < 3) return false;
      let inside = false;
      for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        const xi = poly[i][0];
        const yi = poly[i][1];
        const xj = poly[j][0];
        const yj = poly[j][1];
        const intersect = yi > py !== yj > py && px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-9) + xi;
        if (intersect) inside = !inside;
      }
      return inside;
    }

    function snapshotMounts(ship) {
      if (!ship || !Array.isArray(ship.weapons)) return [];
      const out = [];
      for (let i = 0; i < ship.weapons.length; i++) {
        const sl = ship.weapons[i];
        if (!sl || !sl.mount || sl.sheared) continue;
        out.push({
          x: sl.mount.x || 0,
          y: sl.mount.y || 0,
          localAimAngle: sl.localAimAngle || 0,
          mount: sl.mount,
          def: sl.def,
          armorArc: sl.armorArc || sl.mount.armorArc || null
        });
      }
      return out;
    }

    function filterMountsInPart(mounts, partDef, half) {
      if (!mounts || mounts.length === 0 || !partDef || !partDef.poly || !half) return [];
      const out = [];
      for (let i = 0; i < mounts.length; i++) {
        const m = mounts[i];
        if (pointInPoly(m.x / half, m.y / half, partDef.poly)) {
          out.push(m);
        }
      }
      return out;
    }

    function getDetachCallout(defId, shipClass, partKey) {
      const cfg = getClassParams(defId, shipClass);
      if (cfg && cfg.labels && cfg.labels[partKey]) return cfg.labels[partKey];
      return `${String(partKey || 'HULL').toUpperCase()} SHEARED!`;
    }

    function getShatterCallout(defId, shipClass, partKey) {
      if (partKey === 'front_port') return 'PORT PROW SHATTERED!';
      if (partKey === 'front_stbd') return 'STBD PROW SHATTERED!';
      if (defId === 'freighter_mk1' || shipClass === 'Freighter') return 'FORWARD CAB CRUSHED!';
      return 'PROW SHATTERED!';
    }

    return {
      BOUND: B,
      getShipLayout,
      pointInPoly,
      snapshotMounts,
      filterMountsInPart,
      getDetachCallout,
      getShatterCallout
    };
  })();

  HB.HullParts = HullParts;
  HB.EffectsManager = EffectsManager;
})(window);
