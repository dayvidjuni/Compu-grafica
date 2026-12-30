// Integrante 2 — Piso pulido: la plaza del Nivel 1 refleja la cascada. Reflector (three/addons) dibuja la
// escena desde una cámara espejada bajo el piso; aquí esa cámara solo ve la capa 1 (agua, óculo, cubierta,
// columnas, tren y cielo) y a baja resolución, para que el costo sea bajo. El reflejo se mezcla con el piso
// con transparencia y un efecto Fresnel (se ve más al mirar el piso de forma rasante).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { MEDIDAS } from '../comun.js';

export const CAPA_REFLEJO = 1;
const R0 = MEDIDAS.estanque + 1.6, R1 = 44, ESCALA = 0.45;

const SOMBREADOR = {
  name: 'PisoPulido',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, intensidad: { value: 1 } },
  vertexShader: `uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vMundo;
    void main() {
      vUv = textureMatrix * vec4(position, 1.0); vMundo = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: `uniform sampler2D tDiffuse; uniform float intensidad; varying vec4 vUv; varying vec3 vMundo;
    void main() {
      vec2 uv = vUv.xy / vUv.w; float e = 0.0035;                      // 5 muestras: reflejo algo difuso (piedra pulida, no espejo)
      vec3 c = texture2D(tDiffuse, uv).rgb * 0.4 + (texture2D(tDiffuse, uv + vec2(e, 0.0)).rgb + texture2D(tDiffuse, uv - vec2(e, 0.0)).rgb
        + texture2D(tDiffuse, uv + vec2(0.0, e)).rgb + texture2D(tDiffuse, uv - vec2(0.0, e)).rgb) * 0.15;
      vec3 V = normalize(cameraPosition - vMundo);
      float fresnel = 0.14 + 0.6 * pow(1.0 - clamp(V.y, 0.0, 1.0), 4.0);
      float r = length(vMundo.xz), borde = smoothstep(${R1.toFixed(1)}, ${(R1 - 10).toFixed(1)}, r) * smoothstep(${R0.toFixed(1)}, ${(R0 + 1).toFixed(1)}, r);
      gl_FragColor = vec4(c, fresnel * borde * intensidad);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

export function reflejo(renderer, cam) {
  const tam = () => renderer.getDrawingBufferSize(new THREE.Vector2()).multiplyScalar(ESCALA).floor();
  const t = tam();
  const espejo = new Reflector(new THREE.RingGeometry(R0, R1, 128, 1), { textureWidth: t.x, textureHeight: t.y, clipBias: 0.003, multisample: 0, shader: SOMBREADOR });
  espejo.rotation.x = -Math.PI / 2; espejo.position.y = 0.015;
  Object.assign(espejo.material, { transparent: true, depthWrite: false });
  espejo.renderOrder = 1;
  espejo.getReflectionCamera(cam).layers.set(CAPA_REFLEJO);       // la cámara espejada solo ve la capa 1
  espejo.raycast = () => { };
  return {
    malla: espejo,
    ajustar() { const s = tam(); espejo.getRenderTarget().setSize(s.x, s.y); },
    // Solo se calcula cerca de la plaza: lejos o adentro de una tienda no se ve.
    actualizar(activo, n) { espejo.visible = activo; espejo.material.uniforms.intensidad.value = THREE.MathUtils.lerp(0.9, 1.3, n); },
  };
}
// Marca un objeto y sus hijos para que aparezcan en el reflejo (siguen visibles para la cámara normal).
export const reflejar = o => o.traverse(h => h.layers.enable(CAPA_REFLEJO));
