const list = value => Array.isArray(value) ? value : [];
export const normalizedIntentText = value => String(value ?? '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function planZuzuSources(question, previous = {}) {
  const q = normalizedIntentText(question);
  const identity = /\b(como me llamo|quien soy|cual es mi (?:nombre|usuario|alias|apodo)|nombre de mi usuario)\b/.test(q);
  const narrative = /\b(historia|cronica|relato|narracion)\b/.test(q);
  const weather = /\b(meteorolog\w*|meteo|llover\w*|lluvia|temperaturas?|(?:que|el) tiempo (?:hara|hace|para|del)|prevision meteorologica)\b/.test(q);
  const bank = /\b(cuadre banco|conciliacion\w*|bancari\w*|extracto bancario|saldo (?:del |de )?banco|movimientos? (?:del |de )?banco)\b/.test(q);
  const management = narrative || /\b(hitos?|lgs?|lineas? de gestion)\b/.test(q);
  const global = /\b(todos los eventos|historico global|en (?:que|cuales) eventos)\b/.test(q);
  const active = /\b(?:este evento|evento (?:actual|activo|seleccionado))\b/.test(q);
  const focus = /\b(?:aport\w*|ingres\w*|donaci\w*|cuotas?)\b/.test(q) ? 'contributions'
    : /\b(?:particip\w*|en que eventos|en cuales)\b/.test(q) ? 'participation' : '';
  const subjectMatch = q.match(/\b(?:busca(?:me)?|localiza|encuentra) a (.+)/)
    || q.match(/\b(?:historial|aportaciones?|donaciones?|colaboraciones?|participaciones?|ingresos?) (?:de|del) (.+)/)
    || q.match(/^(?:(?:si|ahora|y|dime) )*(?:las|los|la|el) de (.+)/);
  let subject = subjectMatch?.[1].split(/\b(?:en (?:todos|los|que|este|el)|como colaborador\w*|y (?:dime|cuenta|busca)|por favor)\b/)[0].trim() || '';
  if (/^(este|ese|evento|todos|cada|la|el|los|las)\b/.test(subject)) subject = '';
  if (!subject && previous.awaitingPerson && q.split(' ').length <= 6 && !identity && !narrative && !weather && !bank) subject = q;
  const continuation = /^(?:(?:y|pero|entonces|ahora|si) )*(?:en (?:que eventos|cuales)|cuanto (?:ha|habia|aporto)|que (?:ha aportado|aportaciones ha|donaciones ha)|(?:las|los|la|el) de)\b/.test(q);
  return {
    identity, narrative, weather, bank, management, active,
    subject, person: Boolean(subject || (continuation && previous.personId)),
    scope: active ? 'active' : global ? 'all' : continuation || previous.awaitingPerson ? previous.scope || 'all' : 'all',
    global, focus: focus || ((continuation || previous.awaitingPerson) && previous.focus) || 'history',
    continuation
  };
}

export function resolveZuzuPerson(state, query, previousId = '') {
  const people = list(state?.personas).filter(person => person.id && person.nombre);
  if (!query) {
    const person = people.find(row => String(row.id) === previousId);
    return person ? { status: 'ok', person } : { status: 'no_matches' };
  }
  const key = normalizedIntentText(query);
  const exactId = people.find(person => [person.id, person.personaCodigo].filter(Boolean)
    .some(id => normalizedIntentText(id) === key));
  if (exactId) return { status: 'ok', person: exactId };

  const aliases = new Map(people.map(person => [String(person.id),
    [person.nombre, person.nombreAmigo, ...list(person.aliases)].map(normalizedIntentText).filter(Boolean)]));
  for (const row of list(state.personAliases)) {
    if (row.activo !== false && row.alias) aliases.get(String(row.personaId))?.push(normalizedIntentText(row.alias));
  }
  const exact = people.filter(person => aliases.get(String(person.id)).includes(key));
  const candidates = exact.length ? exact : people.filter(person =>
    key.length >= 3 && aliases.get(String(person.id)).some(name => (' ' + name + ' ').includes(' ' + key + ' ')));
  if (candidates.length === 1) return { status: 'ok', person: candidates[0] };
  return candidates.length ? { status: 'ambiguous', candidates } : { status: 'no_matches' };
}
