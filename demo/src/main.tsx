import React from "react";
import ReactDOM from "react-dom/client";
import { App } from "./App";
import { bootstrapSDK } from "./sdk-bootstrap";
import "./styles.css";

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

// Bootstrap the SDK after the first paint so the host is mounted.
// In a real customer integration this would be a single <script> tag.
requestAnimationFrame(() => {
  requestAnimationFrame(() => bootstrapSDK());
});
