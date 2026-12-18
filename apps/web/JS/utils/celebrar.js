// Estallido breve de patitas y confeti desde el centro de un elemento. Estilos en qa-celebration.css.

const PIEZAS = 14;
const DURACION_MS = 1100;

/** @param {HTMLElement} origen */
export function celebrar(origen) {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  origen.querySelector(".qa-celebracion")?.remove();
  const capa = document.createElement("span");
  capa.className = "qa-celebracion";
  capa.setAttribute("aria-hidden", "true");

  for (let i = 0; i < PIEZAS; i += 1) {
    const pieza = document.createElement("span");
    pieza.className = `qa-celebracion__pieza${i % 3 === 0 ? " qa-celebracion__pieza--huella" : ""}`;
    const angulo = (360 / PIEZAS) * i + (Math.random() * 16 - 8);
    pieza.style.setProperty("--angulo", `${angulo}deg`);
    pieza.style.setProperty("--distancia", `${44 + Math.random() * 30}px`);
    pieza.style.setProperty("--giro", `${Math.random() * 240 - 120}deg`);
    pieza.style.setProperty("--retraso", `${Math.random() * 80}ms`);
    capa.append(pieza);
  }

  origen.append(capa);
  window.setTimeout(() => capa.remove(), DURACION_MS);
}
