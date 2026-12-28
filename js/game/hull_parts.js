(function (global) {
  'use strict';

  const HB = (global.Hullbreaker = global.Hullbreaker || {});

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

    function getClassParams(defId, shipClass, factionId) {
      const fid = factionId || 'treaty';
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
          yRearKeep: 0.132,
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
          yRearKeep: 0.23,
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
          sideCols: 2, // 2 port + 2 stbd + 2 prow + 2 stern + 2 core = 10 chunky pieces!
          splitFront: true,
          splitRear: true,
          xRear: -0.46,
          xRearOuter: -0.64,
          xFront: 0.25,
          xFrontOuter: 0.38,
          xMid: -0.06,
          sideBreaks: [-0.08],
          ySide: 0.165,
          yRearKeep: fid === 'union' ? 0.28 : 0.148,
          amp: 0.052,
          labels: {
            left: 'PORT SPONSON SHEARED!',
            left_aft: 'PORT SPONSON SHEARED!',
            left_fore: 'PORT BOW FLANK SHEARED!',
            right: 'STBD SPONSON SHEARED!',
            right_aft: 'STBD SPONSON SHEARED!',
            right_fore: 'STBD BOW FLANK SHEARED!',
            front: 'ARMORED PROW SHEARED!',
            front_port: 'PORT BOW PLATE SHEARED!',
            front_stbd: 'STBD BOW PLATE SHEARED!',
            rear: 'STERN ENGINES BLOWN OFF!',
            rear_port: 'PORT THRUSTERS BLOWN OFF!',
            rear_stbd: 'STBD THRUSTERS BLOWN OFF!'
          }
        };
      }
      if (defId === 'corvette_mk1' || shipClass === 'Corvette') {
        return {
          mode: 'warship',
          sideCols: 1, // 1 port + 1 stbd + 2 prow mandibles + 2 stern pods + 2 core = 8 chunky pieces!
          splitFront: true,
          splitRear: true,
          xRear: -0.44,
          xRearOuter: -0.78,
          xFront: 0.26,
          xFrontOuter: 0.46,
          xMid: -0.08,
          sideBreaks: [],
          ySide: 0.23,
          yRearKeep: fid === 'treaty' ? 0.122 : 0.245,
          amp: 0.068,
          labels: {
            left: 'PORT WING SHEARED!',
            right: 'STBD WING SHEARED!',
            front: 'PROW CAP SHEARED!',
            front_port: 'PORT PROW PRONG SHEARED!',
            front_stbd: 'STBD PROW PRONG SHEARED!',
            rear: 'AFT THRUSTERS BLOWN OFF!',
            rear_port: 'PORT ENGINE POD LOST!',
            rear_stbd: 'STBD ENGINE POD LOST!'
          }
        };
      }
      if (defId === 'freighter_mk1' || shipClass === 'Freighter') {
        return {
          mode: 'warship',
          sideCols: 1, // 1 port + 1 stbd + 2 cab cheeks + 2 thruster pods + 2 core = 8 chunky pieces!
          splitFront: true,
          splitRear: true,
          xRear: -0.46,
          xRearOuter: -0.64,
          xFront: 0.36,
          xFrontOuter: 0.48,
          xMid: -0.05,
          sideBreaks: [],
          ySide: 0.24,
          yRearKeep: 0.32,
          amp: 0.058,
          labels: {
            left: 'PORT CARGO PODS LOST!',
            right: 'STBD CARGO PODS LOST!',
            front: 'FORWARD CAB SHEARED!',
            front_port: 'PORT CAB ARMOR SHEARED!',
            front_stbd: 'STBD CAB ARMOR SHEARED!',
            rear: 'AFT ENGINES BLOWN OFF!',
            rear_port: 'PORT THRUSTER POD LOST!',
            rear_stbd: 'STBD THRUSTER POD LOST!'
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

    function buildLayout(defId, shipClass, seed, factionId) {
      const cfg = getClassParams(defId, shipClass, factionId);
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

      // Fore & Rear core-wall seams (optionally split near y = 0 for twin-prow / twin-stern hulls!)
      let foreMid;
      let foreMidTop;
      let foreMidBot;
      let foreCenter;
      let foreCenterIn;
      let foreCenterOut;
      let xFrontTip = Math.min(0.74, Math.max(xF + (0.95 - xF) * 0.62, cfg.xFrontOuter + 0.22));
      let fmMidY = 0;
      if (splitFront) {
        const fmSign = rand() < 0.5 ? -1 : 1;
        const fmY = fmSign * (0.016 + rand() * 0.015);
        fmMidY = fmSign * (0.014 + rand() * 0.014);
        const fmEndY = (rand() - 0.5) * 0.03;
        foreMidTop = makeJaggedEdge(xF, -yS, xF, fmY, 3, cfg.amp * 0.85, rand);
        foreMidBot = makeJaggedEdge(xF, fmY, xF, yS, 3, cfg.amp * 0.85, rand);
        foreMid = concatChains([foreMidTop, foreMidBot]);
        foreCenterIn = makeJaggedEdge(xF, fmY, xFrontTip, fmMidY, 2, cfg.amp * 0.45, rand);
        foreCenterOut = makeJaggedEdge(xFrontTip, fmMidY, B, fmEndY, 2, cfg.amp * 0.45, rand);
        foreCenter = concatChains([foreCenterIn, foreCenterOut]);
      } else {
        foreMid = makeJaggedEdge(xF, -yS, xF, yS, 4, cfg.amp, rand);
      }

      let rearMid;
      let rearMidTop;
      let rearMidBot;
      let rearCenter;
      if (splitRear) {
        const rmSign = rand() < 0.5 ? -1 : 1;
        const rmY = rmSign * (0.016 + rand() * 0.015);
        rearMidTop = makeJaggedEdge(xR, -yS, xR, rmY, 3, cfg.amp * 0.85, rand);
        rearMidBot = makeJaggedEdge(xR, rmY, xR, yS, 3, cfg.amp * 0.85, rand);
        rearMid = concatChains([rearMidTop, rearMidBot]);
        rearCenter = makeJaggedEdge(xR, rmY, -B, rmSign * (0.012 + rand() * 0.014), 4, cfg.amp * 0.48, rand);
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

      // 3. Front (prow) chunk(s) with strictly-disjoint shatterBites (real nose-tip & outer cheek chunks!)
      if (splitFront) {
        const fpPoly = concatChains([portDivs[sideCols], foreMidTop, foreCenter, [[B, -B]]]);
        const fpSeam = concatChains([foreMidTop, foreCenter]);
        const fsPoly = concatChains([rev(foreCenter), foreMidBot, stbdDivs[sideCols], [[B, B]]]);
        const fsSeam = concatChains([rev(foreCenter), foreMidBot]);
        const cFP = computeCentroid(fpPoly, (xF + 0.92) * 0.5, -0.22);
        const cFS = computeCentroid(fsPoly, (xF + 0.92) * 0.5, 0.22);

        const xCheekA = cfg.xFrontOuter + 0.02;
        const xCheekB = Math.max(xCheekA + 0.09, xFrontTip - 0.13);
        const yCheekMag = Math.max(0.14, yS * 0.68);

        // Front-port shatter bites: jagged diagonal nose-tip shear + outer port cheek gouge
        const fpTipSeam = makeJaggedEdge(xFrontTip - 0.01, -B, xFrontTip + 0.03, fmMidY, 4, cfg.amp * 0.45, rand);
        const fpTipPoly = concatChains([fpTipSeam, foreCenterOut, [[B, -B]]]);
        const fpTipC = computeCentroid(fpTipPoly, (xFrontTip + 0.94) * 0.5, -0.18);

        const fpCheekSeam = concatChains([
          makeJaggedEdge(xCheekA, -B, xCheekA + 0.01, -yCheekMag, 2, cfg.amp * 0.28, rand),
          makeJaggedEdge(xCheekA + 0.01, -yCheekMag, xCheekB, -yCheekMag * 1.15, 2, cfg.amp * 0.30, rand),
          makeJaggedEdge(xCheekB, -yCheekMag * 1.15, xCheekB + 0.03, -B, 2, cfg.amp * 0.26, rand)
        ]);
        const fpCheekPoly = concatChains([fpCheekSeam, [[xCheekA, -B]]]);
        const fpCheekC = computeCentroid(fpCheekPoly, (xCheekA + xCheekB) * 0.5, -yCheekMag - 0.14);

        // Front-stbd shatter bites: jagged diagonal nose-tip shear + outer stbd cheek gouge
        const fsTipSeam = makeJaggedEdge(xFrontTip + 0.03, fmMidY, xFrontTip - 0.01, B, 4, cfg.amp * 0.45, rand);
        const fsTipPoly = concatChains([rev(foreCenterOut), fsTipSeam, [[B, B]]]);
        const fsTipC = computeCentroid(fsTipPoly, (xFrontTip + 0.94) * 0.5, 0.18);

        const fsCheekSeam = concatChains([
          makeJaggedEdge(xCheekA, B, xCheekA + 0.01, yCheekMag, 2, cfg.amp * 0.28, rand),
          makeJaggedEdge(xCheekA + 0.01, yCheekMag, xCheekB, yCheekMag * 1.15, 2, cfg.amp * 0.30, rand),
          makeJaggedEdge(xCheekB, yCheekMag * 1.15, xCheekB + 0.03, B, 2, cfg.amp * 0.26, rand)
        ]);
        const fsCheekPoly = concatChains([fsCheekSeam, [[xCheekA, B]]]);
        const fsCheekC = computeCentroid(fsCheekPoly, (xCheekA + xCheekB) * 0.5, yCheekMag + 0.14);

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
          ribs: buildRibs(foreMidTop, -1, 0, 4, rand),
          shatterBites: [
            {
              key: 'front_port_tip',
              arc: 'front',
              poly: fpTipPoly,
              seam: fpTipSeam,
              cx: Math.max(0.62, Math.min(0.88, fpTipC.x)),
              cy: Math.min(-0.08, Math.max(-0.36, fpTipC.y)),
              seamMidX: xFrontTip,
              seamMidY: -0.14,
              pushX: 0.96,
              pushY: -0.34,
              ribs: buildRibs(fpTipSeam, -1, 0, 3, rand)
            },
            {
              key: 'front_port_cheek',
              arc: 'front',
              poly: fpCheekPoly,
              seam: fpCheekSeam,
              cx: Math.max(0.40, Math.min(0.68, fpCheekC.x)),
              cy: Math.min(-0.16, Math.max(-0.46, fpCheekC.y)),
              seamMidX: (xCheekA + xCheekB) * 0.5,
              seamMidY: -yCheekMag,
              pushX: 0.45,
              pushY: -0.92,
              ribs: buildRibs(fpCheekSeam, 0, 1, 2, rand)
            }
          ]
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
          ribs: buildRibs(foreMidBot, -1, 0, 4, rand),
          shatterBites: [
            {
              key: 'front_stbd_tip',
              arc: 'front',
              poly: fsTipPoly,
              seam: fsTipSeam,
              cx: Math.max(0.62, Math.min(0.88, fsTipC.x)),
              cy: Math.max(0.08, Math.min(0.36, fsTipC.y)),
              seamMidX: xFrontTip,
              seamMidY: 0.14,
              pushX: 0.96,
              pushY: 0.34,
              ribs: buildRibs(fsTipSeam, -1, 0, 3, rand)
            },
            {
              key: 'front_stbd_cheek',
              arc: 'front',
              poly: fsCheekPoly,
              seam: fsCheekSeam,
              cx: Math.max(0.40, Math.min(0.68, fsCheekC.x)),
              cy: Math.max(0.16, Math.min(0.46, fsCheekC.y)),
              seamMidX: (xCheekA + xCheekB) * 0.5,
              seamMidY: yCheekMag,
              pushX: 0.45,
              pushY: 0.92,
              ribs: buildRibs(fsCheekSeam, 0, -1, 2, rand)
            }
          ]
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

      // 4. Rear (stern) chunk(s) with strictly-disjoint outer-pod shatterBites (preserving inner thruster nozzle!)
      if (splitRear) {
        const rpPoly = concatChains([[[-B, -B]], portDivs[0], rearMidTop, rearCenter]);
        const rpSeam = concatChains([rearMidTop, rearCenter]);
        const rsPoly = concatChains([rev(rearCenter), rearMidBot, stbdDivs[0], [[-B, B]]]);
        const rsSeam = concatChains([rev(rearCenter), rearMidBot]);
        const cRP = computeCentroid(rpPoly, (xR - 0.92) * 0.5, -0.22);
        const cRS = computeCentroid(rsPoly, (xR - 0.92) * 0.5, 0.22);

        const yKeep = cfg.yRearKeep || 0.16;
        const xRearBite = cfg.xRearOuter - 0.025;

        const rpPodSeam = concatChains([
          makeJaggedEdge(-B, -yKeep, xRearBite, -yKeep, 3, cfg.amp * 0.40, rand),
          makeJaggedEdge(xRearBite, -yKeep, xRearBite, -B, 3, cfg.amp * 0.40, rand)
        ]);
        const rpPodPoly = concatChains([rpPodSeam, [[-B, -B]]]);
        const rpPodC = computeCentroid(rpPodPoly, (xRearBite - 0.92) * 0.5, -yKeep - 0.16);

        const rsPodSeam = concatChains([
          makeJaggedEdge(-B, yKeep, xRearBite, yKeep, 3, cfg.amp * 0.40, rand),
          makeJaggedEdge(xRearBite, yKeep, xRearBite, B, 3, cfg.amp * 0.40, rand)
        ]);
        const rsPodPoly = concatChains([rsPodSeam, [[-B, B]]]);
        const rsPodC = computeCentroid(rsPodPoly, (xRearBite - 0.92) * 0.5, yKeep + 0.16);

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
          ribs: buildRibs(rearMidTop, 1, 0, 4, rand),
          shatterBites: [
            {
              key: 'rear_port_outer',
              arc: 'rear',
              poly: rpPodPoly,
              seam: rpPodSeam,
              cx: Math.min(-0.62, Math.max(-0.90, rpPodC.x)),
              cy: Math.min(-yKeep - 0.08, Math.max(-0.56, rpPodC.y)),
              seamMidX: xRearBite,
              seamMidY: -yKeep,
              pushX: -0.78,
              pushY: -0.68,
              ribs: buildRibs(rpPodSeam, 0.5, 0.85, 3, rand)
            }
          ]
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
          ribs: buildRibs(rearMidBot, 1, 0, 4, rand),
          shatterBites: [
            {
              key: 'rear_stbd_outer',
              arc: 'rear',
              poly: rsPodPoly,
              seam: rsPodSeam,
              cx: Math.min(-0.62, Math.max(-0.90, rsPodC.x)),
              cy: Math.max(yKeep + 0.08, Math.min(0.56, rsPodC.y)),
              seamMidX: xRearBite,
              seamMidY: yKeep,
              pushX: -0.78,
              pushY: 0.68,
              ribs: buildRibs(rsPodSeam, 0.5, -0.85, 3, rand)
            }
          ]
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

    function getShipLayout(defId, shipClass, seed, factionId) {
      return buildLayout(defId, shipClass, seed, factionId);
    }

    function getShatterBites(partDef) {
      if (!partDef || !Array.isArray(partDef.shatterBites)) return [];
      return partDef.shatterBites;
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
      if (partKey === 'rear_port') return 'PORT THRUSTER SHATTERED!';
      if (partKey === 'rear_stbd') return 'STBD THRUSTER SHATTERED!';
      if (partKey === 'rear') return 'STERN ENGINE SHATTERED!';
      if (defId === 'freighter_mk1' || shipClass === 'Freighter') return 'FORWARD CAB CRUSHED!';
      return 'PROW SHATTERED!';
    }

    return {
      BOUND: B,
      getShipLayout,
      getShatterBites,
      pointInPoly,
      snapshotMounts,
      filterMountsInPart,
      getDetachCallout,
      getShatterCallout
    };
  })();

  HB.HullParts = HullParts;
})(window);
