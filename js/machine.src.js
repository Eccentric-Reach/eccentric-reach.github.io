// Source of js/machine.js (the live machine in the hero). js/machine.js is this file bundled with the parts of three.js
// it uses (three 0.187, MIT), minified:  esbuild js/machine.src.js --bundle --minify --format=esm --outfile=js/machine.js
// The AR models in ar/ are this same machine at rest, exported with three's GLTFExporter and USDZExporter at half curve
// detail (build({ detail: .5 })), 1 unit = 6 cm.
// The machine from Film 4's second act, live: a Geneva drive steps the products round, by real mechanics. It is the
// film's own geometry (film4v2/index.html: the same shapes, sizes and materials), lit as in the film, and posed by the
// page's scroll instead of the film's timeline. It can also come apart, part by part, along the axes it turns on.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
// the film's numbers for act two
const BASE_Y = -1.73, S0 = V(.35, .75, 0), GA = .5, GD = GA * Math.SQRT2, GRS = .52, GW = .1, GRL = .36, GZ = .32;
const DRV = V(S0.x, S0.y - GD, 0), RT = 1.4, HANG = .42, MED_R = .34;
export const A_IDX = (k) => Math.PI / 4 - 2 * Math.PI * k;
export const A_LOCK = (k) => -Math.PI / 4 - 2 * Math.PI * k;
export const CENTRE = V(S0.x, .3, .1);

function genevaStarShape() {   // the film's star: four arms, four slots, a concave locking arc between each pair
  const pts = [], hw = GW / 2, rc = GD - GA, tOut = Math.sqrt(GRS * GRS - hw * hw), slotHalf = Math.asin(hw / GRS);
  const xi = (GRS * GRS - GRL * GRL + GD * GD) / (2 * GD), arcHalf = Math.atan2(Math.sqrt(GRS * GRS - xi * xi), xi);
  const P2 = (x, y) => pts.push(new THREE.Vector2(x, y));
  const rim = (a0, a1) => { const n = Math.max(2, Math.ceil((a1 - a0) / .02)); for (let j = 0; j <= n; j++) { const a = a0 + (a1 - a0) * j / n; P2(GRS * Math.cos(a), GRS * Math.sin(a)); } };
  for (let k = 0; k < 4; k++) {
    const phi = k * Math.PI / 2, sOut = phi + Math.PI / 4;
    rim(phi - Math.PI / 4 + slotHalf, phi - arcHalf);
    const cx = GD * Math.cos(phi), cy = GD * Math.sin(phi), ix = GRS * Math.cos(phi - arcHalf) - cx, iy = GRS * Math.sin(phi - arcHalf) - cy;
    const dlt = Math.acos(clamp((-ix * Math.cos(phi) - iy * Math.sin(phi)) / GRL, -1, 1));
    for (let j = 1; j < 40; j++) { const ps = phi + Math.PI + dlt - 2 * dlt * j / 40; P2(cx + GRL * Math.cos(ps), cy + GRL * Math.sin(ps)); }
    rim(phi + arcHalf, sOut - slotHalf);
    const ux = Math.cos(sOut), uy = Math.sin(sOut), nx = -uy, ny = ux;
    P2(tOut * ux - hw * nx, tOut * uy - hw * ny); P2(rc * ux - hw * nx, rc * uy - hw * ny);
    for (let j = 1; j < 14; j++) { const ang = sOut - Math.PI / 2 - j / 14 * Math.PI; P2(rc * ux + hw * Math.cos(ang), rc * uy + hw * Math.sin(ang)); }
    P2(rc * ux + hw * nx, rc * uy + hw * ny); P2(tOut * ux + hw * nx, tOut * uy + hw * ny);
  }
  return new THREE.Shape(pts);
}
function lockCamShape() {   // the driver's locking cam, with the notch that lets a star arm swing past
  const rl = GRL - .012, rn = GRS + .03, yi = (GD * GD - rn * rn + rl * rl) / (2 * GD), xi = Math.sqrt(rl * rl - yi * yi);
  const pts = [], a0 = Math.atan2(yi, -xi), a1 = Math.atan2(yi, xi) + 2 * Math.PI;
  for (let j = 0; j <= 120; j++) { const a = a0 + (a1 - a0) * j / 120; pts.push(new THREE.Vector2(rl * Math.cos(a), rl * Math.sin(a))); }
  const b0 = Math.atan2(yi - GD, xi), b1 = Math.atan2(yi - GD, -xi);
  for (let j = 1; j < 40; j++) { const b = b0 + (b1 - b0) * j / 40; pts.push(new THREE.Vector2(rn * Math.cos(b), GD + rn * Math.sin(b))); }
  return new THREE.Shape(pts);
}
// the Geneva law: while the driver's pin is in a slot the star turns, a quarter per turn of the driver; then it is locked
export function starAngleFor(phi) {
  const x = A_IDX(0) - phi; if (x <= 0) return 0;
  const k = Math.floor(x / (2 * Math.PI)), f = x - 2 * Math.PI * k;
  if (f < Math.PI / 2) { const al = Math.PI / 4 - f; return k * Math.PI / 2 + Math.atan2(-GD + GA * Math.cos(al), -GA * Math.sin(al)) + 3 * Math.PI / 4; }
  return (k + 1) * Math.PI / 2;
}

// the open slot's face: dashed and empty, or the visitor's own product, stamped (as on the page)
export function slotFace(c, slot) {
  const g = c.getContext('2d'), w = c.width, m = w / 2;
  if (!slot) {
    const bg = g.createRadialGradient(m, m, 40, m, m, m); bg.addColorStop(0, '#18235e'); bg.addColorStop(1, '#070c2c'); g.fillStyle = bg; g.fillRect(0, 0, w, w);
    g.setLineDash([28 * w / 1024, 22 * w / 1024]); g.strokeStyle = 'rgba(255,255,255,.34)'; g.lineWidth = 7 * w / 1024; g.beginPath(); g.arc(m, m, 440 * w / 1024, 0, Math.PI * 2); g.stroke(); g.setLineDash([]);
    return;
  }
  const bg = g.createRadialGradient(m, m * .88, 0, m, m, m); [[0, '#4a4643'], [.52, '#43403d'], [.86, '#3b3835'], [1, '#2c2825']].forEach(([o, col]) => bg.addColorStop(o, col)); g.fillStyle = bg; g.fillRect(0, 0, w, w);
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `600 ${w * .042}px "IBM Plex Mono", monospace`; g.fillStyle = '#d4a548'; g.fillText('S L O T   0 4', m, m - w * .2);
  let size = w * .17; g.font = `800 ${size}px "Hanken Grotesk", sans-serif`;
  while (g.measureText(slot.name).width > w * .78 && size > w * .06) { size *= .94; g.font = `800 ${size}px "Hanken Grotesk", sans-serif`; }
  const tw = g.measureText(slot.name).width, lg = g.createLinearGradient(m - tw / 2, 0, m + tw / 2, 0);
  lg.addColorStop(0, '#ffc69b'); lg.addColorStop(.52, '#f6f1ef'); lg.addColorStop(1, '#bcd2ff'); g.fillStyle = lg; g.fillText(slot.name, m, m - w * .02);
  g.font = `600 ${w * .036}px "IBM Plex Mono", monospace`; g.fillStyle = 'rgba(241,243,255,.86)';
  g.fillText((slot.what || 'stamped by you').toUpperCase().slice(0, 34), m, m + w * .16);
}

export function build({ canvas = null, small = false, faces = {}, slot = null, shadows = !small, detail = 1 } = {}) {
  const n = (k) => Math.max(8, Math.round(k * detail));   // curve detail: full on screen, less for the AR model
  const renderer = canvas ? new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }) : null;
  const scene = new THREE.Scene();
  let floor = null;
  if (renderer) {
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.06; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFShadowMap;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; scene.environmentIntensity = .5; pmrem.dispose();
    const c = document.createElement('canvas'); c.width = 270; c.height = 480; const g = c.getContext('2d');   // the film's backdrop
    const rg = g.createRadialGradient(135, 190, 10, 135, 210, 330);
    rg.addColorStop(0, '#263ca0'); rg.addColorStop(.35, '#13226a'); rg.addColorStop(.75, '#080f3a'); rg.addColorStop(1, '#040824');
    g.fillStyle = rg; g.fillRect(0, 0, 270, 480);
    const bgT = new THREE.CanvasTexture(c); bgT.colorSpace = THREE.SRGBColorSpace; scene.background = bgT;
    scene.fog = new THREE.Fog(0x070d33, 10, 24);
    const key = new THREE.SpotLight(0xfff1de, 300, 0, .55, .65, 2);
    key.position.set(-3.4, 6.2, 4.6); key.target.position.set(.4, -.2, 0);
    if (shadows) { key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0005; key.shadow.radius = 4; }
    scene.add(key, key.target);
    const rimL = new THREE.DirectionalLight(0x6a8dff, 2.6); rimL.position.set(3.5, 3.6, -4.5); scene.add(rimL);
    scene.add(new THREE.HemisphereLight(0x3a50b8, 0x05081c, .55));
    const warm = new THREE.PointLight(0xff6a1a, 10, 8, 2); warm.position.set(-1.8, -1.0, 2.4); scene.add(warm);
    const fc = document.createElement('canvas'); fc.width = fc.height = 256; const fg = fc.getContext('2d'), fr = fg.createRadialGradient(128, 128, 30, 128, 128, 128);   // a round stage that fades out, so no horizon shows as the camera goes round
    fr.addColorStop(0, '#fff'); fr.addColorStop(.55, '#bbb'); fr.addColorStop(1, '#000'); fg.fillStyle = fr; fg.fillRect(0, 0, 256, 256);
    floor = new THREE.Mesh(new THREE.PlaneGeometry(14, 14), new THREE.MeshStandardMaterial({ color: 0x0d1650, roughness: .62, metalness: .25, transparent: true, alphaMap: new THREE.CanvasTexture(fc), depthWrite: false }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(S0.x, -1.86, 0); floor.receiveShadow = shadows; scene.add(floor);
  }
  const M = {
    enamel: new THREE.MeshPhysicalMaterial({ color: 0xff5a0a, roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .07 }),
    steel: new THREE.MeshStandardMaterial({ color: 0xdfe4ec, metalness: 1, roughness: .17 }),
    brass: new THREE.MeshStandardMaterial({ color: 0xd8a965, metalness: 1, roughness: .3 }),
    dark: new THREE.MeshStandardMaterial({ color: 0x1b2558, metalness: .75, roughness: .36 }),
  };
  const S = (m) => { m.castShadow = shadows; m.receiveShadow = shadows; return m; };
  const station = new THREE.Group(); scene.add(station);
  const part = (name) => { const g = new THREE.Group(); g.name = name; station.add(g); return g; };   // each part comes apart on its own
  const P = { base: part('base'), post: part('post'), bearings: part('bearings'), axles: part('axles') };
  const put = (m, v) => { m.position.copy(v); return m; };   // three's position is read-only: copy into it
  P.base.add(put(S(new THREE.Mesh(new RoundedBoxGeometry(3.9, .24, 1.3, 4, .06), M.dark)), V(S0.x, BASE_Y, -.15)));
  P.post.add(put(S(new THREE.Mesh(new RoundedBoxGeometry(.36, S0.y + .25 - BASE_Y, .22, 3, .04), M.dark)), V(S0.x, (S0.y + .25 + BASE_Y) / 2, -.36)));
  for (const c of [S0, DRV]) { const h = S(new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .14, n(48)), M.brass)); h.rotation.x = Math.PI / 2; h.position.set(c.x, c.y, -.2); P.bearings.add(h); }
  const a1 = S(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .62, n(32)), M.steel)); a1.rotation.x = Math.PI / 2; a1.position.set(S0.x, S0.y, .02); P.axles.add(a1);
  const a2 = S(new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .44, n(32)), M.steel)); a2.rotation.x = Math.PI / 2; a2.position.set(DRV.x, DRV.y, -.02); P.axles.add(a2);
  const turret = new THREE.Group(); turret.position.copy(S0); part('turret').add(turret);
  {
    const pts = [], hw = .055, cr = .02, ro = RT + .045, ri = RT - .045;
    const corner = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + i * Math.PI / 12; pts.push(new THREE.Vector2(cx + cr * Math.cos(a), cy + cr * Math.sin(a))); } };
    corner(ro - cr, -hw + cr, -Math.PI / 2); corner(ro - cr, hw - cr, 0); corner(ri + cr, hw - cr, Math.PI / 2); corner(ri + cr, -hw + cr, Math.PI);
    pts.push(pts[0].clone());
    const g = new THREE.LatheGeometry(pts, n(small ? 140 : 220)); g.rotateX(Math.PI / 2); turret.add(S(new THREE.Mesh(g, M.enamel)));
    const hubT = S(new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .14, n(48)), M.enamel)); hubT.rotation.x = Math.PI / 2; turret.add(hubT);
    for (let k = 0; k < 4; k++) {
      const a = Math.PI / 4 + k * Math.PI / 2, sp = S(new THREE.Mesh(new THREE.CylinderGeometry(.03, .038, RT - .24, n(20)), M.enamel));
      sp.position.set(Math.cos(a) * (RT / 2 + .06), Math.sin(a) * (RT / 2 + .06), 0); sp.rotation.z = a - Math.PI / 2; turret.add(sp);
      const b = k * Math.PI / 2, pn = S(new THREE.Mesh(new THREE.CylinderGeometry(.034, .034, .22, n(20)), M.brass)); pn.rotation.x = Math.PI / 2; pn.position.set(Math.cos(b) * RT, Math.sin(b) * RT, .08); turret.add(pn);
    }
  }
  const star = new THREE.Group(); star.position.set(S0.x, S0.y, GZ); part('star').add(star);
  {
    const g = new THREE.ExtrudeGeometry(genevaStarShape(), { depth: .09, bevelEnabled: true, bevelThickness: .01, bevelSize: .006, bevelSegments: 2, curveSegments: 4 });
    g.translate(0, 0, -.045); star.add(S(new THREE.Mesh(g, M.brass)));
    const boss = S(new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, .15, n(40)), M.brass)); boss.rotation.x = Math.PI / 2; boss.position.z = .02; star.add(boss);
    const cap = S(new THREE.Mesh(new THREE.CylinderGeometry(.06, .06, .17, n(32)), M.steel)); cap.rotation.x = Math.PI / 2; cap.position.z = .03; star.add(cap);
  }
  const driver = new THREE.Group(); driver.position.set(DRV.x, DRV.y, 0); part('driver').add(driver);
  const cam = new THREE.Group(), pin = new THREE.Group(); driver.add(cam, pin);
  {
    const disc = S(new THREE.Mesh(new THREE.CylinderGeometry(.62, .62, .06, n(96)), M.enamel)); disc.rotation.x = Math.PI / 2; disc.position.z = GZ - .1; driver.add(disc);
    const cg = new THREE.ExtrudeGeometry(lockCamShape(), { depth: .09, bevelEnabled: true, bevelThickness: .008, bevelSize: .005, bevelSegments: 2, curveSegments: 4 });
    cg.translate(0, 0, GZ - .045); cam.add(S(new THREE.Mesh(cg, M.steel)));
    const pinG = S(new THREE.Mesh(new THREE.CylinderGeometry(.04, .04, .22, n(28)), M.steel)); pinG.rotation.x = Math.PI / 2; pinG.position.set(0, GA, GZ - .02); pin.add(pinG);
    const pinH = S(new THREE.Mesh(new THREE.CylinderGeometry(.056, .056, .03, n(28)), M.brass)); pinH.rotation.x = Math.PI / 2; pinH.position.set(0, GA, GZ + .095); pin.add(pinH);
    const dcap = S(new THREE.Mesh(new THREE.CylinderGeometry(.08, .08, .2, n(32)), M.brass)); dcap.rotation.x = Math.PI / 2; dcap.position.z = GZ - .02; driver.add(dcap);
  }
  // the medallions: each product's face, hung from the wheel like a gondola so it stays upright
  const loader = new THREE.TextureLoader(), slotCanvas = document.createElement('canvas'); slotCanvas.width = slotCanvas.height = small ? 512 : 1024;
  slotFace(slotCanvas, slot);
  const slotTex = new THREE.CanvasTexture(slotCanvas); slotTex.colorSpace = THREE.SRGBColorSpace;
  const texOf = (name) => { if (name === 'empty') return slotTex; const t = loader.load(faces[name]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const GONDOLAS = [['empty', Math.PI / 2], ['reachswap', 0], ['alldocs', -Math.PI / 2], ['codelessdev', Math.PI]].map(([name, base]) => {
    const grp = new THREE.Group(); grp.name = name; part(`g-${name}`).add(grp);
    const ring = S(new THREE.Mesh(new THREE.TorusGeometry(.05, .014, n(12), n(32)), M.brass)); grp.add(ring);
    const bar = S(new THREE.Mesh(new THREE.BoxGeometry(.035, HANG - MED_R - .02, .02), M.brass)); bar.position.set(0, -(HANG - MED_R) / 2 - .02, 0); grp.add(bar);
    const med = new THREE.Group(); med.position.set(0, -HANG, .02); grp.add(med);
    const back = S(new THREE.Mesh(new THREE.CylinderGeometry(MED_R, MED_R, .05, n(72)), M.dark)); back.rotation.x = Math.PI / 2; med.add(back);
    const bezel = S(new THREE.Mesh(new THREE.TorusGeometry(MED_R, .026, n(16), n(110)), M.brass)); bezel.position.z = .026; med.add(bezel);
    const tex = texOf(name);
    const face = new THREE.Mesh(new THREE.CircleGeometry(MED_R - .012, n(96)), new THREE.MeshStandardMaterial({ map: tex, roughness: .62, metalness: 0, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: .06 }));
    face.position.z = .027; med.add(face);
    return { name, base, grp, swing: 0, w: 0, prev: null, vel: null };
  });
  // ---- posing: the driver's angle (the Geneva law gives the star's, and the wheel's), how far it has come apart, and the swing
  const camera = new THREE.PerspectiveCamera(30, 1, .05, 120);
  const ease = (x) => x * x * (3 - 2 * x);
  function pose(phi, apart = 0, dt = 0) {
    const b = starAngleFor(phi);
    star.rotation.z = b; turret.rotation.z = b; driver.rotation.z = phi;
    const e = (d) => ease(clamp((apart - d) / .62));   // each part starts a little after the one before
    P.base.position.set(0, -.62 * e(0), -.35 * e(0)); P.post.position.set(0, 0, -.7 * e(.05)); P.bearings.position.set(0, 0, -.5 * e(.08));
    P.axles.position.set(0, 0, .12 * e(.1));
    if (floor) floor.position.y = -1.86 - .62 * e(0);   // the stage drops with the base, so the lowest medallion never sinks through it
    station.getObjectByName('turret').position.set(0, 0, -.62 * e(.12));
    station.getObjectByName('star').position.set(0, 0, .62 * e(.18));
    station.getObjectByName('driver').position.set(0, -.42 * e(.22), .3 * e(.22)); cam.position.z = .28 * e(.3); pin.position.z = .46 * e(.34);
    GONDOLAS.forEach((g, k) => {
      const a = g.base + b, r = RT + .55 * e(.26 + .04 * k), p = V(S0.x + r * Math.cos(a), S0.y + r * Math.sin(a), .19 + .42 * e(.26 + .04 * k));
      if (dt > 0 && g.prev) {   // a gondola hangs like a pendulum: its pivot's acceleration swings it, gravity and damping bring it back
        const v = p.clone().sub(g.prev).divideScalar(dt), acc = g.vel ? v.clone().sub(g.vel).divideScalar(dt) : V(0, 0, 0);
        g.w += (-(26 * Math.sin(g.swing) + .16 * (acc.x * Math.cos(g.swing) + acc.y * Math.sin(g.swing))) / HANG - 4.2 * g.w) * dt;
        g.swing = clamp(g.swing + g.w * dt, -.6, .6); g.vel = v;
      }
      g.prev = p; g.grp.parent.position.copy(p); g.grp.rotation.z = g.swing;
    });
  }
  // where to point a label on each part (world space, as it is posed now)
  const anchors = () => {
    station.updateMatrixWorld(true);
    const at = (obj, x, y, z) => obj.localToWorld(V(x, y, z));
    const out = {
      star: at(star, GRS * .62 * Math.cos(Math.PI / 4), GRS * .62 * Math.sin(Math.PI / 4), .06),
      pin: at(pin, 0, GA, GZ + .11), cam: at(cam, -GRL * .7, -.06, GZ + .05), turret: at(turret, RT * Math.cos(-Math.PI * .75), RT * Math.sin(-Math.PI * .75), .06),   // the rim's top right once the wheel has turned its half: clear of every medallion
    };
    GONDOLAS.forEach((g) => { out[g.name] = g.grp.localToWorld(V(MED_R * .55, -HANG + MED_R * .45, .06)); });
    return out;
  };
  function view(w, h, { target = CENTRE, yaw = 0, pitch = .12, radius = 2.4, fov = 30, lift = 0 } = {}) {   // frame a sphere of this radius, whatever the screen's shape
    camera.aspect = w / h;
    // a tall, narrow screen gets a wider lens rather than a camera so far back that the fog swallows the machine
    const want = fov * Math.PI / 180, vf = Math.min(62 * Math.PI / 180, Math.max(want, 2 * Math.atan(Math.tan(want / 2) / camera.aspect)));
    camera.fov = vf * 180 / Math.PI;
    const hf = 2 * Math.atan(Math.tan(vf / 2) * camera.aspect), d = radius / Math.sin(Math.min(vf, hf) / 2);
    if (scene.fog) { scene.fog.near = d + 2; scene.fog.far = d + 16; }   // the fog sits behind the machine, wherever the camera is
    camera.position.set(target.x + d * Math.sin(yaw) * Math.cos(pitch), target.y + lift + d * Math.sin(pitch), target.z + d * Math.cos(yaw) * Math.cos(pitch));
    camera.lookAt(target.x, target.y + lift * .6, target.z); camera.updateProjectionMatrix();
  }
  function project(v, w, h) { const p = v.clone().project(camera); return [(p.x + 1) / 2 * w, (1 - p.y) / 2 * h, p.z]; }
  function setSlot(next) { slotFace(slotCanvas, next); slotTex.needsUpdate = true; }
  function size(w, h, dpr) { if (renderer) { renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); } }
  function draw() { if (renderer) renderer.render(scene, camera); }
  function restore() {   // the GPU gave the context back: three uploads every mesh and picture again from memory, but the
    if (!renderer) return;   // lighting environment was drawn on the GPU, so it is drawn again
    const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .04).texture; pmrem.dispose();
  }
  pose(A_IDX(0) + .35);
  return { scene, station, camera, renderer, pose, view, anchors, project, setSlot, size, draw, restore, GONDOLAS, A_IDX, A_LOCK };
}
