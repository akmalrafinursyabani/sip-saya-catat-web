import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { getApiBaseUrl } from "./api/client.js";
import App from "./App.jsx";
import "./index.css";
import { devLog } from "./utils/devLogger.js";

devLog.info("Boot", "Web Dashboard initialized", {
  apiBaseUrl: getApiBaseUrl(),
});

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
