let map3d = null;
let overlay = null;

function create3DOverlay() {
  overlay = document.createElement("div");

  overlay.innerHTML = `
    <div
      style="
        position:fixed;
        inset:0;
        z-index:9999;
        background:#07101dee;
        padding:20px;
      "
    >
      <div
        style="
          height:100%;
          border:1px solid #42d9ff;
          border-radius:10px;
          overflow:hidden;
          position:relative;
        "
      >
        <button
          id="close3d"
          style="
            position:absolute;
            top:14px;
            right:14px;
            z-index:2;
            background:#101827;
            color:white;
            border:1px solid #42d9ff;
            border-radius:6px;
            padding:10px 14px;
            cursor:pointer;
          "
        >
          Close 3D Map
        </button>

        <div
          style="
            position:absolute;
            top:16px;
            left:16px;
            z-index:2;
            background:#07101ddd;
            color:#e7eefb;
            padding:10px 14px;
            border-radius:6px;
            font-family:Arial;
          "
        >
          <b>THERMAENGINE · 3D RISK MAP</b><br>
          <small>Rotate, tilt, zoom and inspect Delhi buildings.</small>
        </div>

        <div id="map3d" style="height:100%;width:100%;"></div>
      </div>
    </div>
  `;

  document.body.appendChild(overlay);

  document.querySelector("#close3d").addEventListener("click", close3DMap);
}

function open3DMap() {
  const container = document.getElementById("realMap");

  if (!container) return;

  // Remove existing Leaflet map
  if (window.state?.leafletMap) {
    window.state.leafletMap.remove();
    window.state.leafletMap = null;
  }

  // Clear the same map container
  container.innerHTML = "";

  // Create 3D map INSIDE the existing map area
  const map3d = new maplibregl.Map({
    container: "realMap",
    style: "https://tiles.openfreemap.org/styles/liberty",
    center: [77.209, 28.6139],
    zoom: 10.5,
    pitch: 55,
    bearing: -15
  });

  map3d.addControl(
    new maplibregl.NavigationControl(),
    "top-right"
  );

  window.heatwave3DMap = map3d;
}

function close3DMap() {
  if (overlay) {
    overlay.style.display = "none";
  }
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("#toggle3d");

  if (button) {
    event.preventDefault();
    open3DMap();
  }
});