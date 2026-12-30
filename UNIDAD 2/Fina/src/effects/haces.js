// Integrante 2 — Haces de luz: columna de luz que entra por el óculo en la dirección del sol, con polvo
// flotando. Es un cilindro oblicuo (cortes horizontales iguales al óculo) con mezcla aditiva.
import * as THREE from 'three';
import { OCULO, rnd, sinRayos } from '../comun.js';

export function haces() {
  const g = new THREE.Group();
  const luz = new THREE.Vector3(0, -OCULO.altura, 0);           // del óculo al piso, siguiendo la luz
  const mat = new THREE.ShaderMaterial({
    uniforms: { luz: { value: luz }, intensidad: { value: 0 }, tiempo: { value: 0 }, color: { value: new THREE.Color(1, 0.93, 0.8) } },
    vertexShader: `uniform vec3 luz; varying float vT, vAng; varying vec3 vNormal, vVista;
      void main() {
        float t = 0.5 - position.y;                                       // 0 en el óculo, 1 en el piso
        float r = mix(${(OCULO.radio - 0.4).toFixed(1)}, ${(OCULO.radio + 1.2).toFixed(1)}, t);
        vec3 p = vec3(0.0, ${OCULO.altura.toFixed(1)}, 0.0) + luz * t + vec3(position.x * r, 0.0, position.z * r);
        vT = t; vAng = atan(position.z, position.x);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vNormal = normalize(normalMatrix * vec3(position.x, 0.0, position.z)); vVista = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float intensidad, tiempo; uniform vec3 color; varying float vT, vAng; varying vec3 vNormal, vVista;
      void main() {
        float borde = pow(abs(dot(vNormal, vVista)), 1.2);                 // tenue en los bordes del cilindro
        float rayas = 0.6 + 0.4 * sin(vAng * 9.0 + tiempo * 0.15) * sin(vAng * 23.0 - tiempo * 0.1);
        float a = intensidad * borde * rayas * smoothstep(0.0, 0.1, vT) * (1.0 - vT) * (1.0 - vT);
        gl_FragColor = vec4(color * a, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const cilindro = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 64, 1, true), mat);
  cilindro.frustumCulled = false; cilindro.renderOrder = 5; g.add(sinRayos(cilindro));

  // Polvo: 400 motas dentro del haz que suben y bajan despacio.
  const N = 400, motas = Array.from({ length: N }, () => ({ t: rnd(0.95, 0.05), a: rnd(Math.PI * 2), r: Math.sqrt(rnd()) * OCULO.radio, v: rnd(0.02, -0.02) }));
  const pos = new Float32Array(N * 3), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const matPolvo = new THREE.PointsMaterial({ size: 0.09, color: 0xfff1d6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const polvo = new THREE.Points(geo, matPolvo); polvo.frustumCulled = false; g.add(sinRayos(polvo));

  return {
    grupo: g,
    // sol: { elevacion, dir }. Solo hay haz con el sol alto (la luz tiene que entrar por el óculo).
    actualizar(dt, { elevacion, dir }, tiempo) {
      const k = THREE.MathUtils.smoothstep(elevacion, 14, 35);
      g.visible = k > 0.01;
      if (!g.visible) return;
      luz.copy(dir).multiplyScalar(-OCULO.altura / Math.max(dir.y, 0.2));
      mat.uniforms.intensidad.value = 0.55 * k; mat.uniforms.tiempo.value = tiempo; matPolvo.opacity = 0.7 * k;
      motas.forEach((m, i) => {
        m.t = (m.t + m.v * dt + 1) % 1; m.a += dt * 0.03;
        const rr = m.r * (1 + 0.2 * m.t);
        pos[i * 3] = luz.x * m.t + rr * Math.cos(m.a); pos[i * 3 + 1] = OCULO.altura + luz.y * m.t; pos[i * 3 + 2] = luz.z * m.t + rr * Math.sin(m.a);
      });
      geo.attributes.position.needsUpdate = true;
    },
  };
}
