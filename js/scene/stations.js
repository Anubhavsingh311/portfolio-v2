import * as THREE from 'three';
import { STATIONS } from '../content.js';
import { FRAUD_MARBLES, gateAt } from '../scroll-timeline.js';
import {
  materials,
  vector,
  TAU,
  clamp,
  ease,
  seeded,
  group,
  mesh,
  box,
  ball,
  rod,
  cylinder,
  ring,
  wire,
  plaque,
  gear,
  jar,
  plant,
  gauge,
  instances,
  runInstances,
  weld,
} from './primitives.js';

function release(g, d) {
  const glass = cylinder(d, materials.glass, 0, 2.58, 0.6, 0.39, 1.26, 3.05);
  glass.material = materials.glass;
  for (const [y, r] of [
    [1.92, 0.41],
    [2.02, 0.47],
    [3.2, 1.2],
  ])
    ring(d, materials.gold, 0, y, 0.6, r, 0.07, true);
  for (const x of [-0.64, 0.64]) {
    cylinder(d, materials.blue, x, 0.86, 0.6, 0.09, 1.72);
    for (const y of [0.15, 1.6]) cylinder(d, materials.gold, x, y, 0.6, 0.15, 0.14);
  }
  const marbles = instances(g, materials.white, 420, 'ball', (i, o) => {
    const t = (i + 0.5) / 420,
      a = i * 2.4,
      r = Math.sqrt(t) * 1.08;
    o.position.set(
      r * Math.cos(a),
      2.04 + r * 0.96 + Math.sin(i * 4) * 0.055,
      0.6 + r * Math.sin(a),
    );
    o.scale.setScalar(0.085);
  });
  const dial = gauge(g, -1.73, 1.05, -0.3, 0.47, 'TIME');
  const valve = gear(g, 1.75, 1.23, 0.64, 0.62, 26);
  ring(valve, materials.gold, 0, 0, 0.03, 1, 0.09);
  ball(valve, materials.wood, 0.77, 0, 0.21, 0.16);
  cylinder(d, materials.gold, 1.75, 0.61, 0.4, 0.09, 1.22);
  jar(d, -2.1, 0, 0.77, 0.25, 0.5);
  plaque(d, 'THE MARBLE RUN', 0, 0.26, 1.35, 2.36, 0.36);
  const iris = Array.from({ length: 6 }, (_, i) => {
    const blade = group(g, 0, 1.86, 0.6);
    blade.rotation.y = (i * TAU) / 6;
    return box(blade, materials.bronze, 0.14, 0, 0, 0.37, 0.03, 0.24);
  });
  return (p, t) => {
    marbles.position.y = Math.sin(t * 1.5) * 0.016;
    valve.rotation.z = p * 5;
    dial.rotation.z = -t;
    iris.forEach((o) => (o.position.x = 0.14 + 0.26 * ease((p - 0.6) * 5)));
  };
}

function barBank(g, d, data, x, base, z, max) {
  const bars = data.map(([, n], i) => {
    const a = x + i * 0.28;
    cylinder(d, materials.glass, a, base + 0.74, z, 0.104, 1.48);
    for (const y of [base, base + 1.48]) cylinder(d, materials.gold, a, y, z, 0.115, 0.08);
    return {
      n: n / max,
      bar: cylinder(g, i ? materials.white : materials.light, a, base, z, 0.082, 1),
    };
  });
  return (p) =>
    bars.forEach(({ bar, n }) => {
      bar.scale.y = Math.max(0.001, p * n * 1.45);
      bar.position.y = base + bar.scale.y / 2;
    });
}
function ledger(d, x, z) {
  for (let i = 0; i < 3; i++) {
    const book = group(d, x, 0.08 + i * 0.17, z);
    book.rotation.y = i % 2 ? 0.2 : -0.08;
    box(book, materials.paper, 0, 0, 0, 0.79, 0.14, 0.54);
    for (const y of [-0.065, 0.065])
      box(book, i === 1 ? materials.wood : materials.blue, 0, y, 0, 0.83, 0.026, 0.57);
    box(book, materials.gold, -0.31, 0, 0.28, 0.035, 0.14, 0.02);
  }
}
function aml(g, d) {
  const rnd = seeded(32),
    pts = [];
  const web = group(g, -0.26, 1.55, -0.3);
  const dome = ball(g, materials.glass, -0.26, 1.55, -0.3, 1.29);
  cylinder(d, materials.blue, -0.26, 0.17, -0.3, 1.02, 0.34);
  ring(d, materials.gold, -0.26, 0.34, -0.3, 1, 0.05, true);
  for (let i = 0; i < 48; i++) {
    const v = (i / 47) * 2 - 1,
      a = i * 2.4,
      r = Math.sqrt(1 - v * v);
    pts.push([r * Math.cos(a) * 1.08, v * 1.08, r * Math.sin(a) * 1.08]);
  }
  const supports = group(web);
  for (let i = 0; i < 90; i++)
    rod(supports, materials.gold, pts[i % 48], pts[(i + 1 + Math.floor(rnd() * 17)) % 48], 0.009);
  weld(supports);
  const beads = instances(web, materials.white, 48, 'ball', (i, o) => {
    o.position.set(...pts[i]);
    o.scale.setScalar(0.065 + (i % 4) * 0.011);
  });
  const links = [
    [9, 14],
    [9, 17],
    [9, 22],
    [14, 27],
    [17, 30],
    [22, 30],
    [27, 30],
  ].map(([a, b]) => {
    const link = group(web);
    rod(link, materials.red, pts[a], pts[b], 0.027);
    for (const k of [a, b]) ball(link, materials.red, ...pts[k], 0.115);
    return link;
  });
  const fill = barBank(g, d, STATIONS[1].bars, 1.42, 0.34, -0.46, 1);
  plaque(d, 'PR-AUC 0.717', 1.83, 0.42, 0.12, 1.35, 0.3);
  plaque(d, '5,080,000', -0.32, 0.25, 1.42, 1.48, 0.29);
  ledger(d, -1.87, 0.02);
  const stamp = group(g, -1.92, 1, 0);
  box(stamp, materials.wood, 0, 0, 0, 0.46, 0.09, 0.32);
  cylinder(stamp, materials.iron, 0, 0.19, 0, 0.05, 0.34);
  ball(stamp, materials.wood, 0, 0.31, 0, 0.135);
  const loupe = group(g, 1.47, 1.81, 0.23);
  ring(loupe, materials.gold, 0, 0, 0, 0.35, 0.04);
  ball(loupe, materials.glass, 0, 0, 0, 0.34).scale.z = 0.05;
  rod(loupe, materials.wood, [0.23, -0.26, 0], [0.65, -0.73, 0], 0.055);
  return (p, t) => {
    web.rotation.y = 0.25 * Math.sin(0.49 * t) + p * 0.38;
    dome.position.y = 1.55 + 0.13 * ease(p * 5);
    links.forEach((link, j) => (link.visible = p > 0.18 + 0.06 * j));
    beads.scale.setScalar(1 + 0.02 * Math.sin(t * 2));
    fill(ease((p - 0.38) * 3.7));
    stamp.position.y = 1.04 - 0.46 * ease((p - 0.73) * 12);
    loupe.rotation.z = Math.sin(t * 0.84) * 0.18;
  };
}

function tray(d, x, z, w, title) {
  box(d, materials.night, x, 0.1, z, w, 0.2, 0.78);
  for (const sign of [-1, 1]) {
    box(d, materials.gold, x + (sign * w) / 2, 0.2, z, 0.044, 0.31, 0.78);
    box(d, materials.gold, x, 0.2, z + sign * 0.39, w, 0.26, 0.045);
  }
  plaque(d, title, x, 0.18, z + 0.41, w * 0.74, 0.22);
}
function fraud(g, d) {
  const table = group(d, 0, 1.47, -0.45);
  table.rotation.x = -0.32;
  box(table, materials.blue, 0, 0, 0, 2.8, 2.16, 0.17);
  for (const x of [-1.42, 1.42]) box(table, materials.gold, x, 0, 0.08, 0.08, 2.24, 0.18);
  for (let i = 0; i < 8; i++)
    for (let k = 0; k < 10; k++) {
      const x = (k - 4.5) * 0.253 + (i % 2) * 0.12,
        y = i * 0.24 - 0.88;
      cylinder(table, materials.gold, x, y, 0.15, 0.042, 0.18).rotation.x = TAU / 4;
    }
  for (const side of [-1, 1]) {
    rod(table, materials.gold, [0, -1.09, 0.15], [side * 1.4, -0.57, 0.15], 0.045);
    tray(d, side * 1.23, 1.12, 2.31, side === -1 ? 'FLAGGED' : 'CLEARED');
  }
  for (let j = 0; j < 5; j++) {
    const x = -2.15 + (j % 2) * 0.36,
      y = 0.33 + Math.floor(j / 2) * 0.56;
    jar(d, x, y, -0.35, 0.148, 0.42);
    cylinder(d, materials.white, x, y + 0.17, -0.35, 0.124, 0.25);
    plaque(d, `F${j + 1}`, x, y + 0.15, -0.18, 0.23, 0.14);
  }
  cylinder(d, materials.blue, 0, 2.8, -0.84, 0.27, 0.45, 2.5);
  ring(d, materials.gold, 0, 3.02, -0.84, 0.68, 0.052, true);
  plaque(d, 'RECALL 84.7%   PRECISION 80.6%', 0, 2.58, -0.36, 3.34, 0.31);
  const dial = gauge(g, 1.97, 1.24, -0.29, 0.47, 'FRAUD');
  cylinder(d, materials.iron, 1.94, 0.56, -0.38, 0.074, 1.11);
  const alarm = ball(g, materials.red, 1.99, 1.91, -0.3, 0.16);
  const flap = box(g, materials.gold, 0, 0.51, 0.38, 0.12, 0.54, 0.2);
  let left = 0,
    right = 0;
  const items = FRAUD_MARBLES.map((m, i) => {
    const flag = ['caught', 'falseAlarm'].includes(m.kind);
    const n = flag ? left++ : right++;
    const slot = vector(
      (flag ? -1 : 1) * 1.23 + ((n % 21) - 10) * 0.1,
      0.267 + Math.floor(n / 126) * 0.103,
      0.86 + (Math.floor(n / 21) % 6) * 0.1,
    );
    return { ...m, i, slot };
  });
  const streams = [true, false].map((red) => {
    const list = items.filter((m) => ['caught', 'missed'].includes(m.kind) === red);
    return {
      list,
      balls: instances(g, red ? materials.red : materials.white, list.length, 'ball'),
    };
  });
  return (p, t) => {
    let next = Infinity;
    for (const { list, balls } of streams)
      runInstances(balls, (j, o) => {
        const { start, travel, slot, i } = list[j],
          v = clamp((p - start) / travel);
        o.scale.setScalar(v > 0 ? 0.047 : 0);
        const x =
          Math.sin(i * 12.89) * (0.96 - Math.abs(v - 0.26) * 2.4) + Math.sin(v * 34 + i) * 0.12;
        if (v < 0.65) o.position.set(x, 2.65 - v * 3.24, -0.52 + v * 1.25);
        else {
          const f = (v - 0.65) / 0.35;
          o.position.set(0.09 * Math.sign(slot.x), 0.54, 0.32).lerp(slot, f);
          o.position.y += Math.sin(f * Math.PI) * 0.24;
          if (v < next && v < 1) {
            flap.rotation.z = Math.sign(slot.x) * 0.67;
            next = v;
          }
        }
      });
    alarm.scale.setScalar(0.16 + 0.022 * Math.sin(t * 6));
    dial.rotation.z = 2.1 - 3.56 * p;
  };
}

function delivery(g, d) {
  const rnd = seeded(11);
  box(d, materials.green, 0, 0.04, 0, 4.95, 0.09, 2.93);
  box(d, materials.iron, 0, 0.1, 0.22, 5, 0.03, 0.42);
  box(d, materials.iron, -0.4, 0.1, 0, 0.38, 0.03, 2.96);
  box(d, materials.blue, 0.39, 0.095, 0, 0.5, 0.025, 2.95);
  box(d, materials.wood, 0.39, 0.125, 0.22, 0.64, 0.075, 0.46);
  for (let q = 0; q < 17; q++)
    box(d, materials.paper, q * 0.29 - 2.29, 0.17, 0.22, 0.118, 0.02, 0.02);
  const buildings = instances(g, materials.white, 60, 'box', (i, o) => {
    const x = i % 12,
      z = Math.floor(i / 12);
    const h = 0.23 + rnd() * (z < 3 ? 1.1 : 0.21);
    o.position.set(
      x < 5 ? x * 0.34 - 2.32 : x === 5 ? -0.05 : (x - 6) * 0.29 + 0.8,
      0.08 + h / 2,
      z < 3 ? -1.21 + z * 0.39 : 0.76 + (z - 3) * 0.42,
    );
    o.scale.set(0.237, h, 0.28);
    for (let k = 0.24; k < h; k += 0.22)
      box(d, materials.light, o.position.x, k, o.position.z + 0.15, 0.113, 0.078, 0.022);
  });
  for (let k = 0; k < 60; k++)
    buildings.setColorAt(
      k,
      new THREE.Color([0xb1caff, 0x163281, 0xd19561, 0xffe0aa, 0x6276a2][k % 5]),
    );
  for (let j = 0; j < 9; j++) {
    const x = j * 0.54 - 2.22;
    cylinder(d, materials.wood, x, 0.29, -0.062, 0.023, 0.36);
    ball(d, materials.green, x, 0.49, -0.062, 0.122);
  }
  box(d, materials.wood, 1.48, 0.94, -0.87, 0.54, 1.78, 0.5);
  cylinder(d, materials.blue, 1.48, 2.16, -0.87, 0.44, 0.78, 0.02);
  ball(d, materials.gold, 1.48, 2.57, -0.87, 0.071);
  const hand = gauge(g, 1.48, 1.76, -0.6, 0.39, 'CITY');
  const fill = barBank(g, d, STATIONS[3].bars, -2.17, 1.02, -0.85, 5);
  const cars = instances(g, materials.paper, 24, 'box');
  const rain = instances(g, materials.white, 160, 'box');
  for (let i = 0; i < 24; i++)
    cars.setColorAt(i, new THREE.Color([0xffb000, 0xffffff, 0xff3311][i % 3]));
  const levers = [-1, 1].map((sign) => {
    const lever = group(g, sign * 1.77, 0.22, 1.39);
    box(d, materials.gold, sign * 1.77, 0.17, 1.39, 0.68, 0.22, 0.29);
    rod(lever, materials.iron, [0, 0, 0], [0, 0.47, 0], 0.046);
    ball(lever, materials.bronze, 0, 0.5, 0, 0.119);
    return lever;
  });
  plaque(d, 'LIGHTGBM  3.05 MIN', 0, 0.2, 1.48, 2.36, 0.29);
  const scooter = group(g);
  for (const x of [-0.15, 0.15])
    cylinder(scooter, materials.iron, x, 0, 0, 0.086, 0.066).rotation.x = TAU / 4;
  box(scooter, materials.gold, 0, 0.09, 0, 0.42, 0.1, 0.16);
  box(scooter, materials.wood, -0.09, 0.19, 0, 0.19, 0.16, 0.19);
  ball(scooter, materials.light, 0.17, 0.19, 0, 0.058);
  const mist = box(
    g,
    new THREE.MeshBasicMaterial({
      color: 0xbae1fc,
      transparent: true,
      depthWrite: false,
      opacity: 0.22,
    }),
    0,
    1,
    0,
    5,
    1.62,
    3,
  );
  let elapsed = 0,
    last = 0;
  return (p, t, { traffic, weather }) => {
    elapsed += Math.min(0.08, t - last) / (1 + traffic * 1.4 + weather * 0.3);
    last = t;
    cars.count = 6 + 9 * traffic;
    runInstances(cars, (i, o) => {
      o.scale.set(0.14, 0.08, 0.09);
      o.position.set(
        (((i * 0.72 + elapsed * 0.56) % 4.8) - 2.4) * (i % 2 ? 1 : -1),
        0.23,
        i % 2 ? 0.13 : 0.33,
      );
    });
    rain.visible = weather === 1;
    mist.visible = weather === 2;
    if (rain.visible)
      runInstances(rain, (i, o) => {
        o.scale.set(0.009, 0.115, 0.009);
        o.position.set(
          Math.sin(i * 73) * 2.32,
          3 - ((t * 3.2 + i * 0.86) % 3),
          Math.cos(i * 8) * 1.38,
        );
      });
    levers[0].rotation.z = 0.55 * (1 - traffic);
    levers[1].rotation.z = 0.55 * (1 - weather);
    hand.rotation.z = -t * 0.38 - p * 5;
    fill(ease(p * 4));
    scooter.position.set(4.4 * p - 2.2, 0.57, 0.83);
  };
}

function gate(g, d) {
  const hands = [-1, 1].map((sign) => {
    const x = sign * 1.56;
    cylinder(d, materials.blue, x, 0.86, -0.41, 0.11, 1.65);
    cylinder(d, materials.gold, x, 0.12, -0.41, 0.42, 0.23);
    tray(d, x * 0.75, 1.16, 2.16, sign < 0 ? 'DETECTED' : 'MISSED');
    return gauge(g, x, 1.82, -0.29, 0.79, sign < 0 ? 'RECALL' : 'PRECISION');
  });
  for (const x of [-0.58, 0.58]) {
    cylinder(d, materials.gold, x, 1.24, 0.03, 0.085, 2.48);
    ball(d, materials.bronze, x, 2.5, 0.03, 0.14);
  }
  for (let j = 0; j <= 30; j++)
    box(
      d,
      j === 6 ? materials.red : materials.paper,
      0.6,
      0.42 + 0.06 * j,
      0.122,
      j % 5 ? 0.11 : 0.18,
      0.015,
      0.022,
    );
  const shutter = group(g);
  box(shutter, materials.blue, 0, 0.3, 0.02, 1.05, 0.62, 0.14);
  box(shutter, materials.gold, 0, 0, 0.03, 1.05, 0.07, 0.21);
  ball(shutter, materials.light, 0.62, 0.03, 0.17, 0.1);
  plaque(shutter, 'GATE', 0, 0.32, 0.13, 0.69, 0.23);
  const winch = gear(g, 0, 2.75, 0, 0.32);
  const dots = instances(g, materials.red, 20, 'ball');
  return (p, t, { threshold }) => {
    const v = gateAt(threshold);
    shutter.position.y = 0.42 + (threshold - 0.1) * 3 * ease(p * 4);
    hands[0].rotation.z = 2.2 - v.recall * 4.4;
    hands[1].rotation.z = 2.2 - v.precision * 4.4;
    winch.rotation.z = shutter.position.y * 4 + Math.sin(t) * 0.05;
    runInstances(dots, (k, o) => {
      o.position.set(
        (k < Math.round(20 * v.recall) ? -1 : 1) * 1.18 + ((k % 8) - 3.5) * 0.21,
        0.31,
        0.94 + Math.floor(k / 8) * 0.22,
      );
      o.scale.setScalar(0.092);
    });
  };
}

function orrery(g, d) {
  const rig = group(g, 0, 1.69, -0.34);
  const pivot = gear(g, 0, 0.43, -0.23, 0.8, 32);
  pivot.rotation.x = TAU / 4;
  cylinder(d, materials.night, 0, 0.2, -0.3, 1.09, 0.4);
  cylinder(d, materials.gold, 0, 0.76, -0.3, 0.078, 1.36);
  plant(d, -2.07, -0.61);
  ledger(d, 1.94, -0.31);
  box(d, materials.blue, 1.88, 0.032, 0.71, 1.21, 0.06, 1.02);
  for (let i = 0; i < 13; i++)
    box(d, materials.gold, 1.33 + i * 0.09, 0.071, 0.84, 0.018, 0.02, i % 3 ? 0.09 : 0.21);
  ball(rig, materials.light, 0, 0, 0, 0.3);
  const rings = Array.from({ length: 5 }, (_, i) => {
    const r = 0.52 + i * 0.203,
      axis = group(rig);
    const metal = ring(axis, materials.gold, 0, 0, 0, r, 0.043);
    const edges = new THREE.LineSegments(
      new THREE.EdgesGeometry(metal.geometry, 8),
      new THREE.LineBasicMaterial({ color: 0x9cd6ff }),
    );
    axis.add(edges);
    const planet = ball(
      axis,
      i === 2 ? materials.mint : materials.white,
      r,
      0,
      0,
      0.092 + i * 0.014,
    );
    const spoke = rod(axis, materials.bronze, [0, 0, 0], [r, 0, 0], 0.019);
    return { axis, edges, metal, planet, spoke };
  });
  return (p, t) => {
    pivot.rotation.z = t * 0.25;
    rig.rotation.y = t * 0.16 + p * 1.3;
    rings.forEach(({ axis, edges, metal, planet, spoke }, i) => {
      axis.rotation.set(0.5 + i * 0.54, 0.33 * i, i * 0.96 + t * 0.23);
      axis.position.x = (i - 2) * 0.61 * ease((p - 0.47) * 5) * (1 - ease((p - 0.74) * 5));
      edges.geometry.setDrawRange(
        0,
        Math.floor(edges.geometry.attributes.position.count * clamp((p - 0.019 * i) * 4.25)),
      );
      edges.visible = p < 0.85;
      planet.visible = spoke.visible = p > 0.3;
      metal.visible = p > 0.35 + i * 0.06;
      metal.scale.z = 0.4 + ease((p - 0.76) * 5) * 0.6;
    });
  };
}
function press(g, d) {
  const rollers = [1.24, 1.74].map((y) => {
    const roller = group(g, 0, y, -0.18);
    cylinder(roller, materials.iron, 0, 0, 0, 0.24, 2.22).rotation.z = TAU / 4;
    for (let j = -3; j <= 3; j++)
      cylinder(roller, materials.gold, j * 0.31, 0, 0, 0.247, 0.027).rotation.z = TAU / 4;
    box(roller, materials.blue, 0, 0.237, 0, 2.09, 0.03, 0.05);
    return roller;
  });
  const gears = [gear(g, -1.39, 1.48, 0.02, 0.46), gear(g, -1.91, 1.04, 0.02, 0.29)];
  for (const sign of [-1, 1]) {
    box(d, materials.wood, sign * 1.23, 1.05, -0.24, 0.24, 2.1, 0.68);
    cylinder(d, materials.gold, sign * 1.23, 2.12, -0.24, 0.18, 0.09);
  }
  const sheet = group(g, 0, 2.25, -0.45);
  box(sheet, materials.paper, 0, 0, 0, 1.7, 1.5, 0.04);
  for (let i = 0; i < 8; i++)
    box(sheet, materials.night, 0, 0.55 - i * 0.131, 0.03, i === 0 ? 0.8 : 1.35, 0.039, 0.02);
  const pages = [0, 1, 2].map((i) => {
    const page = group(g, -0.96 + i * 0.64, 1.45, 0.25);
    box(page, materials.paper, 0.32, 0, 0, 0.64, 1.37, 0.055);
    box(page, materials.blue, 0.32, 0.29, 0.036, 0.54, 0.55, 0.027);
    for (let j = 0; j < 5; j++)
      box(page, materials.night, 0.32, -0.16 - j * 0.092, 0.045, 0.45, 0.025, 0.02);
    ball(page, i === 1 ? materials.light : materials.gold, 0.32, 0.31, 0.07, 0.125);
    return page;
  });
  ledger(d, 1.89, 0.16);
  jar(d, -1.96, 0, 0.38, 0.25, 0.56);
  plant(d, 2, -0.93);
  plaque(d, 'GEMINI', 0, 0.28, 1.29, 1.48, 0.31);
  return (p, t) => {
    sheet.position.y = 2.51 - ease(p * 1.82) * 1.68;
    gears.forEach((obj, j) => (obj.rotation.z = (j ? -1 : 1) * (t * 0.2 + p * 6)));
    rollers.forEach((obj, i) => (obj.rotation.x = (i ? 1 : -1) * p * 14));
    pages.forEach((page, i) => {
      const f = ease((p - 0.46 - 0.09 * i) * 3.4);
      page.scale.setScalar(Math.max(0.001, f));
      page.rotation.y = (1 - f) * 1.52;
    });
  };
}
function basin(g, d) {
  cylinder(d, materials.blue, 0, 0.03, 0.51, 1.29, 0.21);
  ring(d, materials.gold, 0, 0.155, 0.51, 1.26, 0.068, true);
  const water = mesh(
    g,
    new THREE.CircleGeometry(1.23, 64),
    new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 } },
      vertexShader:
        'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 v; uniform float time;
    void main(){vec2 p=14.*v;float t=time*.53;
    for(int i=0;i<4;i++){p+=.46*sin(p.yx*1.5+t+float(i));}
    float light=pow(1.-abs(sin(p.x+t)+sin(p.y-t))*.5,6.);
    gl_FragColor=vec4(vec3(.005,.32,.56)+light*vec3(.38,1.,1.),1.);}`,
    }),
    0,
    0.165,
    0.51,
  );
  water.rotation.x = -TAU / 4;
  const ripple = ring(g, materials.white, 0, 0.19, 0.6, 1, 0.017, true);
  wire(
    d,
    materials.bronze,
    [
      [-1.73, 0, -0.54],
      [-1.73, 2.18, -0.54],
      [0, 2.7, -0.54],
      [1.73, 2.18, -0.54],
      [1.73, 0, -0.54],
    ],
    0.089,
  );
  const bell = group(g, 0, 2.66, -0.54);
  cylinder(bell, materials.gold, 0, -0.48, 0, 0.53, 0.78, 0.55);
  ball(bell, materials.gold, 0, -0.14, 0, 0.292);
  ball(bell, materials.bronze, 0, -0.91, 0, 0.16);
  ring(bell, materials.gold, 0, -0.86, 0, 0.55, 0.064, true);
  plant(d, 2.12, 0.41);
  jar(d, -2.15, 0, 0.55, 0.36, 0.86);
  for (let i = 0; i < 4; i++)
    plaque(
      d,
      ['AZURE', 'GOOGLE', 'CLAUDE', 'RAG'][i],
      i < 2 ? -1.22 : 1.22,
      1.61 - (i % 2) * 0.44,
      -0.48,
      0.71,
      0.3,
      true,
    );
  plaque(d, '120+ JAVA', 1.82, 0.29, 1.31, 1.25, 0.29);
  return (p, t) => {
    water.material.uniforms.time.value = t;
    bell.rotation.z = Math.sin(p * 42) * Math.max(0, 1 - p * 1.78) * 0.72;
    ripple.scale.setScalar(0.12 + ((t * 0.6 + p * 2) % 1));
  };
}

export function station(i, parent) {
  const decor = group(parent);
  const update = [release, aml, fraud, delivery, gate, orrery, press, basin][i](parent, decor);
  weld(decor);
  return update;
}
