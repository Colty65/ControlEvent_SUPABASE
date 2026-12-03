import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import test from 'node:test';
import { createApp } from '../server/app.js';

test('los diez turnos del segundo PDF pasan por login, estado y contexto firmados de la API', async t => {
  const fixtures = new Map([
    ['ce_users', [{ identificacion: 'Colty', nombre: 'Cuenta sintética', nivel: 'RW', clave: 'synthetic-login-password' }]],
    ['ce_eventos', [{ id: 'e1', titulo: 'Evento de prueba A', precio: 0 }, { id: 'e2', titulo: 'Evento de prueba B', precio: 0 }]],
    ['ce_personas', [{ id: 'p1', nombre: 'Socio de pruebas', rango: 'SOCIO' }]],
    ['ce_persona_aliases', [{ persona_id: 'p1', alias: 'Pocholo', activo: true, prioridad: 1 }]],
    ['ce_colaboradores', [
      { id: 'i1', event_id: 'e1', persona_id: 'p1', numero: 1, situacion: 'Efectivo', importe: 40 },
      { id: 'i2', event_id: 'e2', persona_id: 'p1', numero: 1, situacion: 'Pendiente', importe: 20 }
    ]],
    ['ce_compras', [{ id: 'd1', event_id: 'e2', producto_id: 'pr1', unidades: 2, precio: 3,
      ticket_donacion: 'DONADO SOCIO', donor_ref: 'P:p1', donacion_situacion: 'Entregada' }]],
    ['ce_productos', [{ id: 'pr1', nombre: 'Producto de pruebas' }]],
    ...['ce_tiendas', 'ce_event_person_snapshots', 'ce_meta', 'ce_ticket_images', 'ce_hitos', 'ce_lg'].map(name => [name, []])
  ]);
  const unexpected = [];
  const supabase = createServer((req, res) => {
    const table = new URL(req.url, 'http://127.0.0.1').pathname.split('/').pop();
    if (req.method !== 'GET' || !fixtures.has(table)) {
      unexpected.push(table);
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(fixtures.get(table)));
  });
  const api = createApp({ serveFrontend: false }).listen(0, '127.0.0.1');
  supabase.listen(0, '127.0.0.1');
  await Promise.all([once(api, 'listening'), once(supabase, 'listening')]);
  const environment = {
    CONTROLEVENT_SESSION_SECRET: 'test-session-signing-key-only',
    SUPABASE_URL: 'http://127.0.0.1:' + supabase.address().port,
    SUPABASE_SERVICE_ROLE_KEY: 'test-supabase-key'
  };
  const old = Object.fromEntries(Object.keys(environment).map(key => [key, process.env[key]]));
  Object.assign(process.env, environment);
  t.after(() => {
    api.close();
    supabase.close();
    for (const [key, value] of Object.entries(old)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });
  const originalFetch = globalThis.fetch;
  t.mock.method(globalThis, 'fetch', (input, ...args) => {
    const url = new URL(input instanceof Request ? input.url : input);
    if (url.hostname !== '127.0.0.1') {
      unexpected.push(url.hostname);
      throw new Error('External call in certified turn');
    }
    return originalFetch(input, ...args);
  });
  const root = 'http://127.0.0.1:' + api.address().port + '/api';
  const post = (route, body, cookie) => fetch(root + route, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...(cookie ? { cookie } : {}) },
    body: JSON.stringify(body)
  });
  const login = await post('/login', { identificacion: 'Colty', clave: 'synthetic-login-password' });
  assert.equal(login.status, 200);
  const cookie = login.headers.get('set-cookie').split(';', 1)[0];
  const prompts = [
    'sabes como me llamo?', 'y tu, como te llmas?', 'conoces a pocholo?', '¿Sabes quién en Pocholo?',
    'y colty, quien es?', 'pero si hace un momento me has dicho que yo soy Colty....',
    '¿En qué eventos ha participado Pocholo?', '¿Y qué aportaciones ha hecho?', 'si', 'me las das o no?'
  ];
  const history = [], replies = [];
  let conversationId;
  for (const prompt of prompts) {
    const response = await post('/event-ai/analyze-vnext', { prompt, selectedEventId: 'e1',
      conversationId, conversationHistory: history }, cookie);
    assert.equal(response.status, 200, prompt);
    const reply = await response.json();
    assert.equal(reply.meta.performance.interactionCalls, 0, prompt);
    assert.ok(reply.meta.resultContext._signature, prompt);
    if (conversationId) assert.equal(reply.conversationId, conversationId);
    conversationId = reply.conversationId;
    replies.push(reply);
    history.push({ user: prompt, assistant: reply.answer, resultContext: reply.meta.resultContext });
  }
  assert.match(replies[0].answer, /Cuenta sintética.*Colty/);
  assert.match(replies[1].answer, /Me llamo Zuzu/);
  for (const reply of replies.slice(2, 4)) assert.match(reply.answer, /Socio de pruebas.*SOCIO/);
  for (const reply of replies.slice(4, 6)) assert.match(reply.answer, /Tu sesión.*Cuenta sintética.*Colty/);
  assert.deepEqual(replies[6].tables[0].rows.map(row => row.Evento).sort(), ['Evento de prueba A', 'Evento de prueba B']);
  assert.deepEqual(replies[7].tables.map(table => table.key), ['income_by_event', 'donations_by_event']);
  for (const reply of replies.slice(8)) {
    assert.deepEqual(reply.tables.map(table => table.key), ['incomes', 'donations']);
    assert.ok(reply.tables[0].rows.some(row => row['Estado ingreso'] === 'Pendiente' && row.Importe === 20));
    assert.equal(reply.tables[1].rows[0].Importe, 6);
  }
  assert.deepEqual(unexpected, []);
});
