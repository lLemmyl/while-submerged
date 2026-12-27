// Stufe „Tiefsee“: Aus den Schloten quillt ununterbrochen schwarzer Rauch, wie bei echten Schwarzen Rauchern in der Tiefsee.
// Er schießt dicht und eng aus der Öffnung, wird vom Wasser gebremst, rollt sich zu Ballen auf und treibt mit der Strömung davon.
import * as T from '../vendor/three.js';
import { random } from './models.js';
import { uniforms } from './shaders.js';

const PUFFS = 420, port = new T.Vector4();

/** vents: siehe Environment.chimneys() */
export function plume(vents) {
  const next = random(77), position = [], seed = [], strong = [];
  for (const v of vents) for (let i = 0; i < PUFFS; i++) { position.push(v.top.x, v.top.y - 0.12 * v.s, v.top.z); seed.push((i + next()) / PUFFS, next(), next(), v.s); strong.push(next()); }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(position, 3)).setAttribute('aSeed', new T.Float32BufferAttribute(seed, 4)).setAttribute('aWild', new T.Float32BufferAttribute(strong, 1));
  const size = { value: 800 };
  const mesh = new T.Points(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, uniforms: { ...T.UniformsUtils.clone(T.UniformsLib.fog), uTime: uniforms.uTime, uGust: uniforms.uGust, uDim: uniforms.uDim, tSand: uniforms.tSand, uSize: size },
    vertexShader: /* glsl */`
      attribute vec4 aSeed; attribute float aWild; uniform float uTime, uSize; uniform vec4 uGust; varying vec4 vLook; varying float vNear;
      #include <common>
      #include <fog_pars_vertex>
      void main() {
        float s = aSeed.w, life = 9.0, part = fract(uTime / life + aSeed.x), age = part * life, pulse = 0.85 + 0.15 * sin((uTime - age) * 2.3 + position.x);
        float rise = (2.9 * (1.0 - exp(-age * 0.95)) + 0.30 * age) * pulse, wide = 0.045 + 0.085 * rise + 0.020 * rise * rise, turn = aSeed.y * 6.283 + age * (aSeed.z > 0.5 ? 0.7 : -0.7);
        // Große Wirbel wandern mit nach oben: Der Rauch schlängelt sich, statt wie ein Kegel dazustehen
        float eddy = (uTime - age * 0.55) * 1.1 + position.x * 2.0; vec3 p = position + vec3(cos(turn) * wide * sqrt(aSeed.z), rise, sin(turn) * wide * sqrt(aSeed.z)) * s;
        p += vec3(sin(rise * 5.3 + eddy * 2.1 + aSeed.y * 9.0), cos(rise * 4.1 + aSeed.z * 9.0), cos(rise * 6.1 + eddy * 1.7 + aSeed.y * 7.0)) * 0.055 * rise * s; p.x += (0.16 * sin(eddy - rise * 1.9) * smoothstep(0.2, 1.6, rise) + 0.095 * rise * rise) * s; p.z += 0.14 * cos(eddy * 0.8 - rise * 1.6) * smoothstep(0.2, 1.6, rise) * s;
        vec4 mvPosition = modelViewMatrix * vec4(p, 1.0); float width = (0.085 + 0.080 * rise + 0.006 * rise * rise) * (0.50 + 1.0 * aWild * aWild) * s, gust = 0.55 + 0.45 * sin((uTime - age) * 1.7 + position.z) * sin((uTime - age) * 0.73 + position.x);
        vLook = vec4(smoothstep(0.0, 0.02, part) * pow(1.0 - part, 2.3) * mix(1.0, gust, smoothstep(0.1, 0.6, rise)) * mix(1.0, 0.10, smoothstep(1.3, 3.6, rise)), exp(-rise * 3.2), aSeed.y, aWild); vNear = smoothstep(1.2, 4.5, -mvPosition.z);
        gl_PointSize = width * 2.0 * length(modelMatrix[0].xyz) * uSize / -mvPosition.z; gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: /* glsl */`
      varying vec4 vLook; varying float vNear; uniform sampler2D tSand; uniform float uTime, uDim;
      #include <common>
      #include <fog_pars_fragment>
      void main() {
        vec2 p = gl_PointCoord * 2.0 - 1.0; float d = length(p); if (d > 1.0) discard;
        float turn = vLook.z * 40.0 + uTime * 0.35 * (vLook.w > 0.5 ? 1.0 : -1.0); vec2 q = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * p;
        vec4 big = texture2D(tSand, q * 0.11 + vLook.z * 5.0), mid = texture2D(tSand, q * 0.33 - vLook.z * 3.0), fine = texture2D(tSand, q * 0.95 + vLook.w);
        float n = big.a * 0.48 + mid.a * 0.34 + fine.a * 0.18, ball = sqrt(max(0.0, 1.0 - d * d)), body = smoothstep(0.30, 0.80, ball * 0.90 + (n - 0.5) * 3.1) * smoothstep(1.0, 0.20, d);
        vec2 back = transpose(mat2(cos(turn), sin(turn), -sin(turn), cos(turn))) * (mid.xy - 0.5 + (fine.xy - 0.5) * 0.6);   // die Knollen drehen sich, das Licht bleibt oben
        vec3 bulge = normalize(vec3(p.x, -p.y, ball + 0.25) + vec3(back.x, -back.y, 0.0) * 1.25); float up = bulge.y * 0.5 + 0.5, fold = smoothstep(0.28, 0.64, n);
        vec3 c = mix(vec3(0.004, 0.005, 0.006), vec3(0.115, 0.118, 0.108), up * up * (0.25 + 0.75 * fold)) * (0.70 + 0.6 * vLook.w) * uDim;
        c += vec3(1.5, 0.22, 0.02) * vLook.y * (1.0 - 0.8 * up) * smoothstep(0.40, 0.70, n) * 0.55;
        gl_FragColor = vec4(c, body * vLook.x * vNear * 0.74);
        #include <fog_fragment>
      }` }));
  mesh.renderOrder = 4; mesh.frustumCulled = false;
  mesh.onBeforeRender = (renderer, scene, camera) => { size.value = renderer.getCurrentViewport(port).w * camera.projectionMatrix.elements[5] / 2; };
  return mesh;
}
