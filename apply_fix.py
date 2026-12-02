from pathlib import Path
p=Path('/mnt/data/ce_new_work/services/event-ai.service.js')
s=p.read_text()
anchor="function v73LocalCompiledConversation(kind='general',note='',model=''){"
assert anchor in s
addon=r'''// Diciembre 2026 · Resolución mecánica de preguntas inequívocas de identidad y dossier.
// Usa los mismos contratos de Ledger: se guarda el turno, su foco y su dataset.
// No crea respuestas de negocio ni busca por importes; el dossier canónico ejecuta las lecturas.
function v20261202IdentityQuestion(prompt=''){
  const p=norm(prompt).replace(/[¿?¡!.,;:]/g,' ').replace(/\s+/g,' ').trim();
  return /^(?:sabes|recuerdas|conoces|dime|me dices|puedes decirme)?\s*(?:como me llamo|cual es mi nombre|quien soy yo|sabes mi nombre|sabes quien soy)$/.test(p);
}
function v20261202LocalPersonQuery(name='',model=''){
  const raw={action:'query',query:{targets:[{domain:'person'}],scope:{kind:'all_events'},people:[trim(name)],presentation:{table:true,summary:true,chart:false}}};
  return {raw,plan:v73NormalizePlan(raw),model:trim(model),command:'ce_query',local_compile:true};
}
function v20261202PersonDossierIntent(prompt=''){
  const p=norm(prompt);
  return /\b(historial|toda la info|toda la informacion|informacion|datos|ficha|participacion|participaciones|dossier|que sabes|busca|buscar|mira|revisa|colaborador|socio)\b/.test(p)
    && !/\b(eliminar|borrar|modificar|traspasar)\b/.test(p);
}
function v20261202ExplicitPersonName(prompt='',state={}){
  // La extracción de un apodo NO depende de que aparezca la palabra «persona».
  // Se exige una coincidencia exacta de nombre canónico/alias para evitar homónimos.
  const raw=trim(prompt);
  const m=raw.match(/\b(?:de|del|a|sobre|llamad[oa]|tal)\s+["“”']?([\p{L}][\p{L}0-9 _.-]{1,70}?)(?=["“”']?(?:\s+(?:en|de|que|como|por|con|es|y|del|este|todos|toda|su|sus|para)\b|[,.!?;:]|$))/iu);
  const alternatives=[trim(m?.[1]),...arr(state?.personas).flatMap(p=>vnextPersonAliasRows(state,p?.id).concat([trim(p?.nombre)]))].filter(Boolean);
  const promptKey=` ${vnextNorm(raw)} `;
  const explicit=[];
  for(const candidate of alternatives){const key=vnextNorm(candidate);if(key.length>=3&&promptKey.includes(` ${key} `))explicit.push(candidate);}
  // Prioridad al nombre completo; nunca seleccionar automáticamente entre dos personas.
  const hits=[];
  for(const name of [...new Set(explicit)]){
    const candidates=vnextEntityCandidates(state,'person',name,8).filter(c=>/^exact/.test(trim(c.match)));
    if(candidates.length===1)hits.push(candidates[0]);
  }
  const byId=new Map(hits.map(x=>[x.id,x]));
  return byId.size===1?[...byId.values()][0].canonical_name:'';
}
function v20261202LocalZuzuTurn(prompt='',state={},policy={},flowTrace=[]){
  if(v20261202IdentityQuestion(prompt)){
    const profile=zuzuLoggedUserProfile(state);
    const name=trim(profile.nombre),id=trim(profile.identificacion);
    const note=name?`En Control Event figuras como ${name}${id&&norm(id)!==norm(name)?` (usuario ${id})`:''}.`:
      id?`Tu usuario de Control Event es ${id}, pero no tengo un nombre personal completo confirmado en el perfil.`:
      'No tengo un nombre confirmado en los datos de la sesión actual.';
    zuzuTracePush(flowTrace,'ZUZU · IDENTIDAD DE SESIÓN','OK',name?'Nombre de sesión verificado.':id?'Solo identificador de acceso verificado.':'Usuario sin identidad disponible.');
    return v73LocalCompiledConversation('general',note,policy.model);
  }
  if(v20261202PersonDossierIntent(prompt)){
    const canonical=v20261202ExplicitPersonName(prompt,state);
    if(canonical){
      zuzuTracePush(flowTrace,'ZUZU · DOSSIER PERSONAL GLOBAL','OK',`Identidad canónica inequívoca: ${canonical}. Scope=all_events.`);
      return v20261202LocalPersonQuery(canonical,policy.model);
    }
  }
  return null;
}
'''
s=s.replace(anchor,addon+anchor,1)
needle="    if(currentConversationRecall&&!hasTypedEntity){compiled=v73LocalCompiledConversation"
assert needle in s
s=s.replace(needle,"    const explicitLocal=v20261202LocalZuzuTurn(userPrompt,state,policy,flowTrace);\n    if(explicitLocal){compiled=explicitLocal;}\n    else if(currentConversationRecall&&!hasTypedEntity){compiled=v73LocalCompiledConversation",1)
# improve planner prompts: instruct data retrieval and narrative, while not inventing live weather
old="- RECENT_DIALOGUE importa: interpreta el turno como continuación de una conversación real, no como una orden aislada."
new=old+"""
- IDENTIDAD DEL USUARIO: si pregunta «¿cómo me llamo?» usa el usuario autenticado, no una conjetura ni la selección de evento. No digas que desconoces su identidad si se facilita Nombre/Identificacion en USER_AUTHENTICATED.
- PERSONAS Y APODOS: «historial de Pocholo», «qué sabes de X», «es socio» y «colabora en otros eventos» piden dossier domain=person, scope=all_events. Para alias, resuelve contra los candidatos PERSON y conserva una coincidencia inequívoca. Una aclaración posterior «es colaborador de varios eventos» mantiene la persona del turno anterior y amplía el scope, nunca repite la negativa sin volver a consultar. No confundas historial de PARTICIPACIÓN con historial de la conversación.
- CRÓNICAS E HISTORIAS: si el usuario pide contar una historia basada en descripción y comentarios de LG, primero solicita evidencia de EVENTO, MANAGEMENT y DOCUMENTATION. Mantén separadas las palabras textuales de los hechos y la narración creativa: no inventes anécdotas reales ni afirmes haber leído comentarios si no fueron consultados. Una historia no es solo una ficha de datos.
- METEOROLOGÍA: si pide una previsión para fecha/evento, selecciona weather con ámbito y fecha; usa SOLO proveedor externo recuperado y localidad verificada. Si no se consulta o no hay cobertura, dilo claramente: jamás inventes temperaturas o atribuyas un evento a Madrid por defecto.
- PETICIONES MIXTAS: si el usuario pide historia Y meteorología, atiende ambas partes; si una parte carece de evidencia, explica su limitación sin omitir la otra."""
assert old in s
s=s.replace(old,new,1)
p.write_text(s)
print('modified',len(s))
