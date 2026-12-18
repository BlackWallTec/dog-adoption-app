/* Aplica el tema antes de pintar. JS/utils/tema.js usa la misma clave "qa-tema". */
(function aplicarTemaInicial() {
  try {
    if (localStorage.getItem("qa-tema") === "oscuro") {
      document.documentElement.dataset.tema = "oscuro";
    }
  } catch {
    /* Sin almacenamiento el panel se queda en claro. */
  }
})();
