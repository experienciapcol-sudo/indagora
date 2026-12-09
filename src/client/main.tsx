import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";

// La interfaz del caso guiado es la de siempre; la anterior sigue en ?vista=anterior hasta que se
// retire (fase 8). Cada una carga su propio CSS en su propio pedazo, así no chocan los estilos.
const anterior = new URLSearchParams(window.location.search).get("vista") === "anterior";
const Interfaz = lazy(() => (anterior ? import("./App") : import("./caso/AppCaso")));

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Suspense fallback={null}>
      <Interfaz />
    </Suspense>
  </StrictMode>,
);
