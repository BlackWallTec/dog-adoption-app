// Ilustraciones de línea para estados vacíos. Los colores salen de qa-illustration.css.

const HUELLA = `
  <ellipse cx="12" cy="17" rx="5.5" ry="4.5"/>
  <ellipse cx="4.8" cy="10" rx="2.3" ry="3" transform="rotate(-20 4.8 10)"/>
  <ellipse cx="9.2" cy="5.2" rx="2.3" ry="3"/>
  <ellipse cx="14.8" cy="5.2" rx="2.3" ry="3"/>
  <ellipse cx="19.2" cy="10" rx="2.3" ry="3" transform="rotate(20 19.2 10)"/>`;

const DIBUJOS = {
  // Bandeja al día: perrito dormido
  dormido: `
    <ellipse class="qa-ilus__fondo" cx="60" cy="52" rx="52" ry="22"/>
    <path class="qa-ilus__linea" d="M14 62 H106"/>
    <path class="qa-ilus__cuerpo" d="M30 62 C28 46 46 36 68 36 C88 36 100 46 100 62 Z"/>
    <path class="qa-ilus__linea" d="M99 58 C108 56 110 47 104 45"/>
    <circle class="qa-ilus__cuerpo" cx="36" cy="51" r="13"/>
    <path class="qa-ilus__cuerpo" d="M29 41 C21 42 20 55 26 58 C30 56 31 47 29 41 Z"/>
    <path class="qa-ilus__linea" d="M36 52 q3 2.5 6 0"/>
    <circle class="qa-ilus__relleno" cx="24.5" cy="54.5" r="1.8"/>
    <path class="qa-ilus__linea qa-ilus__zeta" d="M52 22 h7 l-7 8 h7"/>
    <path class="qa-ilus__linea qa-ilus__zeta" d="M64 10 h5 l-5 6 h5"/>`,

  // Sin jornadas: calendario con huella
  calendario: `
    <ellipse class="qa-ilus__fondo" cx="60" cy="50" rx="50" ry="24"/>
    <path class="qa-ilus__linea" d="M14 64 H106"/>
    <rect class="qa-ilus__cuerpo" x="36" y="18" width="48" height="44" rx="7"/>
    <path class="qa-ilus__linea" d="M36 31 H84"/>
    <path class="qa-ilus__linea" d="M49 13 V23 M71 13 V23"/>
    <g class="qa-ilus__acento" transform="translate(50 36) scale(0.85)">${HUELLA}</g>`,

  // Filtros sin resultados: lupa olfateando
  busqueda: `
    <ellipse class="qa-ilus__fondo" cx="60" cy="50" rx="50" ry="24"/>
    <path class="qa-ilus__linea" d="M14 66 H106"/>
    <path class="qa-ilus__linea qa-ilus__grueso" d="M67 49 L82 63"/>
    <circle class="qa-ilus__cuerpo" cx="56" cy="38" r="18"/>
    <g class="qa-ilus__acento" transform="translate(47 29) scale(0.75)">${HUELLA}</g>
    <g class="qa-ilus__tenue" transform="translate(88 50) scale(0.45) rotate(-30 12 12)">${HUELLA}</g>
    <g class="qa-ilus__tenue" transform="translate(96 38) scale(0.38) rotate(-30 12 12)">${HUELLA}</g>`,

  // Catálogo vacío: casita con plato
  casita: `
    <ellipse class="qa-ilus__fondo" cx="60" cy="50" rx="50" ry="24"/>
    <path class="qa-ilus__linea" d="M14 64 H106"/>
    <path class="qa-ilus__cuerpo" d="M34 64 V38 L58 18 L82 38 V64 Z"/>
    <path class="qa-ilus__linea" d="M29 42 L58 16 L87 42"/>
    <path class="qa-ilus__puerta" d="M49 64 V52 a9 9 0 0 1 18 0 V64 Z"/>
    <path class="qa-ilus__cuerpo" d="M88 64 h16 l-3 -6 h-10 Z"/>
    <g class="qa-ilus__acento" transform="translate(52 27) scale(0.5)">${HUELLA}</g>`,
};

/**
 * @param {keyof typeof DIBUJOS} nombre
 * @returns {string}
 */
export function ilustracionHTML(nombre) {
  return `<svg class="qa-ilus" viewBox="0 0 120 76" aria-hidden="true" focusable="false">${DIBUJOS[nombre] ?? ""}</svg>`;
}

/**
 * @param {keyof typeof DIBUJOS} nombre
 * @returns {Element}
 */
export function crearIlustracion(nombre) {
  const plantilla = document.createElement("template");
  plantilla.innerHTML = ilustracionHTML(nombre);
  return /** @type {Element} */ (plantilla.content.firstElementChild);
}
