const list = value => Array.isArray(value) ? value : [];
export const normalizedIntentText = value => String(value ?? '').normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

export function planZuzuSources(question, previous = {}) {
  const q = normalizedIntentText(question);
  const identity = /\b(como me llamo|quien soy|cual es mi (?:nombre|usuario|alias|apodo)|nombre de mi usuario)\b/.test(q);
  const identityCorrection = /\bme (?:has|habias) dicho que (?:yo )?soy\b/.test(q);
  const assistantIdentity = !identity && /\b(?:como te llamas|como te llmas|como te lamas|cual es tu nombre|quien eres)\b/.test(q);
  const listRequest = /\b(?:lista(?:la|lo|los|las|me|do)?|enumera\w*|muestra(?:la|lo|me|los|las)?|muestrame|ensena\w*|dame los nombres)\b/.test(q);
  const yes = /^(?:si(?: por favor| claro)?|claro|vale|adelante|de acuerdo)$/.test(q);
  const rosterReplay = /\b(?:donde (?:esta|se ve|aparece)|no (?:la|lo) veo|no (?:sale|aparece))\b/.test(q);
  const rosterCorrection = /\b(?:no es correcto|no (?:son|hay|supera)|menos de|mas de|total)\b/.test(q) &&
    /\b(?:lista|socios?|\d+)\b/.test(q);
  const saysMember = /^(?:(?:si|pero|te digo que) )*es (?:un |una )?soci[oa]$/.test(q);
  const mentionsMembers = /\b(?:socios|socias|censo)\b/.test(q);
  const attendance = /\b(?:asistentes?|asistieron|asisten|asistencia|presentes|ausentes)\b/.test(q);
  const roster = mentionsMembers && (listRequest || attendance ||
    /\b(?:cuantos|cuantas|cuales|quienes|nombres|relacion|censo)\b/.test(q));
  const rosterMode = /\b(?:no (?:asistieron|asistentes?|asisten)|ausentes)\b/.test(q) ? 'absent'
    : attendance ? 'attending' : 'registered';
  const showPrevious = /\b(?:lista(?:la|lo|los|las)|muestra(?:la|lo|los|las)|ensena(?:la|lo|los|las))\b/.test(q) ||
    /^(?:(?:si|ahora) )*(?:muestra(?:me)?|lista(?:me)?|pon(?:me)?) (?:la|el) (?:lista|listado)$/.test(q);
  const rosterFollow = Boolean(previous.rosterMode && (yes || rosterReplay || rosterCorrection || showPrevious));
  const wantsDetail = /\b(?:desglose|desglosa\w*|detalla\w*|por estado|por forma de pago)\b/.test(q);
  const asksForPrevious = /\b(?:me (?:los|las) (?:das|muestras)|dame(?:las|los)|muestrame(?:las|los))\b/.test(q);
  const contributionFollow = Boolean(previous.personId && previous.focus === 'contributions' &&
    !rosterFollow && (yes || asksForPrevious || wantsDetail));
  const narrative = /\b(historia|cronica|relato|narracion)\b/.test(q);
  const weather = /\b(meteorolog\w*|meteo|llover\w*|lluvia|temperaturas?|(?:que|el) tiempo (?:hara|hace|para|del)|prevision meteorologica)\b/.test(q);
  const bank = /\b(cuadre banco|conciliacion\w*|bancari\w*|extracto bancario|saldo (?:del |de )?banco|movimientos? (?:del |de )?banco)\b/.test(q);
  const management = narrative || /\b(hitos?|lgs?|lineas? de gestion)\b/.test(q);
  const global = /\b(todos los eventos|historico global|en (?:que|cuales) eventos)\b/.test(q);
  const active = /\b(?:este evento|evento (?:actual|activo|seleccionado))\b/.test(q);
  const focus = /\b(?:aport\w*|ingres\w*|donaci\w*|cuotas?)\b/.test(q) ? 'contributions'
    : /\b(?:particip\w*|en que eventos|en cuales)\b/.test(q) ? 'participation' : '';
  const profileMatch = q.match(/\b(?:quien (?:es|en)|conoces a|te suena) (.+)/)
    || q.match(/^(?:(?:y|pero|entonces) )?(.+?) quien es$/);
  const directParticipation = q.match(/\b(?:en (?:que|cuales) eventos|donde) (?:ha |habia )?(?:participado|participa|participo|colaborado|colabora|colaboro|estado|asistido|asiste|asistio) (.+)/);
  const directContribution = q.match(/\b(?:que aportaciones?|cuanto) (?:ha |habia )?(?:hecho|aportado|aport[oó]|dado|donado) (.+)/);
  const subjectMatch = profileMatch || directParticipation || directContribution || q.match(/\b(?:busca(?:me)?|localiza|encuentra) a (.+)/)
    || q.match(/\b(?:historial|aportaciones?|donaciones?|colaboraciones?|participaciones?|ingresos?) (?:de|del) (.+)/)
    || q.match(/^(?:(?:si|ahora|y|dime) )*(?:las|los|la|el) de (.+)/);
  let subject = subjectMatch?.[1].split(/\b(?:en (?:todos|los|que|este|el)|como colaborador\w*|y (?:dime|cuenta|busca)|por favor)\b/)[0].trim() || '';
  if (/^(este|ese|evento|todos|cada|la|el|los|las)\b/.test(subject)) subject = '';
  if (!subject && previous.awaitingPerson && !yes && !saysMember && !roster && !rosterFollow &&
      !listRequest && !identity && !identityCorrection && !assistantIdentity && !narrative && !weather && !bank &&
      q.split(' ').length <= 6) subject = q;
  const continuation = contributionFollow ||
    /^(?:(?:y|pero|entonces|ahora|si) )*(?:en (?:que eventos|cuales)|cuanto (?:ha|habia|aporto)|que (?:ha aportado|aportaciones ha|donaciones ha)|(?:las|los|la|el) de)\b/.test(q);
  return {
    identity, identityCorrection, assistantIdentity, narrative, weather, bank, management, active, listRequest,
    contributionDetail: wantsDetail || contributionFollow,
    profile: Boolean(subject && (profileMatch || previous.awaitingPerson && previous.focus === 'profile')) ||
      Boolean(saysMember && (previous.personId || previous.subjectQuery)),
    saysMember, roster, rosterMode, rosterFollow,
    subject, person: Boolean(subject || (continuation && previous.personId)),
    scope: active ? 'active' : global ? 'all' : continuation || previous.awaitingPerson ? previous.scope || 'all' : 'all',
    global, focus: focus || (directContribution ? 'contributions' : directParticipation ? 'participation' : '') || ((continuation || previous.awaitingPerson) && previous.focus) || 'history',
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

export function matchesZuzuSessionIdentity(actor, subject) {
  const name = normalizedIntentText(subject);
  return Boolean(name && [actor?.identificacion, actor?.nombre].some(value => normalizedIntentText(value) === name));
}
