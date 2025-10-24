import React from "react";
import ReactDOM from "react-dom/client";
import MasonryDynamic from "./MasonryDynamic";

const rootElement = document.getElementById("root");

if (!rootElement) {
  throw new Error("Root element #root not found");
}

ReactDOM.createRoot(rootElement).render(
  <React.StrictMode>
    <MasonryDynamic />
  </React.StrictMode>
);
