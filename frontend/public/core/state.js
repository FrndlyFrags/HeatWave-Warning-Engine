/* Single shared state object. ES module object reference is shared
   across every view/component module that imports `state`, so mutating
   a property here is visible everywhere (identical to the old app.js
   module-level object). */

export const state = {
  wards: [],
  selectedWardId: "DEL-MCD-064",
  hour: 14,
  currentView: "map",
  mapMode: "2d", // '2d' | '3d'
  heatwaveSimulation: false,
  leafletMap: null,
  maplibreMap: null,
  userMarker: null,
  userLocation: null,

  // Live weather
  weather: null,
  weatherLoading: false,
  weatherError: null,

  // Timers — tracked for cleanup
  _mapClockTimer: null,
  _weatherPollTimer: null,
  _sidebarClockTimer: null,
};

/* Admin authorization. Credentials live on the server; the client only
   stores the issued token. */
export const admin = {
  authorized: false,
  token: null,
};

/* Derived helpers. */
export function selectedWard() {
  return state.wards.find((ward) => ward.id === state.selectedWardId);
}