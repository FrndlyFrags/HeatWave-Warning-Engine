const DELHI_LAT = 28.6139;
const DELHI_LNG = 77.2090;

export async function getDelhiWeather() {
  const params = new URLSearchParams({
    latitude: DELHI_LAT,
    longitude: DELHI_LNG,

    current:
      "temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,shortwave_radiation",

    hourly:
      "temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation",

    timezone: "Asia/Kolkata",

    forecast_days: "3"
  });

  const url =
    `https://api.open-meteo.com/v1/forecast?${params.toString()}`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(
      `Weather API request failed: ${response.status}`
    );
  }

  const data = await response.json();

  return {
    source: "Open-Meteo",
    location: "Delhi",
    latitude: DELHI_LAT,
    longitude: DELHI_LNG,

    current: {
      temperature: data.current?.temperature_2m ?? null,
      humidity: data.current?.relative_humidity_2m ?? null,
      apparentTemperature:
        data.current?.apparent_temperature ?? null,
      windSpeed:
        data.current?.wind_speed_10m ?? null,
      solarRadiation:
        data.current?.shortwave_radiation ?? null,
      timestamp: data.current?.time ?? null
    },

    hourly: data.hourly ?? null
  };
}