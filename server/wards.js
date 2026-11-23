const wardRows = [
  ["DEL-MCD-064", "Wazirpur Industrial Area", 28.70, 77.17, 250000, 42000, 9, 62, 2.8, 68, 43.8, 31, 1.4, 980, 2.4, 0.62],
  ["DEL-MCD-082", "Seelampur & Jaffrabad", 28.67, 77.27, 220000, 51000, 7, 49, 4, 52, 43.4, 35, 1.1, 940, 2.7, 0.73],
  ["DEL-MCD-028", "Chandni Chowk & Old Delhi", 28.65, 77.23, 180000, 59000, 8, 44, 3, 48, 43.6, 32, 1, 920, 2.9, 0.78],
  ["DEL-NDMC-012", "Chanakyapuri & Lutyens Ridge", 28.59, 77.19, 66000, 8500, 14, 18, 44.6, 8, 43.8, 27, 2.7, 900, 1.2, 0.35],
  ["DEL-MCD-093", "Anand Vihar Transit Terminal", 28.65, 77.32, 150000, 28000, 8, 38, 7, 39, 43.5, 34, 1.6, 970, 2.1, 0.88],
  ["DEL-MCD-104", "Dwarka Sub-City Grid", 28.57, 77.05, 195000, 16500, 10, 32, 13, 24, 42.6, 29, 2.2, 910, 1.6, 0.61],
  ["DEL-MCD-142", "Okhla Industrial Phase I & II", 28.54, 77.28, 210000, 31000, 8, 58, 5, 57, 44, 32, 1.2, 990, 2.5, 0.55],
  ["DEL-MCD-051", "Rohini North Basin", 28.74, 77.10, 190000, 19000, 11, 30, 15, 22, 42.7, 28, 2.3, 870, 1.3, 0.38],
  ["DEL-MCD-018", "Narela Agro-Industrial", 28.85, 77.09, 120000, 9000, 9, 43, 11, 35, 43.1, 30, 2, 930, 1.8, 0.32],
  ["DEL-MCD-035", "Karol Bagh Commercial Core", 28.65, 77.19, 185000, 41000, 10, 40, 6, 41, 43.7, 33, 1.1, 950, 2.3, 0.82],
  ["DEL-MCD-071", "Shahdara Old Settlement", 28.68, 77.29, 205000, 38500, 9, 47, 5, 45, 43.5, 35, 1, 930, 2.4, 0.64],
  ["DEL-MCD-119", "Najafgarh Rural-Urban Fringe", 28.61, 76.99, 105000, 6100, 12, 36, 18, 29, 42.5, 26, 2.6, 890, 1.2, 0.26],
  ["DEL-MCD-155", "Bawana Industrial Cluster", 28.80, 77.04, 130000, 7600, 8, 60, 7, 61, 43.7, 29, 1.7, 960, 1.9, 0.31],
  ["DEL-MCD-088", "Mayur Vihar Residential", 28.61, 77.30, 175000, 25000, 12, 25, 17, 19, 42.8, 32, 1.8, 900, 1.4, 0.54],
  ["DEL-MCD-130", "Kalkaji & Govindpuri", 28.54, 77.26, 195000, 34500, 8, 51, 5, 54, 43.9, 34, 1.2, 970, 2.6, 0.50],
  ["DEL-MCD-042", "Patel Nagar & Shadipur", 28.65, 77.17, 165000, 32000, 11, 39, 8, 36, 43.3, 31, 1.3, 920, 2.1, 0.76],
  ["DEL-MCD-160", "Sarita Vihar & Madanpur Khadar", 28.51, 77.29, 140000, 18000, 10, 45, 12, 42, 43.2, 33, 1.5, 940, 1.8, 0.42],
  ["DEL-MCD-058", "Pitampura Urban Sector", 28.70, 77.13, 155000, 22000, 13, 27, 20, 20, 42.4, 29, 2, 880, 1.4, 0.48],
  ["DEL-MCD-101", "Janakpuri West Corridor", 28.62, 77.09, 170000, 24500, 12, 29, 16, 22, 42.6, 30, 2, 890, 1.5, 0.71],
  ["DEL-MCD-172", "Mehrauli Informal Settlements", 28.52, 77.18, 115000, 12500, 10, 54, 14, 49, 43.3, 29, 1.8, 930, 2, 0.36],
  ["DEL-NDMC-007", "Civil Lines & Delhi Ridge", 28.68, 77.22, 76000, 7000, 16, 19, 47, 11, 41.8, 27, 2.9, 820, 1.1, 0.29],
  ["DEL-MCD-110", "Alipur Agricultural Border", 28.80, 77.15, 95000, 5200, 11, 48, 22, 40, 42.9, 27, 2.5, 900, 1.4, 0.22]
];

export const wards = wardRows.map((row) => {
  const [
    id,
    name,
    lat,
    lng,
    population,
    density_km2,
    elderly_pct,
    outdoor_worker_pct,
    canopy_pct,
    tin_roof_pct,
    base_temp,
    humidity,
    wind_ms,
    solar_wm2,
    canyon_ratio,
    transit_friction
  ] = row;

  return {
    id,
    name,
    lat,
    lng,
    population,
    density_km2,
    elderly_pct,
    outdoor_worker_pct,
    canopy_pct,
    tin_roof_pct,
    base_temp,
    humidity,
    wind_ms,
    solar_wm2,
    canyon_ratio,
    transit_friction
  };
});