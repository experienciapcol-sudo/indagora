import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import AppCaso from "./caso/AppCaso";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <AppCaso />
  </StrictMode>,
);
