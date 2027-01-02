// Fotos mit Tiefe (richpack/guests.py, relief_pack.py): Was im Bild ist, steht als Netz im Raum. Bewegt man den Kopf ein wenig, verschiebt sich alles richtig.
import * as T from '../vendor/three.js';

/** Holt ein Relief. `turn` stellt es dorthin, wo beim Fotografieren die Kamera stand (aus Blender, z nach oben) */
export const relief = async (renderer, base, name, { n, i, peak, turn }, time) => {
  const [image, data] = await Promise.all([fetch(`${base}relief-${name}.webp`).then((r) => r.blob()).then((b) => createImageBitmap(b, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' })), fetch(`${base}relief-${name}.bin`).then((r) => r.arrayBuffer())]);
  const map = Object.assign(new T.Texture(image), { flipY: false, colorSpace: T.NoColorSpace, anisotropy: Math.min(8, renderer.capabilities.getMaxAnisotropy()), minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true, needsUpdate: true, onUpdate: () => image.close() });
  const g = new T.BufferGeometry().setAttribute('position', new T.BufferAttribute(new Float32Array(data, 0, n * 3), 3)).setAttribute('uv', new T.BufferAttribute(new Float32Array(data, n * 12, n * 2), 2)); g.setIndex(new T.BufferAttribute(new Uint32Array(data, n * 20, i), 1));
  const live = { uPower: { value: 1 }, uBreath: { value: 0 }, uNod: { value: new T.Vector3() } };
  const solid = name !== 'window', mesh = new T.Mesh(g, new T.ShaderMaterial({ uniforms: { ...live, uTime: time, tMap: { value: map } }, transparent: true, depthWrite: false, side: T.DoubleSide,
    vertexShader: /* glsl */`varying vec2 vAt; uniform float uTime, uBreath; uniform vec3 uNod;
      void main() { vAt = uv; vec3 p = position; float chest = exp(-pow((uv.y - 0.55) / 0.20, 2.0)), head = 1.0 - smoothstep(0.20, 0.32, uv.y);   // uv.y: 0 oben
        p *= 1.0 - uBreath * chest * (0.5 + 0.5 * sin(uTime * 1.45)); p.y += uBreath * 0.8 * (1.0 - smoothstep(0.35, 0.7, uv.y)) * (0.5 + 0.5 * sin(uTime * 1.45)); p += uNod * head; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }`,
    fragmentShader: `varying vec2 vAt; uniform sampler2D tMap; uniform float uPower; void main() { vec4 c = texture2D(tMap, vAt); if (c.a < 0.004) discard; gl_FragColor = vec4(pow(c.rgb, vec3(2.4)) * ${peak.toFixed(4)} * uPower * vec3(0.94, 1.12, 1.35), c.a); }` }));
  mesh.matrixAutoUpdate = false; mesh.matrix.makeRotationX(-Math.PI / 2).multiply(new T.Matrix4().fromArray(turn)); mesh.renderOrder = 5; mesh.frustumCulled = false; 
  // Jemand im Zimmer ist fest: Ein zweites Netz trägt nur die Tiefe ein, sonst fallen die Schatten der Möbel dahinter durch die Person hindurch
  const core = solid && new T.Mesh(g, new T.ShaderMaterial({ uniforms: mesh.material.uniforms, transparent: true, colorWrite: false, side: T.DoubleSide, vertexShader: mesh.material.vertexShader, fragmentShader: 'varying vec2 vAt; uniform sampler2D tMap; void main() { if (texture2D(tMap, vAt).a < 0.6) discard; gl_FragColor = vec4(0.0); }' }));
  if (core) { Object.assign(core, { matrixAutoUpdate: false, renderOrder: 4, frustumCulled: false }); mesh.add(core); }
  return Object.assign(mesh, { live, drop: () => { if (core) core.material.dispose(); g.dispose(); map.dispose(); mesh.material.dispose(); } });
};
