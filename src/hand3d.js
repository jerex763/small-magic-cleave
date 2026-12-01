// Florence's cut, ?hands: the caster's own hand and arm, seen as one's own (first person), in place of the staff.
//
// The hand is a rigged model: the right hand of the WebXR Input Profiles (public/vendor/xr-hand, MIT, the one
// three.js's XRHandMeshModel uses), 25 joints. Each frame its joints are put where the webcam's hand has its own
// (hands.js, MediaPipe's 21 landmarks): the palm turned as the tracked palm is turned, then each bone of each finger
// and of the thumb swung to lie along the tracked bone, with the model's own bone lengths. So it opens, closes,
// pinches and turns as her hand does. (The camera looks at her and the eye looks out from her: mirrored left to right
// and seen from behind, which is a turn, not a reflection, so a right hand stays a right hand, its back to the eye.)
//
// Its look (Florence's): one even skin tone over hand and arm, drawn in flat bands of light with a dark outline, as in
// an anime; long slender fingers ending in sharp dark nails; a bare, muscled forearm with two thick black bands
// around the wrist. The light of the spell is at the index fingertip, or between finger and thumb while they pinch.
// Drawn in the staff's scene, over the world. &oldhand gives the hand made of plain shapes (arm.js) instead.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const LOOK = {
  skin: '#e8b596', line: '#1c1013', nail: '#16121a', band: '#0b090c',
  long: 1.12, slim: 0.84, outline: 0.0024, scale: 0.98,
};
const REST = V(0.17, -0.15, -0.54);
const FINGERS = ['index', 'middle', 'ring', 'pinky'].map((f, n) => ({
  j: [`${f}-finger-metacarpal`, `${f}-finger-phalanx-proximal`, `${f}-finger-phalanx-intermediate`, `${f}-finger-phalanx-distal`, `${f}-finger-tip`],
  lm: [5 + 4 * n, 6 + 4 * n, 7 + 4 * n, 8 + 4 * n],
}));
const THUMB = { j: ['thumb-metacarpal', 'thumb-phalanx-proximal', 'thumb-phalanx-distal', 'thumb-tip'], lm: [1, 2, 3, 4] };
// (a hand held up, open and easy, as hands.js would see it: where the model rests with no hand in view)
const IDLE = [[0, 0], [-0.3, -0.15], [-0.55, -0.3], [-0.72, -0.48], [-0.86, -0.62], [-0.3, -0.95], [-0.35, -1.33], [-0.36, -1.56], [-0.36, -1.76], [0, -1], [0, -1.43], [0, -1.68], [0, -1.9], [0.25, -0.95], [0.28, -1.33], [0.3, -1.56], [0.31, -1.74], [0.48, -0.85], [0.55, -1.13], [0.58, -1.31], [0.6, -1.46]]
  .map(([x, y], i) => ({ x: 0.5 + (x * 0.2) / (4 / 3), y: 0.6 + y * 0.2, z: i > 4 && i % 4 !== 1 ? -0.02 * ((i - 1) % 4) : 0 }));

function toon(color) {
  const g = new THREE.DataTexture(new Uint8Array([70, 70, 70, 255, 150, 150, 150, 255, 255, 255, 255, 255]), 3, 1, THREE.RGBAFormat);
  g.minFilter = g.magFilter = THREE.NearestFilter; g.needsUpdate = true;
  return new THREE.MeshToonMaterial({ color, gradientMap: g });
}
// the dark outline: the same shape drawn again behind, a little fatter, inside out (skinned or not)
function outlineOf(width) {
  const m = new THREE.MeshBasicMaterial({ color: LOOK.line, side: THREE.BackSide });
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <skinning_vertex>', `#include <skinning_vertex>\n#ifdef USE_SKINNING\n transformed += normalize(objectNormal) * ${width.toFixed(5)};\n#else\n transformed += normalize(normal) * ${width.toFixed(5)};\n#endif`);
    if (!sh.vertexShader.includes('objectNormal')) sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>', '#include <beginnormal_vertex>\n#include <begin_vertex>');
  };
  return m;
}

export function createHand3d({ staff, url = './vendor/xr-hand/right.glb' }) {
  const root = new THREE.Group(), pivot = new THREE.Group();
  root.add(pivot); staff.scene.add(root);
  pivot.scale.setScalar(LOOK.scale);
  // (the staff's scene is drawn with its own shaders; these want light: the sun from over the right shoulder)
  const hemi = new THREE.HemisphereLight('#fff6ea', '#5a5260', 1.6), sun = new THREE.DirectionalLight('#fff3e2', 2.6);
  sun.position.set(0.5, 1, 0.9); staff.scene.add(hemi, sun);
  const skin = toon(LOOK.skin), nailM = toon(LOOK.nail), bandM = toon(LOOK.band);
  const glowM = new THREE.MeshBasicMaterial({ color: '#fff1c9', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.009, 12, 10), glowM);
  const glowOut = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 10), new THREE.MeshBasicMaterial({ color: '#ffd27a', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
  root.add(glow, glowOut);

  // ---- the forearm: bare and muscled, wider across than through, swelling below the elbow; two black bands at the wrist
  const fore = new THREE.Group(); pivot.add(fore);
  {
    const prof = [[0.0, -0.02], [0.024, -0.02], [0.026, 0.0], [0.027, 0.03], [0.031, 0.07], [0.039, 0.13], [0.044, 0.19], [0.045, 0.24], [0.042, 0.3], [0.04, 0.36]].map(([r, y]) => new THREE.Vector2(r, y));
    const g = new THREE.LatheGeometry(prof, 28); g.scale(1, 1, 0.74);
    const arm = new THREE.Mesh(g, skin), line = new THREE.Mesh(g, outlineOf(LOOK.outline * 1.4));
    // (the long muscle along the top of it)
    const mg = new THREE.SphereGeometry(1, 20, 14); mg.scale(0.022, 0.1, 0.017); mg.translate(-0.012, 0.17, 0.02);
    const muscle = new THREE.Mesh(mg, skin), mline = new THREE.Mesh(mg, outlineOf(LOOK.outline * 1.4));
    fore.add(arm, line, muscle, mline);
    for (const [y, w] of [[0.022, 0.013], [0.05, 0.013]]) {
      const r = 0.0275 + (y - 0.02) * 0.06, bg = new THREE.CylinderGeometry(r, r * 1.01, w, 28, 1, false); bg.scale(1, 1, 0.76); bg.translate(0, y, 0);
      fore.add(new THREE.Mesh(bg, bandM));
    }
  }

  let ready = false, bones = {}, bindP = {}, bindQ = {}, wristB = V(0, 0, 0), palmB = new THREE.Quaternion(), upB = V(0, 1, 0), acrossB = V(1, 0, 0);
  const tipOf = {};
  new GLTFLoader().loadAsync(url).then((gltf) => {
    const sc = gltf.scene;
    sc.traverse((o) => {
      if (o.isBone) bones[o.name] = o;
      if (o.isSkinnedMesh) {
        o.material = skin; o.frustumCulled = false;
        const line = new THREE.SkinnedMesh(o.geometry, outlineOf(LOOK.outline)); line.frustumCulled = false;
        o.parent.add(line); line.bind(o.skeleton, o.bindMatrix);
      }
    });
    for (const [n, b] of Object.entries(bones)) { bindP[n] = b.position.clone(); bindQ[n] = b.quaternion.clone(); }
    wristB = bindP.wrist.clone();
    const W = bindP.wrist, M = bindP['middle-finger-phalanx-proximal'], I = bindP['index-finger-phalanx-proximal'], P = bindP['pinky-finger-phalanx-proximal'];
    palmB = basis(W, I, M, P, upB, acrossB);
    // slender, long fingers: each phalanx thinner across, and longer (the joints are set further apart to match)
    const ax = V(0, 0, 0), qi = new THREE.Quaternion();
    for (const f of [...FINGERS, THUMB]) for (let s = 1; s < f.j.length - 1; s++) {
      const n = f.j[s], d = bindP[f.j[s + 1]].clone().sub(bindP[n]).normalize();
      ax.copy(d).applyQuaternion(qi.copy(bindQ[n]).invert());
      bones[n].scale.set(LOOK.slim + (LOOK.long - LOOK.slim) * Math.abs(ax.x), LOOK.slim + (LOOK.long - LOOK.slim) * Math.abs(ax.y), LOOK.slim + (LOOK.long - LOOK.slim) * Math.abs(ax.z));
    }
    // sharp dark nails, on the backs of the fingertips (+y of a joint is the back of the hand; -z runs out along the bone)
    for (const f of [...FINGERS, THUMB]) {
      const tip = bones[f.j[f.j.length - 1]], thumb = f === THUMB;
      const ng = new THREE.ConeGeometry(thumb ? 0.0068 : 0.006, thumb ? 0.026 : 0.028, 10); ng.scale(1, 1, 0.42);
      ng.rotateX(-Math.PI / 2); ng.translate(0, 0.0046, -0.0045);
      const nail = new THREE.Mesh(ng, nailM), line = new THREE.Mesh(ng, outlineOf(LOOK.outline * 0.8));
      tip.add(nail, line);
      tipOf[f.j[0]] = tip;
    }
    pivot.add(sc); sc.position.copy(wristB).multiplyScalar(-1);
    root.traverse((o) => { o.frustumCulled = false; });
    ready = true;
  }).catch((e) => console.warn('hand model:', e));

  // the palm's frame from its wrist (W), and the roots of the index (I), middle (M) and little (P) fingers
  function basis(W, I, M, P, up = V(0, 0, 0), across = V(0, 0, 0)) {
    up.copy(M).sub(W).normalize();
    across.copy(I).sub(P); across.addScaledVector(up, -across.dot(up)).normalize();
    const n = V(0, 0, 0).crossVectors(across, up);
    return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, up, n));
  }
  const L = (a, b) => bindP[b].distanceTo(bindP[a]);
  const lmV = (p, A) => V((p.x - 0.5) * A, -(p.y - 0.5), (p.z ?? 0) * A);
  const want = {}, tmpQ = new THREE.Quaternion(), sw = new THREE.Quaternion(), dB = V(0, 0, 0), dT = V(0, 0, 0);
  const pos = REST.clone(), goal = V(0, 0, 0), lean = new THREE.Vector2(), tipW = V(0, 0, 0), thumbW = V(0, 0, 0);
  let pinchK = 0, shown = true, seen = 0;

  // where each joint goes for landmarks Q (in the eye's frame): pos and turn, in the model's space, the wrist at its own place
  function solve(Q) {
    const R = basis(Q[0], Q[5], Q[9], Q[17]).multiply(tmpQ.copy(palmB).invert());
    const put = (n, p, q) => { want[n] = want[n] ?? { p: V(0, 0, 0), q: new THREE.Quaternion() }; want[n].p.copy(p); want[n].q.copy(q); };
    const rigid = (n) => V(0, 0, 0).copy(bindP[n]).sub(wristB).applyQuaternion(R).add(wristB);
    const swing = (a, b, from, to) => { dB.copy(bindP[b]).sub(bindP[a]).normalize().applyQuaternion(R); dT.copy(Q[to]).sub(Q[from]).normalize(); sw.setFromUnitVectors(dB, dT); return sw.clone().multiply(R).multiply(bindQ[a]); };
    put('wrist', wristB, R.clone().multiply(bindQ.wrist));
    for (const f of FINGERS) {
      const [mc, pr, im, di, tp] = f.j, [a, b, c, d] = f.lm;
      put(mc, rigid(mc), R.clone().multiply(bindQ[mc]));
      const p1 = rigid(pr), q1 = swing(pr, im, a, b);
      const p2 = p1.clone().addScaledVector(dT.copy(Q[b]).sub(Q[a]).normalize(), L(pr, im) * LOOK.long), q2 = swing(im, di, b, c);
      const p3 = p2.clone().addScaledVector(dT.copy(Q[c]).sub(Q[b]).normalize(), L(im, di) * LOOK.long), q3 = swing(di, tp, c, d);
      const p4 = p3.clone().addScaledVector(dT.copy(Q[d]).sub(Q[c]).normalize(), L(di, tp) * LOOK.long), q4 = q3.clone().multiply(tmpQ.copy(bindQ[di]).invert().multiply(bindQ[tp]));
      put(pr, p1, q1); put(im, p2, q2); put(di, p3, q3); put(tp, p4, q4);
    }
    {
      const [mc, pr, di, tp] = THUMB.j, [a, b, c, d] = THUMB.lm;
      const p0 = rigid(mc), q0 = swing(mc, pr, a, b);
      const p1 = p0.clone().addScaledVector(dT.copy(Q[b]).sub(Q[a]).normalize(), L(mc, pr)), q1 = swing(pr, di, b, c);
      const p2 = p1.clone().addScaledVector(dT.copy(Q[c]).sub(Q[b]).normalize(), L(pr, di) * LOOK.long), q2 = swing(di, tp, c, d);
      const p3 = p2.clone().addScaledVector(dT.copy(Q[d]).sub(Q[c]).normalize(), L(di, tp) * LOOK.long), q3 = q2.clone().multiply(tmpQ.copy(bindQ[di]).invert().multiply(bindQ[tp]));
      put(mc, p0, q0); put(pr, p1, q1); put(di, p2, q2); put(tp, p3, q3);
    }
    return R;
  }

  return {
    group: root,
    set visible(v) { shown = v; root.visible = v; },
    get ready() { return ready; },
    /** S: hands.js's state (the tracked hand, mirrored, 0..1); phase: the Cleave's; at: where it points on the screen (-1..1). */
    update(dt, S, phase, at) {
      const k = (r) => 1 - Math.exp(-dt * r);
      const fresh = Boolean(S.pts && S.t - S.seen < 300);
      root.visible = shown && ready;
      if (!ready) { staff.heart.copy(root.getWorldPosition(tipW)); return tipW; }
      const A = S.aspect || 4 / 3, src = fresh ? S.pts : IDLE;
      const Q = src.map((p) => lmV(p, A));
      const R = solve(Q);
      // (eased toward where they are wanted: fast while it is tracked, so that it keeps up; slowly back to rest)
      const e = seen++ === 0 ? 1 : k(fresh ? 26 : 6);
      for (const [n, w] of Object.entries(want)) { const b = bones[n]; if (!b) continue; b.position.lerp(w.p, e); b.quaternion.slerp(w.q, e); }
      // the forearm runs back from the wrist toward the elbow, down and out of the view, and turns with the hand
      {
        const up = V(0, 0, 0).copy(upB).applyQuaternion(R), across = V(0, 0, 0).copy(acrossB).applyQuaternion(R);
        const y = up.multiplyScalar(-0.55).add(V(0.42, -0.7, 0.42)).normalize();
        across.addScaledVector(y, -across.dot(y)).normalize();
        const z = V(0, 0, 0).crossVectors(across, y);
        const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(across, y, z));
        fore.quaternion.slerp(q, e); fore.position.set(0, 0, 0);
      }
      // where it is: lower right, after where it points; leaned along the stroke while a cut is drawn
      const casting = phase === 'aim' || phase === 'draw';
      goal.set(REST.x + (fresh ? at[0] * 0.12 : 0), REST.y - (fresh ? at[1] * 0.09 : 0) + (casting ? 0.03 : 0), REST.z + (phase === 'draw' ? -0.04 : 0));
      const go = S.mode === 'draw' && S.hist?.length > 2 ? [S.hist[S.hist.length - 1].x - S.hist[S.hist.length - 3].x, S.hist[S.hist.length - 1].y - S.hist[S.hist.length - 3].y] : [0, 0];
      lean.x += (Math.max(-0.5, Math.min(0.5, go[0] * 12)) - lean.x) * k(12); lean.y += (Math.max(-0.5, Math.min(0.5, go[1] * 12)) - lean.y) * k(12);
      pos.lerp(goal, k(phase === 'draw' ? 22 : 9));
      root.position.copy(pos);
      root.rotation.set(-0.22 - lean.y * 0.5, -0.18 + lean.x * 0.4, -lean.x * 0.5);
      // the light of the spell: at the index fingertip; between finger and thumb while they pinch
      pinchK += ((fresh && S.pinch ? 1 : 0) - pinchK) * k(16);
      root.updateMatrixWorld(true);
      bones['index-finger-tip'].getWorldPosition(tipW); bones['thumb-tip'].getWorldPosition(thumbW);
      tipW.lerp(thumbW, 0.5 * pinchK);
      root.worldToLocal(glow.position.copy(tipW)); glowOut.position.copy(glow.position);
      const bright = phase === 'draw' ? 1 : phase === 'aim' ? 0.8 : 0.35;
      glowM.opacity = bright; glowOut.material.opacity = 0.18 + 0.3 * bright; glowOut.scale.setScalar(0.8 + 0.5 * bright + 0.08 * Math.sin(performance.now() / 120));
      staff.heart.copy(tipW);
      staff.ring.position.copy(tipW); staff.ring.position.z += 0.02;
      return tipW;
    },
  };
}
