// The school week starts on Saturday night at tzeit hakochavim in Jerusalem.
// A week is identified by the date ('YYYY-MM-DD') of its Sunday.

/** Tzeit hakochavim: the centre of the sun this many degrees below the horizon, in the evening. */
export const TZEIT_DEGREES = 8.5;

const JERUSALEM = { latitude: 31.778, longitude: 35.2137 };
const DAY_MS = 86_400_000;
const rad = (deg) => (deg * Math.PI) / 180;
const deg = (r) => (r * 180) / Math.PI;

/** Sun declination (degrees) and equation of time (minutes) at an instant. NOAA solar equations. */
function sunPosition(ms) {
  const c = (ms / DAY_MS + 2440587.5 - 2451545) / 36525; // Julian centuries since J2000
  const meanLong = (280.46646 + c * (36000.76983 + c * 0.0003032)) % 360;
  const anomaly = rad(357.52911 + c * (35999.05029 - 0.0001537 * c));
  const eccentricity = 0.016708634 - c * (0.000042037 + 0.0000001267 * c);
  const center = Math.sin(anomaly) * (1.914602 - c * (0.004817 + 0.000014 * c))
    + Math.sin(2 * anomaly) * (0.019993 - 0.000101 * c)
    + Math.sin(3 * anomaly) * 0.000289;
  const node = rad(125.04 - 1934.136 * c);
  const apparentLong = rad(meanLong + center - 0.00569 - 0.00478 * Math.sin(node));
  const meanObliquity = 23 + (26 + (21.448 - c * (46.815 + c * (0.00059 - c * 0.001813))) / 60) / 60;
  const obliquity = rad(meanObliquity + 0.00256 * Math.cos(node));
  const y = Math.tan(obliquity / 2) ** 2;
  const l = rad(meanLong);
  const equationOfTime = 4 * deg(
    y * Math.sin(2 * l) - 2 * eccentricity * Math.sin(anomaly)
    + 4 * eccentricity * y * Math.sin(anomaly) * Math.cos(2 * l)
    - 0.5 * y * y * Math.sin(4 * l) - 1.25 * eccentricity ** 2 * Math.sin(2 * anomaly),
  );
  return { declination: deg(Math.asin(Math.sin(obliquity) * Math.sin(apparentLong))), equationOfTime };
}

/** The instant of tzeit hakochavim in Jerusalem on a date. It is in UTC, so daylight saving cannot shift it. */
export function tzeit(date) {
  const midnight = Date.parse(`${date}T00:00:00Z`);
  const lat = rad(JERUSALEM.latitude);
  let time = midnight + 17 * 3_600_000; // first guess, then refine the sun's position at the result
  for (let i = 0; i < 3; i += 1) {
    const { declination, equationOfTime } = sunPosition(time);
    const dec = rad(declination);
    const hourAngle = deg(Math.acos(
      (Math.cos(rad(90 + TZEIT_DEGREES)) - Math.sin(lat) * Math.sin(dec)) / (Math.cos(lat) * Math.cos(dec)),
    ));
    const minutes = 720 - 4 * JERUSALEM.longitude - equationOfTime + 4 * hourAngle;
    time = midnight + minutes * 60_000;
  }
  return new Date(time);
}

export const addDays = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** 0 = Sunday, for a 'YYYY-MM-DD' date. */
export const weekday = (date) => new Date(`${date}T00:00:00Z`).getUTCDay();

const jerusalemDate = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Jerusalem', year: 'numeric', month: '2-digit', day: '2-digit' });

/**
 * The week running at `now`, and the lesson day within it:
 * 0 = motzaei shabbat, 1 = Sunday ... 6 = Friday, null = Shabbat.
 */
export function currentWeek(now) {
  const date = jerusalemDate.format(now);
  const dow = weekday(date);
  if (dow !== 6) return { week: addDays(date, -dow), today: dow + 1 };
  if (now >= tzeit(date)) return { week: addDays(date, 1), today: 0 };
  return { week: addDays(date, -6), today: null };
}
