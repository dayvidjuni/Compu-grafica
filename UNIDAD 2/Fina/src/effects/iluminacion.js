// Integrante 3 — Luces y ambiente: sol real de Singapur con sombras, luna, luz de cielo, luces nocturnas,
// cielo con atardecer y estrellas, y niebla.
import * as THREE from 'three';
import { punto, alturaValle, rnd, sinRayos } from '../comun.js';

const { lerp, smoothstep } = THREE.MathUtils;

// Cielo con degradado, resplandor alrededor del sol y disco solar. El include convierte a sRGB como los
// materiales de three.js; toneMapped: false conserva los colores elegidos.
function materialCielo() {
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false,
    uniforms: {
      arriba: { value: new THREE.Color(0x6fb0e6) }, horizonte: { value: new THREE.Color(0xe3f0f7) },
      solDir: { value: new THREE.Vector3(0, 1, 0) }, colorSol: { value: new THREE.Color(1, 0.95, 0.85) }, brillo: { value: 1 }, ocaso: { value: 0 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 arriba, horizonte, solDir, colorSol; uniform float brillo, ocaso; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = clamp(d.y, 0.0, 1.0), c = max(dot(d, solDir), 0.0);
        vec3 col = mix(horizonte, arriba, pow(h, 0.55));
        col = mix(col, colorSol, pow(c, 5.0) * ocaso * (1.0 - h) * 0.85);       // horizonte encendido del lado del sol
        col += colorSol * (pow(c, 1400.0) * 30.0 + pow(c, 60.0) * 0.35) * brillo;  // disco y halo del sol
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function iluminacion(scene, renderer) {
  // Mapa de entorno a partir de un cielo de mediodía (sin archivos): reflejos en vidrio, agua y acero.
  const escenaEnv = new THREE.Scene(), cieloEnv = materialCielo();
  cieloEnv.uniforms.solDir.value.set(0.4, 0.85, 0.35).normalize();
  escenaEnv.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), cieloEnv));
  const sueloEnv = new THREE.Mesh(new THREE.CircleGeometry(100, 32), new THREE.MeshBasicMaterial({ color: 0x9c9a86 }));
  sueloEnv.rotation.x = -Math.PI / 2; sueloEnv.position.y = -2; escenaEnv.add(sueloEnv);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(escenaEnv, 0.02).texture;

  const cieloDia = new THREE.Color(0xe2f1ff), cieloNoche = new THREE.Color(0x26355a), cieloOcaso = new THREE.Color(0xffc9a0);
  const sueloDia = new THREE.Color(0x8a876c), sueloNoche = new THREE.Color(0x0e1512);  // rebote del suelo (techos de las galerías)
  const hemi = new THREE.HemisphereLight(cieloDia.clone(), sueloDia.clone(), 1.5);

  // Una sola luz proyecta sombras: de día es el sol; de noche, la luna (en dirección opuesta al sol).
  const sol = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sol.target.position.set(0, 0, -8);
  sol.castShadow = true;
  sol.shadow.mapSize.set(4096, 4096);   // bajar a 2048 si los FPS caen
  Object.assign(sol.shadow.camera, { left: -130, right: 130, top: 115, bottom: -115, near: 40, far: 340 });
  sol.shadow.bias = -0.0003; sol.shadow.normalBias = 0.05;
  const luna = new THREE.Color(0x9db4ff), solAlto = new THREE.Color(0xfff1dc), solBajo = new THREE.Color(0xff9a4a);

  // Noche: cuatro luces cálidas en las terrazas, una en la galería y una fría junto al agua.
  // Pocas luces a propósito: cada PointLight se calcula en cada píxel aunque esté apagada.
  // Las dos del centro quedan a ±32° del norte: fuera del sector de la red elástica del Canopy (±22°),
  // que si no quedaba a 4 m de una luz y se quemaba de blanco.
  const calidas = [-0.95, -0.56, 0.56, 0.95].map(d => {
    const a = -Math.PI / 2 + d, s = 0.38, l = new THREE.PointLight(0xffa850, 0, 75, 1.5);
    l.position.copy(punto(s, a, alturaValle(s, a) + 5)); return l;
  });
  const galeria = new THREE.PointLight(0xffc27a, 0, 80, 1.5); galeria.position.copy(punto(0.5, Math.PI / 2, 11)); calidas.push(galeria);
  const azul = new THREE.PointLight(0x4aa6ff, 0, 60, 1.5); azul.position.set(0, 6, 0);
  const nocturnas = [azul, ...calidas];
  scene.add(hemi, sol, sol.target, ...nocturnas);
  // De día se apagan del todo (visible = false): el shader no las calcula y se gana rendimiento.
  const encender = on => nocturnas.forEach(l => { l.visible = on; });
  encender(false);

  // Cielo visible (15 km de radio, dentro del plano lejano de la cámara) y estrellas.
  const cielo = new THREE.Mesh(new THREE.SphereGeometry(15000, 48, 24), materialCielo());
  cielo.renderOrder = -20;                                                    // primero: el suelo no escribe profundidad
  const pe = [];
  for (let i = 0; i < 1500; i++) { const a = rnd(Math.PI * 2), e = Math.asin(rnd(1, 0.08)); pe.push(14000 * Math.cos(e) * Math.cos(a), 14000 * Math.sin(e), 14000 * Math.cos(e) * Math.sin(a)); }
  const estrellas = new THREE.BufferGeometry(); estrellas.setAttribute('position', new THREE.Float32BufferAttribute(pe, 3));
  const puntos = new THREE.Points(estrellas, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false }));
  scene.add(sinRayos(cielo), sinRayos(puntos));

  const C = {
    arribaDia: new THREE.Color(0x6fb0e6), horizonteDia: new THREE.Color(0xe3f0f7),
    arribaNoche: new THREE.Color(0x030814), horizonteNoche: new THREE.Color(0x15243f),
    arribaOcaso: new THREE.Color(0x3d5a8c), horizonteOcaso: new THREE.Color(0xf2a477),
  };
  scene.fog = new THREE.FogExp2(C.horizonteDia.clone(), 0.0016);
  const arcoiris = new THREE.Color(), u = cielo.material.uniforms, ultimaDir = new THREE.Vector3(), luz = new THREE.Vector3();

  // solar: { elevacion (°), dir (hacia el sol) }. espectaculo: 0..1. interior: 1 dentro de una tienda.
  // Devuelve n: 0 = día, 1 = noche.
  function actualizar({ elevacion: el, dir }, espectaculo = 0, t = 0, interior = 0) {
    const n = 1 - smoothstep(el, -6, 6);
    const ocaso = smoothstep(el, -7, 0) * (1 - smoothstep(el, 4, 18));
    encender(n > 0.002);

    // Sol o luna. Cuando la dirección cambia más de 0,25° se vuelve a calcular el mapa de sombras.
    if (el > -1) {
      luz.copy(dir); sol.intensity = 2.6 * smoothstep(el, -1, 14);
      sol.color.lerpColors(solBajo, solAlto, smoothstep(el, 2, 30));
    } else {
      luz.copy(dir).negate(); sol.intensity = 0.18 * smoothstep(-el, 2, 12); sol.color.copy(luna);
    }
    luz.y = Math.max(luz.y, 0.06); luz.normalize();
    if (luz.angleTo(ultimaDir) > 0.0044) { ultimaDir.copy(luz); renderer.shadowMap.needsUpdate = true; }
    sol.position.copy(luz).multiplyScalar(170).add(sol.target.position);

    hemi.intensity = lerp(1.5, 0.35, n);
    hemi.color.lerpColors(cieloDia, cieloNoche, n).lerp(cieloOcaso, ocaso * 0.45); hemi.groundColor.lerpColors(sueloDia, sueloNoche, n);
    for (const l of calidas) l.intensity = n * 320;
    azul.intensity = n * 380;
    azul.color.setHex(0x4aa6ff);
    if (espectaculo > 0) azul.color.lerp(arcoiris.setHSL((t * 0.07) % 1, 0.9, 0.55), espectaculo);
    scene.environmentIntensity = lerp(1, 0.08, n) * (1 - 0.35 * ocaso);
    if (interior > 0) { hemi.intensity = Math.max(hemi.intensity, 1.25 * interior); scene.environmentIntensity = Math.max(scene.environmentIntensity, 0.75 * interior); }

    u.arriba.value.lerpColors(C.arribaDia, C.arribaNoche, n).lerp(C.arribaOcaso, ocaso * 0.6);
    u.horizonte.value.lerpColors(C.horizonteDia, C.horizonteNoche, n).lerp(C.horizonteOcaso, ocaso * 0.85);
    u.solDir.value.copy(dir); u.colorSol.value.copy(sol.color); u.brillo.value = smoothstep(el, -2, 2); u.ocaso.value = ocaso;
    scene.fog.color.copy(u.horizonte.value);
    puntos.material.opacity = smoothstep(n, 0.6, 1);
    return n;
  }
  return { actualizar, encender, cielo, sol };
}
