// Integrante 2 — Agua: cortina de la Rain Vortex, embudo de acrílico y partículas.
// La cascada mide 40 m: cae desde el óculo (30 m) hasta el sótano B2 (-10 m).
import * as THREE from 'three';
import { MEDIDAS, OCULO, std, rnd, lienzo, sinRayos } from '../comun.js';

const TAU = Math.PI * 2, G = 9.8;
const R_EST = MEDIDAS.estanque, FONDO = MEDIDAS.fondo, Y_IMPACTO = -1.2;

// Perfil de la cortina (radio, altura) desde el óculo hacia abajo: se estrecha y se abre al entrar al embudo.
const PERFIL = [[OCULO.radio - 0.4, OCULO.altura - 1], [5.2, 27], [4.7, 21], [4.4, 14], [4.5, 7], [4.9, 2.5], [5.6, 0], [6.6, -2]];
const radioCortina = y => {                       // interpolación lineal del perfil
  for (let i = 1; i < PERFIL.length; i++) {
    const [r0, y0] = PERFIL[i - 1], [r1, y1] = PERFIL[i];
    if (y >= y1) return r1 + ((r0 - r1) * (y - y1)) / (y0 - y1);
  }
  return PERFIL[PERFIL.length - 1][0];
};

// Textura de franjas verticales translúcidas (se repite y se desplaza con offset.y).
function franjas() {
  const t = lienzo(256, 512, (x, w, h) => {
    x.clearRect(0, 0, w, h);
    for (let i = 0; i < 170; i++) {
      const px = rnd(w), ancho = rnd(3, 0.8), alfa = rnd(0.85, 0.2);
      x.fillStyle = `rgba(255,255,255,${alfa})`;
      for (let y = rnd(-h, 0); y < h;) { const largo = rnd(200, 30); x.fillRect(px, y, ancho, largo); y += largo + rnd(60, 8); }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// Punto difuso para las partículas.
const puntoSuave = () => lienzo(64, 64, (x) => {
  const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#ffffff00');
  x.fillStyle = gr; x.fillRect(0, 0, 64, 64);
});

export function agua() {
  const g = new THREE.Group(), base = franjas();
  const DIA = new THREE.Color(0xe8f8ff), NOCHE = new THREE.Color(0x9edcff), SEL = new THREE.Color(0x3dffcf);

  // Cortina: tres capas concéntricas, cada una con su copia de la textura y su velocidad.
  const capas = [[1, 10, 1.4, 0.55, 0.8], [0.9, 7, 1.1, 0.72, 0.6], [0.78, 13, 1.8, 0.9, 0.5]].map(([k, rx, ry, vel, opacity]) => {
    const map = base.clone(); map.repeat.set(rx, ry); map.offset.x = rnd();
    const mat = new THREE.MeshBasicMaterial({ map, color: DIA.clone(), transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
    const geo = new THREE.LatheGeometry(PERFIL.map(([r, y]) => new THREE.Vector2(r * k, y)), 96);
    const m = new THREE.Mesh(geo, mat); m.renderOrder = 3; g.add(m);
    return { mat, vel };
  });

  // Embudo de acrílico que recibe el agua y la lleva hasta B2.
  const perfilEmbudo = [[R_EST, 0], [R_EST - 0.4, -1.2], [9, -3], [7, -5], [5.5, -7], [4.8, -9], [4.6, FONDO]];
  const acrilico = new THREE.MeshPhysicalMaterial({ color: 0xcdeff5, transparent: true, opacity: 0.28, roughness: 0.04, side: THREE.DoubleSide, depthWrite: false });
  g.add(sinRayos(new THREE.Mesh(new THREE.LatheGeometry(perfilEmbudo.map(([r, y]) => new THREE.Vector2(r, y)), 96), acrilico)));
  const mapaEmbudo = base.clone(); mapaEmbudo.repeat.set(16, 2);
  const aguaEmbudo = new THREE.MeshBasicMaterial({ map: mapaEmbudo, color: 0xa6e6f2, transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide });
  const mEmbudo = new THREE.Mesh(new THREE.LatheGeometry(perfilEmbudo.map(([r, y]) => new THREE.Vector2(r * 0.96, y + 0.05)), 96), aguaEmbudo);
  mEmbudo.renderOrder = 1; g.add(mEmbudo);
  const poza = new THREE.Mesh(new THREE.CircleGeometry(4.6, 48), std(0x1d6f80, { roughness: 0.1, metalness: 0.2 }));
  poza.rotation.x = -Math.PI / 2; poza.position.y = FONDO + 0.1; g.add(poza);

  // Baranda de vidrio, pasamanos y bordillo alrededor del embudo (Nivel 1).
  const vidrio = new THREE.MeshPhysicalMaterial({ color: 0xd5f0f5, transparent: true, opacity: 0.2, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false });
  const baranda = new THREE.Mesh(new THREE.CylinderGeometry(R_EST + 0.1, R_EST + 0.1, 1.1, 128, 1, true), vidrio);
  baranda.position.y = 0.55; g.add(sinRayos(baranda));
  const acero = std(0xdfe6e8, { metalness: 0.8, roughness: 0.22 });
  for (const [r, y, tubo] of [[R_EST + 0.1, 1.12, 0.06], [R_EST, 0.06, 0.18]]) {
    const t = new THREE.Mesh(new THREE.TorusGeometry(r, tubo, 8, 160), acero); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t);
  }
  const bordillo = new THREE.Mesh(new THREE.RingGeometry(R_EST, R_EST + 1.6, 128), std(0x9a958b, { roughness: 0.6 }));
  bordillo.rotation.x = -Math.PI / 2; bordillo.position.y = 0.02; bordillo.receiveShadow = true; g.add(bordillo);

  // Partículas: cada una guarda su estado y se recicla al terminar (no se crean objetos nuevos).
  const textura = puntoSuave();
  const nube = (n, size, opacity, color = 0xffffff) => {
    const pos = new Float32Array(n * 3), geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const p = new THREE.Points(geo, new THREE.PointsMaterial({ map: textura, size, opacity, color, transparent: true, depthWrite: false }));
    p.frustumCulled = false; g.add(sinRayos(p));
    return { pos, attr: geo.attributes.position, n, mat: p.material };
  };
  const gotas = nube(1600, 0.22, 0.85), salpicaduras = nube(1000, 0.32, 0.75), bruma = nube(140, 4.5, 0.07, 0xdff6ff);
  const estado = { gotas: [], salpicaduras: [], bruma: [] };

  const nuevaGota = (o, inicio) => { o.a = rnd(TAU); o.dr = rnd(0.7, -0.5); o.y = inicio ? rnd(OCULO.altura, Y_IMPACTO) : OCULO.altura - rnd(1.5); o.vy = inicio ? -Math.sqrt(2 * G * (OCULO.altura - o.y)) : -rnd(2); return o; };
  const nuevaSalpicadura = o => { o.a = rnd(TAU); o.r = rnd(6.5, 4.3); o.y = Y_IMPACTO; o.vy = rnd(7, 2); o.vr = rnd(2.5, 0.3); return o; };
  const nuevaBruma = (o, inicio) => { o.a = rnd(TAU); o.r = rnd(9, 4); o.y = inicio ? rnd(8, -1.5) : -1.5; o.vy = rnd(1.2, 0.4); o.w = rnd(0.25, -0.25); return o; };
  for (let i = 0; i < gotas.n; i++) estado.gotas.push(nuevaGota({}, true));
  for (let i = 0; i < salpicaduras.n; i++) { const o = nuevaSalpicadura({}); o.y += rnd(2); estado.salpicaduras.push(o); }
  for (let i = 0; i < bruma.n; i++) estado.bruma.push(nuevaBruma({}, true));

  const escribir = (pos, i, r, o) => { pos[i * 3] = r * Math.cos(o.a); pos[i * 3 + 1] = o.y; pos[i * 3 + 2] = r * Math.sin(o.a); };
  function moverParticulas(dt) {
    estado.gotas.forEach((o, i) => {
      o.vy -= G * dt; o.y += o.vy * dt;
      if (o.y < Y_IMPACTO) nuevaGota(o, false);
      const r = radioCortina(o.y) + o.dr;
      escribir(gotas.pos, i, r, o);
    });
    estado.salpicaduras.forEach((o, i) => {
      o.vy -= G * dt; o.y += o.vy * dt; o.r += o.vr * dt;
      if (o.y < Y_IMPACTO - 0.3) nuevaSalpicadura(o);
      escribir(salpicaduras.pos, i, o.r, o);
    });
    estado.bruma.forEach((o, i) => {
      o.y += o.vy * dt; o.a += o.w * dt;
      if (o.y > 8) nuevaBruma(o, false);
      escribir(bruma.pos, i, o.r, o);
    });
    gotas.attr.needsUpdate = salpicaduras.attr.needsUpdate = bruma.attr.needsUpdate = true;
  }
  moverParticulas(0);

  let seleccionada = false;
  const tinte = new THREE.Color(), arcoiris = new THREE.Color();
  g.userData.ficha = {
    nombre: 'Rain Vortex',
    texto: 'La cascada interior más alta del mundo. El agua de lluvia entra por el óculo y cae dentro de un embudo de acrílico hasta el sótano 2.',
    datos: [['Altura de caída', '40 m (óculo → B2)'], ['Estanque (OSM)', `Ø ${(2 * R_EST).toFixed(1)} m`], ['Caudal máximo', '≈ 38.000 L/min']],
  };
  g.userData.resaltar = on => { seleccionada = on; };

  // dt = 0 durante la pausa: el agua se congela pero el color sigue respondiendo a la luz.
  function actualizar(dt, noche, espectaculo, t) {
    for (const c of capas) { c.mat.map.offset.y -= c.vel * dt; c.mat.map.offset.x += 0.012 * dt; }
    mapaEmbudo.offset.y -= 0.35 * dt; mapaEmbudo.offset.x += 0.05 * dt;   // giro del vórtice en el embudo
    if (dt > 0) moverParticulas(dt);
    tinte.lerpColors(DIA, NOCHE, noche);
    if (espectaculo > 0) tinte.lerp(arcoiris.setHSL((t * 0.07) % 1, 0.85, 0.62), espectaculo * noche);
    if (seleccionada) tinte.lerp(SEL, 0.55);
    for (const c of capas) c.mat.color.copy(tinte);
    gotas.mat.color.copy(tinte); salpicaduras.mat.color.copy(tinte);
  }
  return { grupo: g, actualizar, tinte };
}
