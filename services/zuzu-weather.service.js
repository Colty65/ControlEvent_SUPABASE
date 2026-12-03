import { normalizedIntentText } from './zuzu-turn-intent.service.js';

function eventLocation(event) {
  return String(event.localidad || event.municipio || event.ciudad || event.ubicacion ||
    String(event.descripcion || '').match(/^\s*(?:localidad|municipio|ciudad|ubicaci[oó]n)\s*:\s*([^\r\n]+)/im)?.[1] || '').trim();
}

function isoDate(raw) {
  const match = String(raw || '').match(/^(\d{4}-\d{2}-\d{2})(?:$|T)/);
  const local = String(raw || '').match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  const iso = match?.[1] || (local && [local[3], local[2].padStart(2, '0'), local[1].padStart(2, '0')].join('-'));
  if (!iso) return '';
  const date = new Date(iso);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === iso ? iso : '';
}

function todayIn(timeZone, now) {
  const date = new Date(now || Date.now());
  const format = zone => new Intl.DateTimeFormat('en-CA', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
  try { return format(timeZone || 'Europe/Madrid'); } catch { return format('Europe/Madrid'); }
}

async function getJson(url, signal) {
  const timeout = AbortSignal.timeout(4500);
  const response = await fetch(url, { signal: signal ? AbortSignal.any([signal, timeout]) : timeout });
  if (!response.ok) throw new Error('Open-Meteo HTTP ' + response.status);
  return response.json();
}

function coordinates(latitude, longitude) {
  if (latitude == null || longitude == null || latitude === '' || longitude === '') return null;
  const lat = Number(latitude), lon = Number(longitude);
  return Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? [lat, lon] : null;
}

async function locate(event, location, signal) {
  const registered = coordinates(event.latitud ?? event.latitude, event.longitud ?? event.longitude);
  if (registered) return registered;
  const configured = process.env.CONTROLEVENT_WEATHER_PLACE || process.env.WEATHER_PLACE;
  if (configured && normalizedIntentText(configured) === normalizedIntentText(location)) {
    const point = coordinates(process.env.CONTROLEVENT_WEATHER_LAT || process.env.WEATHER_LAT,
      process.env.CONTROLEVENT_WEATHER_LON || process.env.WEATHER_LON);
    if (point) return point;
  }

  const [town, ...qualifiers] = location.split(',').map(part => part.trim()).filter(Boolean);
  if (!town) return null;
  const query = new URLSearchParams({ name: town, count: '100', language: 'es' });
  const result = await getJson('https://geocoding-api.open-meteo.com/v1/search?' + query, signal);
  const places = (Array.isArray(result.results) ? result.results : []).filter(place => {
    const regions = [place.admin1, place.admin2, place.admin3, place.admin4, place.country, place.country_code].map(normalizedIntentText);
    return normalizedIntentText(place.name) === normalizedIntentText(town) &&
      qualifiers.every(region => regions.includes(normalizedIntentText(region)));
  });
  return places.length === 1 ? coordinates(places[0].latitude, places[0].longitude) : null;
}

export async function v61ForecastForEvent(event, question, now, timezone, signal) {
  const location = eventLocation(event);
  if (!location) return { status: 'insufficient_data', answer: 'El evento no tiene una localidad registrada. Confirma la localidad, incluida la provincia si hay varios municipios con el mismo nombre.' };
  const today = todayIn(timezone, now);
  const statedDates = String(question).match(/\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{4})\b/g) || [];
  const normalized = normalizedIntentText(question);
  const relativeDay = /\bpasado manana\b/.test(normalized) ? 2 : /\bmanana\b/.test(normalized) ? 1 : /\bhoy\b/.test(normalized) ? 0 : null;
  const dayOffset = (date, offset) => new Date(Date.parse(date) + offset * 86400000).toISOString().slice(0, 10);
  const start = statedDates.length ? isoDate(statedDates[0])
    : relativeDay == null ? isoDate(event.fechaIni) : dayOffset(today, relativeDay);
  const end = statedDates.length > 1 ? isoDate(statedDates[1]) : start;
  if (!start || !end || end < start || statedDates.length > 2) {
    return { status: 'insufficient_data', answer: 'Indica una fecha válida de previsión para ' + location + ' en formato DD/MM/AAAA.' };
  }
  if (start < today || end > dayOffset(today, 15)) {
    return { status: 'source_unavailable', answer: 'Open-Meteo no ofrece previsión para ' + location + ' en ' +
      (start === end ? start : start + ' a ' + end) + '. Consulta el pronóstico dentro de los 16 días previos.' };
  }
  try {
    const point = await locate(event, location, signal);
    if (!point) return { status: 'ambiguous', answer: 'No pude verificar una ubicación única para «' + location + '». Confirma el municipio y la provincia o el país.' };
    const query = new URLSearchParams({ latitude: point[0], longitude: point[1], start_date: start, end_date: end,
      daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max', timezone: 'auto' });
    const data = (await getJson('https://api.open-meteo.com/v1/forecast?' + query, signal)).daily || {};
    const fields = { 'Temp. máx. (°C)': 'temperature_2m_max', 'Temp. mín. (°C)': 'temperature_2m_min',
      'Prob. lluvia (%)': 'precipitation_probability_max', 'Viento máx. (km/h)': 'wind_speed_10m_max' };
    const rows = (Array.isArray(data.time) ? data.time : []).flatMap((date, index) => {
      if (!isoDate(date) || date < start || date > end) return [];
      const numbers = Object.entries(fields).map(([label, key]) => [label, data[key]?.[index]]);
      if (numbers.every(([, value]) => !Number.isFinite(value))) return [];
      return [{ Fecha: date, ...Object.fromEntries(numbers.map(([label, value]) => [label, Number.isFinite(value) ? value : 'Sin dato'])) }];
    });
    if (!rows.length) throw new Error('Missing forecast');
    const complete = rows.length === (Date.parse(end) - Date.parse(start)) / 86400000 + 1 &&
      rows.every(row => Object.values(row).every(value => value !== 'Sin dato'));
    const columns = ['Fecha', ...Object.keys(fields)];
    const series = columns.slice(1, 3).map(name => ({ name, values: rows.map(row => row[name]) }));
    return { status: complete ? 'ok' : 'insufficient_data', answer: 'Previsión de Open-Meteo para ' + location + ', ' +
      (start === end ? start : start + ' a ' + end) + '. ' + (complete ? '' : 'La fuente devolvió cobertura parcial. ')+
      'Fuente: https://open-meteo.com/',
      tables: [{ key: 'weather', title: 'Previsión · ' + location, columns, rows }],
      charts: series.every(item => item.values.every(Number.isFinite)) ? [{
        title: 'Temperaturas previstas', type: 'line', unit: '°C', labels: rows.map(row => row.Fecha),
        values: series[0].values, series
      }] : [] };
  } catch {
    return { status: 'source_unavailable', answer: 'No se pudo obtener una previsión verificable de Open-Meteo para ' + location +
      ' desde ' + start + '. Puedes consultar esa localidad y fecha en https://open-meteo.com/.' };
  }
}
