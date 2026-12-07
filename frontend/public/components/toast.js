/* Single toast system (shared by the dashboard). Mutates the shared
   state's _toastTimer so re-renders can clean it up. */
import { state } from "../core/state.js";

export function showToast(message, type = "info") {
  const toast = document.querySelector("#toast");
  if (!toast) return;
  const colors = { info: "rgba(66, 217, 255, 0.45)", success: "rgba(0, 255, 150, 0.55)", warning: "rgba(255, 180, 0, 0.55)", error: "rgba(255, 70, 70, 0.55)" };
  const dots = { info: "#00d9ff", success: "#00ff96", warning: "#ffb400", error: "#ff4646" };
  toast.innerHTML = `<div class="gps-status ${type}" style="border-color: ${colors[type]}"><span class="gps-status-dot" style="background: ${dots[type]}"></span>${message}</div>`;
  toast.classList.add("show");

  if (state._toastTimer) clearTimeout(state._toastTimer);
  state._toastTimer = setTimeout(() => {
    toast.classList.remove("show");
    state._toastTimer = null;
  }, 6000);
}

/* Backwards-compatible alias used by the admin "issue alert" handler. */
export const showGpsStatus = showToast;
