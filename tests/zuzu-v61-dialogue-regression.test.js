import assert from 'node:assert/strict';
import test from 'node:test';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { runZuzuVNextUserTurn } from '../services/event-ai.service.js';
import { planZuzuSources } from '../services/zuzu-turn-intent.service.js';

const actor = { identificacion: 'usuario-prueba', nombre: 'Cuenta de pruebas', nivel: 'RW' };
const event = { id: 'ela-test', titulo: 'Jornada solidaria de pruebas' };
const other = { id: 'other-test', titulo: 'Otro evento de pruebas' };

function fixture(rosterSize = 34) {
  const people = Array.from({ length: 60 }, (_, i) => ({
    id: 'socio-' + i, nombre: 'Socio de prueba ' + String(i).padStart(2, '0'), rango: 'SOCIO'
  }));
  people.push({ id: 'guest', nombre: 'Visitante', rango: 'NO SOCIO' });
  return {
    eventos: [event, other], personas: people,
    personAliases: [{ personaId: 'socio-1', alias: 'Pocholo', activo: true }],
    colaboradores: [
      ...people.slice(0, rosterSize).map(person => ({ eventId: event.id, personaId: person.id, numero: 1 })),
      { eventId: event.id, personaId: 'guest', numero: 1 },
      { eventId: event.id, personaId: 'socio-1', numero: 1 },
      { eventId: other.id, personaId: 'socio-59', numero: 1 }
    ],
    compras: [], productos: [], tiendas: [], hitos: [], lgs: []
  };
}

async function turn(prompt, history = [], stateOverride = fixture(), selectedEventId = event.id) {
  let bankReads = 0;
  const response = await runZuzuVNextUserTurn({ prompt, selectedEventId, stateOverride, usuarioLogado: actor,
    conversationHistory: history, readBank: () => { bankReads++; throw new Error('Unexpected bank read'); } });
  assert.equal(bankReads, 0);
  return response;
}

test('reproduce las diez peticiones del PDF y entrega el listado en el primer sí', async () => {
  const prompts = [
    'SABES COMO ME LLAMO?', 'Y TU, COMO TE LLAMAS?', 'Y SABES QUIEN EN POCHOLO?', 'ES UN SOCIO',
    'SI', 'SI', 'NO ES CORRECTO, LA LISTA NO ES DE MAS DE 35', 'SI',
    'SI LISTALA DE UNA PUTA VEZ', 'DONDE ESTÁ?, NO LA VEO?, NO MIENTAS COÑO'
  ];
  const history = [];
  const replies = [];
  for (const prompt of prompts) {
    const reply = await turn(prompt, history);
    assert.equal(reply.meta.performance.interactionCalls, 0, prompt);
    replies.push(reply);
    history.push({ user: prompt, assistant: reply.answer, resultContext: reply.meta.resultContext });
  }
  assert.match(replies[0].answer, /Cuenta de pruebas/);
  assert.match(replies[1].answer, /Me llamo Zuzu/);
  assert.match(replies[2].answer, /Socio de prueba 01.*SOCIO/);
  assert.match(replies[3].answer, /¿Quieres que te muestre/);
  for (const reply of replies.slice(4)) {
    assert.match(reply.answer, /34 fichas/);
    assert.doesNotMatch(reply.answer, /¿|35|50/);
    assert.equal(reply.tables.length, 1);
    assert.equal(reply.tables[0].rows.length, 34);
    assert.ok(reply.tables[0].rows.some(row => row['Socio o ficha conjunta'] === 'Socio de prueba 01'));
    assert.ok(!reply.tables[0].rows.some(row => /59|Visitante/.test(row['Socio o ficha conjunta'])));
  }
});

test('la lista y su total salen de los registros del evento, no de una cifra indicada por el usuario', async () => {
  const state = fixture(54);
  const original = await turn('Lista los socios de este evento', [], state);
  assert.equal(original.tables[0].rows.length, 54);
  const history = [{ resultContext: original.meta.resultContext }];
  const corrected = await turn('No es correcto, la lista no es de más de 35', history, state, other.id);
  assert.equal(corrected.tables[0].rows.length, 54);
  assert.match(corrected.answer, /54 fichas/);
  assert.match(corrected.answer, new RegExp(event.titulo));
  assert.equal(planZuzuSources('Muéstrame los ingresos', original.meta.resultContext.personContext).rosterFollow, false);
});

test('atribuir rango en el chat no verifica una identidad ausente del catálogo', async () => {
  const first = await turn('¿Sabes quién es Otra Persona?');
  const second = await turn('Es un socio', [{ resultContext: first.meta.resultContext }]);
  assert.match(second.answer, /No pude verificar/);
  assert.doesNotMatch(second.answer, /Otra Persona es/);
  assert.equal(second.meta.coverage, 'no_matches');
});

test('un pipeline FETCH sin VISUALIZE entrega una tabla cuando el usuario pide una lista', async t => {
  const previous = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = 'synthetic-provider-key';
  t.after(() => {
    if (previous === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = previous;
  });
  const contract = { thread_mutation: { action: 'MAINTAIN' },
    execution_intent: { status: 'EXECUTE_DATA', pipeline: [{ primitive: 'FETCH', params: { entity_name: 'stores', projections: ['name'] } }] },
    assistant_response: { reply: null, provenance_evidence_ids: [] } };
  const fetchCalls = t.mock.method(globalThis, 'fetch', async () => Response.json({
    candidates: [{ content: { parts: [{ text: JSON.stringify({ contract_json: JSON.stringify(contract) }) }] } }]
  }));
  const state = { ...fixture(), tiendas: [{ id: 's1', nombre: 'Comercio de prueba' }] };
  const reply = await turn('Lista las tiendas', [], state);
  assert.deepEqual(reply.tables[0].rows, [{ name: 'Comercio de prueba' }]);
  assert.equal(fetchCalls.mock.callCount(), 1);
  const evidence = Object.values(reply.meta.resultContext.evidence_store);
  assert.deepEqual(evidence[0].rows, reply.tables[0].rows);
});

test('el historial local entrega las filas al renderizador del PDF', async () => {
  const code = await readFile(new URL('../public/app/features/v11-3-zuzu-analitica-libre.js', import.meta.url), 'utf8');
  const archived = code.slice(code.indexOf('  function archivedTurnHtml('), code.indexOf('  function archivedTraceHtml('));
  const tableCode = code.slice(code.indexOf('  function tableHtml('), code.indexOf('\n  function tick('));
  const ctx = { trim: value => String(value || '').trim(), withoutGeminiLabel: value => value,
    answerDisplayHtml: value => value, esc: value => String(value ?? '').replaceAll('<', '&lt;') };
  vm.runInNewContext(archived + '\n' + tableCode, ctx);
  const response = await turn('Lista los socios de este evento');
  const html = ctx.archivedTurnHtml({ assistant: response.answer, archiveTables: response.tables });
  assert.match(html, /<td[^>]*>Socio de prueba 01<\/td>/);
  assert.equal((html.match(/<tbody><tr>/g) || []).length, 1);
  assert.equal((html.match(/<tr>/g) || []).length, 35);
});
