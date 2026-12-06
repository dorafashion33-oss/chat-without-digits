import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import AppErrorBoundary from "./components/AppErrorBoundary";
import "./index.css";
import { registerBuzzServiceWorker } from "./lib/registerSW";

const root = document.getElementById("root");

if (!root) throw new Error("Buzz root element is missing");

createRoot(root).render(
  <AppErrorBoundary>
    <App />
  </AppErrorBoundary>,
);

registerBuzzServiceWorker();
