// Integrante 1 — Interiores de las tiendas. Se arman con primitivas (cajas, cilindros, esferas)
// según el rubro, con colores y disposición que cambian con cada local (semilla = número de local).
// Sistema local: X a lo ancho de la vidriera, Y hacia arriba, Z hacia la galería (el local ocupa z < 0).
import * as THREE from 'three';
import { azar, instancias, lienzo } from '../comun.js';

export const ALTO = 4.6;     // altura libre del local
const TAU = Math.PI * 2;

// Texturas de piso (se repiten cada 2 m).
function texturaPiso(tipo, R) {
  const t = lienzo(256, 256, (x, w) => {
    const base = { madera: '#8a6240', baldosa: '#d9d5cc', alfombra: '#5b5f66', terrazo: '#cfc8bb', marmol: '#2a2826' }[tipo];
    x.fillStyle = base; x.fillRect(0, 0, w, w);
    if (tipo === 'madera') for (let j = 0; j < 10; j++) { x.fillStyle = `hsl(28,${R(40, 25) | 0}%,${R(42, 28) | 0}%)`; x.fillRect(0, j * 25.6, w, 24.6); x.fillStyle = '#00000030'; x.fillRect(R(w), j * 25.6, 2, 25); }
    else if (tipo === 'baldosa') { x.strokeStyle = '#a8a397'; x.lineWidth = 3; x.strokeRect(0, 0, 128, 128); x.strokeRect(128, 0, 128, 128); x.strokeRect(0, 128, 128, 128); x.strokeRect(128, 128, 128, 128); }
    else for (let i = 0; i < 2500; i++) { x.fillStyle = tipo === 'marmol' ? `rgba(255,255,255,${R(0.08)})` : `hsla(${R(360) | 0},20%,${R(70, 30) | 0}%,.5)`; x.fillRect(R(w), R(w), R(3, 1), R(3, 1)); }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
// Cartel de texto en un lienzo (nombre de la tienda, menú, etc.).
function cartel(lineas, { fondo = '#1d2a26', tinta = '#fff7e8', w = 512, h = 128, fuente = 'Georgia, serif' } = {}) {
  return lienzo(w, h, (x) => {
    x.fillStyle = fondo; x.fillRect(0, 0, w, h); x.fillStyle = tinta; x.textAlign = 'center'; x.textBaseline = 'middle';
    lineas.forEach(([texto, tam, y]) => {
      let t = tam; x.font = `600 ${t}px ${fuente}`;
      while (x.measureText(texto).width > w - 30 && t > 10) { t -= 2; x.font = `600 ${t}px ${fuente}`; }
      x.fillText(texto, w / 2, y * h);
    });
  });
}

export function crearInterior(l, W, D) {
  const g = new THREE.Group(), R = azar(l.i * 97 + 3), animar = [], C = l.categoria;
  g.name = `Interior: ${l.nombre}`;
  const geo = {
    caja: new THREE.BoxGeometry(1, 1, 1), cil: new THREE.CylinderGeometry(1, 1, 1, 18), esf: new THREE.SphereGeometry(1, 16, 12),
    toro: new THREE.TorusGeometry(1, 0.15, 8, 28), cono: new THREE.ConeGeometry(1, 1, 16),
  };
  // Material con un poco de emisión propia: el local se ve iluminado aunque afuera sea de noche.
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, emissive: color, emissiveIntensity: 0.14, ...o });
  const luz = c => new THREE.MeshBasicMaterial({ color: c });
  const col = (h, s, l2) => new THREE.Color().setHSL(h, s, l2, THREE.SRGBColorSpace);
  const bloque = (m, x, y, z, w, h, d, ry = 0) => { const o = new THREE.Mesh(geo.caja, m); o.position.set(x, y + h / 2, z); o.scale.set(w, h, d); o.rotation.y = ry; g.add(o); return o; };
  const cilindro = (m, x, y, z, r, h) => { const o = new THREE.Mesh(geo.cil, m); o.position.set(x, y + h / 2, z); o.scale.set(r, h, r); g.add(o); return o; };
  const esfera = (m, x, y, z, r, sy = 1) => { const o = new THREE.Mesh(geo.esf, m); o.position.set(x, y, z); o.scale.set(r, r * sy, r); g.add(o); return o; };
  const muchos = (gm, m, lista) => { if (lista.length) g.add(instancias(gm, m, lista, false)); };
  const plano = (map, x, y, z, w, h, ry = 0) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map })); o.position.set(x, y, z); o.rotation.y = ry; g.add(o); return o; };
  const x0 = -W / 2, x1 = W / 2, zF = -D;          // paredes izquierda, derecha y del fondo
  const tono = R(), claro = C !== 'joyeria' && C !== 'restaurante';
  // Los muebles de las paredes laterales empiezan a 2 m de la vidriera: adelante quedan la entrada y la caja.
  const Z0 = -2, largoLat = D - 2.6, zLat = (Z0 + zF + 0.6) / 2;

  // --- Caja del local: piso, techo, paredes, vidrio visto desde adentro y paneles de luz ---
  const tipoPiso = { cafe: 'madera', restaurante: 'madera', ropa: 'terrazo', calzado: 'baldosa', joyeria: 'marmol', belleza: 'baldosa', electronica: 'baldosa', juguetes: 'alfombra', regalos: 'madera', libros: 'madera' }[l.categoria];
  const tPiso = texturaPiso(tipoPiso, R); tPiso.repeat.set(W / 2, D / 2);
  const piso = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0xffffff, { map: tPiso, roughness: 0.45, emissiveIntensity: 0.06 }));
  piso.rotation.x = -Math.PI / 2; piso.position.set(0, 0.03, -D / 2); g.add(piso);
  const techo = new THREE.Mesh(new THREE.PlaneGeometry(W, D), mat(0xf2f1ee)); techo.rotation.x = Math.PI / 2; techo.position.set(0, ALTO, -D / 2); g.add(techo);
  const colorPared = {
    cafe: col(0.08, 0.35, 0.8), restaurante: col(tono * 0.1, 0.3, 0.25), ropa: col(tono, 0.08, 0.92), calzado: col(0.6, 0.05, 0.85), joyeria: col(0.07, 0.15, 0.1),
    belleza: col(0.95, 0.45, 0.92), electronica: col(0, 0, 0.95), juguetes: col(tono, 0.8, 0.7), regalos: col(0.25, 0.25, 0.85), libros: col(0.08, 0.35, 0.3),
  }[l.categoria];
  const pared = mat(colorPared, { roughness: 0.9 });
  bloque(pared, 0, 0, zF - 0.05, W + 0.2, ALTO, 0.1);
  bloque(pared, x0 - 0.05, 0, -D / 2, 0.1, ALTO, D); bloque(pared, x1 + 0.05, 0, -D / 2, 0.1, ALTO, D);
  bloque(pared, 0, 3.7, -0.08, W, ALTO - 3.7, 0.1);                              // dintel sobre la vidriera
  const zocalo = mat(0x2e2a27); bloque(zocalo, 0, 0, zF + 0.02, W, 0.12, 0.04);
  const vidrio = new THREE.Mesh(new THREE.PlaneGeometry(W, 3.6), new THREE.MeshStandardMaterial({ color: 0xcfe7ee, transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.9, depthWrite: false }));
  vidrio.rotation.y = Math.PI; vidrio.position.set(0, 1.9, -0.03); vidrio.raycast = () => { }; g.add(vidrio);
  const panel = luz(C === 'joyeria' ? 0xfff0d0 : 0xfffaf0);
  for (let z = -1.2; z > zF + 0.6; z -= 2.2) for (const x of [-W / 4, W / 4]) bloque(panel, x, ALTO - 0.04, z, 1.2, 0.03, 0.3);
  // Nombre de la tienda en la pared del fondo.
  const fondoCartel = claro ? '#1f2a28' : '#e8dcc0', tintaCartel = claro ? '#fff7e8' : '#2a1f18';
  plano(cartel([[l.nombre, 54, 0.52]], { fondo: fondoCartel, tinta: tintaCartel }), 0, 3.4, zF + 0.01, Math.min(W - 1, 3.6), 0.8);
  // Caja registradora (se omite en los rubros que tienen barra).
  const mostrador = (lado = R() < 0.5 ? -1 : 1) => {
    const x = lado * (W / 2 - 0.5), z = -1.25;
    bloque(mat(claro ? 0xe9e6e1 : 0x2a2522, { roughness: 0.4 }), x, 0, z, 0.8, 1.0, 1.1);
    bloque(mat(0x1d1f22), x, 1.0, z - 0.2, 0.3, 0.25, 0.3); bloque(luz(0x6fd3ff), x - lado * 0.16, 1.1, z - 0.2, 0.02, 0.18, 0.26);
  };

  const madera = mat(col(0.07, R(0.5, 0.3), R(0.35, 0.18)), { roughness: 0.6 });
  const metalOscuro = mat(0x2b2f33, { metalness: 0.6, roughness: 0.4 });
  // Mueble de repisas: lateral (a lo largo de Z, en la pared x) o del fondo (a lo largo de X, en z = x).
  const estante = (x, z, ancho, alto, filas, lateral, fondoE = 0.4) => {
    const ys = [];
    for (let f = 0; f <= filas; f++) {
      const y = 0.25 + (f * (alto - 0.3)) / filas; ys.push(y);
      if (lateral) bloque(madera, x, y, z, fondoE, 0.04, ancho); else bloque(madera, z, y, x, ancho, 0.04, fondoE);
    }
    return ys;
  };

  // --- Mobiliario según el rubro ---
  if (C === 'cafe' || C === 'restaurante') {
    const zb = zF + 1.1, barra = C === 'cafe';
    if (barra) {
      bloque(madera, 0, 0, zb, W - 1.4, 1.02, 0.7); bloque(mat(0xf1efe9, { roughness: 0.25 }), 0, 1.02, zb, W - 1.3, 0.05, 0.8);
      const vit = bloque(new THREE.MeshStandardMaterial({ color: 0xdff2f7, transparent: true, opacity: 0.25, roughness: 0.05 }), -W / 5, 1.07, zb, 1.8, 0.5, 0.6);
      vit.renderOrder = 2;
      muchos(geo.esf, mat(0xffffff, { roughness: 0.8 }), Array.from({ length: 14 }, (_, i) => ({ p: [-W / 5 - 0.75 + (i % 7) * 0.25, 1.15 + Math.floor(i / 7) * 0.22, zb], s: [0.09, 0.05, 0.09], c: col(R(0.12, 0.02), R(0.7, 0.4), R(0.7, 0.4)) })));
      bloque(mat(0xb8bec2, { metalness: 0.85, roughness: 0.25 }), W / 4, 1.07, zb, 0.8, 0.5, 0.5);
      bloque(madera, 0, 1.6, zF + 0.2, W - 1, 0.04, 0.3); bloque(madera, 0, 2.0, zF + 0.2, W - 1, 0.04, 0.3);
      muchos(geo.cil, mat(0xf7f5f0, { roughness: 0.4 }), Array.from({ length: 16 }, (_, i) => ({ p: [-W / 2 + 0.8 + i * ((W - 1.6) / 15), 1.68 + (i % 2) * 0.4, zF + 0.2], s: [0.06, 0.1, 0.06] })));
      const menu = ['Kopi · S$ 2,80', 'Teh tarik · S$ 3,20', 'Kaya toast · S$ 4,50', 'Croissant · S$ 4,20', 'Latte · S$ 6,50', 'Pastel de pandan · S$ 5,90', 'Chocolate frío · S$ 7,00'];
      plano(cartel([['MENÚ', 40, 0.16], ...menu.slice(0, 5).map((t, k) => [t, 26, 0.34 + k * 0.14])], { fondo: '#1e2b24', tinta: '#efe9d8', h: 256, fuente: '"Segoe UI", sans-serif' }), W / 4 - 0.6, 2.55, zF + 0.01, 1.8, 0.8);
    } else {
      bloque(madera, x1 - 0.45, 0, -D / 2, 0.7, 1.05, D - 2);                  // barra lateral
      bloque(mat(0x1b1b1b, { roughness: 0.3 }), x1 - 0.45, 1.05, -D / 2, 0.8, 0.05, D - 1.9);
      const botellas = [];
      for (let f = 0; f < 3; f++) for (let k = 0; k < Math.floor(D * 2.5); k++) botellas.push({ p: [x1 - 0.12, 1.5 + f * 0.45, -0.8 - k * 0.38], s: [0.05, 0.3, 0.05], c: col(R(), R(0.7, 0.3), R(0.5, 0.2)) });
      muchos(geo.cil, mat(0xffffff, { roughness: 0.15, metalness: 0.2 }), botellas);
      bloque(mat(0x111111), 0, 0.9, zF + 0.05, 2.2, 1.0, 0.1); bloque(luz(0xffc277), 0, 0.95, zF + 0.1, 2.0, 0.9, 0.02);   // pasaplatos de la cocina
    }
    // Mesas: redondas (café) o rectangulares con cuatro sillas (restaurante).
    const silla = mat(col(R(), 0.25, R(0.5, 0.25))), cubierta = barra ? madera : mat(0xf3efe6, { roughness: 0.8 });
    const ancho = barra ? W : W - 1.2, cx0 = barra ? 0 : -0.6;
    for (let z = -1.4; z > zF + (barra ? 2.4 : 1.6); z -= barra ? 1.9 : 2.2) for (const sx of [-1, 1]) {
      const x = cx0 + sx * (ancho / 4);
      if (barra) { cilindro(cubierta, x, 0.72, z, 0.38, 0.04); cilindro(metalOscuro, x, 0, z, 0.04, 0.72); }
      else { bloque(cubierta, x, 0.72, z, 1.1, 0.04, 0.8); bloque(metalOscuro, x, 0, z, 0.08, 0.72, 0.08); muchos(geo.cil, mat(0xffffff, { roughness: 0.3 }), [{ p: [x - 0.25, 0.77, z], s: [0.13, 0.015, 0.13] }, { p: [x + 0.25, 0.77, z], s: [0.13, 0.015, 0.13] }]); }
      for (const dx of [-1, 1]) { bloque(silla, x + dx * 0.68, 0.43, z, 0.42, 0.05, 0.42); bloque(silla, x + dx * 0.88, 0.45, z, 0.05, 0.5, 0.42); bloque(metalOscuro, x + dx * 0.68, 0, z, 0.05, 0.43, 0.05); }
    }
    for (let k = 0; k < 3; k++) { const x = -W / 3 + k * (W / 3), z = barra ? zb + 0.1 : -1.4 - k * 1.2; cilindro(metalOscuro, x, ALTO - 0.9, z, 0.008, 0.9); esfera(luz(0xffd28a), x, ALTO - 0.95, z, 0.14); }
  } else if (C === 'ropa') {
    const paleta = Array.from({ length: 6 }, () => col(R(), R(0.6, 0.15), R(0.7, 0.25)));
    const prendas = [];
    for (const lado of [-1, 1]) {
      const x = lado * (W / 2 - 0.35);
      bloque(metalOscuro, x, 1.62, zLat, 0.04, 0.04, largoLat);
      for (let z = Z0 - 0.1; z > Z0 - largoLat + 0.1; z -= 0.13) { const largoP = R(0.95, 0.6); prendas.push({ p: [x, 1.6 - largoP / 2, z], s: [0.45, largoP, 0.04], c: paleta[R(6) | 0] }); }
    }
    muchos(geo.caja, mat(0xffffff, { roughness: 0.95 }), prendas);
    // Mesa central con prendas dobladas y dos maniquíes junto a la entrada.
    if (D > 5.5) {
      bloque(madera, 0, 0, -D / 2 - 0.5, 1.6, 0.8, 0.9);
      const pilas = [];
      for (let k = 0; k < 4; k++) for (let h = 0; h < 5; h++) pilas.push({ p: [-0.55 + k * 0.37, 0.84 + h * 0.06, -D / 2 - 0.5], s: [0.32, 0.055, 0.42], c: paleta[(k + h) % 6] });
      muchos(geo.caja, mat(0xffffff, { roughness: 0.95 }), pilas);
    }
    const piel = mat(0xe9e4dd, { roughness: 0.5 });
    for (const sx of [-0.9, 0.9]) {
      const z = -1.4; cilindro(metalOscuro, sx, 0, z, 0.18, 0.03); cilindro(piel, sx, 0.03, z, 0.025, 0.9);
      const torso = cilindro(mat(paleta[R(6) | 0], { roughness: 0.95 }), sx, 0.95, z, 0.2, 0.62); torso.scale.z = 0.13;
      esfera(piel, sx, 1.72, z, 0.11, 1.2);
    }
    bloque(mat(0xffffff, { metalness: 1, roughness: 0.04 }), x1 - 1.4, 0.2, zF + 0.04, 1.0, 2.2, 0.02);   // espejo
    for (const dx of [0, 1.1]) bloque(mat(col(tono, 0.3, 0.35), { roughness: 1 }), x0 + 0.6 + dx, 0.15, zF + 0.6, 1.0, 2.3, 0.04);   // probadores
    mostrador();
  } else if (C === 'calzado') {
    const zapatos = [];
    const repisas = (x, zc, largo, lateral) => {
      for (const y of estante(x, zc, largo, 2.2, 5, lateral, 0.35)) for (let k = 0; k < Math.floor(largo / 0.42); k++) {
        const u = -largo / 2 + 0.25 + k * 0.42;
        zapatos.push({ p: lateral ? [x, y + 0.08, zc + u] : [zc + u, y + 0.08, x], s: [lateral ? 0.11 : 0.28, 0.11, lateral ? 0.28 : 0.11], c: col(R(), R(0.8, 0.2), R(0.65, 0.2)) });
      }
    };
    repisas(x0 + 0.25, zLat, largoLat, true); repisas(x1 - 0.25, zLat, largoLat, true); repisas(zF + 0.25, 0, W - 1.2, false);
    muchos(geo.caja, mat(0xffffff, { roughness: 0.6 }), zapatos);
    for (let z = -1.6; z > zF + 1.6; z -= 2.2) bloque(mat(col(0.6, 0.2, 0.3), { roughness: 0.9 }), 0, 0, z, 1.6, 0.42, 0.5);   // bancos
    muchos(geo.esf, mat(0xffffff, { roughness: 0.6 }), Array.from({ length: 6 }, (_, k) => ({ p: [-0.4 + (k % 3) * 0.26, 0.15 + Math.floor(k / 3) * 0.22, zF + 0.9], s: [0.12, 0.12, 0.12], c: col(R(), 0.8, 0.5) })));
    mostrador();
  } else if (C === 'joyeria') {
    const oro = mat(0xe8c36a, { metalness: 1, roughness: 0.2, emissiveIntensity: 0.2 }), plata = mat(0xe8eef4, { metalness: 1, roughness: 0.15 });
    const vitrinaVidrio = new THREE.MeshStandardMaterial({ color: 0xe6f6ff, transparent: true, opacity: 0.18, roughness: 0.02, metalness: 0.3, depthWrite: false });
    const piezas = [], gemas = [];
    const vitrina = (x, z, w, d, ry) => {
      bloque(mat(0x16120f, { roughness: 0.4 }), x, 0, z, w, 0.9, d, ry);
      bloque(mat(col(tono, 0.5, 0.18), { roughness: 1 }), x, 0.9, z, w - 0.1, 0.02, d - 0.1, ry);
      const v = bloque(vitrinaVidrio, x, 0.92, z, w, 0.3, d, ry); v.renderOrder = 2;
      for (let k = 0; k < 6; k++) {
        const u = -w / 2 + 0.2 + (k * (w - 0.4)) / 5, px = ry ? x : x + u, pz = ry ? z + u : z;
        piezas.push({ p: [px, 0.98, pz], s: [0.05, 0.05, 0.05], r: [Math.PI / 2, 0, 0] });
        gemas.push({ p: [px + 0.06, 0.96, pz + 0.05], s: [0.025, 0.025, 0.025], c: col(R(), 0.9, 0.55) });
      }
    };
    vitrina(0, -D / 2, 2.4, 0.6, 0); if (D > 6) vitrina(0, -D / 2 - 2, 2.4, 0.6, 0);
    vitrina(x0 + 0.4, -D / 2, Math.min(3, D - 2), 0.6, Math.PI / 2);
    g.add(instancias(geo.toro, R() < 0.5 ? oro : plata, piezas, false), instancias(new THREE.IcosahedronGeometry(1, 0), mat(0xffffff, { metalness: 0.3, roughness: 0.05, emissiveIntensity: 0.4 }), gemas, false));
    for (let z = -1; z > zF + 0.5; z -= 1.2) for (const x of [-1, 0, 1]) cilindro(luz(0xfff2d8), x, ALTO - 0.02, z, 0.08, 0.02);
    bloque(luz(0x3a2c1e), 0, 1.0, zF + 0.03, W - 1, 2.2, 0.02);            // pared retroiluminada
    muchos(geo.cil, oro, Array.from({ length: 8 }, (_, k) => ({ p: [-W / 2 + 1 + k * ((W - 2) / 7), 1.6, zF + 0.08], s: [0.07, 0.02, 0.07], r: [Math.PI / 2, 0, 0] })));
    for (const dx of [-0.6, 0.6]) cilindro(mat(0x7a1f2b), dx, 0, -D / 2 + 0.8, 0.2, 0.65);
  } else if (C === 'belleza') {
    const frascos = [];
    for (const x of [x0 + 0.22, x1 - 0.22]) for (const y of estante(x, zLat, largoLat, 2.2, 5, true, 0.3)) for (let z = Z0 - 0.1; z > Z0 - largoLat + 0.1; z -= 0.17) {
      if (R() < 0.2) continue; const alto = R(0.2, 0.08); frascos.push({ p: [x, y + 0.02 + alto / 2, z], s: [0.035, alto, 0.035], c: col(R(), R(0.6, 0.2), R(0.85, 0.5)) });
    }
    bloque(mat(0xffffff, { roughness: 0.3 }), 0, 0, -D / 2, 1.8, 0.9, 0.8);       // isla de probadores
    for (let k = 0; k < 10; k++) frascos.push({ p: [-0.75 + k * 0.17, 0.98, -D / 2 + (k % 2) * 0.2 - 0.1], s: [0.04, 0.14, 0.04], c: col(R(), 0.5, 0.7) });
    muchos(geo.cil, mat(0xffffff, { roughness: 0.2, metalness: 0.1 }), frascos);
    // Espejo con bombillas y dos sillones.
    bloque(mat(0xffffff, { metalness: 1, roughness: 0.04 }), 0, 1.0, zF + 0.04, 1.6, 1.2, 0.02);
    const bombilla = luz(0xfff3c0);
    for (let k = 0; k <= 6; k++) esfera(bombilla, -0.8 + k * (1.6 / 6), 2.28, zF + 0.08, 0.05);
    for (let k = 0; k < 3; k++) for (const sx of [-0.88, 0.88]) esfera(bombilla, sx, 1.15 + k * 0.4, zF + 0.08, 0.05);
    for (const dx of [-1.2, 1.2]) { bloque(mat(col(0.95, 0.4, 0.75)), dx, 0.35, zF + 1.0, 0.6, 0.12, 0.6); bloque(mat(col(0.95, 0.4, 0.75)), dx, 0.45, zF + 1.27, 0.6, 0.7, 0.08); cilindro(metalOscuro, dx, 0, zF + 1.0, 0.05, 0.35); }
    mostrador();
  } else if (C === 'electronica') {
    // Pared de pantallas con una imagen que se desplaza.
    const imagen = lienzo(512, 256, (x, w, h) => {
      const gr = x.createLinearGradient(0, 0, w, h); gr.addColorStop(0, `hsl(${tono * 360},80%,45%)`); gr.addColorStop(0.5, `hsl(${(tono * 360 + 60) % 360},85%,55%)`); gr.addColorStop(1, `hsl(${(tono * 360 + 140) % 360},80%,35%)`);
      x.fillStyle = gr; x.fillRect(0, 0, w, h); x.fillStyle = '#ffffffcc'; x.font = '700 54px "Segoe UI", sans-serif'; x.textAlign = 'center'; x.fillText('4K · HDR', w / 2, h / 2 + 18);
    });
    imagen.wrapS = THREE.RepeatWrapping;
    const pantallas = new THREE.MeshBasicMaterial({ map: imagen });
    for (let k = 0; k < 3; k++) bloque(pantallas, -W / 3 + k * (W / 3), 1.3, zF + 0.06, W / 3 - 0.15, 1.1, 0.03);
    animar.push(dt => { imagen.offset.x += dt * 0.04; });
    const blanco = mat(0xf4f5f6, { roughness: 0.35 }), carcasa = mat(0x2a2d31, { metalness: 0.6, roughness: 0.3 });
    const brillo = new THREE.MeshBasicMaterial({ map: imagen });
    for (let z = -2.4; z > zF + 1.6; z -= 2.2) for (const sx of [-1, 1]) {
      const x = sx * (W / 4 - 0.15); bloque(blanco, x, 0, z, 1.3, 0.85, 0.8);
      for (let k = 0; k < 3; k++) {
        const px = x - 0.42 + k * 0.42; bloque(carcasa, px, 0.85, z + 0.1, 0.32, 0.015, 0.22);
        const tapa = bloque(carcasa, px, 0.86, z - 0.02, 0.32, 0.2, 0.012); tapa.rotation.x = -0.25;
        const ecran = bloque(brillo, px, 0.875, z - 0.012, 0.29, 0.17, 0.004); ecran.rotation.x = -0.25;
      }
    }
    const cajas = [];
    for (const x of [x0 + 0.22, x1 - 0.22]) for (const y of estante(x, zLat, largoLat, 2.0, 4, true, 0.3)) for (let z = Z0 - 0.2; z > Z0 - largoLat + 0.15; z -= 0.3) cajas.push({ p: [x, y + 0.12, z], s: [0.22, 0.2, 0.24], c: col(0.58, 0.05, R(0.95, 0.75)) });
    muchos(geo.caja, mat(0xffffff, { roughness: 0.5 }), cajas);
    mostrador();
  } else if (C === 'juguetes') {
    const cajas = [];
    for (const x of [x0 + 0.25, x1 - 0.25]) for (const y of estante(x, zLat, largoLat, 2.3, 4, true, 0.4)) for (let z = Z0 - 0.15; z > Z0 - largoLat + 0.15; z -= 0.32) {
      const h = R(0.4, 0.18); cajas.push({ p: [x, y + 0.02 + h / 2, z], s: [0.3, h, 0.26], c: col(R(), 0.85, 0.55) });
    }
    muchos(geo.caja, mat(0xffffff, { roughness: 0.5 }), cajas);
    // Oso gigante, globos y una mesa con un tren de juguete que da vueltas.
    const peluche = mat(0xa0703f, { roughness: 1 }), oz = zF + 1.0;
    esfera(peluche, x0 + 1.1, 0.55, oz, 0.55); esfera(peluche, x0 + 1.1, 1.35, oz, 0.38); esfera(peluche, x0 + 0.82, 1.66, oz, 0.13); esfera(peluche, x0 + 1.38, 1.66, oz, 0.13);
    for (let k = 0; k < 6; k++) { const x = -1 + R(2), z = -1 - R(D - 2), y = ALTO - 0.7 - R(0.5); esfera(mat(col(R(), 0.85, 0.55), { roughness: 0.2 }), x, y, z, 0.18, 1.15); cilindro(metalOscuro, x, 1.6, z, 0.004, y - 1.6); }
    if (D > 5.5) {
      const mz = Math.min(-2.6, -D / 2); bloque(mat(0x3f8a4a), 0, 0, mz, 2.0, 0.75, 1.4);
      const via = new THREE.Mesh(geo.toro, metalOscuro); via.rotation.x = Math.PI / 2; via.scale.set(0.55, 0.55, 0.3); via.position.set(0, 0.77, mz); g.add(via);
      const tren = new THREE.Group(); tren.position.set(0, 0.8, mz); g.add(tren);
      for (let k = 0; k < 4; k++) { const v = new THREE.Mesh(geo.caja, mat(col(k / 4, 0.85, 0.5), { roughness: 0.4 })); const a = k * 0.42; v.position.set(0.55 * Math.cos(a), 0.05, 0.55 * Math.sin(a)); v.rotation.y = -a; v.scale.set(0.08, 0.1, 0.18); tren.add(v); }
      animar.push(dt => { tren.rotation.y -= dt * 0.9; });
    }
    mostrador();
  } else if (C === 'regalos' || C === 'libros') {
    const libros = C === 'libros', objetos = [];
    for (const x of [x0 + 0.22, x1 - 0.22]) for (const y of estante(x, zLat, largoLat, libros ? 2.6 : 2.0, libros ? 6 : 4, true, 0.32)) {
      for (let z = Z0 - 0.1; z > Z0 - largoLat + 0.15;) {
        if (libros) { const ancho = R(0.07, 0.03), alto = R(0.32, 0.2); objetos.push({ p: [x, y + 0.02 + alto / 2, z], s: [0.22, alto, ancho], c: col(R(), R(0.55, 0.2), R(0.55, 0.2)) }); z -= ancho + 0.005; }
        else { const t = R(0.22, 0.1); objetos.push({ p: [x, y + 0.02 + t / 2, z], s: [t, t, t], c: col(R(), R(0.7, 0.3), R(0.7, 0.4)) }); z -= t + 0.12; }
      }
    }
    if (libros) for (const y of estante(0, zF + 0.2, W - 1.2, 2.6, 6, false, 0.32)) for (let x = -W / 2 + 0.8; x < W / 2 - 0.8;) { const ancho = R(0.07, 0.03), alto = R(0.32, 0.2); objetos.push({ p: [x, y + 0.02 + alto / 2, zF + 0.2], s: [ancho, alto, 0.22], c: col(R(), R(0.55, 0.2), R(0.55, 0.2)) }); x += ancho + 0.005; }
    muchos(geo.caja, mat(0xffffff, { roughness: 0.8 }), objetos);
    // Mesas centrales: pilas de libros o cajas de regalo con cinta.
    const mesas = [];
    for (let z = -2.5; z > zF + 1.4; z -= 2.3) { bloque(madera, 0, 0, z, 1.4, 0.75, 0.8); mesas.push(z); }
    const encima = [];
    for (const z of mesas) for (let k = 0; k < 6; k++) {
      const px = -0.5 + (k % 3) * 0.5, pz = z - 0.2 + Math.floor(k / 3) * 0.4;
      if (libros) for (let h = 0; h < 3; h++) encima.push({ p: [px, 0.78 + h * 0.05, pz], s: [0.24, 0.045, 0.32], c: col(R(), 0.4, 0.45) });
      else { const t = R(0.25, 0.14); encima.push({ p: [px, 0.75 + t / 2, pz], s: [t, t, t], c: col(R(), 0.7, 0.55) }); encima.push({ p: [px, 0.75 + t / 2, pz], s: [t + 0.01, t + 0.01, 0.03], c: new THREE.Color(0xffffff) }); }
    }
    muchos(geo.caja, mat(0xffffff, { roughness: 0.7 }), encima);
    if (libros) {
      const sillon = mat(col(0.02, 0.5, 0.3), { roughness: 1 });
      bloque(sillon, x1 - 1.1, 0, zF + 1.2, 0.9, 0.45, 0.8); bloque(sillon, x1 - 1.1, 0.45, zF + 0.85, 0.9, 0.6, 0.15);
      cilindro(metalOscuro, x1 - 1.8, 0, zF + 1.2, 0.02, 1.5); esfera(luz(0xffe4a8), x1 - 1.8, 1.55, zF + 1.2, 0.14);
      cilindro(metalOscuro, x0 + 0.9, 0, zF + 1.0, 0.03, 0.85); esfera(mat(0x4f86c6, { roughness: 0.4 }), x0 + 0.9, 1.1, zF + 1.0, 0.25);   // globo terráqueo
    } else {
      const giratorio = new THREE.Group(); giratorio.position.set(-0.9, 0, -1.2); g.add(giratorio);
      const eje = new THREE.Mesh(geo.cil, metalOscuro); eje.scale.set(0.02, 1.7, 0.02); eje.position.y = 0.85; giratorio.add(eje);
      for (let k = 0; k < 12; k++) { const p = new THREE.Mesh(geo.caja, mat(col(R(), 0.6, 0.6))); const a = (k % 4) * (TAU / 4); p.position.set(0.12 * Math.cos(a), 0.6 + Math.floor(k / 4) * 0.4, 0.12 * Math.sin(a)); p.rotation.y = -a; p.scale.set(0.01, 0.15, 0.2); giratorio.add(p); }
      animar.push(dt => { giratorio.rotation.y += dt * 0.4; });
      esfera(mat(0x3f7a3a, { roughness: 0.9 }), x0 + 0.8, 1.0, zF + 0.8, 0.45); cilindro(mat(0x8a5a3a), x0 + 0.8, 0, zF + 0.8, 0.25, 0.6);
    }
    mostrador();
  }

  return {
    grupo: g,
    tick: dt => animar.forEach(f => f(dt)),
    // Posición inicial de la cámara y su objetivo, y límites para no salir del local (coordenadas locales).
    camara: { pos: new THREE.Vector3(0, 1.65, -0.9), obj: new THREE.Vector3(0, 1.4, -Math.max(2, D * 0.6)) },
    limites: { min: new THREE.Vector3(x0 + 0.35, 0.5, zF + 0.35), max: new THREE.Vector3(x1 - 0.35, ALTO - 0.3, -0.35) },
  };
}
