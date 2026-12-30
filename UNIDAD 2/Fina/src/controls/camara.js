// Integrante 3 — Cámara: vistas predefinidas, transición suave, límites para no atravesar el edificio,
// viaje en el Skytrain (cámara en la punta del tren) y recorrido dentro de una tienda.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MEDIDAS, coordS, radioEn, alturaCubierta, suelo, enCorredor } from '../comun.js';

// Posición y objetivo de cada vista (metros). 1 y 2 son las de la propuesta.
export const VISTAS = {
  1: { pos: [0, 4, 28], obj: [0, 15, 0], tipo: 'interior' },             // paseo: la cascada completa
  2: { pos: [20, 26, 22], obj: [0, 0, 0], tipo: 'interior' },            // elevada: apunta al estanque
  3: { pos: [165, 135, 205], obj: [0, 6, -8], tipo: 'exterior' },        // general: el edificio entero a escala real
  4: { pos: [1150, 820, 1650], obj: [120, 0, 250], tipo: 'aeropuerto' }, // aeropuerto: pistas, terminales y aviones
  5: { pos: [0, 35, -24], obj: [0, 22, -62], tipo: 'interior' },        // Canopy Park: de espaldas a la cascada, sobre la red elástica
};
const LIMITES = {
  interior: { minDistance: 2, maxDistance: 90, minPolarAngle: 0, maxPolarAngle: 2.75 },
  exterior: { minDistance: 60, maxDistance: 900, minPolarAngle: 0, maxPolarAngle: 1.45 },
  aeropuerto: { minDistance: 150, maxDistance: 5000, minPolarAngle: 0, maxPolarAngle: 1.42 },
  tienda: { minDistance: 0.3, maxDistance: 6, minPolarAngle: 0.2, maxPolarAngle: 2.9 },
  libre: { minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI },
};

export function camara(canvas) {
  const cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.1, 30000);
  const c = new OrbitControls(cam, canvas);
  Object.assign(c, { enableDamping: true, dampingFactor: 0.08, screenSpacePanning: false, rotateSpeed: 0.6, panSpeed: 0.9 });

  let tipo = 'interior', modo = 'orbita', meta = null, tiempo = 0, tienda = null, tren = null;
  // Plano cercano: 10 cm adentro (objetos a un paso) y 1 m afuera (más precisión de profundidad a lo lejos).
  const cerca = t => { const v = t === 'interior' || t === 'tienda' ? 0.1 : 1; if (cam.near !== v) { cam.near = v; cam.updateProjectionMatrix(); } };
  function volar(pos, obj, nuevoTipo, inmediato = false) {
    tipo = nuevoTipo;
    meta = { pos: new THREE.Vector3(...pos), obj: new THREE.Vector3(...obj) };
    tiempo = 0;
    Object.assign(c, LIMITES.libre);                 // sin límites mientras se mueve (evita saltos)
    if (inmediato) terminar();
  }
  function terminar() {
    cam.position.copy(meta.pos); c.target.copy(meta.obj); meta = null;
    Object.assign(c, LIMITES[tipo]); cerca(tipo);
  }
  // Si el usuario arrastra durante la transición, se detiene donde está.
  c.addEventListener('start', () => { if (meta) { meta = null; Object.assign(c, LIMITES[tipo]); cerca(tipo); } });

  // Mantiene un punto dentro de la fracción sMax del radio de la fachada.
  const dentro = (p, sMax) => {
    const { s, a } = coordS(p.x, p.z);
    if (s > sMax) { const r = Math.hypot(p.x, p.z), k = radioEn(sMax, a) / r; p.x *= k; p.z *= k; }
    return Math.min(s, sMax);
  };
  const local = new THREE.Vector3(), inversa = new THREE.Matrix4();
  function limitar() {
    const p = cam.position, t = c.target;
    if (tipo === 'interior') {
      const s = dentro(p, 0.94);
      const piso = suelo(p.x, p.z) + 1.2, techo = alturaCubierta(s) - 1.2;
      p.y = THREE.MathUtils.clamp(p.y, piso, Math.max(piso, techo));
      // Viga del tren: la cámara no puede quedar dentro. En la plaza puede pasar por debajo;
      // entre las terrazas se mantiene por encima (allí abajo solo está el corte para el tren).
      const bajo = MEDIDAS.via.y - 2.6, alto = MEDIDAS.via.y + 4.5;
      if (enCorredor(p.x, p.z, 4.6) && p.y < alto) {
        const plaza = Math.abs(p.x) < 22;
        if (!plaza || p.y > bajo) p.y = plaza && p.y - bajo < alto - p.y ? bajo : alto;
      }
      dentro(t, 0.9); t.y = THREE.MathUtils.clamp(t.y, 0, 34);
    } else if (tipo === 'tienda') {
      // Dentro del local: la cámara y el objetivo no salen de la caja (en coordenadas del local).
      inversa.copy(tienda.grupo.matrixWorld).invert();
      for (const v of [p, t]) { local.copy(v).applyMatrix4(inversa).clamp(tienda.limites.min, tienda.limites.max); v.copy(local.applyMatrix4(tienda.grupo.matrixWorld)); }
    } else {
      const { s } = coordS(p.x, p.z);
      p.y = Math.max(p.y, s < 1 ? alturaCubierta(s) + 4 : 4);
      t.y = THREE.MathUtils.clamp(t.y, 0, 40);
    }
  }

  // --- Viaje en el Skytrain: cámara en la punta del vagón delantero; arrastrando se mira alrededor ---
  let mirada = { yaw: 0, pitch: -0.05 }, x0 = 0, y0 = 0, arrastrando = false, lado = 1;
  canvas.addEventListener('pointerdown', e => { if (modo === 'tren') { arrastrando = true; x0 = e.clientX; y0 = e.clientY; } });
  addEventListener('pointerup', () => { arrastrando = false; });
  addEventListener('pointermove', e => {
    if (!arrastrando || modo !== 'tren') return;
    mirada.yaw = THREE.MathUtils.clamp(mirada.yaw - (e.clientX - x0) * 0.005, -1.9, 1.9);
    mirada.pitch = THREE.MathUtils.clamp(mirada.pitch - (e.clientY - y0) * 0.004, -0.6, 0.5);
    x0 = e.clientX; y0 = e.clientY;
  });
  function subir(objetoTren) {
    tren = objetoTren; modo = 'tren'; meta = null; c.enabled = false;
    mirada = { yaw: 0, pitch: -0.05 }; lado = tren.userData.estado().dir; cerca('interior');
  }
  function bajar() { if (modo === 'tren') { modo = 'orbita'; c.enabled = true; } }
  const frente = new THREE.Vector3(), mira = new THREE.Vector3();
  function seguirTren(dt) {
    const { x, dir } = tren.userData.estado(), punta = 18.9;     // 1,5 vagones + 0,5 m por delante de la nariz
    lado += THREE.MathUtils.clamp(dir - lado, -dt / 1.5, dt / 1.5); // al invertir el sentido, la cámara pasa a la otra punta
    cam.position.set(x + lado * punta, tren.position.y + 2.3, tren.position.z);
    const yaw = mirada.yaw + (lado >= 0 ? 0 : Math.PI);
    frente.set(Math.cos(yaw) * Math.cos(mirada.pitch), Math.sin(mirada.pitch), -Math.sin(yaw) * Math.cos(mirada.pitch));
    cam.lookAt(mira.copy(cam.position).add(frente));
  }

  // --- Dentro de una tienda: posición inicial y límites que da el interior (en sus coordenadas) ---
  function entrarTienda(interior) {
    bajar(); tienda = interior;
    const m = interior.grupo.matrixWorld;
    volar(interior.camara.pos.clone().applyMatrix4(m).toArray(), interior.camara.obj.clone().applyMatrix4(m).toArray(), 'tienda');
  }
  function salirTienda(afuera) { tienda = null; volar(afuera.pos.toArray(), afuera.obj.toArray(), 'interior'); }
  const ir = (n, inmediato) => { bajar(); tienda = null; const v = VISTAS[n]; volar(v.pos, v.obj, v.tipo, inmediato); };

  ir(1, true);
  return {
    cam, controles: c, ir, volar, subir, bajar, entrarTienda, salirTienda,
    get modo() { return modo; }, get tipo() { return tipo; },
    tick(dt) {
      if (modo === 'tren') { seguirTren(dt); return; }
      if (meta) {
        tiempo += dt;
        const k = 1 - Math.exp(-3 * dt);              // interpolación exponencial (independiente de los FPS)
        cam.position.lerp(meta.pos, k); c.target.lerp(meta.obj, k);
        if (cam.position.distanceTo(meta.pos) < 0.05 || tiempo > 4) terminar();
      }
      c.update();
      if (!meta) limitar();
    },
    redimensionar() { cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); },
  };
}
