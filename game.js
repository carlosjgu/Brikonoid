'use strict';

/* =========================================================
   BRIKONOID — Paso 4: instalable como app
   Partida completa: vidas, tres niveles, marcador, pantallas, sonidos y récord.
   Todo se hace con código: no hay imágenes ni archivos de sonido.
   ========================================================= */

// ---------- AJUSTES (números fáciles de cambiar) ----------

const ANCHO = 360;      // ancho del campo de juego, en "unidades de juego"
const ALTO_MIN = 600;   // el alto se adapta a la pantalla, entre estos dos valores
const ALTO_MAX = 800;
const TECHO = 44;       // franja de arriba donde va el marcador

const VIDAS_INICIALES = 3;

// Nombre con el que el móvil guarda el récord en su memoria.
const CLAVE_RECORD = 'brikonoid.record';

// Nota que suena al romper un ladrillo, según su color (en hercios: más alto = más agudo).
const NOTAS_LADRILLO = [880, 784, 659, 587, 523, 440];

const PALA = {
  ancho: 72,
  alto: 14,
  margenInferior: 96,   // hueco bajo la pala para apoyar el dedo sin taparla
};

const BOLA = {
  radio: 7,
  anguloMaximo: 60,     // grados que se desvía la bola al dar en el borde de la pala
};

const LADRILLOS = {
  columnas: 8,
  alto: 18,
  hueco: 4,             // separación entre ladrillos
  margenLateral: 12,
  margenSuperior: 84,   // distancia desde arriba hasta la primera fila
};

// Los tres niveles.
// - velocidad: lo rápido que va la bola (unidades de juego por segundo).
// - puntos: lo que suma cada ladrillo roto.
// - dibujo: cada carácter es un ladrillo. Un número del 0 al 5 es su color
//   (el orden de COLORES.filas) y un punto es un hueco. Siempre 8 por fila.
const NIVELES = [
  {
    velocidad: 330,
    puntos: 10,
    dibujo: [
      '00000000',
      '11111111',
      '22222222',
      '33333333',
      '44444444',
      '55555555',
    ],
  },
  {
    velocidad: 365,
    puntos: 20,
    dibujo: [
      '...00...',
      '..0110..',
      '.012210.',
      '01233210',
      '01233210',
      '.012210.',
      '..0110..',
      '...00...',
    ],
  },
  {
    velocidad: 400,
    puntos: 30,
    dibujo: [
      '00..11..',
      '00..11..',
      '..22..33',
      '..22..33',
      '44..55..',
      '44..55..',
      '..00..11',
      '..00..11',
    ],
  },
];

const COLORES = {
  fondoArriba: '#111a36',
  fondoAbajo: '#080c1a',
  linea: '#2a3358',
  texto: '#e8ecff',
  textoSuave: '#8f9bd4',
  destacado: '#ffd166',
  velo: 'rgba(8, 12, 26, 0.78)',
  pala: '#f4efe1',
  palaSombra: '#c9c2ad',
  palaMarcas: '#2b3152',
  bola: '#fff3c4',
  filas: ['#ff5d73', '#ff9f43', '#ffd166', '#3ddc97', '#4cc9f0', '#9b7bff'],
};

const FUENTE = '-apple-system, "Segoe UI", Roboto, sans-serif';

// ---------- ESTADO DEL JUEGO ----------

const lienzo = document.getElementById('lienzo');
const marco = document.getElementById('marco');
const ctx = lienzo.getContext('2d');

let alto = 640;               // alto actual del campo, en unidades de juego
let escala = 1;               // cuántos píxeles de pantalla mide una unidad de juego

// En qué momento está el juego:
// 'inicio'        pantalla de inicio
// 'listo'         bola sobre la pala, esperando un toque para lanzarla
// 'jugando'       bola en movimiento
// 'pausa'         partida detenida porque se salió de la app
// 'nivelSuperado' aviso entre un nivel y el siguiente
// 'finPartida'    se acabaron las vidas
// 'victoria'      se completaron los tres niveles
let estado = 'inicio';

let nivel = 0;                // 0 = primer nivel
let puntos = 0;
let vidas = VIDAS_INICIALES;
let record = leerRecord();    // mejor puntuación, guardada en este móvil
let nuevoRecord = false;
let velocidadBola = NIVELES[0].velocidad;

let toqueBloqueadoHasta = 0;  // evita lanzar o reiniciar sin querer justo tras un cambio
let ladrillos = [];
let ladrillosVivos = 0;

const pala = { x: ANCHO / 2, y: 0 };                      // x es el centro de la pala
const bola = { x: 0, y: 0, vx: 0, vy: 0, pegada: true };  // pegada = descansa sobre la pala

// ---------- UTILIDADES ----------

function limitar(valor, minimo, maximo) {
  return Math.max(minimo, Math.min(maximo, valor));
}

function bloquearToque(milisegundos) {
  toqueBloqueadoHasta = performance.now() + milisegundos;
}

// ---------- INSTALACIÓN COMO APP ----------

// ¿Se ha abierto desde el icono de la pantalla de inicio (ya instalado)?
const instalada =
  window.navigator.standalone === true ||
  window.matchMedia('(display-mode: standalone)').matches;

const esIphone =
  /iPhone|iPad|iPod/.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);  // iPad moderno
const esAndroid = /Android/.test(navigator.userAgent);

// Líneas que explican cómo instalarlo. Vacío si ya está instalado o si es un ordenador.
let avisoInstalar = [];
if (!instalada && esIphone) {
  avisoInstalar = ['Para instalarlo como app:', 'pulsa Compartir y elige', '«Añadir a pantalla de inicio»'];
} else if (!instalada && esAndroid) {
  avisoInstalar = ['Para instalarlo como app:', 'abre el menú del navegador y elige', '«Añadir a pantalla de inicio»'];
}

// ---------- RÉCORD GUARDADO ----------
// Se guarda en la memoria del navegador de este móvil; no sale del aparato.

function leerRecord() {
  try {
    const guardado = Number(localStorage.getItem(CLAVE_RECORD));
    return Number.isFinite(guardado) && guardado > 0 ? Math.floor(guardado) : 0;
  } catch (error) {
    return 0;  // si el móvil no deja leer (p. ej. navegación privada), se empieza de cero
  }
}

function guardarRecord() {
  try {
    localStorage.setItem(CLAVE_RECORD, String(record));
  } catch (error) {
    // si el móvil no deja guardar, el récord vale solo mientras el juego esté abierto
  }
}

// ---------- SONIDO ----------
// Los sonidos los fabrica el propio juego (pitidos); no hay archivos de audio.

let audio = null;  // el "altavoz" del juego; se crea con el primer toque de pantalla

// Los móviles solo dejan sonar después de que el jugador toque la pantalla.
function activarSonido() {
  const Altavoz = window.AudioContext || window.webkitAudioContext;
  if (!Altavoz) return;  // navegador sin sonido: el juego sigue, en silencio
  try {
    if (!audio) audio = new Altavoz();
    if (audio.state !== 'running') audio.resume().catch(() => {});
  } catch (error) {
    audio = null;
  }
}

// Un pitido. frecuencia: lo agudo que es (hercios). duracion: en segundos.
// opciones: onda (timbre), volumen, espera (segundos antes de sonar) y hasta
// (frecuencia final, para pitidos que suben o bajan).
function pitido(frecuencia, duracion, opciones = {}) {
  if (!audio || audio.state !== 'running') return;
  const { onda = 'square', volumen = 0.06, espera = 0, hasta = frecuencia } = opciones;
  const inicio = audio.currentTime + espera;
  const oscilador = audio.createOscillator();
  const ganancia = audio.createGain();

  oscilador.type = onda;
  oscilador.frequency.setValueAtTime(frecuencia, inicio);
  if (hasta !== frecuencia) {
    oscilador.frequency.exponentialRampToValueAtTime(hasta, inicio + duracion);
  }
  // El volumen sube de golpe y se apaga suavemente, para que no haga "clic"
  ganancia.gain.setValueAtTime(0.0001, inicio);
  ganancia.gain.linearRampToValueAtTime(volumen, inicio + 0.005);
  ganancia.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

  oscilador.connect(ganancia);
  ganancia.connect(audio.destination);
  oscilador.start(inicio);
  oscilador.stop(inicio + duracion + 0.02);
}

// Varias notas seguidas.
function melodia(notas, duracionNota, opciones = {}) {
  const esperaInicial = opciones.espera || 0;
  notas.forEach((nota, i) => {
    pitido(nota, duracionNota * 1.4, { ...opciones, espera: esperaInicial + i * duracionNota });
  });
}

// Los sonidos del juego, cada uno con su nombre.
const sonar = {
  pared: () => pitido(196, 0.05, { onda: 'triangle', volumen: 0.1 }),
  pala: () => pitido(294, 0.07, { onda: 'triangle', volumen: 0.12 }),
  ladrillo: (tono) => pitido(NOTAS_LADRILLO[tono % NOTAS_LADRILLO.length], 0.08),
  vidaPerdida: () => pitido(330, 0.4, { onda: 'sawtooth', volumen: 0.07, hasta: 90 }),
  nivelSuperado: () => melodia([523, 659, 784, 1047], 0.1),
  victoria: () => melodia([523, 659, 784, 1047, 784, 1047, 1319], 0.12),
  finPartida: () =>
    melodia([392, 330, 262, 196], 0.2, { onda: 'triangle', volumen: 0.1, espera: 0.45 }),
};

// ---------- TAMAÑO DE PANTALLA ----------

// Ajusta el campo al hueco disponible: mismo ancho siempre, alto según el móvil.
function ajustarTamano() {
  const anchoPantalla = marco.clientWidth;
  const altoPantalla = marco.clientHeight;
  if (!anchoPantalla || !altoPantalla) return;

  alto = limitar(Math.round((ANCHO * altoPantalla) / anchoPantalla), ALTO_MIN, ALTO_MAX);
  escala = Math.min(anchoPantalla / ANCHO, altoPantalla / alto);

  const nitidez = window.devicePixelRatio || 1;  // pantallas de alta resolución
  lienzo.style.width = ANCHO * escala + 'px';
  lienzo.style.height = alto * escala + 'px';
  lienzo.width = Math.round(ANCHO * escala * nitidez);
  lienzo.height = Math.round(alto * escala * nitidez);

  pala.y = alto - PALA.margenInferior;
  if (bola.pegada) colocarBolaEnPala();
}

// ---------- PARTIDA Y NIVELES ----------

function crearLadrillos(dibujo) {
  const L = LADRILLOS;
  const anchoLadrillo =
    (ANCHO - 2 * L.margenLateral - (L.columnas - 1) * L.hueco) / L.columnas;

  ladrillos = [];
  for (let fila = 0; fila < dibujo.length; fila++) {
    for (let columna = 0; columna < L.columnas; columna++) {
      const casilla = dibujo[fila][columna];
      if (casilla === undefined || casilla === '.') continue;  // hueco
      ladrillos.push({
        x: L.margenLateral + columna * (anchoLadrillo + L.hueco),
        y: L.margenSuperior + fila * (L.alto + L.hueco),
        ancho: anchoLadrillo,
        alto: L.alto,
        color: COLORES.filas[Number(casilla) % COLORES.filas.length],
        tono: Number(casilla),  // decide la nota que suena al romperlo
        vivo: true,
      });
    }
  }
  ladrillosVivos = ladrillos.length;
}

// Deja la bola sobre la pala, esperando un toque para lanzarla.
function prepararSaque() {
  estado = 'listo';
  bola.pegada = true;
  colocarBolaEnPala();
  bloquearToque(500);
}

function cargarNivel(numero) {
  nivel = numero;
  velocidadBola = NIVELES[nivel].velocidad;
  crearLadrillos(NIVELES[nivel].dibujo);
  prepararSaque();
}

function nuevaPartida() {
  puntos = 0;
  vidas = VIDAS_INICIALES;
  nuevoRecord = false;
  cargarNivel(0);
}

function terminarPartida(estadoFinal) {
  estado = estadoFinal;  // 'finPartida' o 'victoria'
  if (puntos > record) {
    record = puntos;
    nuevoRecord = true;
    guardarRecord();
  }
  bloquearToque(1000);
}

function perderBola() {
  vidas--;
  bola.pegada = true;
  colocarBolaEnPala();
  sonar.vidaPerdida();
  if (vidas > 0) {
    prepararSaque();
  } else {
    sonar.finPartida();
    terminarPartida('finPartida');
  }
}

function superarNivel() {
  bola.pegada = true;
  colocarBolaEnPala();
  if (nivel < NIVELES.length - 1) {
    estado = 'nivelSuperado';
    sonar.nivelSuperado();
    bloquearToque(800);
  } else {
    sonar.victoria();
    terminarPartida('victoria');
  }
}

function pausar() {
  if (estado === 'jugando') estado = 'pausa';
}

// ---------- BOLA ----------

function colocarBolaEnPala() {
  bola.x = pala.x;
  bola.y = pala.y - BOLA.radio;
  bola.vx = 0;
  bola.vy = 0;
}

function lanzarBola() {
  // Sale hacia arriba, un poco inclinada a izquierda o derecha al azar.
  const grados = 12 + Math.random() * 18;
  const angulo = ((Math.random() < 0.5 ? -1 : 1) * grados * Math.PI) / 180;
  bola.vx = velocidadBola * Math.sin(angulo);
  bola.vy = -velocidadBola * Math.cos(angulo);
  bola.pegada = false;
  estado = 'jugando';
  sonar.pala();
}

// Distancia (al cuadrado) del centro de la bola al punto más cercano de un rectángulo.
function distanciaBolaARectangulo(x, y, ancho, altoRect) {
  const dx = bola.x - limitar(bola.x, x, x + ancho);
  const dy = bola.y - limitar(bola.y, y, y + altoRect);
  return dx * dx + dy * dy;
}

function rebotarEnPala() {
  // Según dónde golpee: en el centro sale recta; hacia los bordes sale inclinada.
  const desvio = limitar((bola.x - pala.x) / (PALA.ancho / 2), -1, 1);
  const angulo = (desvio * BOLA.anguloMaximo * Math.PI) / 180;
  bola.vx = velocidadBola * Math.sin(angulo);
  bola.vy = -velocidadBola * Math.cos(angulo);
  bola.y = pala.y - BOLA.radio;
  sonar.pala();
}

function rebotarEnLadrillo(ladrillo) {
  const haciaX = bola.x - (ladrillo.x + ladrillo.ancho / 2);
  const haciaY = bola.y - (ladrillo.y + ladrillo.alto / 2);
  const solapeX = ladrillo.ancho / 2 + BOLA.radio - Math.abs(haciaX);
  const solapeY = ladrillo.alto / 2 + BOLA.radio - Math.abs(haciaY);

  if (solapeX < solapeY) {
    // Golpe por un lateral: la bola sale hacia el lado contrario.
    const sentido = haciaX < 0 ? -1 : 1;
    bola.vx = Math.abs(bola.vx) * sentido;
    bola.x += solapeX * sentido;
  } else {
    // Golpe por arriba o por abajo.
    const sentido = haciaY < 0 ? -1 : 1;
    bola.vy = Math.abs(bola.vy) * sentido;
    bola.y += solapeY * sentido;
  }
}

// Mueve la bola un trocito y resuelve choques. Devuelve false si la bola deja de estar en juego.
function moverBola(tiempo) {
  const radio = BOLA.radio;
  bola.x += bola.vx * tiempo;
  bola.y += bola.vy * tiempo;

  // Ladrillos: como mucho uno por trocito, el que esté más cerca de la bola
  let golpeado = null;
  let menorDistancia = radio * radio;
  for (const ladrillo of ladrillos) {
    if (!ladrillo.vivo) continue;
    const d = distanciaBolaARectangulo(ladrillo.x, ladrillo.y, ladrillo.ancho, ladrillo.alto);
    if (d <= menorDistancia) {
      menorDistancia = d;
      golpeado = ladrillo;
    }
  }
  if (golpeado) {
    rebotarEnLadrillo(golpeado);
    golpeado.vivo = false;
    ladrillosVivos--;
    puntos += NIVELES[nivel].puntos;
    sonar.ladrillo(golpeado.tono);
    if (ladrillosVivos === 0) {
      superarNivel();
      return false;
    }
  }

  // Paredes y techo (después de los ladrillos, para que la bola nunca quede fuera del campo)
  if (bola.x < radio) {
    bola.x = radio;
    bola.vx = Math.abs(bola.vx);
    sonar.pared();
  } else if (bola.x > ANCHO - radio) {
    bola.x = ANCHO - radio;
    bola.vx = -Math.abs(bola.vx);
    sonar.pared();
  }
  if (bola.y < TECHO + radio) {
    bola.y = TECHO + radio;
    bola.vy = Math.abs(bola.vy);
    sonar.pared();
  }

  // Pala (solo cuenta si la bola va hacia abajo)
  if (
    bola.vy > 0 &&
    bola.y < pala.y + PALA.alto &&
    distanciaBolaARectangulo(pala.x - PALA.ancho / 2, pala.y, PALA.ancho, PALA.alto) <=
      radio * radio
  ) {
    rebotarEnPala();
  }

  // Se cae por abajo
  if (bola.y - radio > alto) {
    perderBola();
    return false;
  }
  return true;
}

function actualizar(tiempo) {
  if (bola.pegada) {
    colocarBolaEnPala();  // la bola acompaña a la pala
    return;
  }
  if (estado !== 'jugando') return;  // en pausa, la bola se queda quieta

  // La bola avanza en trocitos de 3 unidades como mucho, para no "atravesar" ladrillos.
  const pasos = Math.max(1, Math.ceil((velocidadBola * tiempo) / 3));
  for (let i = 0; i < pasos; i++) {
    if (!moverBola(tiempo / pasos)) break;
  }
}

// ---------- DIBUJO: piezas básicas ----------

function rectanguloRedondeado(x, y, ancho, altoRect, radio) {
  ctx.beginPath();
  ctx.moveTo(x + radio, y);
  ctx.arcTo(x + ancho, y, x + ancho, y + altoRect, radio);
  ctx.arcTo(x + ancho, y + altoRect, x, y + altoRect, radio);
  ctx.arcTo(x, y + altoRect, x, y, radio);
  ctx.arcTo(x, y, x + ancho, y, radio);
  ctx.closePath();
}

function texto(cadena, x, y, tamano, color, peso = 'bold', alineacion = 'center') {
  ctx.font = `${peso} ${tamano}px ${FUENTE}`;
  ctx.textAlign = alineacion;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(cadena, x, y);
}

// Texto que "late" suavemente para invitar a tocar la pantalla.
function textoQueLate(cadena, y) {
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(performance.now() / 350);
  texto(cadena, ANCHO / 2, y, 16, COLORES.texto, '600');
  ctx.globalAlpha = 1;
}

function dibujarFondo() {
  const degradado = ctx.createLinearGradient(0, 0, 0, alto);
  degradado.addColorStop(0, COLORES.fondoArriba);
  degradado.addColorStop(1, COLORES.fondoAbajo);
  ctx.fillStyle = degradado;
  ctx.fillRect(0, 0, ANCHO, alto);
}

function dibujarBloque(x, y, ancho, altoBloque, color, radio) {
  ctx.fillStyle = color;
  rectanguloRedondeado(x, y, ancho, altoBloque, radio);
  ctx.fill();
  // Brillo arriba y sombra abajo para dar un poco de volumen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.fillRect(x + 3, y + 2, ancho - 6, 3);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.18)';
  ctx.fillRect(x + 3, y + altoBloque - 4, ancho - 6, 2);
}

function dibujarLadrillos() {
  for (const ladrillo of ladrillos) {
    if (!ladrillo.vivo) continue;
    dibujarBloque(ladrillo.x, ladrillo.y, ladrillo.ancho, ladrillo.alto, ladrillo.color, 3);
  }
}

function dibujarPala() {
  const x = pala.x - PALA.ancho / 2;
  ctx.fillStyle = COLORES.palaSombra;
  rectanguloRedondeado(x, pala.y, PALA.ancho, PALA.alto, 4);
  ctx.fill();
  ctx.fillStyle = COLORES.pala;
  rectanguloRedondeado(x, pala.y, PALA.ancho, PALA.alto - 3, 4);
  ctx.fill();
  // Tres marcas en el centro, como el agarre de una herramienta
  ctx.fillStyle = COLORES.palaMarcas;
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(pala.x + i * 6 - 1, pala.y + 3, 2, PALA.alto - 9);
  }
}

function dibujarBolita(x, y, radio, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radio, 0, Math.PI * 2);
  ctx.fill();
}

function dibujarBola() {
  dibujarBolita(bola.x, bola.y, BOLA.radio, COLORES.bola);
  dibujarBolita(bola.x - 2, bola.y - 2, 2, 'rgba(255, 255, 255, 0.7)');
}

// El nombre del juego escrito sobre nueve ladrillos de colores.
function dibujarLogo(centroY) {
  const letras = 'BRIKONOID';
  const anchoFicha = 34;
  const altoFicha = 42;
  const hueco = 4;
  const total = letras.length * anchoFicha + (letras.length - 1) * hueco;
  let x = (ANCHO - total) / 2;
  for (let i = 0; i < letras.length; i++) {
    const color = COLORES.filas[i % COLORES.filas.length];
    dibujarBloque(x, centroY - altoFicha / 2, anchoFicha, altoFicha, color, 5);
    texto(letras[i], x + anchoFicha / 2, centroY + 1, 24, COLORES.fondoAbajo);
    x += anchoFicha + hueco;
  }
}

// ---------- DIBUJO: marcador y pantallas ----------

function dibujarMarcador() {
  // Puntos (izquierda)
  texto('PUNTOS', 12, 13, 9, COLORES.textoSuave, 'bold', 'left');
  texto(String(puntos), 12, 30, 17, COLORES.texto, 'bold', 'left');

  // Nivel (centro)
  texto('NIVEL', ANCHO / 2, 13, 9, COLORES.textoSuave);
  texto(`${nivel + 1} / ${NIVELES.length}`, ANCHO / 2, 30, 17, COLORES.texto);

  // Vidas (derecha): una bolita por vida; las perdidas se ven apagadas
  texto('VIDAS', ANCHO - 12, 13, 9, COLORES.textoSuave, 'bold', 'right');
  for (let i = 0; i < VIDAS_INICIALES; i++) {
    const encendida = i < vidas;
    dibujarBolita(ANCHO - 17 - i * 15, 30, 5, encendida ? COLORES.bola : COLORES.linea);
  }

  // Línea del techo
  ctx.fillStyle = COLORES.linea;
  ctx.fillRect(0, TECHO - 2, ANCHO, 2);
}

// Oscurece el campo para que el texto de encima se lea bien.
function dibujarVelo() {
  ctx.fillStyle = COLORES.velo;
  ctx.fillRect(0, TECHO, ANCHO, alto - TECHO);
}

function dibujarPantallaInicio() {
  const logoY = alto * 0.3;
  dibujarLogo(logoY);
  texto(`Récord: ${record}`, ANCHO / 2, logoY + 62, 17, COLORES.textoSuave, '600');
  textoQueLate('Toca para jugar', alto * 0.58);

  // Indicación de cómo instalarlo (solo si se ha abierto en el navegador de un móvil)
  avisoInstalar.forEach((linea, i) => {
    const ultima = i === avisoInstalar.length - 1;
    texto(linea, ANCHO / 2, alto * 0.7 + i * 19, 13, ultima ? COLORES.texto : COLORES.textoSuave, '600');
  });
}

function dibujarAvisoDeSaque() {
  const centroY = (270 + pala.y) / 2;
  texto(`Nivel ${nivel + 1}`, ANCHO / 2, centroY - 16, 24, COLORES.texto);
  textoQueLate('Toca para lanzar', centroY + 16);
}

function dibujarAviso(titulo, invitacion) {
  const centroY = (TECHO + pala.y) / 2;
  dibujarVelo();
  texto(titulo, ANCHO / 2, centroY - 18, 26, COLORES.texto);
  textoQueLate(invitacion, centroY + 20);
}

function dibujarFinal(titulo) {
  const centroY = (TECHO + pala.y) / 2;
  dibujarVelo();
  texto(titulo, ANCHO / 2, centroY - 70, 30, COLORES.texto);
  texto(`Puntos: ${puntos}`, ANCHO / 2, centroY - 22, 20, COLORES.texto, '600');
  if (nuevoRecord) {
    texto('¡Nuevo récord!', ANCHO / 2, centroY + 8, 17, COLORES.destacado);
  } else {
    texto(`Récord: ${record}`, ANCHO / 2, centroY + 8, 17, COLORES.textoSuave, '600');
  }
  textoQueLate('Toca para jugar otra vez', centroY + 62);
}

function dibujar() {
  // El dibujo se estira para ocupar exactamente el lienzo, sea cual sea su resolución
  ctx.setTransform(lienzo.width / ANCHO, 0, 0, lienzo.height / alto, 0, 0);

  dibujarFondo();

  if (estado === 'inicio') {
    dibujarPantallaInicio();
    dibujarPala();
    dibujarBola();
    return;
  }

  dibujarMarcador();
  dibujarLadrillos();
  dibujarPala();
  dibujarBola();

  if (estado === 'listo') dibujarAvisoDeSaque();
  if (estado === 'pausa') dibujarAviso('Pausa', 'Toca para seguir');
  if (estado === 'nivelSuperado') dibujarAviso(`¡Nivel ${nivel + 1} superado!`, 'Toca para seguir');
  if (estado === 'finPartida') dibujarFinal('Fin de partida');
  if (estado === 'victoria') dibujarFinal('¡Has ganado!');
}

// ---------- CONTROL CON EL DEDO (o con el ratón en el ordenador) ----------

function moverPala(evento) {
  const borde = lienzo.getBoundingClientRect();
  const x = (evento.clientX - borde.left) / escala;
  pala.x = limitar(x, PALA.ancho / 2, ANCHO - PALA.ancho / 2);
}

// Qué pasa al tocar la pantalla (al levantar el dedo), según el momento del juego.
function tocar() {
  if (performance.now() < toqueBloqueadoHasta) return;
  if (estado === 'inicio' || estado === 'finPartida' || estado === 'victoria') nuevaPartida();
  else if (estado === 'listo') lanzarBola();
  else if (estado === 'nivelSuperado') cargarNivel(nivel + 1);
  else if (estado === 'pausa') estado = 'jugando';
}

// El sonido se activa con cualquier toque (va antes que lo demás para que esté listo a tiempo).
for (const tipo of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(tipo, activarSonido);
}

window.addEventListener('pointerdown', moverPala);
window.addEventListener('pointermove', moverPala);
window.addEventListener('pointerup', tocar);

// En el iPhone: que arrastrar o pellizcar no mueva ni amplíe la página.
document.addEventListener('touchmove', (e) => e.preventDefault(), { passive: false });
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('dblclick', (e) => e.preventDefault());

// Si se sale de la app a mitad de partida (otra app, bloqueo de pantalla), el juego se pausa solo.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pausar();
});

// Si cambia el tamaño de la pantalla (girar el móvil, cambiar la ventana), se reajusta el campo.
window.addEventListener('resize', ajustarTamano);
window.addEventListener('orientationchange', ajustarTamano);
if ('ResizeObserver' in window) new ResizeObserver(ajustarTamano).observe(marco);

// ---------- BUCLE PRINCIPAL ----------

let instanteAnterior = 0;

function ciclo(instante) {
  // Tiempo desde el fotograma anterior, en segundos (con tope, por si la app estuvo en segundo plano)
  const tiempo = Math.min((instante - instanteAnterior) / 1000, 0.033);
  instanteAnterior = instante;
  actualizar(tiempo);
  dibujar();
  requestAnimationFrame(ciclo);
}

// Deja instalado el "ayudante" (sw.js) que guarda una copia del juego para jugar sin internet.
// Solo funciona cuando el juego está en una dirección web segura, no al abrir el archivo suelto.
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  });
}

ajustarTamano();
colocarBolaEnPala();
bloquearToque(300);
requestAnimationFrame((instante) => {
  instanteAnterior = instante;
  requestAnimationFrame(ciclo);
});
