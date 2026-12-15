// Componentes del TD1 para la vista explosiva, en milímetros del ensamble de Fusion
// (origen en la esquina de la placa; x hacia el conector de corriente, y hacia la antena, z hacia arriba).
// Son formas simplificadas ubicadas con las medidas de la planta del ensamble; la carcasa sí es la real.
export function componentes(THREE, escala, c) {
  const raiz = new THREE.Group();
  raiz.scale.setScalar(escala);
  raiz.rotation.x = -Math.PI / 2;
  raiz.position.set(-escala * c.x, -escala * c.y, -escala * c.z);

  const materiales = [];
  const mat = (color, extra = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.1, transparent: true, opacity: 0, ...extra });
    materiales.push(m);
    return m;
  };
  const pieza = (dz) => { const g = new THREE.Group(); g.userData.dz = dz; raiz.add(g); return g; };
  // caja con la esquina mínima en (x, y, z)
  const caja = (g, x, y, z, w, d, h, m) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, d, h), m);
    o.position.set(x + w / 2, y + d / 2, z + h / 2);
    g.add(o); return o;
  };
  // cilindro con eje en y o en z
  const cilindro = (g, x, y, z, r, largo, eje, m) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, largo, 40), m);
    if (eje === 'z') o.rotation.x = Math.PI / 2;
    o.position.set(x, y, z);
    g.add(o); return o;
  };

  const verde = mat('#2f7d3a'), azul = mat('#2457b8'), negro = mat('#202226'), acero = mat('#9a9ea4'), gris = mat('#6f7378'),
    teal = mat('#1fa58a'), plata = mat('#c9ccd1'), pantalla = mat('#0a0b0d', { emissive: '#1a2a44' }), cap = mat('#2740a8'), oro = mat('#d9b44a');

  // bomba: cilindro de Ø27 × 58 y su cabeza
  const bomba = pieza(12);
  cilindro(bomba, -20.2, 45, 4, 13.5, 58, 'y', acero);
  caja(bomba, -31, -8, -9.5, 22, 17.6, 18, gris);
  cilindro(bomba, -8, 2, 0, 2.1, 6, 'x', plata).rotation.z = Math.PI / 2;

  // placa de 100 × 80 con lo que lleva soldado
  const placa = pieza(34);
  caja(placa, 0, 0, 0, 100.3, 80, 1.6, verde);
  caja(placa, 13.2, 19.7, 1.6, 6.5, 19.7, 5, negro); // circuito integrado de 14 patas
  caja(placa, 86.7, 31, 1.6, 10.7, 8.7, 10, teal);   // borne de la válvula
  caja(placa, 86.7, 6.4, 1.6, 10.7, 8.6, 10, teal);  // borne de la bomba
  caja(placa, 84, 47.2, 1.6, 14.6, 9.3, 11, plata);  // jack de 5 V
  cilindro(placa, 78.2, 64.9, 7.6, 5, 12, 'z', cap); // capacitor de 220 µF
  caja(placa, 39, 36, 1.6, 9, 6, 9, negro);          // pulsadores
  caja(placa, 53, 34, 1.6, 7, 8, 5, mat('#b5262a'));

  // ADS1015 de 28 × 17 mm sobre su tira
  const ads = pieza(52);
  caja(ads, 31.7, 2.2, 6, 27.9, 16.8, 1.6, azul);
  caja(ads, 38, 6, 7.6, 4, 4, 1, negro);

  // sensor de presión MPX5050 con su boquilla
  const sensor = pieza(70);
  caja(sensor, -4, 66, 1.6, 30, 11, 12, negro);
  cilindro(sensor, 3, 71.5, 16.5, 1.7, 7, 'z', negro);
  for (let i = 0; i < 5; i++) caja(sensor, 6 + i * 2.54, 70, -1.5, 0.6, 0.6, 3.2, oro);

  // ESP32 sobre zócalos
  const esp = pieza(88);
  caja(esp, 36.5, 46.2, 10, 31, 39, 1.6, azul);
  caja(esp, 41.5, 56, 11.6, 18, 25.5, 3, plata);
  caja(esp, 47, 79, 11.6, 8, 6, 2.6, plata);
  caja(esp, 36.5, 47, 2, 2.6, 36, 8, negro);
  caja(esp, 64.9, 47, 2, 2.6, 36, 8, negro);

  // pantalla OLED de 0,96 pulgadas
  const oled = pieza(108);
  caja(oled, 35, 46, 20, 27.4, 27.4, 1.6, azul);
  caja(oled, 38, 49.5, 21.6, 21.4, 14.5, 1, pantalla);

  return { raiz, materiales, piezas: raiz.children };
}
