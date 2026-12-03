/* CE v6.1 - rutas de consulta deterministas de solo lectura.
 * No resuelve identidades por coincidencias difusas: delega en el resolvedor canónico.
 */
export const cleanIntentText = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ]+/g, ' ').trim();
const has = (q, re) => re.test(q);
function literalNameCandidates(names, q) {
  const found=[];
  for (const raw of names) {
    const name=String(raw ?? '').trim(), n=cleanIntentText(name);
    if (!n || n.length<3) continue;
    if (new RegExp(`(?:^| )${n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')}(?: |$)`).test(q)) found.push(name);
    // La ficha conjunta puede tener dos miembros, cada uno consultable individualmente.
    const bits=name.split(/\s+y\s+/i).map(s=>s.trim()).filter(x=>x.length>=3);
    if(bits.length===2) for(const bit of bits){const b=cleanIntentText(bit);if(new RegExp(`(?:^| )${b}(?: |$)`).test(q))found.push(bit);}
  }
  return [...new Set(found)].sort((a,b)=>cleanIntentText(b).length-cleanIntentText(a).length);
}
export function classifyZuzuDirectIntent(prompt, {names=[],previousSubject='',previousKind='',hasEvent=false}={}) {
  const q=cleanIntentText(prompt);
  if (!q) return null;
  // Narraciones, meteorología y comparativas necesitan su planificador propio.
  if (has(q,/\b(historia|cuento|cronica|relato|tiempo que hara|meteorologia|pronostico|prevision del tiempo|compara|comparacion|comparame)\b/)) return null;
  if (has(q,/\b(como me llamo|cual es mi nombre|sabes qui[e]?n s+oy yo|quien soy yo|mi nombre segun mi usuario)\b/)) return {kind:'identity'};
  const mentions=literalNameCandidates(names,q);
  let person=mentions[0]||'';
  const personAsked=has(q,/\b(colaborador|socio|persona|participad|aportacion|aportaciones|historial|donaciones|compras|eventos|vincul|registro|registros)\b/);
  const followup=has(q,/\b(y en que|y cuanto|y que|y sus|sus aportaciones|sus compras|sus donaciones|dame las|dame los|dime las|dime los|ahora las|ahora los|donde ha|en cuales|ha participado|sus aportaciones|sus donaciones|en las que haya participado|solo o acompanado|toda la informacion|todo su historial|su historial)\b/);
  if (!person && previousSubject && followup) person=previousSubject;
  if (person && (personAsked || has(q,/\b(dime|cuentame|busca|dame|hablame|que me dices|que sabes|y de|y las de|y los de|si las de|si los de|ahora las|ahora los)\b/))) {
    const detail=has(q,/\b(registro a registro|detall|todas las|todos los|lista|listado|historial|en que eventos|en cuales|aportaciones|donaciones|compras|participad|solo o acompanado)\b/);
    const focus=has(q,/\bdonacion|donaciones|donado\b/)?'donations':has(q,/\bcompras|compra\b/)?'purchases':has(q,/\bingresos|ingreso|aportacion|aportaciones|cuotas\b/)?'incomes':'summary';
    return {kind:'person',person,detail,focus,scope:'all_events'};
  }
  // Listados sencillos del evento activo: evita la deliberación por IA y entrega filas reales.
  const pendingIncomes=hasEvent && has(q,/\b(quienes|quien|socios|colaboradores)\b/) && has(q,/\b(no han ingresado|sin ingresar|pendiente de ingreso|pendientes de ingresar)\b/);
  if(pendingIncomes)return {kind:'list',domain:'incomes',pendingOnly:true,detail:true};
  if(hasEvent && /^list_(?:incomes|purchases|donations)$/.test(previousKind) && /^(siguiente|siguiente pagina|pagina siguiente|anterior|pagina anterior|otra pagina|pagina [0-9]+)$/.test(q))return {kind:'list',domain:previousKind.slice(5),pageAction:q};
  const directList=has(q,/^(?:dime|dame|muestra|enseña|ensena|lista|listame|quiero ver|quiero conocer|necesito ver|ver)\b/);
  const listDetail=has(q,/\b(registro a registro|detalle|detalles|todos|todas|lista|listado|tabla|completos|completas)\b/);
  const missedTable=has(q,/\b(no veo la tabla|donde esta la tabla|muestra la tabla|dame el detalle registro a registro)\b/);
  if(hasEvent && (directList || missedTable || (q==='si' && /^list_(?:incomes|purchases|donations)$/.test(previousKind)))) {
    const kind=has(q,/\bdonacion|donaciones\b/)?'donations':has(q,/\bcompras|compra\b/)?'purchases':has(q,/\bingresos|ingreso\b/)?'incomes':/^list_/.test(previousKind)?previousKind.slice(5):'';
    if (kind) return {kind:'list',domain:kind,detail:listDetail || missedTable || q==='si'};
  }
  return null;
}
