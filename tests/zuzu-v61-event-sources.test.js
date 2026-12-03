import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApp } from '../server/app.js';
import { runZuzuVNextUserTurn } from '../services/event-ai.service.js';
import { signZuzuContext, trustedZuzuHistory } from '../services/zuzu-session.service.js';

const actor = { identificacion: 'qa-reader', nombre: 'Cuenta de pruebas', nivel: 'RW' };
const events = [
  { id: 'one', titulo: 'Jornada Alba', situacion: 'En curso', fechaIni: '2026-12-05', fechaFin: '2026-12-05',
    descripcion: 'Localidad: Mora, Toledo\nJornada solidaria con objetivo de recaudar fondos.' },
  { id: 'two', titulo: 'Jornada Brisa', situacion: 'Finalizado', fechaIni: '2025-08-03' }
];
const state = {
  eventos: events, personas: [{ id: 'p1', nombre: 'Manuel Ejemplo' }, { id: 'p2', nombre: 'Jesús Ejemplo' }],
  personAliases: [{ personaId: 'p1', alias: 'Pocholo', activo: true }, { personaId: 'p2', alias: 'Colty', activo: true }],
  colaboradores: [
    { id: 'c1', eventId: 'one', personaId: 'p1', importe: 50, numero: 1, estadoIngreso: 'Efectivo' },
    { id: 'c2', eventId: 'two', personaId: 'p1', importe: 20, numero: 1, estadoIngreso: 'Efectivo' },
    { id: 'c3', eventId: 'one', personaId: 'p2', importe: 75, numero: 1, estadoIngreso: 'Efectivo' },
    { id: 'c4', eventId: 'outside', personaId: 'p1', importe: 900, numero: 1, estadoIngreso: 'Efectivo' }
  ],
  compras: [{ id: 'buy', eventId: 'one', productoId: 'food', ticketDonacion: 'TK01', unidades: 2, precio: 3 },
    { id: 'gift', eventId: 'one', productoId: 'food', ticketDonacion: 'DONADO SOCIO', unidades: 3, precio: 3,
      donorRef: 'P:p1', donacionSituacion: 'Entregada' }],
  productos: [{ id: 'food', nombre: 'Alimento sintético', destino: 'Jornada' }], tiendas: [],
  hitos: [{ eventId: 'one', nombreHito: 'Punto informativo', cumplida: true }],
  lgs: [{ eventId: 'one', descripcion: 'Preparar el punto informativo', notas: 'Carteles listos para la jornada', cumplida: true }]
};

async function turn(prompt, options = {}) {
  let unexpectedBankReads = 0;
  const result = await runZuzuVNextUserTurn({ prompt, selectedEventId: 'one',
    stateOverride: structuredClone(state), usuarioLogado: actor,
    clientNowIso: '2026-12-03T11:00:00Z', clientTimeZone: 'Europe/Madrid',
    readBank: () => { unexpectedBankReads++; throw new Error('Unexpected bank read'); }, ...options });
  assert.equal(unexpectedBankReads, 0, 'This intent must not read bank data');
  return result;
}
function history(answer) {
  return [{ resultContext: answer.meta.resultContext }];
}

test('A · identidad HTTP firmada y rechazo sin sesión', async () => {
  const previousEnv = Object.fromEntries(['CONTROLEVENT_SESSION_SECRET', 'SUPABASE_URL', 'SUPABASE_SERVICE_ROLE_KEY']
    .map(name => [name, process.env[name]]));
  const supabase = createServer((req, res) => {
    if (req.method !== 'GET' || !req.url.startsWith('/rest/v1/ce_users?')) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify([
      { ...actor, clave: 'synthetic-login-password' }
    ]));
  });
  supabase.listen(0, '127.0.0.1');
  await once(supabase, 'listening');
  process.env.CONTROLEVENT_SESSION_SECRET = 'fixture-session-signing-key-only';
  process.env.SUPABASE_URL = 'http://127.0.0.1:' + supabase.address().port;
  process.env.SUPABASE_SERVICE_ROLE_KEY = 'synthetic-supabase-key';
  const server = createApp({ serveFrontend: false }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try {
    const endpoint = 'http://127.0.0.1:' + server.address().port + '/api/event-ai/analyze-vnext';
    const login = await fetch(endpoint.replace('/event-ai/analyze-vnext', '/login'), {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identificacion: actor.identificacion, clave: 'synthetic-login-password' })
    });
    assert.equal(login.status, 200);
    const setCookie = login.headers.get('set-cookie');
    assert.match(setCookie, /HttpOnly/);
    assert.match(setCookie, /SameSite=Strict/);
    const cookie = setCookie.split(';', 1)[0];
    const body = JSON.stringify({ prompt: '¿Cómo me llamo según mi usuario de Control Event?',
      selectedEventId: 'one', usuarioLogado: { nombre: 'Identidad falsa', nivel: 'GD' },
      stateOverride: { usuarioLogado: { nombre: 'Otra identidad falsa' } } });
    const post = headers => fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body });
    assert.equal((await post({})).status, 401);
    const response = await post({ cookie });
    assert.equal(response.status, 200);
    const data = await response.json();
    assert.match(data.answer, /Cuenta de pruebas.*qa-reader/);
    assert.doesNotMatch(data.answer, /identidad falsa/i);
    assert.equal(data.debugTrace.length, 0);
    assert.match(response.headers.get('server-timing'), /^ce-zuzu;dur=\d+/);
    const status = await fetch(endpoint.replace('/event-ai/analyze-vnext', '/logout'), { method: 'POST', headers: { cookie } });
    assert.match(status.headers.get('set-cookie'), /ce_zuzu_session=;/);

    const context = { v6: true, personContext: { personId: 'p1' } };
    const signed = { ...context, _signature: signZuzuContext(actor, 'conversation', context) };
    assert.deepEqual(trustedZuzuHistory(actor, 'conversation', [{ resultContext: signed }])[0].resultContext, context);
    assert.equal(trustedZuzuHistory(actor, 'other', [{ resultContext: signed }])[0].resultContext, undefined);
    signed.personContext = { personId: 'forged' };
    assert.equal(trustedZuzuHistory(actor, 'conversation', [{ resultContext: signed }])[0].resultContext, undefined);
  } finally {
    server.close();
    supabase.close();
    for (const [name, value] of Object.entries(previousEnv)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});

test('B–D · alias, datos de otros eventos, continuidad y cambio de sujeto', async () => {
  const first = await turn('Busca a Pocholo en todos los eventos y dime su historial como colaborador');
  assert.equal(first.meta.coverage.person, 'ok');
  assert.deepEqual(first.tables[0].rows.map(row => row.Evento), ['Jornada Alba', 'Jornada Brisa']);
  const continued = await turn('¿En qué eventos ha participado?', { conversationHistory: history(first) });
  assert.match(continued.answer, /Jornada Brisa/);
  const amount = await turn('¿Y cuánto ha aportado?', { conversationHistory: history(continued) });
  assert.equal(amount.tables[0].rows[0].Importe, 50);
  for (const prompt of ['Ahora dime las aportaciones de Colty', 'Sí, las de Colty']) {
    const changed = await turn(prompt, { conversationHistory: history(amount) });
    assert.equal(changed.meta.resultContext.personContext.personId, 'p2');
    assert.deepEqual(changed.tables[0].rows.map(row => row.Importe), [75]);
  }
});

test('una ficha con alias duplicado requiere aclaración por ID', async () => {
  const duplicate = structuredClone(state);
  duplicate.personAliases.push({ personaId: 'p2', alias: 'Pocholo', activo: true });
  const result = await turn('Busca a Pocholo en todos los eventos', { stateOverride: duplicate });
  assert.equal(result.meta.coverage.person, 'ambiguous');
  assert.equal(result.tables.length, 0);
  const next = await turn('p2', { stateOverride: duplicate, conversationHistory: history(result) });
  assert.equal(next.meta.resultContext.personContext.personId, 'p2');
  const absent = await turn('Busca a Aplicante Desconocido en todos los eventos');
  assert.equal(absent.meta.coverage.person, 'no_matches');
});

test('E · informe conserva gráficas y cubre fallo o permiso bancario', async () => {
  const prompt = 'Quiero un informe completo del evento con gráficas, compras, donaciones, ingresos, LG y conciliación';
  let reads = 0;
  const report = await turn(prompt, { readBank: async () => {
    reads++;
    return { movements: [{ amount: 50, included: true, incomeLinks: [{ id: 'c1' }], incomeJustificationStatus: 'CUADRADO' }],
      reconciliation: { hasExplicitReconciliation: true }, incomeSummary: { total: 1, reconciled: 1, pending: 0 } };
  } });
  assert.equal(reads, 1);
  assert.ok(report.charts.length >= 5);
  for (const heading of ['INGRESOS', 'COMPRAS Y TICKETS', 'DONACIONES', 'LÍNEAS DE GESTIÓN', 'CONCILIACIÓN BANCARIA', 'DOCUMENTACIÓN']) {
    assert.ok(report.answer.includes(heading), heading);
  }
  const offline = await turn(prompt, { readBank: async () => { throw new Error('test failure'); } });
  assert.match(offline.answer, /No pude consultar la conciliación/);
  assert.match(offline.answer, /COMPRAS Y TICKETS/);
  const blocked = await turn(prompt, { usuarioLogado: { ...actor, nivel: 'RO' } });
  assert.equal(blocked.meta.coverage.bank, 'permission_denied');
  assert.match(blocked.answer, /no tiene permiso/);
});

test('F–G · narrativa con evidencia, previsión localizada y ausencia sin consulta', async t => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'synthetic-provider-key';
  t.after(() => {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  });
  const calls = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    const target = new URL(url);
    calls.push(target.hostname);
    if (target.hostname === 'generativelanguage.googleapis.com') {
      const packet = JSON.parse(JSON.parse(options.body).contents[0].parts[0].text);
      const facts = packet.resolved_materials['EV-NARRATIVE'].rows[0];
      assert.match(facts.description, /recaudar fondos/);
      assert.equal(facts.tasks[0].comments, 'Carteles listos para la jornada');
      assert.equal(facts.milestones[0].title, 'Punto informativo');
      const contract = { thread_mutation: { action: 'MAINTAIN' }, execution_intent: { status: 'NO_ACTION_REQUIRED' },
        assistant_response: { reply: 'Los carteles anunciaban la jornada solidaria. Es la imagen que abre esta crónica.',
          provenance_evidence_ids: ['EV-NARRATIVE'] } };
      return Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify({ contract_json: JSON.stringify(contract) }) }] } }] });
    }
    if (target.hostname === 'geocoding-api.open-meteo.com') {
      assert.equal(target.searchParams.get('name'), 'Mora');
      return Response.json({ results: [{ name: 'Mora', admin2: 'Toledo', latitude: 39.68, longitude: -3.77 },
        { name: 'Mora', admin2: 'Otra Región', latitude: 40, longitude: 1 }] });
    }
    assert.equal(target.hostname, 'api.open-meteo.com');
    assert.equal(target.searchParams.get('latitude'), '39.68');
    assert.equal(target.searchParams.get('start_date'), '2026-12-05');
    return Response.json({ daily: { time: ['2026-12-05'], temperature_2m_max: [15], temperature_2m_min: [3],
      precipitation_probability_max: [null], wind_speed_10m_max: [7] } });
  });
  const narrative = await turn('Cuéntame una historia bonita de este evento utilizando la descripción y los comentarios de las LG');
  assert.equal(narrative.meta.coverage.narrative, 'ok');
  assert.match(narrative.answer, /carteles anunciaban/);
  const forecast = await turn('¿Qué tiempo hará el día del evento?');
  assert.match(forecast.answer, /Mora, Toledo.*2026-12-05/);
  assert.equal(forecast.tables[0].rows[0]['Prob. lluvia (%)'], 'Sin dato');
  assert.equal(forecast.meta.coverage.weather, 'insufficient_data');
  const unavailable = await turn('¿Qué tiempo hará el día del evento?', { selectedEventId: 'two' });
  assert.match(unavailable.answer, /localidad registrada/);
  assert.deepEqual(calls, ['generativelanguage.googleapis.com', 'geocoding-api.open-meteo.com', 'api.open-meteo.com']);
});
