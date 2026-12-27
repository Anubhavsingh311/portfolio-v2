import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import {
  cameraAt,
  marbleAt,
  segmentAt,
  activeStation,
  toWorld,
  STATION_LAYOUT,
  DECK_RADIUS,
} from '../scroll-timeline.js';
import {
  materials,
  vector,
  TAU,
  ease,
  group,
  mesh,
  ball,
  box,
  cylinder,
  rod,
  ring,
  wire,
  deck,
  weld,
} from './primitives.js';
import { station } from './stations.js';

function tower(scene) {
  const frame = group(scene),
    architecture = group(scene);
  cylinder(frame, materials.blue, 0, 16.6, 0, 0.59, 34);
  for (let j = 0; j <= 8; j++) {
    const y = j * 4;
    for (const dy of [-0.23, 0.23]) ring(frame, materials.gold, 0, y + dy, 0, 0.62, 0.052, true);
    cylinder(frame, materials.bronze, 0, y, 0, 0.645, 0.42);
    for (let k = 0; k < 10; k++)
      ball(
        frame,
        materials.gold,
        0.65 * Math.sin((k * TAU) / 10),
        y,
        0.65 * Math.cos((k * TAU) / 10),
        0.047,
      );
  }
  for (let i = 0; i < 12; i++) {
    const a = (TAU * i) / 12;
    cylinder(
      frame,
      i % 2 ? materials.gold : materials.night,
      0.59 * Math.cos(a),
      16.5,
      0.59 * Math.sin(a),
      0.036,
      33,
    );
    const column = group(architecture, 16 * Math.sin(a), 0, 16 * Math.cos(a));
    column.rotation.y = a;
    box(column, materials.blue, 0, 16, 0, 1.32, 41, 0.6);
    for (const sign of [1, -1])
      box(column, materials.bronze, sign * 0.66, 16, -0.32, 0.085, 41, 0.09);
  }
  for (const x of [-0.22, 0.22]) cylinder(frame, materials.gold, x, 16, -0.82, 0.032, 32);
  for (let i = 0; i <= 32; i++) box(frame, materials.bronze, 0, i, -0.86, 0.44, 0.06, 0.31);
  for (const y of [1, 12, 24, 35]) ring(architecture, materials.blue, 0, y, 0, 15.84, 0.19, true);
  ring(frame, materials.gold, 0, 34, 4.2, 2.6, 0.14, true);
  cylinder(frame, materials.light, 0, 34.05, 4.2, 2.55, 0.06);
  for (let j = 0; j < 6; j++)
    box(frame, materials.iron, 0, 33.95, 4.2, 5.1, 0.08, 0.08).rotation.y = (j * TAU) / 12;
  weld(frame);
  weld(architecture);
  // The colonnade fades as the finale camera leaves the ring instead of popping out.
  architecture.traverse((o) => {
    if (!o.isMesh) return;
    o.material = o.material.clone();
    o.material.transparent = true;
    o.userData.solid = true;
  });
  return architecture;
}

function track(scene, i) {
  const g = group(scene),
    [from, to] = STATION_LAYOUT[i].dwell;
  const points = [];
  // Sample both the dwell and the intervening corkscrew on the marble's own curve.
  for (let n = 0; n <= 42; n++) {
    const t = from + (to - from) * (i === 0 ? 0.8 + (n * 0.2) / 42 : n / 42);
    points.push(vector(...marbleAt(t)));
  }
  for (let n = 1; n <= 52; n++)
    points.push(vector(...marbleAt(to + ((STATION_LAYOUT[i + 1].dwell[0] - to) * n) / 52)));
  const up = vector(0, 1, 0);
  for (const sign of [-1, 1]) {
    const path = points.map((pt, n) => {
      const tangent = points[Math.min(n + 1, points.length - 1)]
        .clone()
        .sub(points[Math.max(0, n - 1)]);
      const side = tangent.cross(up).normalize();
      const v = pt.clone().addScaledVector(side, sign * 0.14);
      v.y -= 0.235;
      if (sign === 1 && n % 6 === 2) {
        const a = v.clone().addScaledVector(side, -0.33);
        a.y -= 0.034;
        rod(
          g,
          materials.gold,
          a.toArray(),
          v.clone().addScaledVector(side, 0.045).toArray(),
          0.032,
        );
        if (n < 40) {
          const h = v.y - STATION_LAYOUT[i].y;
          cylinder(g, materials.gold, pt.x, v.y - h / 2, pt.z, 0.035, h);
          cylinder(g, materials.bronze, pt.x, v.y - h + 0.05, pt.z, 0.075, 0.09);
        }
      }
      return v.toArray();
    });
    wire(g, materials.white, path, 0.048, 120);
  }
  weld(g);
  return g;
}

function post(renderer, scene, camera, phone) {
  const gl = renderer.getContext();
  // Float render targets don't necessarily support the default framebuffer's MSAA.
  const samples =
    !phone && gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES)?.includes(4)
      ? 4
      : 0;
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples }),
  );
  composer.addPass(new RenderPass(scene, camera));
  let ao;
  if (!phone) {
    ao = new GTAOPass(scene, camera);
    ao.updateGtaoMaterial({ radius: 0.45, thickness: 1 });
    const render = ao.render.bind(ao);
    ao.render = (...args) => {
      const hidden = [];
      scene.traverseVisible((o) => {
        if (o.isReflector || (o.material?.transparent && !o.userData.solid)) {
          hidden.push(o);
          o.visible = false;
        }
      });
      render(...args);
      hidden.forEach((o) => (o.visible = true));
    };
    composer.addPass(ao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.105, 0.23, 1.08);
  // A hard threshold makes tiny highlights blink in and out of the glow. Use a soft
  // knee and cap single bright pixels before they spread into the blur.
  bloom.highPassUniforms.smoothWidth.value = 0.5;
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader
    .replace('luminance( texel.xyz )', 'max(texel.r,max(texel.g,texel.b))')
    .replace(
      'mix( outputColor, texel, alpha )',
      'mix( outputColor, vec4( min( texel.rgb, vec3( 2.5 ) ), texel.a ), alpha )',
    );
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  return { composer, ao };
}

function shaft(scene) {
  return mesh(
    scene,
    new THREE.BoxGeometry(3, 4, 3),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { time: { value: 0 } },
      vertexShader: `varying vec3 vP,vEye;
      void main(){vP=position;vEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 vP,vEye;uniform float time;
      void main(){
        vec3 p=vP,d=normalize(vP-vEye);float fog=0.;
        for(int i=0;i<36;i++){
          p+=.1*d;
          if(any(greaterThan(abs(p),vec3(1.5,2.,1.5))))break;
          float cone=1.-smoothstep(.25,1.,length(p.xz)/(1.15-.28*p.y));
          fog+=cone*(.65+.3*sin(4.*p.x+p.z+time*.45))*smoothstep(-2.,.5,p.y)*.011;
        }
        gl_FragColor=vec4(vec3(.72,.83,1.)*fog,1.);}`,
    }),
    0,
    32.2,
    4.6,
  );
}
export function createWorld(canvas, onNetwork, { highQuality = false } = {}) {
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: true,
    powerPreference: 'high-performance',
  });
  if (!gl) throw new Error('WebGL 2 unavailable');
  const debug = gl.getExtension('WEBGL_debug_renderer_info');
  const software =
    !highQuality &&
    debug &&
    /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 700;
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl });
  // Keep enough depth precision to distinguish closely spaced plates and lettering.
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(36, 1, 1, 124);
  scene.background = new THREE.Color(0x102b83);
  scene.fog = new THREE.FogExp2(0x0d2c82, 0.035);
  const pmrem = new THREE.PMREMGenerator(renderer),
    room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.035).texture;
  scene.environmentIntensity = 0.61;
  room.dispose();
  pmrem.dispose();
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = !software;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const key = new THREE.DirectionalLight(0xffefd6, 2.4),
    rim = new THREE.DirectionalLight(0x8caaff, 1.16);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(phone ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 0.1, far: 24 });
  Object.assign(key.shadow, { radius: 6, bias: -0.0004, normalBias: 0.022 });
  // Three lamps let the next deck fade in while the previous one fades out.
  const lamps = [0, 1, 2].map(() => new THREE.PointLight(0xffb36b, 0, 6, 2));
  scene.add(
    key,
    key.target,
    rim,
    rim.target,
    ...lamps,
    new THREE.HemisphereLight(0xbbd8ff, 0x17286d, 0.54),
  );
  const architecture = tower(scene);
  const decks = STATION_LAYOUT.map(({ a }, i) => {
    const { g, tick } = deck(scene, i);
    g.position.set(...toWorld(i, [0, 0, 0]));
    g.rotation.y = (a * TAU) / 360;
    return { g, tick, update: station(i, g), rails: i < 7 ? track(scene, i) : null };
  });
  const marble = ball(scene, materials.amber, 0, 0, 0, 0.23);
  const floor = cylinder(scene, materials.night.clone(), 0, -0.4, 0, 15, 0.24);
  const constrained =
    !highQuality &&
    (software || navigator.deviceMemory <= 2 || gl.getParameter(gl.MAX_TEXTURE_SIZE) < 4096);
  const full = !constrained && !!gl.getExtension('EXT_color_buffer_float');
  const fx = full ? post(renderer, scene, camera, phone) : null;
  let mirror, beam;
  if (!phone && full) {
    mirror = new Reflector(new THREE.CircleGeometry(15, 64), {
      textureWidth: 720,
      textureHeight: 480,
      clipBias: 0.004,
      color: 0x5060a6,
    });
    mirror.rotation.x = -Math.PI / 2;
    mirror.position.y = -0.29;
    scene.add(mirror);
    floor.material.transparent = true;
    floor.material.opacity = 0.74;
    beam = shaft(scene);
  }
  const maxDimension = Math.min(
    renderer.capabilities.maxTextureSize,
    gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
  );
  const maxPixels = constrained ? 1_000_000 : phone ? 2_000_000 : 4_000_000;
  let portrait,
    slow = 0,
    quality = 0,
    needsResize = true;
  function sizeForFrame() {
    needsResize = false;
    const width = Math.max(1, innerWidth),
      height = Math.max(1, innerHeight);
    portrait = matchMedia(
      '(max-aspect-ratio:1/1),(max-width:690px) and (min-height:540px)',
    ).matches;
    camera.aspect = width / height;
    const ratio = Math.min(
      devicePixelRatio,
      phone ? 1.5 : 1.65,
      Math.sqrt(maxPixels / (width * height)),
      maxDimension / Math.max(width, height),
      software ? Math.min(1, 1050 / width) : Infinity,
      quality === 4 ? 1 : Infinity,
    );
    const w = Math.max(1, Math.floor(width * ratio)),
      h = Math.max(1, Math.floor(height * ratio));
    // Assigning either dimension clears WebGL even when the value hasn't changed.
    // Size both targets in physical pixels once, immediately before drawing.
    if (canvas.width !== w || canvas.height !== h) renderer.setSize(w, h, false);
    fx?.composer.setSize(w, h);
  }
  const ray = new THREE.Raycaster();
  // Compile every program and upload every texture now, while the opening artwork
  // still covers the canvas, so the first scroll cannot stall on a shader compile.
  sizeForFrame();
  camera.position.set(0, 30, 20);
  camera.lookAt(0, 28, 0);
  camera.updateMatrixWorld();
  renderer.compile(scene, camera);
  scene.traverse((o) => {
    for (const m of [o.material].flat())
      for (const value of Object.values(m ?? {})) if (value?.isTexture) renderer.initTexture(value);
  });
  needsResize = true;
  let active = -1;
  addEventListener('click', (e) => {
    if (active !== 1 || e.target.closest('button,a,section,dialog')) return;
    ray.setFromCamera(
      { x: (2 * e.clientX) / innerWidth - 1, y: 1 - (2 * e.clientY) / innerHeight },
      camera,
    );
    if (ray.intersectObject(decks[1].g, true).length) onNetwork();
  });
  // Continuous station coordinate: whole numbers while reading, fractional while travelling.
  const stationAt = (part) => (part.q === undefined ? part.i : part.i + ease(part.q));
  const lerp = (a, b, t) => a + (b - a) * t;
  const up = vector(0, 1, 0),
    shadowCenter = vector(),
    lightDir = vector(),
    lightRight = vector(),
    lightUp = vector();
  const texel = 14 / key.shadow.mapSize.x;
  function placeKey(f, look, end) {
    const k = Math.min(Math.floor(f), 7),
      frac = f - k,
      next = Math.min(k + 1, 7);
    const angle = (lerp(STATION_LAYOUT[k].a, STATION_LAYOUT[next].a, frac) * TAU) / 360;
    shadowCenter
      .set(
        DECK_RADIUS * Math.sin(angle),
        lerp(STATION_LAYOUT[k].y, STATION_LAYOUT[next].y, frac) + 1,
        DECK_RADIUS * Math.cos(angle),
      )
      .lerp(look, end);
    // Hold the light direction fixed while a station is read, and snap the shadow
    // camera to whole shadow-map texels so shadow edges cannot crawl.
    lightDir.set(-4.5, 7, 3.5).applyAxisAngle(up, angle);
    const distance = lightDir.length();
    lightDir.normalize();
    lightRight.crossVectors(up, lightDir).normalize();
    lightUp.crossVectors(lightDir, lightRight);
    for (const axis of [lightRight, lightUp]) {
      const d = shadowCenter.dot(axis);
      shadowCenter.addScaledVector(axis, Math.round(d / texel) * texel - d);
    }
    key.target.position.copy(shadowCenter);
    key.position.copy(shadowCenter).addScaledVector(lightDir, distance);
  }
  function draw(s, t, dt, opts, stationIndex) {
    if (needsResize) sizeForFrame();
    const part = segmentAt(s),
      idx = part.i;
    active = stationIndex ?? activeStation(part, active);
    const end = idx === 7 ? ease((part.p - 0.5) * 2) : 0;
    const view = cameraAt(s, portrait),
      look = vector(...view.target);
    look.y += 0.21 * (1 - end);
    const offset = vector(...view.position).sub(look);
    offset.y += 1.83 * (1 - end);
    offset.applyAxisAngle(vector(0, 1, 0), opts.px * 0.058);
    offset.y -= opts.py * 0.31;
    camera.position.copy(look).addScaledVector(offset, 1.21 - 0.21 * end);
    camera.lookAt(look);
    const height = portrait
      ? Math.max(12.4, 6.95 / camera.aspect)
      : Math.max(6.05, 12.8 / camera.aspect);
    const span = height * (1 - end) + (portrait ? 89 : 44) * end;
    camera.fov = ((Math.atan((span * 0.5) / camera.position.distanceTo(look)) * 360) / TAU) * 2;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = portrait ? 0 : -0.357;
    camera.projectionMatrix.elements[9] = portrait ? -0.47 : 0;
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
    scene.fog.density =
      (0.033 + Number(idx === 3 && opts.weather === 2) * 0.017) * (1 - end * 0.87);
    const f = stationAt(part);
    const fade = Math.max(
      0,
      Math.min(1, (15.6 - Math.hypot(camera.position.x, camera.position.z)) / 0.6),
    );
    architecture.visible = fade > 0;
    architecture.traverse((o) => {
      if (o.isMesh) o.material.opacity = fade;
    });
    placeKey(f, look, end);
    rim.target.position.copy(look);
    const dir = offset.clone().normalize();
    rim.position.copy(look).addScaledVector(dir, -4).y += 4;
    const base = Math.floor(f),
      frac = f - base;
    lamps.forEach((light, m) => {
      const i = base + ((m - (base % 3) + 3) % 3);
      const weight = i > 7 ? 0 : i === base ? 1 - frac : i === base + 1 ? 1 : frac;
      if (i <= 7) light.position.set(...toWorld(i, [i % 2 ? 1.94 : -1.94, 2.34, -0.28]));
      light.intensity = 5.5 * weight;
    });
    decks.forEach(({ g, rails, update, tick }, i) => {
      // Decks enter and leave while they are well outside the frame.
      g.visible = end > 0 || Math.abs(f - i) < 1.9;
      if (rails) rails.visible = g.visible;
      if (!g.visible) return;
      const p = i === idx ? (part.p ?? 1) : i < idx ? 1 : 0;
      tick(t, p);
      update(p, t, opts);
    });
    marble.position.set(...marbleAt(s));
    if (end > 0) marble.position.lerp(vector(0, 0.8 + end * 30, -0.95), ease(end * 4));
    marble.rotation.x = s * 200;
    if (mirror) {
      mirror.visible = idx >= 6 && quality < 2;
      beam.visible = idx === 0 && quality < 3;
      beam.material.uniforms.time.value = t;
    }
    if (fx) {
      slow = dt > 0.025 ? slow + dt : Math.max(0, slow - dt);
      if (slow > 2 && quality < 4) {
        quality++;
        slow = 0;
        if (quality === 4) needsResize = true;
      }
      if (fx.ao && quality > 0 && fx.ao.enabled) {
        fx.ao.blendIntensity = Math.max(0, fx.ao.blendIntensity - dt / 0.8);
        fx.ao.enabled = fx.ao.blendIntensity > 0;
      }
      fx.composer.render(dt);
    } else renderer.render(scene, camera);
  }
  return {
    resize() {
      needsResize = true;
    },
    draw,
  };
}
