/** Sunrise and sunset from the time zone alone. No location permission, nothing leaves the device. */
const ZONES: Record<string, [lat: number, lon: number]> = {
  'America/New_York': [40.7, -74],
  'America/Chicago': [41.9, -87.6],
  'America/Denver': [39.7, -105],
  'America/Phoenix': [33.4, -112],
  'America/Los_Angeles': [34, -118.2],
  'America/Anchorage': [61.2, -149.9],
  'Pacific/Honolulu': [21.3, -157.9],
  'America/Toronto': [43.7, -79.4],
  'America/Sao_Paulo': [-23.5, -46.6],
  'Europe/London': [51.5, -0.1],
  'Europe/Paris': [48.9, 2.4],
  'Europe/Berlin': [52.5, 13.4],
  'Asia/Kolkata': [22.6, 78],
  'Asia/Calcutta': [22.6, 78],
  'Asia/Dubai': [25.2, 55.3],
  'Asia/Singapore': [1.35, 103.8],
  'Asia/Tokyo': [35.7, 139.7],
  'Australia/Sydney': [-33.9, 151.2],
};

const RAD = Math.PI / 180;

export interface SunTimes {
  /** Local clock hours, 0–24. */
  sunrise: number;
  sunset: number;
}

export function sunTimes(date: Date, zone = Intl.DateTimeFormat().resolvedOptions().timeZone): SunTimes {
  const offsetHours = -new Date(date.getFullYear(), date.getMonth(), date.getDate(), 12).getTimezoneOffset() / 60;
  const [lat, lon] = ZONES[zone] ?? [40, offsetHours * 15];
  const dayOfYear = (Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) - Date.UTC(date.getFullYear(), 0, 0)) / 864e5;

  // NOAA's low-precision solar position, good to a few minutes.
  const g = ((2 * Math.PI) / 365) * (dayOfYear - 1);
  const eqTime =
    229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const cosH = Math.cos(90.833 * RAD) / (Math.cos(lat * RAD) * Math.cos(decl)) - Math.tan(lat * RAD) * Math.tan(decl);
  const halfDay = Math.acos(Math.min(1, Math.max(-1, cosH))) / RAD / 15;
  const noon = 12 - eqTime / 60 - lon / 15 + offsetHours;

  return { sunrise: noon - halfDay, sunset: noon + halfDay };
}
