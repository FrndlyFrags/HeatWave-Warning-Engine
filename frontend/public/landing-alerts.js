async function loadHeatAlerts() {
  const banner = document.querySelector("#alertBanner");

  try {
    const response = await fetch("/api/wards?hour=14");
    const wards = await response.json();

    const highRiskWards = wards
      .filter((ward) => ward.assessment.tier.level >= 4)
      .sort((a, b) => b.assessment.htsi - a.assessment.htsi);

    if (highRiskWards.length === 0) {
      return;
    }

    const wardNames = highRiskWards
      .slice(0, 3)
      .map((ward) => {
        return `${ward.name} (Tier ${ward.assessment.tier.level})`;
      })
      .join(" · ");

    banner.style.display = "block";

    banner.innerHTML = `
      <div style="display:flex;gap:15px;align-items:center;justify-content:space-between;flex-wrap:wrap">
        <div>
          <b style="color:#ff8ec2">⚠ HEATWAVE ALERT</b><br>
          <span style="font-size:14px">
            High thermal-risk wards: ${wardNames}
          </span>
        </div>

        <button
          id="enableAlerts"
          style="
            border:1px solid #ff8ec2;
            border-radius:6px;
            background:#51152f;
            color:#fff;
            padding:9px 12px;
            cursor:pointer;
          "
        >
          Enable alerts
        </button>
      </div>
    `;

    document
      .querySelector("#enableAlerts")
      .addEventListener("click", () => {
        enableBrowserAlerts(highRiskWards);
      });
  } catch (error) {
    console.log("Heat alerts could not be loaded.");
  }
}

function enableBrowserAlerts(highRiskWards) {
  if (!("Notification" in window)) {
    alert("Browser notifications are not supported on this device.");
    return;
  }

  Notification.requestPermission().then((permission) => {
    if (permission !== "granted") {
      alert("Notifications were not enabled.");
      return;
    }

    const highestRiskWard = highRiskWards[0];

    new Notification("ThermaEngine Heatwave Alert", {
      body:
        `${highestRiskWard.name}: ` +
        `Tier ${highestRiskWard.assessment.tier.level} ` +
        `${highestRiskWard.assessment.tier.label} heat risk. ` +
        `HTSI ${highestRiskWard.assessment.htsi}/100.`
    });

    alert("Heat-risk notifications are enabled for this browser session.");
  });
}

loadHeatAlerts();