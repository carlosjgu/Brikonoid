'use strict';

/* =========================================================
   BRIKONOID — Versión 3: cinco niveles, selector de niveles y bola que acelera hasta un 60 %
   Partida completa: vidas, cinco niveles, marcador, pantallas, sonidos y récord.
   Todo se hace con código: no hay imágenes ni archivos de sonido.
   ========================================================= */

// ---------- AJUSTES (números fáciles de cambiar) ----------

const ANCHO = 360;      // ancho del campo de juego, en "unidades de juego"
const ALTO_MIN = 600;   // el alto se adapta a la pantalla, entre estos dos valores
const ALTO_MAX = 800;
const TECHO = 44;       // franja de arriba donde va el marcador

const VIDAS_INICIALES = 3;
const VIDAS_MAXIMAS = 5;   // tope al que se puede llegar con el premio de vida extra

// Nombres con los que el móvil guarda en su memoria el récord, la elección de silencio
// y el nivel más alto al que se ha llegado.
const CLAVE_RECORD = 'brikonoid.record';
const CLAVE_SILENCIO = 'brikonoid.silencio';
const CLAVE_NIVEL = 'brikonoid.nivel';

// Selector de niveles de la pantalla de inicio: una casilla cuadrada por nivel.
const SELECTOR = { lado: 56, hueco: 10 };

// Botones de la franja de arriba. "x" y "ancho" marcan la zona que responde al dedo.
const BOTONES = [
  { nombre: 'silencio', x: 270, ancho: 44 },
  { nombre: 'pausa', x: 314, ancho: 46 },
];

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

// Los cinco niveles.
// - velocidad: lo rápido que sale la bola (unidades de juego por segundo).
// - puntos: lo que suma cada ladrillo roto (los de dos golpes valen el doble).
// - dibujo: cada carácter es una casilla. Siempre 8 por fila.
//     0 a 5  ladrillo normal; el número es su color (el orden de COLORES.filas)
//     A a F  ladrillo de dos golpes; la letra es su color (A = color 0 ... F = color 5)
//     #      ladrillo irrompible
//     .      hueco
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
      '.01CC10.',
      '#12DD21#',
      '#12DD21#',
      '.01CC10.',
      '..0110..',
      '...00...',
    ],
  },
  {
    velocidad: 400,
    puntos: 30,
    dibujo: [
      '00..11..',
      'AA..BB..',
      '..22..33',
      '..CC..DD',
      '44..55..',
      'EE..FF..',
      '..00..11',
      '..##..##',
    ],
  },
  {
    // Nivel 4, "reloj de arena": ancho arriba y abajo, estrecho en el centro,
    // con dos pilares irrompibles a cada lado de la cintura.
    velocidad: 420,
    puntos: 40,
    dibujo: [
      '00000000',
      '.111111.',
      '..2CC2..',
      '#..33..#',
      '#..44..#',
      '..5FF5..',
      '.000000.',
      '11111111',
    ],
  },
  {
    // Nivel 5, "castillo": almenas de dos golpes arriba, muros enteros,
    // cuatro bloques irrompibles dentro y dos pies de dos golpes abajo.
    velocidad: 440,
    puntos: 50,
    dibujo: [
      'A.A..A.A',
      '11111111',
      '2#2CC2#2',
      '3.3..3.3',
      '4.4EE4.4',
      '5#5555#5',
      '00000000',
      '.B....B.',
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
  bolaLenta: '#cbbcff',   // color de la bola mientras dura el premio de bola lenta
  simbolo: '#141b3a',     // color de los símbolos de las fichas de premio
  rayo: '#ffb35c',
  rayoCentro: '#fff3c4',
  filas: ['#ff5d73', '#ff9f43', '#ffd166', '#3ddc97', '#4cc9f0', '#9b7bff'],
  irrompible: '#39425f',
  irrompibleRayas: '#57638f',
  irrompibleBorde: '#7f8bb8',
  marcaOscura: 'rgba(8, 12, 26, 0.6)',  // marco y grietas de los ladrillos de dos golpes
};

// Si la bola pasa este tiempo sin tocar la pala ni dañar un ladrillo (por ejemplo, rebotando
// entre ladrillos irrompibles), el juego le cambia un poco el rumbo para que salga.
const ANTI_BUCLE = { segundos: 8, giroMinimo: 8, giroMaximo: 16 };  // giro en grados

// Premios que caen al romper ladrillos.
// - peso: cuanto más alto, más veces sale ese premio frente a los demás.
// - segundos: cuánto dura su efecto. Los que no lo tienen actúan al momento.
const PREMIOS = {
  cadaCuantos: 6,   // de media, cae un premio por cada 6 ladrillos rotos
  caida: 130,       // velocidad a la que bajan (unidades de juego por segundo)
  radio: 11,        // tamaño de la ficha
  tipos: {
    palaAncha: { color: '#4cc9f0', peso: 3, segundos: 12 },
    bolaLenta: { color: '#9b7bff', peso: 3, segundos: 10 },
    tresBolas: { color: '#ffd166', peso: 2 },
    pegajosa: { color: '#3ddc97', peso: 2, segundos: 12 },
    rayos: { color: '#ff9f43', peso: 2, segundos: 8 },
    vidaExtra: { color: '#ff5d73', peso: 1 },
  },
};
const PALA_ANCHA = 1.5;   // con el premio, la pala mide una vez y media lo normal
const BOLA_LENTA = 0.7;   // con el premio, la bola va al 70 % de su velocidad (un 30 % más despacio)
// La bola acelera con cada golpe en la pala. porGolpe: cuánto sube cada vez, como parte de la
// velocidad del nivel (0.02 = un 2 %). maximo: tope de la subida (0.6 = un 60 % más rápida).
// Vuelve a la velocidad del nivel en cada saque: al perder una vida y al cambiar de nivel.
const ACELERACION = { porGolpe: 0.02, maximo: 0.6 };
// maximo: cuántas bolas puede haber a la vez. apertura: grados que separan el rumbo de una
// bola del de la de al lado cuando se dividen.
const TRES_BOLAS = { maximo: 3, apertura: 25 };
// Rayos que dispara la pala. cadencia: segundos entre un disparo y el siguiente.
// velocidad: lo rápido que suben. separacion: a qué distancia del centro de la pala sale
// cada rayo, en anchos de pala.
const RAYOS = { cadencia: 0.5, velocidad: 520, largo: 12, grosor: 4, separacion: 0.36 };

// Efectos visuales.
// Chispas: saltan del ladrillo al romperse. maximo: tope de chispas a la vez, para que el
// juego siga yendo fluido. gravedad: lo rápido que caen.
const CHISPAS = { porLadrillo: 10, maximo: 160, gravedad: 320 };
const DESTELLO = 0.3;   // segundos que dura el destello de la pala al recoger un premio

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
// 'victoria'      se completaron todos los niveles
let estado = 'inicio';

let nivel = 0;                // 0 = primer nivel
let puntos = 0;
let vidas = VIDAS_INICIALES;
let record = leerRecord();    // mejor puntuación, guardada en este móvil
let nuevoRecord = false;
// Nivel más alto al que se ha llegado (1 = solo el primero). Hasta ese se puede elegir en el inicio.
let nivelAlcanzado = leerNivelAlcanzado();
guardarNivelAlcanzado();
let velocidadBola = NIVELES[0].velocidad;
let golpesDePala = 0;         // golpes en la pala desde el último saque (hacen acelerar la bola)

let toqueBloqueadoHasta = 0;  // evita lanzar o reiniciar sin querer justo tras un cambio
let ladrillos = [];
let ladrillosVivos = 0;

const pala = { x: ANCHO / 2, y: 0 };                      // x es el centro de la pala
// Bolas en juego (ver crearBola). Se empieza con una, descansando sobre la pala.
let bolas = [{ x: 0, y: 0, vx: 0, vy: 0, pegada: true, desfase: 0, sinProgreso: 0 }];

let premios = [];                                 // premios que están cayendo: { tipo, x, y }
// Segundos que le quedan a cada premio con duración (0 = no está activo)
const efectos = { palaAncha: 0, bolaLenta: 0, pegajosa: 0, rayos: 0 };
let anchoPala = PALA.ancho;                       // ancho de la pala ahora mismo (crece con la pala ancha)
let rayos = [];                                   // rayos en vuelo: { x, y }, con "y" en su punta de arriba
let esperaRayos = 0;                              // segundos que faltan para el siguiente disparo

let chispas = [];                                 // chispas en el aire (ver soltarChispas)
const destello = { tiempo: 0, color: '#ffffff' }; // destello de la pala: segundos que le quedan y color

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

// ---------- NIVELES ABIERTOS ----------
// Una partida puede empezar en cualquier nivel al que ya se haya llegado.
// El móvil recuerda cuál es el más alto.

// Lo máximo que se puede sumar en un nivel, rompiendo todos sus ladrillos.
function puntosMaximos(numero) {
  let total = 0;
  for (const fila of NIVELES[numero].dibujo) {
    for (const casilla of fila) {
      if (casilla >= '0' && casilla <= '5') total += NIVELES[numero].puntos;
      else if (casilla >= 'A' && casilla <= 'F') total += NIVELES[numero].puntos * 2;
    }
  }
  return total;
}

function guardarNivelAlcanzado() {
  try {
    localStorage.setItem(CLAVE_NIVEL, String(nivelAlcanzado));
  } catch (error) {
    // si el móvil no deja guardar, los niveles abiertos valen solo mientras el juego esté abierto
  }
}

function leerNivelAlcanzado() {
  try {
    const guardado = Number(localStorage.getItem(CLAVE_NIVEL));
    if (Number.isInteger(guardado) && guardado >= 1) return Math.min(guardado, NIVELES.length);
  } catch (error) {
    // si el móvil no deja leer, se sigue con lo que diga el récord
  }
  // Sin dato guardado (se jugó antes de que existiera el selector), se deduce del récord:
  // para tener tantos puntos como da un nivel entero, hay que haber pasado al siguiente.
  let alcanzado = 1;
  let acumulado = 0;
  for (let numero = 0; numero < NIVELES.length - 1; numero++) {
    acumulado += puntosMaximos(numero);
    if (record >= acumulado) alcanzado = numero + 2;
  }
  return alcanzado;
}

// ---------- SONIDO ----------
// Los sonidos los fabrica el propio juego (pitidos); no hay archivos de audio.

let audio = null;  // el "altavoz" del juego; se crea con el primer toque de pantalla

// El botón de silencio: el móvil recuerda la elección de una vez para otra.
function leerSilencio() {
  try {
    return localStorage.getItem(CLAVE_SILENCIO) === '1';
  } catch (error) {
    return false;
  }
}

function guardarSilencio() {
  try {
    localStorage.setItem(CLAVE_SILENCIO, silencio ? '1' : '0');
  } catch (error) {
    // si el móvil no deja guardar, la elección vale solo mientras el juego esté abierto
  }
}

let silencio = leerSilencio();  // true = sin sonido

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
  if (silencio || !audio || audio.state !== 'running') return;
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
  grieta: () => pitido(165, 0.07, { volumen: 0.05 }),                          // primer golpe a uno de dos
  irrompible: () => pitido(1568, 0.04, { onda: 'triangle', volumen: 0.07 }),  // "tin" metálico
  premio: () => melodia([659, 988], 0.06, { onda: 'triangle', volumen: 0.12 }),
  vidaExtra: () => melodia([784, 988, 1175, 1568], 0.07, { onda: 'triangle', volumen: 0.12 }),
  pegar: () => pitido(196, 0.09, { onda: 'triangle', volumen: 0.12, hasta: 147 }),  // la bola se pega a la pala
  rayo: () => pitido(1245, 0.07, { volumen: 0.03, hasta: 620 }),
  bolaCaida: () => pitido(247, 0.15, { onda: 'triangle', volumen: 0.1, hasta: 123 }),  // se cae una, quedan más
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
  for (const bola of bolas) {
    if (bola.pegada) colocarBolaEnPala(bola);
  }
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
      const irrompible = casilla === '#';
      const dosGolpes = casilla >= 'A' && casilla <= 'F';
      const tono = irrompible ? 0 : dosGolpes ? casilla.charCodeAt(0) - 65 : Number(casilla);
      ladrillos.push({
        x: L.margenLateral + columna * (anchoLadrillo + L.hueco),
        y: L.margenSuperior + fila * (L.alto + L.hueco),
        ancho: anchoLadrillo,
        alto: L.alto,
        color: COLORES.filas[tono % COLORES.filas.length],
        tono,                        // decide la nota que suena al romperlo
        golpes: dosGolpes ? 2 : 1,   // golpes que le quedan para romperse
        agrietado: false,            // true cuando uno de dos golpes ya ha recibido el primero
        irrompible,
        vivo: true,
      });
    }
  }
  // Para superar el nivel solo cuentan los ladrillos que se pueden romper
  ladrillosVivos = ladrillos.filter((ladrillo) => !ladrillo.irrompible).length;
}

// Deja la bola sobre la pala, esperando un toque para lanzarla.
function prepararSaque() {
  estado = 'listo';
  ponerBolaDeSaque();
  bloquearToque(500);
}

function cargarNivel(numero) {
  quitarPremios();
  nivel = numero;
  // Llegar a un nivel lo deja abierto en el selector de la pantalla de inicio
  if (nivel + 1 > nivelAlcanzado) {
    nivelAlcanzado = nivel + 1;
    guardarNivelAlcanzado();
  }
  velocidadBola = NIVELES[nivel].velocidad;
  crearLadrillos(NIVELES[nivel].dibujo);
  prepararSaque();
}

// Empieza una partida de cero (0 puntos, todas las vidas) en el nivel elegido en el inicio.
function nuevaPartida(desdeNivel = 0) {
  puntos = 0;
  vidas = VIDAS_INICIALES;
  nuevoRecord = false;
  cargarNivel(desdeNivel);
}

// Al acabar una partida se vuelve a la pantalla de inicio, donde se elige nivel.
function volverAlInicio() {
  estado = 'inicio';
  bloquearToque(400);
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

// Se han caído todas las bolas.
function perderVida() {
  quitarPremios();
  vidas--;
  ponerBolaDeSaque();
  sonar.vidaPerdida();
  if (vidas > 0) {
    prepararSaque();
  } else {
    sonar.finPartida();
    terminarPartida('finPartida');
  }
}

function superarNivel() {
  quitarPremios();
  ponerBolaDeSaque();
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

// ---------- EFECTOS VISUALES ----------

// Al romperse un ladrillo saltan chispas de su color en todas direcciones.
function soltarChispas(ladrillo) {
  for (let i = 0; i < CHISPAS.porLadrillo; i++) {
    if (chispas.length >= CHISPAS.maximo) chispas.shift();  // si hay demasiadas, se quita la más vieja
    const angulo = Math.random() * Math.PI * 2;
    const rapidez = 50 + Math.random() * 120;
    const duracion = 0.35 + Math.random() * 0.3;
    chispas.push({
      x: ladrillo.x + Math.random() * ladrillo.ancho,
      y: ladrillo.y + Math.random() * ladrillo.alto,
      vx: Math.cos(angulo) * rapidez,
      vy: Math.sin(angulo) * rapidez - 30,
      vida: duracion,   // segundos que le quedan
      duracion,         // segundos que dura en total (para que se vaya apagando)
      tamano: 3 + Math.random() * 2.5,
      color: ladrillo.color,
    });
  }
}

// Mueve las chispas y va apagando el destello de la pala.
function actualizarEfectosVisuales(tiempo) {
  for (const chispa of chispas) {
    chispa.vida -= tiempo;
    chispa.vy += CHISPAS.gravedad * tiempo;
    chispa.x += chispa.vx * tiempo;
    chispa.y += chispa.vy * tiempo;
  }
  chispas = chispas.filter((chispa) => chispa.vida > 0);
  destello.tiempo = Math.max(0, destello.tiempo - tiempo);
}

// ---------- PREMIOS ----------

// Velocidad a la que tiene que ir la bola ahora mismo: la del nivel, más lo que ha acelerado
// con los golpes en la pala, y más despacio si está activo el premio de bola lenta.
function rapidezBola() {
  const subida = Math.min(golpesDePala * ACELERACION.porGolpe, ACELERACION.maximo);
  return velocidadBola * (1 + subida) * (efectos.bolaLenta > 0 ? BOLA_LENTA : 1);
}

// Pone todas las bolas a la velocidad que toca, sin cambiarles el rumbo.
function ajustarRapidezBola() {
  for (const bola of bolas) {
    const actual = Math.hypot(bola.vx, bola.vy);
    if (actual === 0) continue;  // bola parada sobre la pala
    bola.vx *= rapidezBola() / actual;
    bola.vy *= rapidezBola() / actual;
  }
}

// Quita los premios que caen y los que están activos (al perder una vida o cambiar de nivel).
function quitarPremios() {
  premios = [];
  rayos = [];
  for (const tipo in efectos) efectos[tipo] = 0;
  anchoPala = PALA.ancho;
  ajustarRapidezBola();
}

// Elige un premio al azar. Los de más "peso" salen más veces.
function elegirPremio() {
  // No caen premios que no servirían de nada: vida extra con las vidas al máximo,
  // ni tres bolas cuando ya hay tres en juego
  const candidatos = Object.keys(PREMIOS.tipos).filter((tipo) => {
    if (tipo === 'vidaExtra') return vidas < VIDAS_MAXIMAS;
    if (tipo === 'tresBolas') return bolas.length < TRES_BOLAS.maximo;
    return true;
  });
  let total = 0;
  for (const tipo of candidatos) total += PREMIOS.tipos[tipo].peso;
  let tirada = Math.random() * total;
  for (const tipo of candidatos) {
    tirada -= PREMIOS.tipos[tipo].peso;
    if (tirada < 0) return tipo;
  }
  return candidatos[0];
}

// Al romperse un ladrillo, a veces suelta un premio desde su centro.
function quizaSoltarPremio(ladrillo) {
  if (ladrillosVivos === 0) return;  // era el último ladrillo: el nivel se acaba
  if (Math.random() >= 1 / PREMIOS.cadaCuantos) return;
  premios.push({
    tipo: elegirPremio(),
    x: ladrillo.x + ladrillo.ancho / 2,
    y: ladrillo.y + ladrillo.alto / 2,
  });
}

// Lo que pasa al recoger un premio con la pala.
function activarPremio(tipo) {
  // La pala da un destello del color del premio
  destello.tiempo = DESTELLO;
  destello.color = PREMIOS.tipos[tipo].color;

  if (tipo === 'vidaExtra') {
    vidas = Math.min(VIDAS_MAXIMAS, vidas + 1);
    sonar.vidaExtra();
    return;
  }
  if (tipo === 'tresBolas') {
    dividirBola();
    sonar.premio();
    return;
  }
  if (tipo === 'rayos' && efectos.rayos <= 0) esperaRayos = 0;  // el primer disparo sale enseguida
  efectos[tipo] = PREMIOS.tipos[tipo].segundos;  // si ya estaba activo, la cuenta vuelve a empezar
  if (tipo === 'bolaLenta') ajustarRapidezBola();
  sonar.premio();
}

// Baja los premios, mira si la pala recoge alguno y descuenta el tiempo de los activos.
function actualizarPremios(tiempo) {
  const izquierda = pala.x - anchoPala / 2;
  premios = premios.filter((premio) => {
    premio.y += PREMIOS.caida * tiempo;
    const dx = premio.x - limitar(premio.x, izquierda, izquierda + anchoPala);
    const dy = premio.y - limitar(premio.y, pala.y, pala.y + PALA.alto);
    if (dx * dx + dy * dy <= PREMIOS.radio * PREMIOS.radio) {
      activarPremio(premio.tipo);
      return false;  // recogido: deja de caer
    }
    return premio.y - PREMIOS.radio < alto;  // si se ha caído por abajo, se pierde
  });

  for (const tipo in efectos) {
    if (efectos[tipo] <= 0) continue;
    efectos[tipo] = Math.max(0, efectos[tipo] - tiempo);
    if (efectos[tipo] > 0) continue;
    // Se acaba de terminar este premio
    if (tipo === 'bolaLenta') ajustarRapidezBola();   // la bola vuelve a su velocidad
    if (tipo === 'pegajosa') soltarBolasPegadas();    // la bola que estuviera pegada sale sola
  }

  // La pala crece o encoge poco a poco hasta el tamaño que le toca
  const objetivo = PALA.ancho * (efectos.palaAncha > 0 ? PALA_ANCHA : 1);
  anchoPala += (objetivo - anchoPala) * Math.min(1, tiempo * 12);
  if (Math.abs(objetivo - anchoPala) < 0.05) anchoPala = objetivo;
  pala.x = limitar(pala.x, anchoPala / 2, ANCHO - anchoPala / 2);  // que no se salga por los lados
}

// Mientras dura el premio de rayos, la pala dispara sola dos rayos cada cierto tiempo.
// Cada rayo sube recto y golpea el primer ladrillo que encuentra.
function actualizarRayos(tiempo) {
  if (efectos.rayos > 0) {
    esperaRayos -= tiempo;
    if (esperaRayos <= 0) {
      esperaRayos += RAYOS.cadencia;
      for (const lado of [-1, 1]) {
        rayos.push({ x: pala.x + lado * anchoPala * RAYOS.separacion, y: pala.y });
      }
      sonar.rayo();
    }
  }

  for (const rayo of rayos) {
    const antes = rayo.y;
    rayo.y -= RAYOS.velocidad * tiempo;

    // De los ladrillos que cruza en este trocito de subida, el de más abajo es el que recibe el golpe
    // (el rayo cuenta con su grosor, para que no se cuele por la rendija entre dos ladrillos)
    let golpeado = null;
    for (const ladrillo of ladrillos) {
      if (!ladrillo.vivo) continue;
      if (rayo.x + RAYOS.grosor / 2 < ladrillo.x) continue;
      if (rayo.x - RAYOS.grosor / 2 > ladrillo.x + ladrillo.ancho) continue;
      if (ladrillo.y > antes || ladrillo.y + ladrillo.alto < rayo.y) continue;
      if (!golpeado || ladrillo.y > golpeado.y) golpeado = ladrillo;
    }
    if (golpeado) {
      rayo.gastado = true;
      golpearLadrillo(golpeado);  // a los irrompibles no les hace nada
      if (ladrillosVivos === 0) {
        superarNivel();
        return;
      }
    } else if (rayo.y < TECHO) {
      rayo.gastado = true;  // ha llegado arriba del todo
    }
  }
  rayos = rayos.filter((rayo) => !rayo.gastado);
}

// ---------- BOLAS ----------
// Lo normal es que haya una sola bola. Con el premio de tres bolas puede haber hasta tres a la vez.

// Cada bola guarda dónde está (x, y), hacia dónde va (vx, vy), si descansa sobre la pala
// (pegada), a qué distancia del centro de la pala está pegada (desfase) y cuántos segundos
// lleva sin tocar la pala ni dañar un ladrillo (sinProgreso).
function crearBola(x, y, vx, vy) {
  return { x, y, vx, vy, pegada: false, desfase: 0, sinProgreso: 0 };
}

// Deja una sola bola, descansando sobre la pala. Cada saque empieza a la velocidad del nivel.
function ponerBolaDeSaque() {
  golpesDePala = 0;
  const bola = crearBola(0, 0, 0, 0);
  bola.pegada = true;
  bolas = [bola];
  colocarBolaEnPala(bola);
}

function colocarBolaEnPala(bola) {
  // En el saque va en el centro; con la pala pegajosa, donde cayó (sin salirse de la pala ni del campo)
  const desfase = limitar(bola.desfase, -anchoPala / 2, anchoPala / 2);
  bola.x = limitar(pala.x + desfase, BOLA.radio, ANCHO - BOLA.radio);
  bola.y = pala.y - BOLA.radio;
  bola.vx = 0;
  bola.vy = 0;
}

function lanzarBola() {
  // Sale hacia arriba, un poco inclinada a izquierda o derecha al azar.
  const grados = 12 + Math.random() * 18;
  const angulo = ((Math.random() < 0.5 ? -1 : 1) * grados * Math.PI) / 180;
  const bola = bolas[0];
  bola.vx = rapidezBola() * Math.sin(angulo);
  bola.vy = -rapidezBola() * Math.cos(angulo);
  bola.pegada = false;
  bola.sinProgreso = 0;
  estado = 'jugando';
  sonar.pala();
}

// Distancia (al cuadrado) del centro de una bola al punto más cercano de un rectángulo.
function distanciaBolaARectangulo(bola, x, y, ancho, altoRect) {
  const dx = bola.x - limitar(bola.x, x, x + ancho);
  const dy = bola.y - limitar(bola.y, y, y + altoRect);
  return dx * dx + dy * dy;
}

// Rumbo con el que una bola sale de la pala, según dónde esté apoyada:
// en el centro sale recta; hacia los bordes sale inclinada.
function dirigirDesdePala(bola) {
  const desvio = limitar((bola.x - pala.x) / (anchoPala / 2), -1, 1);
  const angulo = (desvio * BOLA.anguloMaximo * Math.PI) / 180;
  bola.vx = rapidezBola() * Math.sin(angulo);
  bola.vy = -rapidezBola() * Math.cos(angulo);
}

function rebotarEnPala(bola) {
  bola.y = pala.y - BOLA.radio;
  bola.sinProgreso = 0;
  // Cada golpe en la pala acelera un poco el juego (también a las otras bolas, si las hay)
  golpesDePala++;
  ajustarRapidezBola();
  if (efectos.pegajosa > 0) {
    // Pala pegajosa: la bola se queda donde ha caído hasta que se levante el dedo
    bola.pegada = true;
    bola.desfase = bola.x - pala.x;
    colocarBolaEnPala(bola);
    sonar.pegar();
    return;
  }
  dirigirDesdePala(bola);
  sonar.pala();
}

// Suelta las bolas que la pala pegajosa tiene pegadas (al levantar el dedo o al acabarse el premio).
function soltarBolasPegadas() {
  let alguna = false;
  for (const bola of bolas) {
    if (!bola.pegada) continue;
    bola.pegada = false;
    bola.desfase = 0;
    dirigirDesdePala(bola);
    alguna = true;
  }
  if (alguna) sonar.pala();
}

function rebotarEnLadrillo(bola, ladrillo) {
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

// Lo que le pasa a un ladrillo cuando recibe un golpe. Devuelve true si el golpe le ha hecho daño.
function golpearLadrillo(ladrillo) {
  if (ladrillo.irrompible) {
    sonar.irrompible();  // no se rompe ni da puntos: solo es un obstáculo
    return false;
  }
  if (ladrillo.golpes > 1) {
    // Primer golpe a un ladrillo de dos golpes: se agrieta
    ladrillo.golpes--;
    ladrillo.agrietado = true;
    sonar.grieta();
    return true;
  }
  ladrillo.vivo = false;
  ladrillosVivos--;
  puntos += NIVELES[nivel].puntos * (ladrillo.agrietado ? 2 : 1);  // los de dos golpes valen doble
  sonar.ladrillo(ladrillo.tono);
  soltarChispas(ladrillo);
  quizaSoltarPremio(ladrillo);
  return true;
}

// Cambia un poco el rumbo de una bola, sin cambiar su velocidad. Se usa cuando lleva
// demasiado tiempo rebotando sin tocar la pala ni dañar ningún ladrillo.
function desviarBola(bola) {
  const rapidez = Math.hypot(bola.vx, bola.vy);
  const grados =
    ANTI_BUCLE.giroMinimo + Math.random() * (ANTI_BUCLE.giroMaximo - ANTI_BUCLE.giroMinimo);
  const giro = ((Math.random() < 0.5 ? -1 : 1) * grados * Math.PI) / 180;
  let vx = bola.vx * Math.cos(giro) - bola.vy * Math.sin(giro);
  let vy = bola.vx * Math.sin(giro) + bola.vy * Math.cos(giro);
  // Que no quede casi horizontal: así acaba bajando hasta la pala
  const minimoVertical = rapidez * 0.5;
  if (Math.abs(vy) < minimoVertical) {
    vy = (vy < 0 ? -1 : 1) * minimoVertical;
    vx = (vx < 0 ? -1 : 1) * Math.sqrt(rapidez * rapidez - vy * vy);
  }
  bola.vx = vx;
  bola.vy = vy;
  bola.sinProgreso = 0;
}

// Premio de tres bolas: de una bola salen otras, cada una con su rumbo, hasta que haya tres.
function dividirBola() {
  // Sale de una bola en movimiento. Si todas están pegadas a la pala, las nuevas salen hacia arriba.
  const origen = bolas.find((bola) => !bola.pegada) || bolas[0];
  const parada = origen.pegada;
  const rapidez = parada ? rapidezBola() : Math.hypot(origen.vx, origen.vy);
  const sentido = !parada && origen.vy > 0 ? 1 : -1;               // 1 = va bajando, -1 = va subiendo
  const inclinacion = parada ? 0 : Math.atan2(origen.vx, Math.abs(origen.vy));  // 0 = va recta
  const apertura = (TRES_BOLAS.apertura * Math.PI) / 180;
  const maximo = (BOLA.anguloMaximo * Math.PI) / 180;

  // Las nuevas salen una a cada lado de la original. Si alguna quedaría demasiado tumbada,
  // salen las dos por el lado contrario.
  let giros = [apertura, -apertura];
  if (inclinacion + apertura > maximo) giros = [-apertura, -2 * apertura];
  else if (inclinacion - apertura < -maximo) giros = [apertura, 2 * apertura];

  for (const giro of giros) {
    if (bolas.length >= TRES_BOLAS.maximo) break;
    const angulo = inclinacion + giro;
    bolas.push(
      crearBola(origen.x, origen.y, rapidez * Math.sin(angulo), sentido * rapidez * Math.cos(angulo))
    );
  }
}

// Mueve una bola un trocito y resuelve sus choques. Devuelve false si esa bola deja de estar en juego.
function moverBola(bola, tiempo) {
  const radio = BOLA.radio;
  bola.x += bola.vx * tiempo;
  bola.y += bola.vy * tiempo;

  // Ladrillos: como mucho uno por trocito, el que esté más cerca de la bola
  let golpeado = null;
  let menorDistancia = radio * radio;
  for (const ladrillo of ladrillos) {
    if (!ladrillo.vivo) continue;
    const d = distanciaBolaARectangulo(bola, ladrillo.x, ladrillo.y, ladrillo.ancho, ladrillo.alto);
    if (d <= menorDistancia) {
      menorDistancia = d;
      golpeado = ladrillo;
    }
  }
  if (golpeado) {
    rebotarEnLadrillo(bola, golpeado);
    if (golpearLadrillo(golpeado)) bola.sinProgreso = 0;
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
    distanciaBolaARectangulo(bola, pala.x - anchoPala / 2, pala.y, anchoPala, PALA.alto) <=
      radio * radio
  ) {
    rebotarEnPala(bola);
  }

  // Se cae por abajo
  if (bola.y - radio > alto) {
    bolas = bolas.filter((otra) => otra !== bola);
    if (bolas.length === 0) perderVida();  // se han caído todas: se pierde una vida
    else sonar.bolaCaida();                // aún quedan bolas en juego
    return false;
  }
  return true;
}

function actualizar(tiempo) {
  // Las chispas y el destello siguen su curso aunque el nivel se acabe; en pausa se congelan
  if (estado !== 'pausa') actualizarEfectosVisuales(tiempo);

  // La bola que espera el saque acompaña a la pala
  for (const bola of bolas) {
    if (bola.pegada) colocarBolaEnPala(bola);
  }
  if (estado !== 'jugando') return;  // en pausa, todo se queda quieto

  actualizarPremios(tiempo);
  actualizarRayos(tiempo);
  if (estado !== 'jugando') return;  // un rayo ha roto el último ladrillo

  // Cada bola avanza en trocitos de 3 unidades como mucho, para no "atravesar" ladrillos.
  const pasos = Math.max(1, Math.ceil((rapidezBola() * tiempo) / 3));
  for (const bola of [...bolas]) {  // sobre una copia de la lista, porque alguna bola puede caerse
    if (bola.pegada) continue;
    let enJuego = true;
    for (let i = 0; i < pasos && enJuego && !bola.pegada; i++) {
      enJuego = moverBola(bola, tiempo / pasos);
      if (estado !== 'jugando') return;  // nivel superado o vida perdida: ya no se mueve nada más
    }
    if (!enJuego || bola.pegada) continue;

    // Si lleva mucho rato sin tocar la pala ni dañar un ladrillo, se le cambia un poco el rumbo
    bola.sinProgreso += tiempo;
    if (bola.sinProgreso > ANTI_BUCLE.segundos) desviarBola(bola);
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

// Ladrillo irrompible: gris azulado, con rayas en diagonal y borde claro (parece de metal).
function dibujarLadrilloIrrompible(ladrillo) {
  const { x, y, ancho, alto: altoLadrillo } = ladrillo;
  ctx.save();
  rectanguloRedondeado(x, y, ancho, altoLadrillo, 3);
  ctx.fillStyle = COLORES.irrompible;
  ctx.fill();
  ctx.clip();  // las rayas no se salen del ladrillo
  ctx.strokeStyle = COLORES.irrompibleRayas;
  ctx.lineWidth = 3;
  ctx.beginPath();
  for (let d = -altoLadrillo; d < ancho; d += 9) {
    ctx.moveTo(x + d, y + altoLadrillo);
    ctx.lineTo(x + d + altoLadrillo, y);
  }
  ctx.stroke();
  ctx.restore();
  ctx.strokeStyle = COLORES.irrompibleBorde;
  ctx.lineWidth = 1;
  rectanguloRedondeado(x + 0.5, y + 0.5, ancho - 1, altoLadrillo - 1, 3);
  ctx.stroke();
}

// Ladrillo de dos golpes sin tocar: su color, con un marco oscuro por dentro y dos remaches.
function dibujarRefuerzo(ladrillo) {
  const { x, y, ancho, alto: altoLadrillo } = ladrillo;
  ctx.strokeStyle = COLORES.marcaOscura;
  ctx.lineWidth = 2;
  rectanguloRedondeado(x + 3, y + 3, ancho - 6, altoLadrillo - 6, 2);
  ctx.stroke();
  ctx.fillStyle = COLORES.marcaOscura;
  for (const remacheX of [x + 9, x + ancho - 9]) {
    ctx.beginPath();
    ctx.arc(remacheX, y + altoLadrillo / 2, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Ladrillo de dos golpes que ya ha recibido uno: más apagado y con una grieta.
function dibujarGrieta(ladrillo) {
  const { x, y, ancho, alto: altoLadrillo } = ladrillo;
  ctx.fillStyle = 'rgba(8, 12, 26, 0.25)';
  rectanguloRedondeado(x, y, ancho, altoLadrillo, 3);
  ctx.fill();
  ctx.strokeStyle = 'rgba(8, 12, 26, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(x + ancho * 0.46, y);
  ctx.lineTo(x + ancho * 0.38, y + altoLadrillo * 0.32);
  ctx.lineTo(x + ancho * 0.55, y + altoLadrillo * 0.5);
  ctx.lineTo(x + ancho * 0.45, y + altoLadrillo * 0.74);
  ctx.lineTo(x + ancho * 0.56, y + altoLadrillo);
  ctx.moveTo(x + ancho * 0.55, y + altoLadrillo * 0.5);
  ctx.lineTo(x + ancho * 0.74, y + altoLadrillo * 0.4);
  ctx.moveTo(x + ancho * 0.38, y + altoLadrillo * 0.32);
  ctx.lineTo(x + ancho * 0.22, y + altoLadrillo * 0.48);
  ctx.stroke();
}

function dibujarLadrillos() {
  for (const ladrillo of ladrillos) {
    if (!ladrillo.vivo) continue;
    if (ladrillo.irrompible) {
      dibujarLadrilloIrrompible(ladrillo);
      continue;
    }
    dibujarBloque(ladrillo.x, ladrillo.y, ladrillo.ancho, ladrillo.alto, ladrillo.color, 3);
    if (ladrillo.agrietado) dibujarGrieta(ladrillo);
    else if (ladrillo.golpes > 1) dibujarRefuerzo(ladrillo);
  }
}

function dibujarPala() {
  const x = pala.x - anchoPala / 2;
  ctx.fillStyle = COLORES.palaSombra;
  rectanguloRedondeado(x, pala.y, anchoPala, PALA.alto, 4);
  ctx.fill();
  ctx.fillStyle = COLORES.pala;
  rectanguloRedondeado(x, pala.y, anchoPala, PALA.alto - 3, 4);
  ctx.fill();
  // Tres marcas en el centro, como el agarre de una herramienta
  ctx.fillStyle = COLORES.palaMarcas;
  for (let i = -1; i <= 1; i++) {
    ctx.fillRect(pala.x + i * 6 - 1, pala.y + 3, 2, PALA.alto - 9);
  }
  // Pala pegajosa: una capa verde por encima
  if (efectos.pegajosa > 0) {
    ctx.fillStyle = PREMIOS.tipos.pegajosa.color;
    rectanguloRedondeado(x + 2, pala.y - 1.5, anchoPala - 4, 3.5, 1.75);
    ctx.fill();
  }
  // Rayos: dos cañones pequeños, de donde salen
  if (efectos.rayos > 0) {
    ctx.fillStyle = PREMIOS.tipos.rayos.color;
    for (const lado of [-1, 1]) {
      rectanguloRedondeado(pala.x + lado * anchoPala * RAYOS.separacion - 3, pala.y - 5, 6, 7, 2);
      ctx.fill();
    }
  }
  // Destello al recoger un premio: la pala se ilumina y un halo del color del premio se abre
  if (destello.tiempo > 0) {
    const fuerza = destello.tiempo / DESTELLO;  // 1 al empezar, 0 al acabar
    const crece = (1 - fuerza) * 10;
    ctx.globalAlpha = fuerza * 0.85;
    ctx.fillStyle = '#ffffff';
    rectanguloRedondeado(x, pala.y, anchoPala, PALA.alto, 4);
    ctx.fill();
    ctx.globalAlpha = fuerza;
    ctx.strokeStyle = destello.color;
    ctx.lineWidth = 3;
    rectanguloRedondeado(x - crece, pala.y - crece, anchoPala + crece * 2, PALA.alto + crece * 2, 4 + crece);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

function dibujarChispas() {
  for (const chispa of chispas) {
    // Brillan del todo la primera mitad de su vida y se apagan en la segunda
    ctx.globalAlpha = limitar((chispa.vida / chispa.duracion) * 2, 0, 1);
    ctx.fillStyle = chispa.color;
    ctx.fillRect(chispa.x - chispa.tamano / 2, chispa.y - chispa.tamano / 2, chispa.tamano, chispa.tamano);
  }
  ctx.globalAlpha = 1;
}

function dibujarRayos() {
  for (const rayo of rayos) {
    ctx.fillStyle = COLORES.rayo;
    rectanguloRedondeado(rayo.x - RAYOS.grosor / 2, rayo.y, RAYOS.grosor, RAYOS.largo, RAYOS.grosor / 2);
    ctx.fill();
    ctx.fillStyle = COLORES.rayoCentro;
    ctx.fillRect(rayo.x - 0.6, rayo.y + 1.5, 1.2, RAYOS.largo - 3);
  }
}

function dibujarBolita(x, y, radio, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radio, 0, Math.PI * 2);
  ctx.fill();
}

function dibujarBolas() {
  const color = efectos.bolaLenta > 0 ? COLORES.bolaLenta : COLORES.bola;
  for (const bola of bolas) {
    dibujarBolita(bola.x, bola.y, BOLA.radio, color);
    dibujarBolita(bola.x - 2, bola.y - 2, 2, 'rgba(255, 255, 255, 0.7)');
  }
}

// Ficha de un premio: un disco de su color con un símbolo dentro.
function dibujarFicha(tipo, x, y, radio) {
  const color = PREMIOS.tipos[tipo].color;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radio / 11, radio / 11);  // los símbolos están pensados para una ficha de radio 11

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = COLORES.pala;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = COLORES.simbolo;
  ctx.strokeStyle = COLORES.simbolo;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (tipo === 'palaAncha') {
    // Una pala pequeña con una flecha a cada lado
    rectanguloRedondeado(-4, -2, 8, 4, 1.5);
    ctx.fill();
    for (const lado of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(lado * 9, 0);
      ctx.lineTo(lado * 5.5, -3.5);
      ctx.lineTo(lado * 5.5, 3.5);
      ctx.closePath();
      ctx.fill();
    }
  } else if (tipo === 'vidaExtra') {
    // Un corazón: dos círculos arriba y un pico abajo
    ctx.fillStyle = COLORES.pala;
    ctx.beginPath();
    ctx.arc(-2.9, -1.8, 3.3, 0, Math.PI * 2);
    ctx.arc(2.9, -1.8, 3.3, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-5.9, -0.3);
    ctx.lineTo(5.9, -0.3);
    ctx.lineTo(0, 6.6);
    ctx.closePath();
    ctx.fill();
  } else if (tipo === 'tresBolas') {
    // Tres bolas en triángulo
    for (const [bx, by] of [[0, -4.2], [-4.4, 3.2], [4.4, 3.2]]) {
      ctx.beginPath();
      ctx.arc(bx, by, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (tipo === 'pegajosa') {
    // Un imán de herradura con las puntas claras
    ctx.lineCap = 'butt';
    ctx.lineWidth = 3.8;
    ctx.beginPath();
    ctx.moveTo(-4.6, -6.6);
    ctx.lineTo(-4.6, 1);
    ctx.arc(0, 1, 4.6, Math.PI, 0, true);
    ctx.lineTo(4.6, -6.6);
    ctx.stroke();
    ctx.strokeStyle = COLORES.pala;
    ctx.beginPath();
    for (const lado of [-1, 1]) {
      ctx.moveTo(lado * 4.6, -6.6);
      ctx.lineTo(lado * 4.6, -3.4);
    }
    ctx.stroke();
  } else if (tipo === 'rayos') {
    // Un rayo en zigzag
    ctx.beginPath();
    ctx.moveTo(3, -8.5);
    ctx.lineTo(-4.5, 0.8);
    ctx.lineTo(-0.5, 0.8);
    ctx.lineTo(-3, 8.5);
    ctx.lineTo(4.8, -1.8);
    ctx.lineTo(0.8, -1.8);
    ctx.closePath();
    ctx.fill();
  } else if (tipo === 'bolaLenta') {
    // Un caracol: cuerpo, antenas y concha
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-7, 5);
    ctx.lineTo(5.5, 5);
    ctx.lineTo(7, 0.5);
    ctx.stroke();
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(7, 0.5);
    ctx.lineTo(8.6, -2.6);
    ctx.moveTo(7, 0.5);
    ctx.lineTo(5.6, -2.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-1.2, 0, 4.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-1.2, 0, 2.2, Math.PI * 0.2, Math.PI * 1.7);
    ctx.stroke();
  }
  ctx.restore();
}

function dibujarPremios() {
  for (const premio of premios) dibujarFicha(premio.tipo, premio.x, premio.y, PREMIOS.radio);
}

// Premios activos con duración: su ficha en pequeño y una barra que se va vaciando.
function dibujarEfectos() {
  const anchoBarra = 44;
  const y = TECHO + 14;
  let x = 12;
  for (const tipo in efectos) {
    if (efectos[tipo] <= 0) continue;
    dibujarFicha(tipo, x + 8, y, 8);
    ctx.fillStyle = COLORES.linea;
    rectanguloRedondeado(x + 21, y - 2.5, anchoBarra, 5, 2.5);
    ctx.fill();
    const lleno = anchoBarra * (efectos[tipo] / PREMIOS.tipos[tipo].segundos);
    ctx.fillStyle = PREMIOS.tipos[tipo].color;
    rectanguloRedondeado(x + 21, y - 2.5, Math.max(5, lleno), 5, 2.5);
    ctx.fill();
    x += 80;
  }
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

function dibujarIconoPausa(cx, cy) {
  ctx.fillStyle = COLORES.texto;
  if (estado === 'pausa') {
    // En pausa enseña un triángulo: "seguir"
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 7);
    ctx.lineTo(cx + 7, cy);
    ctx.lineTo(cx - 5, cy + 7);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(cx - 6, cy - 7, 4, 14);
    ctx.fillRect(cx + 2, cy - 7, 4, 14);
  }
}

function dibujarIconoSonido(cx, cy) {
  // Altavoz
  ctx.fillStyle = COLORES.texto;
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy - 3);
  ctx.lineTo(cx - 6, cy - 3);
  ctx.lineTo(cx - 1, cy - 8);
  ctx.lineTo(cx - 1, cy + 8);
  ctx.lineTo(cx - 6, cy + 3);
  ctx.lineTo(cx - 10, cy + 3);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  if (silencio) {
    // Sin sonido: un aspa de color junto al altavoz
    ctx.strokeStyle = COLORES.filas[0];
    ctx.beginPath();
    ctx.moveTo(cx + 3, cy - 4);
    ctx.lineTo(cx + 10, cy + 4);
    ctx.moveTo(cx + 10, cy - 4);
    ctx.lineTo(cx + 3, cy + 4);
    ctx.stroke();
  } else {
    // Con sonido: dos ondas
    ctx.strokeStyle = COLORES.texto;
    ctx.beginPath();
    ctx.arc(cx, cy, 5, -Math.PI / 4, Math.PI / 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 9, -Math.PI / 4, Math.PI / 4);
    ctx.stroke();
  }
}

function dibujarBotones() {
  const cy = (TECHO - 2) / 2;
  for (const boton of BOTONES) {
    const cx = boton.x + boton.ancho / 2;
    // El de pausa solo sirve con la bola en juego; el resto del tiempo se ve apagado
    const disponible = boton.nombre === 'silencio' || estado === 'jugando' || estado === 'pausa';
    ctx.globalAlpha = disponible ? 1 : 0.35;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.07)';
    rectanguloRedondeado(cx - 17, cy - 15, 34, 30, 7);
    ctx.fill();
    ctx.strokeStyle = COLORES.linea;
    ctx.lineWidth = 1;
    ctx.stroke();
    if (boton.nombre === 'pausa') dibujarIconoPausa(cx, cy);
    else dibujarIconoSonido(cx, cy);
    ctx.globalAlpha = 1;
  }
}

function dibujarMarcador() {
  // Puntos
  texto('PUNTOS', 12, 13, 9, COLORES.textoSuave, 'bold', 'left');
  texto(String(puntos), 12, 30, 17, COLORES.texto, 'bold', 'left');

  // Nivel
  texto('NIVEL', 118, 13, 9, COLORES.textoSuave);
  texto(`${nivel + 1} / ${NIVELES.length}`, 118, 30, 17, COLORES.texto);

  // Vidas: una bolita por vida; las perdidas se ven apagadas
  const huecos = Math.max(VIDAS_INICIALES, vidas);
  texto('VIDAS', 206, 13, 9, COLORES.textoSuave);
  for (let i = 0; i < huecos; i++) {
    const x = 206 + (i - (huecos - 1) / 2) * 13;
    dibujarBolita(x, 30, 4.5, i < vidas ? COLORES.bola : COLORES.linea);
  }

  dibujarBotones();

  // Línea del techo
  ctx.fillStyle = COLORES.linea;
  ctx.fillRect(0, TECHO - 2, ANCHO, 2);
}

// Oscurece el campo para que el texto de encima se lea bien.
function dibujarVelo() {
  ctx.fillStyle = COLORES.velo;
  ctx.fillRect(0, TECHO, ANCHO, alto - TECHO);
}

// Dónde va la casilla de un nivel en el selector de la pantalla de inicio (numero 0 = nivel 1).
function casillaDeNivel(numero) {
  const total = NIVELES.length * SELECTOR.lado + (NIVELES.length - 1) * SELECTOR.hueco;
  return {
    x: (ANCHO - total) / 2 + numero * (SELECTOR.lado + SELECTOR.hueco),
    y: alto * 0.4 + 22,
    lado: SELECTOR.lado,
  };
}

function dibujarCandado(cx, cy) {
  // El arco de arriba
  ctx.strokeStyle = COLORES.textoSuave;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 5.5, cy + 1);
  ctx.lineTo(cx - 5.5, cy - 3);
  ctx.arc(cx, cy - 3, 5.5, Math.PI, 0);
  ctx.lineTo(cx + 5.5, cy + 1);
  ctx.stroke();
  // El cuerpo
  ctx.fillStyle = COLORES.textoSuave;
  rectanguloRedondeado(cx - 8.5, cy, 17, 13, 3);
  ctx.fill();
}

// Selector de niveles: una casilla por nivel. Las de los niveles a los que ya se ha llegado
// tienen su color y su número en grande; las demás salen apagadas y con un candado.
function dibujarSelector() {
  for (let numero = 0; numero < NIVELES.length; numero++) {
    const { x, y, lado } = casillaDeNivel(numero);
    const centroX = x + lado / 2;
    if (numero + 1 <= nivelAlcanzado) {
      dibujarBloque(x, y, lado, lado, COLORES.filas[numero % COLORES.filas.length], 7);
      texto(String(numero + 1), centroX, y + lado / 2 + 1, 28, COLORES.fondoAbajo);
    } else {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
      rectanguloRedondeado(x, y, lado, lado, 7);
      ctx.fill();
      ctx.strokeStyle = COLORES.linea;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      dibujarCandado(centroX, y + lado / 2 - 9);
      texto(String(numero + 1), centroX, y + lado - 12, 13, COLORES.textoSuave);
    }
  }
}

function dibujarPantallaInicio() {
  const logoY = alto * 0.22;
  dibujarLogo(logoY);
  texto(`Récord: ${record}`, ANCHO / 2, logoY + 58, 17, COLORES.textoSuave, '600');
  textoQueLate('Elige nivel', alto * 0.4);
  dibujarSelector();

  // Indicación de cómo instalarlo (solo si se ha abierto en el navegador de un móvil)
  avisoInstalar.forEach((linea, i) => {
    const ultima = i === avisoInstalar.length - 1;
    texto(linea, ANCHO / 2, alto * 0.4 + 124 + i * 19, 13, ultima ? COLORES.texto : COLORES.textoSuave, '600');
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
  textoQueLate('Toca para seguir', centroY + 62);
}

function dibujar() {
  // El dibujo se estira para ocupar exactamente el lienzo, sea cual sea su resolución
  ctx.setTransform(lienzo.width / ANCHO, 0, 0, lienzo.height / alto, 0, 0);

  dibujarFondo();

  if (estado === 'inicio') {
    dibujarPantallaInicio();
    dibujarPala();
    dibujarBolas();
    return;
  }

  dibujarMarcador();
  dibujarLadrillos();
  dibujarChispas();
  dibujarEfectos();
  dibujarPremios();
  dibujarRayos();
  dibujarPala();
  dibujarBolas();

  if (estado === 'listo') dibujarAvisoDeSaque();
  if (estado === 'pausa') dibujarAviso('Pausa', 'Toca para seguir');
  if (estado === 'nivelSuperado') dibujarAviso(`¡Nivel ${nivel + 1} superado!`, 'Toca para seguir');
  if (estado === 'finPartida') dibujarFinal('Fin de partida');
  if (estado === 'victoria') dibujarFinal('¡Has ganado!');
}

// ---------- CONTROL CON EL DEDO (o con el ratón en el ordenador) ----------

// Dónde está el dedo, en unidades de juego.
function puntoDeJuego(evento) {
  const borde = lienzo.getBoundingClientRect();
  return {
    x: (evento.clientX - borde.left) / escala,
    y: (evento.clientY - borde.top) / escala,
  };
}

// Si el dedo está sobre un botón de la franja de arriba, devuelve su nombre.
function botonEn(evento) {
  if (estado === 'inicio') return null;  // en la pantalla de inicio no hay botones
  const punto = puntoDeJuego(evento);
  if (punto.y < 0 || punto.y > TECHO) return null;
  const boton = BOTONES.find((b) => punto.x >= b.x && punto.x <= b.x + b.ancho);
  return boton ? boton.nombre : null;
}

function pulsarBoton(nombre) {
  if (nombre === 'silencio') {
    silencio = !silencio;
    guardarSilencio();
    if (!silencio) sonar.pala();  // un pitido para confirmar que vuelve a sonar
  } else if (nombre === 'pausa') {
    if (estado === 'jugando') estado = 'pausa';
    else if (estado === 'pausa') estado = 'jugando';
  }
}

function moverPala(evento) {
  pala.x = limitar(puntoDeJuego(evento).x, anchoPala / 2, ANCHO - anchoPala / 2);
}

// Qué pasa al tocar la pantalla (al levantar el dedo), según el momento del juego.
// estadoAlPulsar: en qué momento estaba el juego cuando ese dedo se apoyó.
function tocar(estadoAlPulsar) {
  if (performance.now() < toqueBloqueadoHasta) return;
  // En la pantalla de inicio la partida empieza al tocar una casilla de nivel (ver alSoltar)
  if (estado === 'finPartida' || estado === 'victoria') volverAlInicio();
  else if (estado === 'listo') lanzarBola();
  else if (estado === 'nivelSuperado') cargarNivel(nivel + 1);
  // De la pausa se sale con un toque completo hecho durante la pausa. Así, levantar el
  // dedo que movía la pala justo después de pausar no reanuda la partida sin querer.
  else if (estado === 'pausa' && estadoAlPulsar === 'pausa') estado = 'jugando';
  // Jugando: levantar el dedo suelta la bola que la pala pegajosa tenga pegada.
  else if (estado === 'jugando') soltarBolasPegadas();
}

// En la pantalla de inicio: sobre qué casilla de nivel está el dedo (0 = nivel 1), o null.
// La zona que responde es un poco más grande que la casilla, para que sea fácil acertar.
function casillaDeNivelEn(evento) {
  if (estado !== 'inicio') return null;
  const punto = puntoDeJuego(evento);
  const margen = SELECTOR.hueco / 2;
  for (let numero = 0; numero < NIVELES.length; numero++) {
    const { x, y, lado } = casillaDeNivel(numero);
    if (
      punto.x >= x - margen && punto.x <= x + lado + margen &&
      punto.y >= y - margen && punto.y <= y + lado + margen
    ) {
      return numero;
    }
  }
  return null;
}

// Empieza la partida en el nivel de la casilla tocada, si ya se ha llegado a él.
function elegirNivel(numero) {
  if (performance.now() < toqueBloqueadoHasta) return;
  if (numero + 1 > nivelAlcanzado) {
    sonar.irrompible();  // casilla con candado: un "tin" y nada más
    return;
  }
  sonar.pala();
  nuevaPartida(numero);
}

// Qué estaba pasando cuando cada dedo se apoyó en la pantalla.
const pulsaciones = new Map();

function alPulsar(evento) {
  const boton = botonEn(evento);
  pulsaciones.set(evento.pointerId, { estado, boton, casilla: casillaDeNivelEn(evento) });
  if (!boton) moverPala(evento);
}

function alMover(evento) {
  const pulsacion = pulsaciones.get(evento.pointerId);
  if (pulsacion && pulsacion.boton) return;  // ese dedo está en un botón: no mueve la pala
  moverPala(evento);
}

function alSoltar(evento) {
  const pulsacion = pulsaciones.get(evento.pointerId);
  pulsaciones.delete(evento.pointerId);
  if (pulsacion && pulsacion.boton) {
    // El botón solo cuenta si el dedo se levanta sobre el mismo botón
    if (botonEn(evento) === pulsacion.boton) pulsarBoton(pulsacion.boton);
    return;
  }
  if (estado === 'inicio') {
    // La casilla solo cuenta si el dedo se apoya y se levanta sobre la misma
    const casilla = casillaDeNivelEn(evento);
    if (pulsacion && casilla !== null && casilla === pulsacion.casilla) elegirNivel(casilla);
    return;
  }
  tocar(pulsacion ? pulsacion.estado : estado);
}

// El sonido se activa con cualquier toque (va antes que lo demás para que esté listo a tiempo).
for (const tipo of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) {
  window.addEventListener(tipo, activarSonido);
}

window.addEventListener('pointerdown', alPulsar);
window.addEventListener('pointermove', alMover);
window.addEventListener('pointerup', alSoltar);
window.addEventListener('pointercancel', (evento) => pulsaciones.delete(evento.pointerId));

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
colocarBolaEnPala(bolas[0]);
bloquearToque(300);
requestAnimationFrame((instante) => {
  instanteAnterior = instante;
  requestAnimationFrame(ciclo);
});
