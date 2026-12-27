// Stufe „Tiefsee“: die Zimmer hinter den Bullaugen als echte Räume. Form und Licht kommen aus richpack/rooms_bake.py.
// Kurz bevor die Scheiben an der Reihe sind, wird alles dahinter in ein eigenes Bild gezeichnet. Die Scheibe liest es an derselben Stelle ab
// und legt Glas, Algen, Bewohner und Spiegelung darüber. Winzige und ferne Fenster nehmen weiter das Foto mit Tiefe aus quarters.js.
import * as T from '../vendor/three.js';
import { ROOMS } from './quarters.js';

const DEEP = 3.8, BEND = 1.12, SMALL = 11;   // Tiefe des Zimmers in Fensterradien, wie das Wasser es streckt, ab wie vielen Bildpunkten Radius es sich lohnt
export const inside = { tInside: { value: null }, uInside: { value: new T.Vector4(0, 0, 0, 0) } };
let loading = null, shapes = null, material = null, target = null;

export const loadSalons = (renderer) => loading ??= (async () => {
  let index, data; try { const answer = await fetch('/rich/salons.json'); if (!answer.ok) return; index = await answer.json(); data = await (await fetch('/rich/salons.bin')).arrayBuffer(); } catch { return; }   // ohne sie bleibt es beim Foto
  const { edge, rooms } = index, one = edge * edge * 4, pixels = new Uint8Array(one * ROOMS.length), pad = new OffscreenCanvas(edge, edge).getContext('2d', { willReadFrequently: true });
  for (const [i, name] of ROOMS.entries()) {
    if (!rooms[name]) return;
    const image = await createImageBitmap(await (await fetch(`/rich/salon-${name}.webp`)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    pad.clearRect(0, 0, edge, edge); pad.drawImage(image, 0, 0); pixels.set(pad.getImageData(0, 0, edge, edge).data, i * one); image.close(); await new Promise((done) => { setTimeout(done); });
  }
  const t = new T.DataArrayTexture(pixels, edge, edge, ROOMS.length);
  Object.assign(t, { magFilter: T.LinearFilter, minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), needsUpdate: true }); t.onUpdate = () => { t.image.data = null; };
  shapes = ROOMS.map((name) => {
    const { n, i, p, u, f, low, size } = rooms[name], g = new T.BufferGeometry(), spot = new T.BufferAttribute(new Uint16Array(data, p, n * 3), 3, true);
    g.setAttribute('position', spot); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(data, u, n * 2), 2, true)); g.setIndex(new T.BufferAttribute(new Uint32Array(data, f, i), 1)); g.userData = { low, size }; return g;
  });
  material = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { tSalon: { value: t }, uLow: { value: new T.Vector3() }, uSize: { value: new T.Vector3() }, uRoom: { value: 0 }, uEye: { value: new T.Vector3() } },
    vertexShader: /* glsl */`
      attribute vec3 iAt, iSide, iUp, iOut; attribute float iTurn; uniform vec3 uLow, uSize, uEye; varying vec2 vSpot; varying vec3 vHere; varying vec3 vEye3;
      void main() {
        vec3 p = uLow + position * uSize; vSpot = uv; p.x *= iTurn; p.z *= ${BEND.toFixed(2)};
        vec3 eye = uEye - iAt; float k = 1.0 / dot(iOut, iOut); vEye3 = vec3(dot(eye, iSide), dot(eye, iUp), dot(eye, iOut)) * k; vHere = p;
        gl_Position = projectionMatrix * viewMatrix * vec4(iAt + iSide * p.x + iUp * p.y + iOut * p.z, 1.0);
      }`,
    fragmentShader: /* glsl */`
      precision highp sampler2DArray; uniform sampler2DArray tSalon; uniform float uRoom; varying vec2 vSpot; varying vec3 vHere, vEye3;
      void main() {
        if (vHere.z > -0.002) discard;
        vec2 q = vEye3.xy + (vHere.xy - vEye3.xy) * vEye3.z / (vEye3.z - vHere.z); if (vEye3.z <= 0.0 || dot(q, q) > 1.03) discard;   // nur was durch das runde Fenster zu sehen ist
        vec4 c = texture(tSalon, vec3(vSpot, uRoom)); if (c.a < 0.5) discard; c.rgb *= c.rgb;
        gl_FragColor = vec4(c.rgb / max(1.0 - c.rgb, vec3(0.02)), 0.02 - vHere.z * ${(1 / BEND).toFixed(4)});
      }` });
})();
export const salons = () => Boolean(shapes);

/** Im Shader der Scheibe: das gezeichnete Zimmer oder, wenn es keins gibt, das Foto */
export const INSIDE = /* glsl */`
  uniform sampler2D tInside; uniform vec4 uInside;
  vec3 look(vec2 q, vec3 dir, int id, float turned, out float depth) {
    if (uInside.z > 0.5) { vec4 c = texture2D(tInside, gl_FragCoord.xy * uInside.xy); if (c.a > 0.01) { depth = c.a - 0.02; return c.rgb; } }
    return lodge(q, dir, id, turned, depth);
  }`;

/** mesh: alle Scheiben als ein Netz, die erste Ecke jeder Scheibe ist ihre Mitte. list: { from, kind, turned } je Scheibe. carry(i, at, side, out): schiebt eine Scheibe dorthin, wo ihr Teil gerade hängt, false = noch nicht da */
export function furnish(mesh, list, carry = null) {
  const scene = new T.Scene(), eye = new T.Vector3(), at = new T.Vector3(), side = new T.Vector3(), up = new T.Vector3(), out = new T.Vector3(), v = new T.Vector3(), size = new T.Vector2(), clear = new T.Color(), pane = new T.Sphere(), frustum = new T.Frustum(), view = new T.Matrix4();
  let parts = null, spots = null;
  const setup = () => {
    const { position, normal, aSide } = mesh.geometry.attributes;
    spots = list.map(({ from, kind, turned }) => ({ kind, turned, at: new T.Vector3().fromBufferAttribute(position, from), out: new T.Vector3().fromBufferAttribute(normal, from), side: new T.Vector3().fromBufferAttribute(aSide, from), r: new T.Vector3().fromBufferAttribute(position, from).distanceTo(v.fromBufferAttribute(position, from + 1)) }));
    parts = shapes.map((shape, room) => {
      const most = spots.filter((s) => s.kind === room).length; if (!most) return null;
      const g = new T.InstancedBufferGeometry(); g.setAttribute('position', shape.attributes.position); g.setAttribute('uv', shape.attributes.uv); g.setIndex(shape.index);
      for (const [name, wide] of [['iAt', 3], ['iSide', 3], ['iUp', 3], ['iOut', 3], ['iTurn', 1]]) g.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(most * wide), wide));
      const own = material.clone(); own.uniforms.tSalon.value = material.uniforms.tSalon.value; own.uniforms.uLow.value.set(...shape.userData.low); own.uniforms.uSize.value.set(...shape.userData.size); own.uniforms.uRoom.value = room;
      const m = new T.Mesh(g, own); m.frustumCulled = false; scene.add(m); return m;
    });
  };
  mesh.onBeforeRender = (renderer, _scene, camera) => {
    inside.uInside.value.z = 0; if (!shapes || !mesh.visible || camera.isOrthographicCamera) return;
    if (!parts) setup();
    const main = renderer.getRenderTarget(); if (main) size.set(main.width, main.height); else renderer.getDrawingBufferSize(size);
    eye.setFromMatrixPosition(camera.matrixWorld); frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); const count = parts.map(() => 0), big = camera.projectionMatrix.elements[5] * size.y * 0.5;
    for (const [i, s] of spots.entries()) {
      at.copy(s.at); out.copy(s.out); side.copy(s.side); if (carry && !carry(i, at, side, out)) continue;
      at.applyMatrix4(mesh.matrixWorld); out.transformDirection(mesh.matrixWorld); const r = s.r * mesh.matrixWorld.getMaxScaleOnAxis(); v.subVectors(eye, at); const far = v.length();
      if (v.dot(out) < 0.03 * far || r / far * big < SMALL || !frustum.intersectsSphere(pane.set(at, r))) continue;
      const m = parts[s.kind], k = count[s.kind]++, a = m.geometry.attributes; side.transformDirection(mesh.matrixWorld); up.crossVectors(out, side);
      a.iAt.setXYZ(k, at.x, at.y, at.z); a.iSide.setXYZ(k, side.x * r, side.y * r, side.z * r); a.iUp.setXYZ(k, up.x * r, up.y * r, up.z * r); a.iOut.setXYZ(k, out.x * r, out.y * r, out.z * r); a.iTurn.setX(k, s.turned ? -1 : 1);
    }
    if (!count.some(Boolean)) return;
    parts.forEach((m, k) => { if (!m) return; m.visible = count[k] > 0; m.geometry.instanceCount = count[k]; m.material.uniforms.uEye.value.copy(eye); if (count[k]) for (const n of ['iAt', 'iSide', 'iUp', 'iOut', 'iTurn']) m.geometry.attributes[n].needsUpdate = true; });
    target ??= new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }); if (target.width !== size.x || target.height !== size.y) target.setSize(size.x, size.y);
    const alpha = renderer.getClearAlpha(), auto = renderer.shadowMap.autoUpdate, fresh = renderer.shadowMap.needsUpdate, tone = renderer.toneMapping, clean = renderer.autoClear; renderer.getClearColor(clear);
    renderer.shadowMap.autoUpdate = renderer.shadowMap.needsUpdate = false; renderer.toneMapping = T.NoToneMapping; renderer.autoClear = true; renderer.setClearColor(0, 0); renderer.setRenderTarget(target); renderer.render(scene, camera);
    renderer.setRenderTarget(main); renderer.setClearColor(clear, alpha); Object.assign(renderer, { toneMapping: tone, autoClear: clean }); renderer.shadowMap.autoUpdate = auto; renderer.shadowMap.needsUpdate = fresh;
    inside.tInside.value = target.texture; inside.uInside.value.set(1 / size.x, 1 / size.y, 1, 0);
  };
}
