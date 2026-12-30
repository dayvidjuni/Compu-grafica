// Integrante 3 — Brillo (bloom): la escena se dibuja en una textura de punto flotante, UnrealBloomPass
// difumina lo que pasa de cierto brillo (sol, lámparas, agua iluminada) y OutputPass aplica el tono y sRGB.
// El suavizado de bordes lo hace FXAA al final: el MSAA dentro de la textura (samples: 4) bajaba de
// ~44 a ~20 FPS en una Intel UHD, y FXAA cuesta casi nada (una pasada sobre la imagen final).
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FXAAPass } from 'three/addons/postprocessing/FXAAPass.js';

export function postproceso(renderer, scene, cam) {
  const destino = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const composer = new EffectComposer(renderer, destino);
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.45, 1);  // fuerza, radio, umbral
  composer.addPass(new RenderPass(scene, cam));
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  composer.addPass(new FXAAPass());       // FXAA trabaja sobre colores ya en sRGB: va después de OutputPass
  const ajustar = () => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight); };
  ajustar();
  return {
    ajustar,
    // n: 0 = día, 1 = noche. De día solo brillan el sol y los reflejos fuertes (umbral alto, en luz lineal);
    // de noche bajan el umbral y sube la fuerza para que brillen lámparas, ventanas y el agua de colores.
    render(n, brillo = true) {
      bloom.enabled = brillo;          // sin brillo se sigue usando el compositor (tono, sRGB y FXAA)
      bloom.strength = THREE.MathUtils.lerp(0.22, 0.7, n);
      bloom.threshold = THREE.MathUtils.lerp(1.6, 0.75, n);
      composer.render();
    },
  };
}
