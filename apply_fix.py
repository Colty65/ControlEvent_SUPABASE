from pathlib import Path
p=Path('/mnt/data/ce_tk12_fix/public/app/features/v24-cuadre-banco.js')
s=p.read_text()
old='''  function ticketImageFromBag(images,eventId,ticketCode){
    const token=text(ticketCode).toUpperCase().replace(/\\s+/g,'');
    let best={score:-1,src:''};
    Object.entries(images||{}).forEach(([key,value])=>{
      const src=imageValue(value); if(!src) return;
      const decoded=(()=>{try{return decodeURIComponent(String(key));}catch(_){return String(key);}})();
      const rest=decoded.startsWith(eventId+'|')?decoded.slice(eventId.length+1):decoded;
      const normalized=rest.toUpperCase().replace(/\\s+/g,'');
      let score=-1;
      if(normalized===token) score=1000;
      else if(normalized.endsWith('|'+token)||normalized.startsWith(token+'|')) score=850;
      else if(normalized.includes(token)) score=600;
      if(score>best.score) best={score,src};
    });
    return best.src;
  }
'''
new='''  function ticketImageFromBag(images,eventId,ticketCode){
    const token=normalizeTicketUi(ticketCode);
    if(!/^TK\\d+$/.test(token))return '';
    let best={score:-1,src:''};
    Object.entries(images||{}).forEach(([key,value])=>{
      const src=imageValue(value); if(!src) return;
      const decoded=(()=>{try{return decodeURIComponent(String(key));}catch(_){return String(key);}})();
      // Nunca asociar una foto de otro evento ni confundir TK12 con TK120.
      if(decoded.startsWith('id-')&&decoded.includes('|')&&!decoded.startsWith(eventId+'|'))return;
      const rest=decoded.startsWith(eventId+'|')?decoded.slice(eventId.length+1):decoded;
      const candidates=rest.toUpperCase().match(/(?:^|[^A-Z0-9])TK\\s*0*\\d+(?=$|[^A-Z0-9])/g)||[];
      if(!candidates.some(item=>normalizeTicketUi(item.trim())===token))return;
      const normalized=rest.toUpperCase().replace(/\\s+/g,'');
      let score=600;
      if(normalized===token)score=1000;
      else if(normalized.endsWith('|'+token)||normalized.startsWith(token+'|'))score=850;
      if(score>best.score)best={score,src};
    });
    return best.src;
  }

  async function ticketImageFallbackFromSummary(eventId,ticketCode,detail){
    // Resumen Presupuestario puede tener el justificante en memoria aunque
    // la consulta aislada de conciliación no lo haya encontrado.
    // Solo reutilizamos su resolvedor si el evento es exactamente el activo.
    if(text(eventId)!==activeEventId())return '';
    const summary=root.ControlEventV17CalculosFotos;
    if(typeof summary?.imageFor!=='function')return '';
    const stores=arr(detail?.stores).map(text).filter(Boolean);
    const labels=[...stores.map(storeName=>`${storeName} | ${ticketCode}`),ticketCode];
    const read=()=>{
      for(const label of labels){
        try{const src=text(summary.imageFor(label));if(src)return src;}catch(_){}
      }
      return '';
    };
    let src=read();
    if(src)return src;
    // La carga es una sola vez, bajo demanda, no en cada fila ni scroll.
    if(typeof summary.loadServerImages==='function'){
      try{await summary.loadServerImages(true);}catch(_){}
      src=read();
    }
    return src;
  }
'''
assert old in s, 'original lookup not found'
s=s.replace(old,new)
old2='''      const src=imageResult.status==='fulfilled'?text(imageResult.value):'';
      const error=imageResult.status==='rejected'?text(imageResult.reason?.message||imageResult.reason):'';
      rightSlot.innerHTML=src?`<div class="ce-bank-accounting-image-stage"><img class="ce-bank-photo-image ce-bank-photo-accounting-image" src="${esc(src)}" alt="Foto ${esc(ticketCode)}"></div>`:`<div class="ce-bank-photo-empty"><b>No hay foto adjunta para ${esc(ticketCode)}.</b><span>${esc(error||'El ticket está conciliado, pero no se ha encontrado una imagen en este evento.')}</span></div>`;
'''
new2='''      let src=imageResult.status==='fulfilled'?text(imageResult.value):'';
      const error=imageResult.status==='rejected'?text(imageResult.reason?.message||imageResult.reason):'';
      if(!src){
        // Bypass de caché obsoleta: consultar nuevamente antes de declarar ausente.
        try{const fresh=await balanceTicketImages(eventId,true);src=ticketImageFromBag(fresh,eventId,ticketCode);}catch(_){}
      }
      if(!src){
        const detail=detailResult.status==='fulfilled'?detailResult.value:null;
        src=await ticketImageFallbackFromSummary(eventId,ticketCode,detail);
      }
      if(!viewer.isConnected)return;
      rightSlot.innerHTML=src?`<div class="ce-bank-accounting-image-stage"><img class="ce-bank-photo-image ce-bank-photo-accounting-image" src="${esc(src)}" alt="Foto ${esc(ticketCode)}"></div>`:`<div class="ce-bank-photo-empty"><b>Foto no localizada para ${esc(ticketCode)}.</b><span>${esc(error||'No se ha encontrado el archivo en las fuentes disponibles. La conciliación contable no se ha modificado.')}</span></div>`;
'''
assert old2 in s
s=s.replace(old2,new2)
s=s.replace('async function balanceTicketImages(eventId){','async function balanceTicketImages(eventId,force=false){')
s=s.replace('if(store.balanceTicketImages[key])return store.balanceTicketImages[key];','if(!force&&store.balanceTicketImages[key])return store.balanceTicketImages[key];')
p.write_text(s)
idx=Path('/mnt/data/ce_tk12_fix/public/index.html')
html=idx.read_text()
assert 'v24-cuadre-banco.js?v=20261125-TICKET-FIX-4' in html
html=html.replace('v24-cuadre-banco.js?v=20261125-TICKET-FIX-4','v24-cuadre-banco.js?v=20261209-TK12-IMAGE-FIX')
idx.write_text(html)
print('patched')
