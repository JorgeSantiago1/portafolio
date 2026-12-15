// Cada forma es una nube de N puntos; la escena transforma una en otra.
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

// generador fijo: la página se ve igual en cada visita
let semilla = 7;
const azar = () => ((semilla = (semilla * 16807) % 2147483647) / 2147483647);
const nube = (n, f) => { const a = new Float32Array(n * 3); for (let i = 0; i < n; i++) a.set(f(i), i * 3); return a; };
const ruido = (r) => (azar() - 0.5) * r;

// 721 omatidios en rejilla hexagonal (radio 15) sobre un casquete
export function ojo(n) {
  const celdas = [];
  for (let q = -15; q <= 15; q++)
    for (let r = Math.max(-15, -q - 15); r <= Math.min(15, -q + 15); r++) celdas.push([(q + r / 2) * 0.062, r * 0.0537]);
  return nube(n, (i) => {
    const [x, y] = celdas[i % celdas.length];
    const a = azar() * Math.PI * 2, rad = 0.017 * Math.sqrt(azar());
    const px = x + Math.cos(a) * rad, py = y + Math.sin(a) * rad;
    return [px * 0.85, py * 0.85, 0.75 * Math.sqrt(Math.max(0, 1.35 - px * px - py * py)) - 0.55];
  });
}

export function adn(n) {
  return nube(n, (i) => {
    const hebra = i % 5;
    let t = azar() * 2 - 1;
    if (hebra === 4) t = Math.round(t * 22) / 22; // peldaños
    const a = t * Math.PI * 2.6, y = t * 1.15, R = 0.42;
    if (hebra === 4) { const u = azar() * 2 - 1; return [Math.cos(a) * R * u, y, Math.sin(a) * R * u]; }
    const d = hebra < 2 ? 0 : Math.PI;
    return [Math.cos(a + d) * R + ruido(0.07), y + ruido(0.07), Math.sin(a + d) * R + ruido(0.07)];
  });
}

export function tornillo(n) {
  return nube(n, (i) => {
    if (i % 4 === 0) { // plataforma
      const a = azar() * Math.PI * 2, r = 0.3 + 0.4 * Math.sqrt(azar());
      return [Math.cos(a) * r, 0.25 + ruido(0.05), Math.sin(a) * r];
    }
    const t = azar() * 2 - 1, a = t * Math.PI * 9, r = i % 4 === 1 ? 0.14 : 0.14 + azar() * 0.14;
    return [Math.cos(a) * r, t * 1.1, Math.sin(a) * r];
  });
}

// cúmulos esféricos
export function plata(n) {
  const centros = Array.from({ length: 38 }, () => [ruido(1.9), ruido(1.9), ruido(1.3), 0.05 + azar() * 0.12]);
  return nube(n, (i) => {
    const [x, y, z, r] = centros[i % centros.length];
    const u = azar() * 2 - 1, a = azar() * Math.PI * 2, s = Math.sqrt(1 - u * u);
    return [x + r * s * Math.cos(a), y + r * u, z + r * s * Math.sin(a)];
  });
}

export function pesa(n) {
  return nube(n, (i) => {
    const a = azar() * Math.PI * 2;
    if (i % 4 === 0) return [(azar() * 2 - 1) * 1.15, Math.sin(a) * 0.05, Math.cos(a) * 0.05];
    const lado = i % 2 ? 1 : -1, disco = i % 3;
    const x = lado * (0.62 + disco * 0.15 + ruido(0.09)), R = 0.6 - disco * 0.11;
    const r = R * (azar() < 0.55 ? 1 : Math.sqrt(azar()));
    return [x, Math.sin(a) * r, Math.cos(a) * r];
  });
}

// puntos sobre la carcasa real (STL en milímetros, Z arriba)
export function carcasa(n, base, tapa) {
  const caja = new THREE.Box3();
  const piezas = [base, tapa].map((g) => { g.rotateX(-Math.PI / 2); g.computeBoundingBox(); caja.union(g.boundingBox); return g; });
  const c = caja.getCenter(new THREE.Vector3()), t = caja.getSize(new THREE.Vector3());
  const escala = 1.4 / Math.max(t.x, t.y, t.z);
  piezas.forEach((g) => { g.translate(-c.x, -c.y, -c.z); g.scale(escala, escala, escala); });
  const muestreo = piezas.map((g) => new MeshSurfaceSampler(new THREE.Mesh(g)).setRandomGenerator(azar).build());
  const p = new THREE.Vector3(), esTapa = new Float32Array(n);
  const pos = nube(n, (i) => { esTapa[i] = i % 2; muestreo[i % 2].sample(p); return p.toArray(); });
  return { pos, esTapa, piezas, escala, c };
}
