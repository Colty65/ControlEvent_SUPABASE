/* ControlEvent v6_1-exp - Cálculos por tienda/ticket: fotos con método tipo Documentos.
   FIX12: las miniaturas del cálculo abren visor propio con detalle completo; se evita que los visores antiguos intercepten el clic. No cambia versión. */
(function(){
  'use strict';
  const INSTALLED='__ceV17CalculosFotosDocMethodFinal';
  if(window[INSTALLED]) return;
  window[INSTALLED]=true;
  window.__ceDisableLegacySummaryTiendaRenderer=true;
  window.__ceSummaryTiendaStableOwner='v17';

  const STYLE_ID='ceV17CalculosFotosDocMethodFinalStyle';
  const WRITE_SCOPE='ticket-image-v8-5-fix26';
  const DB_NAME='controlevent_ticket_images_v225';
  const DB_STORE='images';
  const $=id=>document.getElementById(id);
  const norm=v=>String(v??'').trim();
  const up=v=>norm(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase();
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const safe=(fn,fb)=>{try{const out=fn();return out===undefined?fb:out;}catch(_){return fb;}};
  const getLexical=name=>safe(()=>Function('return (typeof '+name+'!=="undefined")?'+name+':undefined')(),undefined);
  const setLexical=(name,value)=>safe(()=>Function('value',name+'=value;')(value),undefined);
  const stop=ev=>{try{ev?.preventDefault?.();ev?.stopPropagation?.();ev?.stopImmediatePropagation?.();}catch(_){ } return false;};
  const isPhoneOrAndroidPhone=()=>{
    try{
      const ua=String(navigator.userAgent||'');
      const iphone=/iPhone|iPod/i.test(ua);
      const androidPhone=/Android/i.test(ua)&&/Mobile/i.test(ua);
      const ipad=/iPad/i.test(ua)||(/Macintosh/i.test(ua)&&Number(navigator.maxTouchPoints||0)>1);
      const narrowTouch=!!(window.matchMedia&&window.matchMedia('(max-width: 640px) and (pointer: coarse)').matches);
      return iphone||androidPhone||(narrowTouch&&!ipad);
    }catch(_){return false;}
  };
  const ceV17SummaryTap={row:null,at:0};
  function requireDoubleTapForSummaryRow(ev,row){
    try{
      if(!isPhoneOrAndroidPhone())return false;
      if(!row||!row.closest?.('#summaryTiendaTicket'))return false;
      if(ev?.target?.closest?.('img,button,input,select,textarea,a,label,.ticket-actions,.ce-v17-doc-actions,[data-ce-v17-photo],[data-ce-v17-ticket-open]'))return false;
      const now=Date.now();
      const okAt=Number(row.dataset.ceV17DoubleTapOk||0);
      if(okAt && (now-okAt)<=750){ try{delete row.dataset.ceV17DoubleTapOk;}catch(_){} return false; }
      const ok=ceV17SummaryTap.row===row&&(now-ceV17SummaryTap.at)<=650;
      ceV17SummaryTap.row=row; ceV17SummaryTap.at=now;
      if(ok){try{row.classList.remove('ce-v17-fix21-singletap-blocked');}catch(_){} return false;}
      try{row.classList.add('ce-v17-fix21-singletap-blocked');setTimeout(()=>row.classList.remove('ce-v17-fix21-singletap-blocked'),520);}catch(_){}
      return stop(ev);
    }catch(_){return false;}
  }

  let previousRenderSummaryList=null;
  let previousSummaryByTiendaTicket=null;
  let previousRender=null;
  let previousRenderBudget=null;
  let drawing=false;
  let fetchingEvent='';
  let loadedEvent='';
  let fetchPromise=null;
  let lastDrawSig='';
  const serverImages={};
  const tombstones=new Set();
  const busy=new Set();

  function stateObjects(){
    const out=[];
    const add=o=>{if(o&&typeof o==='object'&&!out.includes(o))out.push(o);};
    add(getLexical('state'));
    add(window.state);
    add(window.ControlEventApp?.state);
    add(window.ControlEventRuntime?.app?.state);
    add(window.__CONTROL_EVENT_STATE__);
    return out;
  }
  function st(){return stateObjects()[0]||{};}
  function eventId(){
    const sid=safe(()=>typeof selectedEvent==='function'?(selectedEvent()||{}).id:'','')||safe(()=>window.selectedEvent?.()?.id,'');
    if(norm(sid)) return norm(sid);
    for(const s of stateObjects()){if(norm(s?.selectedEventId))return norm(s.selectedEventId);}
    return norm($('selectedEvent')?.value||'');
  }
  function currentEvent(){
    const id=eventId();
    for(const s of stateObjects()){
      const ev=(Array.isArray(s?.eventos)?s.eventos:[]).find(x=>String(x?.id||'')===id);
      if(ev)return ev;
    }
    return {};
  }
  function role(){return up(safe(()=>authUser?.nivel,'')||window.authUser?.nivel||window.ControlEventApp?.authUser?.nivel||'');}
  function canWrite(){const r=role();return r==='GD'||r==='RW';}
  function locked(){
    const val=safe(()=>typeof isLocked==='function'?isLocked():undefined,undefined);
    const ev=currentEvent()||{};
    const select=$('selectedEvent');
    const selectedText=norm(select?.selectedOptions?.[0]?.textContent||'');
    const statusText=norm($('eventStatus')?.textContent||'');
    const body=document.body;
    const uiFinalized=!!(body?.classList?.contains('ce-v235-finalizado')||body?.classList?.contains('ce-event-finalized')||body?.classList?.contains('ce-v233-final-consulta')||body?.classList?.contains('ce-finalizado-consulta'));
    const text=[ev.situacion,ev.estado,ev.status,selectedText,statusText].map(norm).join(' ');
    return val===true||uiFinalized||/FINALIZAD[OA]/i.test(text);
  }
  function money(v){
    const n=Number(v||0);
    const fn=getLexical('money')||window.money;
    if(typeof fn==='function')return safe(()=>fn(n),new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n));
    return new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR'}).format(n);
  }
  function ticketToken(label){const m=norm(label).match(/\bTK\s*\d+[A-Z0-9_-]*\b/i);return m?m[0].replace(/\s+/g,'').toUpperCase():'';}
  function cleanLabel(label){
    const ev=eventId();
    let s=norm(label);
    try{s=decodeURIComponent(s);}catch(_){ }
    s=s.split('·')[0].replace(/\s*\|\s*/g,' | ').trim();
    if(ev&&s.startsWith(ev+' | '))s=s.slice(ev.length+3).trim();
    if(ev&&s.startsWith(ev+'|'))s=s.slice(ev.length+1).trim();
    return s.replace(/\s*\|\s*/g,' | ').trim();
  }
  function rowKey(row){return cleanLabel(row?.key||row?.k||row?.label||row?.concepto||'');}
  function splitParts(label){return cleanLabel(label).split('|').map(x=>norm(x)).filter(Boolean);}
  function canonicalKey(label){const ev=eventId();const clean=cleanLabel(label);return ev&&clean?ev+'|'+clean:clean;}
  function imageValue(v){
    if(!v)return '';
    if(typeof v==='string')return norm(v);
    if(typeof v==='object')return norm(v.url||v.public_url||v.publicUrl||v.pathname||v.path||v.storage_path||v.dataUrl||v.src||v.base64||'');
    return '';
  }
  function cacheBust(src, seed){
    src=norm(src); if(!src||/^data:/i.test(src))return src;
    if(/[?&]ce_img=/.test(src))return src;
    return src+(src.includes('?')?'&':'?')+'ce_img='+encodeURIComponent(seed||Date.now().toString(36));
  }
  function sameEventImageKey(key,value){
    const ev=eventId(); if(!ev)return false;
    const k=norm(key);
    if(k.startsWith(ev+'|'))return true;
    const src=imageValue(value);
    const m=src.match(/\/ticket-images\/([^\/?#]+)\//i);
    return !!(m&&decodeURIComponent(m[1])===ev);
  }
  function imageRest(key){const ev=eventId();const k=norm(key);return ev&&k.startsWith(ev+'|')?k.slice(ev.length+1):k;}
  function candidateKeys(label){
    const ev=eventId(), clean=cleanLabel(label), parts=splitParts(clean), tk=ticketToken(clean);
    const out=[]; const add=v=>{v=norm(v);if(v&&!out.includes(v))out.push(v);};
    const scoped=v=>{v=cleanLabel(v);if(!v)return;add(v);if(ev)add(ev+'|'+v);};
    scoped(clean);
    if(parts.length>=2){
      const store=parts[0], rest=parts.slice(1).join(' | ');
      [store+' | '+rest,store+'|'+rest,rest,tk?store+' | '+tk:'',tk?store+'|'+tk:'',tk||''].forEach(scoped);
    }else if(tk){ scoped(tk); }
    return out;
  }
  function matchesLabel(label,key,value){
    const ev=eventId(); const clean=cleanLabel(label); const tk=ticketToken(clean); const rest=imageRest(key); const restU=up(rest);
    const vars=new Set(candidateKeys(clean).map(norm));
    if(vars.has(norm(key))||vars.has(rest))return true;
    if(!sameEventImageKey(key,value))return false;
    if(tk&&restU.includes(tk)){
      const p=splitParts(clean); const store=up(p[0]||'');
      return !store || restU.includes(store) || restU===tk;
    }
    return up(rest)===up(clean);
  }
  function mergeImageBagIntoServer(bag){
    if(!bag||typeof bag!=='object')return;
    for(const [k,v] of Object.entries(bag)){
      const raw=imageValue(v); if(!raw)continue;
      const seed=norm(v?.storage_path||v?.pathname||v?.url||v?.public_url||k);
      serverImages[k]=cacheBust(raw,seed);
    }
  }
  function mergeKnownImages(images){
    for(const s of stateObjects()){
      mergeImageBagIntoServer(s?.ticketImages);
      mergeImageBagIntoServer(s?.ticketImageRefs);
      mergeImageBagIntoServer(s?.ticketImagesByKey);
    }
    mergeImageBagIntoServer(images||{});
  }
  function clearServerImages(){Object.keys(serverImages).forEach(k=>delete serverImages[k]);}
  async function loadServerImages(force=false){
    const ev=eventId(); if(!ev)return {};
    if(loadedEvent&&loadedEvent!==ev){clearServerImages();loadedEvent='';}
    mergeKnownImages({});
    if(!force&&loadedEvent===ev)return Promise.resolve(serverImages);
    if(fetchingEvent===ev&&fetchPromise)return fetchPromise;
    fetchingEvent=ev;
    fetchPromise=fetch('/api/ticket-images?eventId='+encodeURIComponent(ev)+'&_='+Date.now(),{cache:'no-store'})
      .then(async res=>{const json=await res.json().catch(()=>({})); if(!res.ok)throw new Error(json.error||json.message||('HTTP '+res.status)); mergeKnownImages(json.images||{}); loadedEvent=ev; return serverImages;})
      .catch(err=>{loadedEvent=ev;mergeKnownImages({});console.warn('[ControlEvent v6_1-exp] No se pudieron cargar fotos de tickets:',err?.message||err); return serverImages;})
      .finally(()=>{fetchPromise=null;fetchingEvent='';});
    return fetchPromise;
  }
  function decoded(value){
    let out=norm(value); try{out=decodeURIComponent(out);}catch(_){ }
    return out;
  }
  function ticketIdentity(value){
    const m=decoded(value).match(/\bTK\s*0*(\d+)\b/i);
    return m?'TK'+String(Number(m[1])):'';
  }
  function imageFor(label){
    const clean=cleanLabel(label); const tk=ticketToken(clean); const wantedTicket=ticketIdentity(tk||clean); const p=splitParts(clean); const storeU=up(p[0]||''); const ev=eventId();
    if(!wantedTicket||tombstones.has(canonicalKey(clean))||tombstones.has(tk))return '';
    const eventIds=new Set();
    for(const s of stateObjects()) for(const e of (Array.isArray(s?.eventos)?s.eventos:[])) if(norm(e?.id))eventIds.add(norm(e.id));
    let best={score:-1,src:''};
    for(const [key,value] of Object.entries(serverImages)){
      const src=imageValue(value); if(!src)continue;
      const rawKey=decoded(key); const rawSrc=decoded(src); const keyTicket=ticketIdentity(rawKey); const srcTicket=ticketIdentity(rawSrc);
      if(keyTicket!==wantedTicket&&srcTicket!==wantedTicket)continue;
      const first=norm(rawKey.split('|')[0]);
      if(first&&eventIds.has(first)&&ev&&first!==ev)continue;
      const keyU=up(rawKey); const srcU=up(rawSrc); let score=0;
      if(rawKey===canonicalKey(clean))score+=1400;
      if(up(imageRest(rawKey))===up(clean))score+=1100;
      if(keyTicket===wantedTicket)score+=800;
      if(srcTicket===wantedTicket)score+=500;
      if(ev&&rawKey.startsWith(ev+'|'))score+=350;
      if(ev&&keyU.includes(up(ev)))score+=120;
      if(storeU&&keyU.includes(storeU))score+=260;
      else if(storeU&&srcU.includes(storeU))score+=80;
      if(score>best.score)best={score,src};
    }
    return best.score>=0?best.src:'';
  }
  function clearStateAliases(label){
    const clean=cleanLabel(label), tk=ticketToken(clean), p=splitParts(clean), storeU=up(p[0]||'');
    const keys=new Set(candidateKeys(clean));
    for(const s of stateObjects()){
      ['ticketImages','ticketImageRefs','ticketImagesByKey','__photoCache','ticketImagesBackup','ticketImagesLocal'].forEach(name=>{
        const bag=s?.[name]; if(!bag||typeof bag!=='object')return;
        Object.keys(bag).forEach(k=>{
          const restU=up(imageRest(k));
          if(keys.has(k)||matchesLabel(clean,k,bag[k])||(tk&&sameEventImageKey(k,bag[k])&&restU.includes(tk)&&(!storeU||restU.includes(storeU)||restU===tk))){
            try{delete bag[k];}catch(_){ }
          }
        });
      });
    }
    try{
      const storageKey=norm(getLexical('STORAGE_KEY')||'controlevent_v6_4');
      const raw=localStorage.getItem(storageKey);
      if(raw){
        const obj=JSON.parse(raw);
        ['ticketImages','ticketImageRefs','ticketImagesByKey'].forEach(name=>{
          const bag=obj?.[name]; if(!bag||typeof bag!=='object')return;
          Object.keys(bag).forEach(k=>{if(keys.has(k)||matchesLabel(clean,k,bag[k]))delete bag[k];});
        });
        localStorage.setItem(storageKey,JSON.stringify(obj));
      }
    }catch(_){ }
  }
  async function clearIndexedDbAliases(label){
    if(!('indexedDB' in window))return;
    const clean=cleanLabel(label), tk=ticketToken(clean), p=splitParts(clean), storeU=up(p[0]||'');
    const keySet=new Set(candidateKeys(clean));
    await new Promise(resolve=>{
      const req=indexedDB.open(DB_NAME,1);
      req.onerror=()=>resolve();
      req.onsuccess=()=>{
        const db=req.result;
        try{
          if(!db.objectStoreNames.contains(DB_STORE)){db.close(); resolve(); return;}
          const tx=db.transaction(DB_STORE,'readwrite'); const store=tx.objectStore(DB_STORE);
          const cur=store.openCursor();
          cur.onsuccess=()=>{
            const c=cur.result;
            if(c){
              const k=String(c.key||''); const restU=up(imageRest(k));
              if(keySet.has(k)||(tk&&k.startsWith(eventId()+'|')&&restU.includes(tk)&&(!storeU||restU.includes(storeU)||restU===tk))) c.delete();
              c.continue();
            }
          };
          tx.oncomplete=()=>{try{db.close();}catch(_){ } resolve();};
          tx.onerror=()=>{try{db.close();}catch(_){ } resolve();};
        }catch(_){try{db.close();}catch(__){ } resolve();}
      };
    });
  }
  function setServerImage(label,src){
    const key=canonicalKey(label);
    if(src)serverImages[key]=src; else delete serverImages[key];
  }
  function beginTombstone(label){
    const clean=cleanLabel(label), tk=ticketToken(clean);
    tombstones.add(canonicalKey(clean)); if(tk)tombstones.add(tk);
  }
  function endTombstone(label){
    const clean=cleanLabel(label), tk=ticketToken(clean);
    tombstones.delete(canonicalKey(clean)); if(tk)tombstones.delete(tk);
  }
  function rowsFromExisting(){
    const fn=previousSummaryByTiendaTicket||getLexical('summaryByTiendaTicket')||window.summaryByTiendaTicket;
    if(typeof fn==='function')return safe(()=>fn()||[],[]);
    return [];
  }

  function arr(name){
    for(const s of stateObjects()){
      const v=s?.[name];
      if(Array.isArray(v)) return v;
    }
    return [];
  }
  function byId(name,id){
    const sid=String(id??'');
    return arr(name).find(x=>String(x?.id??x?.ID??'')===sid) || {};
  }
  function displayName(obj){return norm(obj?.nombre||obj?.name||obj?.titulo||obj?.descripcion||obj?.label||obj?.id||'');}
  function productName(c){
    return norm(c?.producto?.nombre||c?.product?.nombre||c?.productoNombre||c?.productName||c?.nombreProducto||displayName(byId('productos',c?.productoId??c?.producto_id??c?.productId))||'Producto');
  }
  function storeName(c){
    return norm(c?.tienda?.nombre||c?.store?.nombre||c?.tiendaNombre||c?.storeName||displayName(byId('tiendas',c?.tiendaId??c?.tienda_id??c?.storeId))||'Sin tienda');
  }
  function personName(id){return displayName(byId('personas',id))||'';}
  function donorName(c){
    const ref=norm(c?.donorRef??c?.donanteRef??c?.donante_id??c?.donanteId??c?.personaId??'');
    if(ref.startsWith('P:')) return personName(ref.slice(2)) || 'Sin donante';
    if(ref.startsWith('T:')) return displayName(byId('tiendas',ref.slice(2))) || 'Sin donante';
    if(ref) return personName(ref) || displayName(byId('tiendas',ref)) || ref;
    return norm(c?.donante?.nombre||c?.donor?.nombre||c?.persona?.nombre||c?.tiendaDonante?.nombre||'Sin donante');
  }
  function units(c){return Number(c?.unidades??c?.uds??c?.cantidad??c?.qty??0)||0;}
  function price(c){
    const p=c?.precio??c?.precioUnitario??c?.price??c?.importeUnitario??c?.producto?.defaultPrecio??c?.producto?.precio??byId('productos',c?.productoId??c?.producto_id??c?.productId)?.defaultPrecio??byId('productos',c?.productoId??c?.producto_id??c?.productId)?.precio??0;
    return Number(p)||0;
  }
  function valueLine(c){
    const explicit=c?.importe??c?.total??c?.valor??c?.amount;
    const n=Number(explicit);
    if(Number.isFinite(n)&&n!==0) return n;
    return units(c)*price(c);
  }
  function ticketOf(c){return norm(c?.ticketDonacion??c?.ticket_donacion??c?.ticket??c?.donacion??c?.ticketId??'');}
  function isDonationTicket(t){const u=up(t); return u.startsWith('DONADO')||u.includes('DONACION')||u.includes('DONADO');}
  function isGastosCorrientes(t){const u=up(t); return u==='GASTOS CORRIENTES'||u.includes('GASTOS CORRIENTES');}
  function isCurrentOrPending(t){
    const u=up(t);
    return !u || (!isGastosCorrientes(t) && (u.includes('PTE') || u.includes('PENDIENTE')));
  }
  function fmtNum(v){return new Intl.NumberFormat('es-ES',{maximumFractionDigits:2}).format(Number(v||0));}
  function linePurchase(c,first){return [first,storeName(c),productName(c),fmtNum(units(c)),money(price(c)),money(valueLine(c))];}
  function lineDonation(c){return [donorName(c),productName(c),fmtNum(units(c)),money(price(c)),money(valueLine(c))];}
  // Una agrupación de donaciones está pendiente mientras exista ALGUNA línea sin entregar.
  // El estado se lee del registro guardado; no se deduce del tipo de donante ni del importe.
  function donationDelivered(c){
    const raw=up(c?.donacionSituacion??c?.donacion_situacion??c?.situacionEntrega??'');
    if(raw) return raw==='ENTREGADA';
    return c?.donacionEntregada===true||c?.entregadoDonacion===true||c?.entregado===true;
  }

  function sortSummaryRowsFix15(rows){
    const mode=st().summaryTiendaSort||'tienda';
    const keyParts=r=>splitParts(rowKey(r)||r?.key||r?.label||'');
    return (Array.isArray(rows)?rows.slice():[]).sort((a,b)=>{
      const pa=keyParts(a), pb=keyParts(b);
      const a0=pa[0]||'', a1=pa.slice(1).join(' | ')||'';
      const b0=pb[0]||'', b1=pb.slice(1).join(' | ')||'';
      if(mode==='ticket') return a1.localeCompare(b1,'es',{numeric:true,sensitivity:'base'}) || a0.localeCompare(b0,'es',{numeric:true,sensitivity:'base'});
      return a0.localeCompare(b0,'es',{numeric:true,sensitivity:'base'}) || a1.localeCompare(b1,'es',{numeric:true,sensitivity:'base'});
    });
  }
  function detailedRowsFromState(){
    const ev=eventId();
    if(!ev) return [];
    const filled=new Map(), pending=new Map();
    arr('compras').filter(c=>String(c?.eventId??c?.event_id??'')===ev).forEach(c=>{
      const tk=ticketOf(c);
      const donated=isDonationTicket(tk);
      const v=valueLine(c);
      if(!donated && isCurrentOrPending(tk)){
        const key=storeName(c)+' | Pte. Compra u otros gastos';
        if(!pending.has(key)) pending.set(key,{key,label:key,k:key,v:0,pending:true,donated:false,attachable:false,lines:[],headers:['Ticket/Otros gastos','Tienda','Producto','Uds','Precio','Total']});
        const r=pending.get(key); r.v+=v; r.lines.push(linePurchase(c,tk||'PTE.COMPRA')); return;
      }
      const holder=donated?donorName(c):storeName(c);
      const ticketLabel=isGastosCorrientes(tk)?'GASTOS CORRIENTES':(tk || 'Pte. Compra u otros gastos');
      const key=holder+' | '+ticketLabel;
      if(!filled.has(key)) filled.set(key,{key,label:key,k:key,v:0,pending:false,donated,deliveryPending:false,attachable:!donated&&!isCurrentOrPending(tk)&&!isGastosCorrientes(tk),rawTicket:ticketLabel,lines:[],headers:donated?['Donante','Producto','Uds','Precio estimado','Valor estimado']:['Ticket/Otros gastos','Tienda','Producto','Uds','Precio','Total']});
      const r=filled.get(key); r.v+=v; r.lines.push(donated?lineDonation(c):linePurchase(c,ticketLabel));
      if(donated && !donationDelivered(c)) r.deliveryPending=true;
    });
    return sortSummaryRowsFix15([...filled.values(),...pending.values()]);
  }
  function hasFullDetail(r){return Array.isArray(r?.headers)&&r.headers.length&&Array.isArray(r?.lines)&&r.lines.length;}
  function fullDetailFor(label,row){
    if(hasFullDetail(row)) return row;
    const clean=cleanLabel(label||rowKey(row)||row?.label||row?.key||'');
    const u=up(clean);
    const found=detailedRowsFromState().find(x=>up(cleanLabel(x.key||x.label||''))===u) || null;
    if(found) return {...row,...found,v:Number(row?.v??found.v??0)||Number(found.v||0)};
    return row||{key:clean,label:clean,v:0,headers:[],lines:[]};
  }
  function tipForRow(r,label){
    if(r?.headers&&Array.isArray(r?.lines)){
      const out=[]; out.push(r.donated?'CÁLCULOS POR DONANTE Y DONACIÓN':(r.pending?'PENDIENTE DE COMPRA U OTROS GASTOS':'CÁLCULOS POR TIENDA Y TICKET'));
      out.push(label); out.push('TOTAL | '+money(r.v||0)); out.push(''); out.push((r.headers||[]).join(' | '));
      (r.lines||[]).forEach(line=>out.push((line||[]).join(' | ')));
      return out.join('\n');
    }
    return norm(r?.tip||r?.tooltip||r?.label||label);
  }
  function rowTitle(r){
    return r?.donated?'CÁLCULOS POR DONANTE Y DONACIÓN':(r?.pending?'PENDIENTE DE COMPRA U OTROS GASTOS':'CÁLCULOS POR TIENDA Y TICKET');
  }
  function normalizeLine(line,cols){
    if(Array.isArray(line)) return line.map(x=>String(x??''));
    const parts=String(line??'').split('|').map(x=>norm(x));
    if(cols&&parts.length<cols){ while(parts.length<cols) parts.push(''); }
    return parts;
  }
  function showRowDetail(r,label,ev){
    stop(ev||{});
    const clean=cleanLabel(label||rowKey(r)||r?.label||r?.key||'');
    r=fullDetailFor(clean,r||{});
    document.querySelectorAll('.ce-v17-rowdetail-modal').forEach(x=>x.remove());
    const title=rowTitle(r);
    const heads=Array.isArray(r?.headers)?r.headers.map(x=>String(x??'')):[];
    const lines=Array.isArray(r?.lines)?r.lines:[];
    const modal=document.createElement('div');
    modal.className='ce-v17-rowdetail-modal'+(r?.pending?' pending':'')+(r?.donated?' donated':'');
    let body='';
    if(heads.length){
      const htmlRows=(lines.length?lines:[['Sin detalle']]).map(line=>{
        const cells=normalizeLine(line,heads.length);
        return '<tr>'+cells.map(cell=>'<td>'+esc(cell)+'</td>').join('')+'</tr>';
      }).join('');
      body='<div class="ce-v17-rowdetail-table-wrap"><table class="ce-v17-rowdetail-table"><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+htmlRows+'</tbody></table></div>';
    }else{
      const txt=tipForRow(r,clean)||'Sin detalle';
      body='<pre class="ce-v17-rowdetail-pre">'+esc(txt)+'</pre>';
    }
    const detailTk=ticketToken(clean); const detailStore=splitParts(clean)[0]||'Tienda'; const detailSrc=detailTk?imageFor(clean):'';
    const detailThumb=detailSrc?'<button type="button" class="ce-v17-rowdetail-thumb ce-budget-stable-thumb" data-ce-g92-photo="1" data-image-src="'+esc(detailSrc)+'" data-photo-title="'+esc(`${detailTk} · ${detailStore}`)+'" data-download-name="'+esc(`${detailTk}-${norm(currentEvent().titulo||currentEvent().descripcion||'Evento').replace(/[^a-zA-Z0-9._-]+/g,'-')}-${detailStore.replace(/[^a-zA-Z0-9._-]+/g,'-')}.jpg`)+'" aria-label="Ver '+esc(detailTk)+'"><img src="'+esc(detailSrc)+'" alt="'+esc(`${detailTk} · ${detailStore}`)+'" width="48" height="48"></button>':'';
    modal.innerHTML='<div class="ce-v17-rowdetail-card" role="dialog" aria-modal="true"><div class="ce-v17-rowdetail-head"><div><h3>'+esc(title)+'</h3><p>'+esc(clean)+'</p></div><button type="button" class="ce-v17-rowdetail-close" aria-label="Cerrar">×</button></div><div class="ce-v17-rowdetail-total"><span>'+esc(r?.donated?'TOTAL ESTIMADO':'TOTAL')+'</span><span class="ce-v17-rowdetail-total-right"><strong>'+esc(money(r?.v||0))+'</strong>'+detailThumb+'</span></div>'+body+'</div>';
    modal.addEventListener('click',e=>{
      if(e.target===modal||e.target.closest('.ce-v17-rowdetail-close')){
        stop(e); modal.remove();
      }
    },true);
    document.body.appendChild(modal);
    return false;
  }
  function mergeRowsWithFullState(rowsArg){
    const base=(Array.isArray(rowsArg)&&rowsArg.length?rowsArg:rowsFromExisting()).filter(Boolean);
    const full=detailedRowsFromState();
    if(!full.length) return base;
    const byKey=new Map(full.map(r=>[up(cleanLabel(r.key||r.label||'')),r]));
    const byStoreGastos=new Map();
    full.forEach(r=>{
      const parts=splitParts(r.key||r.label||'');
      if(parts.length>=2 && isGastosCorrientes(parts.slice(1).join(' | '))) byStoreGastos.set(up(parts[0]),r);
    });
    const seen=new Set();
    const out=[];
    base.forEach(r=>{
      const label=rowKey(r); const parts=splitParts(label); const keyU=up(cleanLabel(label));
      let repl=byKey.get(keyU);
      if(!repl && parts.length>=2 && up(parts.slice(1).join(' | ')).includes('PTE') && byStoreGastos.has(up(parts[0]))) repl=byStoreGastos.get(up(parts[0]));
      const row=repl?{...r,...repl,v:Number(repl.v||r.v||0)}:fullDetailFor(label,r);
      const finalKey=up(cleanLabel(row.key||row.label||label));
      if(finalKey && seen.has(finalKey)) return;
      if(finalKey) seen.add(finalKey);
      out.push(row);
    });
    full.forEach(r=>{const k=up(cleanLabel(r.key||r.label||'')); if(k&&!seen.has(k)){seen.add(k); out.push(r);}});
    return sortSummaryRowsFix15(out);
  }
  function renderSummaryTiendaTicketDirect(rowsArg){
    const root=$('summaryTiendaTicket'); if(!root||drawing)return;
    const rows=mergeRowsWithFullState(rowsArg);
    const ev=eventId(); if(ev&&loadedEvent!==ev)loadServerImages(false).then(()=>renderSummaryTiendaTicketDirect(rows)).catch(()=>{});
    const mode=st().summaryTiendaSort||'tienda';
    const sig=JSON.stringify([ev,mode,rows.map(r=>[rowKey(r),Math.round(Number(r.v||0)*100),!!r.pending,!!r.donated,!!r.deliveryPending,!!r.attachable,imageFor(rowKey(r))])]);
    if(root.dataset.ceV17DocPhotoSig===sig&&root.querySelector('.ce-v17-doc-sortbar'))return;
    drawing=true;
    try{
      root.dataset.ceV17DocPhotoSig=sig;
      root.classList.add('ce-v17-doc-photo-ready','ce-hf10-ready','ce-v17-stable-owner');
      root.innerHTML='';
      const tools=document.createElement('div'); tools.className='hint ce-v17-doc-sortbar ce-hf10-sortbar';
      tools.innerHTML='<span>Ordenar por:</span> <button type="button" class="outline small '+(mode==='tienda'?'active':'')+'" data-ce-v17-sort="tienda">Tienda</button> <button type="button" class="outline small '+(mode==='ticket'?'active':'')+'" data-ce-v17-sort="ticket">Ticket/Donación/Otros gastos</button>';
      root.appendChild(tools);
      if(!rows.length){const empty=document.createElement('div');empty.className='hint';empty.textContent='Sin datos.';root.appendChild(empty);return;}
      let total=0;
      // Calcular una vez por render, nunca una búsqueda completa por cada fila.
      const pendingByDonationKey=new Map(detailedRowsFromState().filter(r=>r.donated).map(r=>[up(cleanLabel(r.key||r.label||'')),!!r.deliveryPending]));
      rows.forEach(r=>{
        const label=rowKey(r); if(!label)return;
        total+=Number(r.v||0);
        const pending=!!r.pending;
        const donated=!!r.donated||isDonationTicket(splitParts(label).slice(1).join(' | '));
        const matchKey=up(cleanLabel(label));
        const donationPending=donated && (!!r.deliveryPending || pendingByDonationKey.get(matchKey)===true);
        const attention=pending||donationPending;
        const attachable=!!r.attachable&&!pending&&!donated&&!!ticketToken(label);
        const src=attachable?imageFor(label):''; const rowTip=tipForRow(r,label);
        const detailPayload={
          label,
          title:rowTitle(r),
          total:Number(r.v||0),
          headers:Array.isArray(r.headers)?r.headers:[],
          lines:Array.isArray(r.lines)?r.lines:[],
          donated:!!r.donated,
          pending:!!r.pending,
          ticket:ticketToken(label),
          store:splitParts(label)[0]||''
        };
        const div=document.createElement('div');
        const gastosCorrientes=up(label).includes('GASTOS CORRIENTES');
        div.className='summary-item ce-hf10-row ce-v17-doc-row'+(attention?' red-row ce-v17-pending':'')+(donated?' ce-hf10-donation':'')+(donationPending?' ce-v17-donation-pending':'')+(gastosCorrientes?' ce-v17-gastos-corrientes':'');
        div.dataset.ceV17Label=label; div.dataset.ceTicketLabel=label; div.dataset.ceV17Detail=JSON.stringify(detailPayload); div.setAttribute('role','button'); div.setAttribute('tabindex','0'); div.setAttribute('aria-label','Ver detalle');
        ['data-ce-tip-v21','data-tip-bg-v21','data-ce-tip-layout-v21','data-ce-tip','data-tip-bg','data-ce-tip-layout','title'].forEach(attr=>div.removeAttribute(attr));
        div.classList.remove('ce-v15hf6-summary-collapsed','ce-v15hf7-summary-collapsed','ce-hf9-collapsed');
        const amountStyle=attention?' style="background:#fef2f2;color:#b91c1c;font-weight:900;text-decoration:none"':(donated?' style="color:#0f172a;text-decoration:none"':'');
        const left=document.createElement('span'); left.className='ce-hf10-label'; left.innerHTML=esc(label);
        const right=document.createElement('span'); right.className='ce-v17-doc-right'; right.innerHTML='<span class="pill"'+amountStyle+'>'+esc(money(r.v||0))+'</span>';
        if(attachable){
          const actions=document.createElement('span'); actions.className='ticket-actions ce-v17-doc-actions'; actions.dataset.ceV17Label=label;
          const tk=ticketToken(label); const parts=splitParts(label); const store=parts[0]||'Tienda';
          if(src){
            const thumb=document.createElement('button'); thumb.type='button'; thumb.className='ce-v17-doc-thumb-btn'; thumb.setAttribute('data-ce-g92-photo','1'); thumb.setAttribute('data-ce-view-ticket-image','1'); thumb.dataset.imageSrc=src; thumb.dataset.photoTitle=`${tk||'TKxx'} · ${store}`; thumb.dataset.downloadName=`${tk||'TKxx'}-${norm(currentEvent().titulo||currentEvent().descripcion||'Evento').replace(/[^a-zA-Z0-9._-]+/g,'-')}-${store.replace(/[^a-zA-Z0-9._-]+/g,'-')}.jpg`; thumb.dataset.ticketCode=tk; thumb.dataset.storeName=store; thumb.setAttribute('aria-label',`Ver ${tk||'ticket'} · ${store}`); thumb.disabled=false; thumb.style.setProperty('display','inline-flex','important'); thumb.style.setProperty('visibility','visible','important'); thumb.style.setProperty('pointer-events','auto','important'); thumb.style.setProperty('opacity','1','important');
            const img=document.createElement('img'); img.className='ce-v17-doc-thumb'; img.alt=`${tk||'ticket'} · ${store}`; img.loading='eager'; img.decoding='async'; img.width=42; img.height=42; img.src=src; img.dataset.ceHf12Tk=tk; img.dataset.ceV17Src=src; img.dataset.ceV17Detail=div.dataset.ceV17Detail||''; thumb.appendChild(img); actions.appendChild(thumb);
          }
          if(canWrite()&&!locked()){
            const attach=document.createElement('button'); attach.type='button'; attach.className='outline small ce-v17-doc-photo-btn'; attach.dataset.ceV17Photo='attach'; attach.dataset.ceV17Label=label; attach.setAttribute('aria-label',src?'Cambiar foto':'Adjuntar foto'); attach.textContent='📎'; attach.disabled=busy.has(canonicalKey(label)); actions.appendChild(attach);
            if(src){ const rem=document.createElement('button'); rem.type='button'; rem.className='outline small ce-v17-doc-photo-btn'; rem.dataset.ceV17Photo='remove'; rem.dataset.ceV17Label=label; rem.setAttribute('aria-label','Eliminar foto'); rem.textContent='🗑️'; rem.disabled=busy.has(canonicalKey(label)); actions.appendChild(rem); }
          }else if(!src){
            const no=document.createElement('span'); no.className='hint ce-v17-noimage'; no.textContent='Sin imagen'; actions.appendChild(no);
          }
          right.appendChild(actions);
        }
        div.appendChild(left); div.appendChild(right);
        div.addEventListener('click',ev=>{ if(ev.target.closest('button,input,select,a,img,.ticket-actions'))return; if(requireDoubleTapForSummaryRow(ev,div))return; showRowDetail(r,label,ev); });
        div.addEventListener('keydown',ev=>{ if(ev.key==='Enter'||ev.key===' '){ showRowDetail(r,label,ev); } });
        root.appendChild(div);
      });
      const td=document.createElement('div'); td.className='summary-item ce-v17-doc-total'; td.style.fontWeight='800'; td.innerHTML='<span>TOTAL EVENTO</span><span class="pill">'+esc(money(total))+'</span>'; root.appendChild(td);
      root.querySelectorAll('[data-ce-v17-sort]').forEach(btn=>btn.addEventListener('click',ev=>{stop(ev); st().summaryTiendaSort=btn.dataset.ceV17Sort||'tienda'; try{localStorage.setItem(getLexical('STORAGE_KEY')||'controlevent_v6_4',JSON.stringify(st()));}catch(_){ } root.dataset.ceV17DocPhotoSig=''; if(typeof previousRenderBudget==='function')previousRenderBudget(); else renderSummaryTiendaTicketDirect();},true));
    }finally{drawing=false;}
  }
  function redraw(){renderSummaryTiendaTicketDirect();}
  function refreshAfterAction(label,src){
    if(src)setServerImage(label,src); else setServerImage(label,'');
    const root=$('summaryTiendaTicket'); if(root)root.dataset.ceV17DocPhotoSig='';
    renderSummaryTiendaTicketDirect();
  }
  function guard(ev){
    if(!canWrite()){alert('No autorizado para modificar fotos.');return stop(ev||{});}
    if(locked()){alert('Evento finalizado. No se puede modificar.');return stop(ev||{});}
    return true;
  }
  function fileToCompressedDataUrl(file){
    return new Promise((resolve,reject)=>{
      if(!file)return reject(new Error('Selecciona una imagen.'));
      if(file.type&&!/^image\//i.test(file.type))return reject(new Error('El archivo debe ser una imagen.'));
      const reader=new FileReader();
      reader.onerror=()=>reject(reader.error||new Error('No se pudo leer la imagen.'));
      reader.onload=()=>{
        const original=String(reader.result||'');
        const img=new Image();
        img.onerror=()=>resolve(original);
        img.onload=()=>{
          try{const max=1500;let w=img.width||max,h=img.height||max;const r=Math.min(max/Math.max(w,1),max/Math.max(h,1),1);w=Math.max(1,Math.round(w*r));h=Math.max(1,Math.round(h*r));const c=document.createElement('canvas');c.width=w;c.height=h;const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,w,h);ctx.drawImage(img,0,0,w,h);resolve(c.toDataURL('image/jpeg',0.84));}catch(_){resolve(original);}
        };
        img.src=original;
      };
      reader.readAsDataURL(file);
    });
  }
  async function apiJson(url,options={}){
    const res=await fetch(url,{cache:'no-store',...options,headers:{'Content-Type':'application/json','X-ControlEvent-Write-Scope':WRITE_SCOPE,...(options.headers||{})}});
    const text=await res.text().catch(()=>''); let json={}; try{json=text?JSON.parse(text):{};}catch(_){json={};}
    if(!res.ok)throw new Error(json.error||json.message||text||('HTTP '+res.status));
    return json;
  }
  async function deleteServer(label){
    const ev=eventId(), key=cleanLabel(label); if(!ev||!key)return {ok:true};
    return apiJson('/api/ticket-images?eventId='+encodeURIComponent(ev)+'&key='+encodeURIComponent(key),{method:'DELETE',body:JSON.stringify({eventId:ev,key})});
  }
  async function uploadServer(label,dataUrl){
    const ev=eventId(), key=cleanLabel(label); if(!ev||!key||!/^data:image\//i.test(dataUrl))throw new Error('Falta evento, ticket o imagen.');
    const json=await apiJson('/api/ticket-images',{method:'POST',body:JSON.stringify({eventId:ev,key,dataUrl})});
    const image=json.image||json||{}; const src=cacheBust(imageValue(image)||dataUrl,image.storage_path||image.pathname||image.url||Date.now());
    return {image,src};
  }
  async function attachPhoto(label,ev){
    stop(ev||{}); if(guard(ev)!==true)return false; label=cleanLabel(label); if(!label)return false;
    const input=document.createElement('input'); input.type='file'; input.accept='image/*'; input.style.cssText='position:fixed;left:-9999px;top:-9999px;width:1px;height:1px;opacity:0'; document.body.appendChild(input);
    input.addEventListener('change',async()=>{
      const file=input.files&&input.files[0]; if(!file)return;
      const bkey=canonicalKey(label); busy.add(bkey); beginTombstone(label); clearStateAliases(label); await clearIndexedDbAliases(label); refreshAfterAction(label,'');
      try{
        const dataUrl=await fileToCompressedDataUrl(file);
        await deleteServer(label).catch(err=>console.warn('[ControlEvent v6_1-exp] Limpieza previa TK:',err?.message||err));
        clearStateAliases(label); await clearIndexedDbAliases(label);
        const uploaded=await uploadServer(label,dataUrl);
        endTombstone(label); setServerImage(label,uploaded.src); clearStateAliases(label);
        for(const s of stateObjects()){
          if(!s.ticketImages||typeof s.ticketImages!=='object')s.ticketImages={};
          if(!s.ticketImageRefs||typeof s.ticketImageRefs!=='object')s.ticketImageRefs={};
          const k=canonicalKey(label); s.ticketImages[k]=uploaded.src; s.ticketImageRefs[k]={key:k,url:uploaded.src,pathname:uploaded.src};
        }
        refreshAfterAction(label,uploaded.src);
        window.dispatchEvent(new CustomEvent('controlevent:ticket-image-changed',{detail:{eventId:eventId(),key:canonicalKey(label),action:'upload'}}));
      }catch(error){endTombstone(label); alert('No se pudo adjuntar la foto. '+(error?.message||error)); await loadServerImages(true); refreshAfterAction(label,imageFor(label));}
      finally{busy.delete(bkey); try{input.value='';input.remove();}catch(_){ } refreshAfterAction(label,imageFor(label));}
    },{once:true});
    input.click(); return false;
  }
  async function removePhoto(label,ev){
    stop(ev||{}); if(guard(ev)!==true)return false; label=cleanLabel(label); if(!label)return false;
    if(!confirm('¿Eliminar la foto asociada a este ticket?'))return false;
    const bkey=canonicalKey(label); busy.add(bkey); beginTombstone(label); clearStateAliases(label); await clearIndexedDbAliases(label); refreshAfterAction(label,'');
    try{
      await deleteServer(label);
      clearStateAliases(label); await clearIndexedDbAliases(label); setServerImage(label,'');
      refreshAfterAction(label,'');
      window.dispatchEvent(new CustomEvent('controlevent:ticket-image-changed',{detail:{eventId:eventId(),key:canonicalKey(label),action:'delete'}}));
    }catch(error){alert('No se pudo eliminar la foto. '+(error?.message||error));}
    finally{busy.delete(bkey); await loadServerImages(true); if(!imageFor(label))beginTombstone(label); refreshAfterAction(label,imageFor(label));}
    return false;
  }
  function labelFromControl(control){
    const explicit=control?.dataset?.ceV17Label||control?.closest?.('.ticket-actions')?.dataset?.ceV17Label||control?.closest?.('.summary-item')?.dataset?.ceV17Label||'';
    if(explicit)return cleanLabel(explicit);
    const onclick=norm(control?.getAttribute?.('onclick')||'');
    const m=onclick.match(/(?:uploadTicketImage|removeTicketImage)[^(]*\((?:event\s*,\s*)?['"]([^'"]+)['"]/i); if(m)return cleanLabel(m[1]);
    const row=control?.closest?.('#summaryTiendaTicket .summary-item'); return row?rowKey({label:row.querySelector('.ce-hf10-label,span:first-child')?.textContent||''}):'';
  }
  function actionFromControl(control){
    const data=norm(control?.dataset?.ceV17Photo||control?.dataset?.ceV17PhotoAction||''); if(data==='attach'||data==='remove')return data;
    const txt=up((control?.textContent||'')+' '+(control?.title||'')+' '+(control?.getAttribute?.('aria-label')||'')+' '+(control?.getAttribute?.('onclick')||''));
    if(/REMOVE|ELIMINAR|BORRAR|🗑/.test(txt))return 'remove';
    if(/UPLOAD|ADJUNTAR|INSERTAR|SUBIR|📎/.test(txt))return 'attach';
    return '';
  }
  function handleActivation(ev){
    const c=ev.target?.closest?.('#summaryTiendaTicket .ticket-actions button,#summaryTiendaTicket .ticket-actions input,#summaryTiendaTicket button[onclick*="uploadTicketImage"],#summaryTiendaTicket button[onclick*="removeTicketImage"]');
    if(!c)return;
    const action=actionFromControl(c), label=labelFromControl(c); if(!action||!label)return;
    if(action==='attach')return attachPhoto(label,ev);
    if(action==='remove')return removePhoto(label,ev);
  }
  function wrapGlobals(){
    const upFn=function(evOrEncoded,maybeEncoded){
      if(evOrEncoded&&evOrEncoded.target&&evOrEncoded.target.files){ const label=cleanLabel(maybeEncoded||''); const file=evOrEncoded.target.files&&evOrEncoded.target.files[0]; if(!file||!label)return false; const input=evOrEncoded.target; (async()=>{try{const dataUrl=await fileToCompressedDataUrl(file); beginTombstone(label); clearStateAliases(label); await clearIndexedDbAliases(label); refreshAfterAction(label,''); await deleteServer(label).catch(()=>{}); const uploaded=await uploadServer(label,dataUrl); endTombstone(label); setServerImage(label,uploaded.src); refreshAfterAction(label,uploaded.src);}catch(e){alert('No se pudo adjuntar la foto. '+(e?.message||e));}finally{try{input.value='';}catch(_){}}})(); return false; }
      return attachPhoto(evOrEncoded,null);
    };
    const rmFn=function(encoded){return removePhoto(encoded,null);};
    ['uploadTicketImage','uploadTicketImageV164','uploadTicketImageV202'].forEach(name=>{try{window[name]=upFn;setLexical(name,upFn);}catch(_){window[name]=upFn;}});
    ['removeTicketImage','removeTicketImageV164','removeTicketImageV202'].forEach(name=>{try{window[name]=rmFn;setLexical(name,rmFn);}catch(_){window[name]=rmFn;}});
  }
  function wrapRenderers(){
    if(!previousRenderSummaryList){previousRenderSummaryList=getLexical('renderSummaryList')||window.renderSummaryList||null;}
    if(!previousSummaryByTiendaTicket){previousSummaryByTiendaTicket=getLexical('summaryByTiendaTicket')||window.summaryByTiendaTicket||null;}
    const rs=function(targetId,rows){ if(targetId==='summaryTiendaTicket'){renderSummaryTiendaTicketDirect(rows);return;} return typeof previousRenderSummaryList==='function'?previousRenderSummaryList.apply(this,arguments):undefined; };
    try{window.renderSummaryList=rs;setLexical('renderSummaryList',rs);}catch(_){window.renderSummaryList=rs;}
    if(!previousRenderBudget){previousRenderBudget=getLexical('renderBudget')||window.renderBudget||null;}
    if(previousRenderBudget&&!previousRenderBudget.__ceV17DocWrapped){
      const originalBudget=previousRenderBudget;
      const rb=function(){const ret=originalBudget.apply(this,arguments); setTimeout(redraw,0); return ret;}; rb.__ceV17DocWrapped=true; try{window.renderBudget=rb;setLexical('renderBudget',rb);}catch(_){window.renderBudget=rb;}
    }
    if(!previousRender){previousRender=getLexical('render')||window.render||null;}
    if(previousRender&&!previousRender.__ceV17DocWrapped){
      const originalRender=previousRender;
      const rr=function(){const ret=originalRender.apply(this,arguments); setTimeout(redraw,0); return ret;}; rr.__ceV17DocWrapped=true; try{window.render=rr;setLexical('render',rr);}catch(_){window.render=rr;}
    }
  }
  function injectStyle(){
    if($(STYLE_ID))return;
    const style=document.createElement('style'); style.id=STYLE_ID;
    style.textContent=`
      #summaryTiendaTicket.ce-v17-stable-owner{contain:layout paint!important;overflow-anchor:none!important;}
      #summaryTiendaTicket,#summaryTiendaTicket *{animation:none!important;transition:none!important;scroll-behavior:auto!important;}
      #summaryTiendaTicket .ticket-actions{display:inline-flex!important;align-items:center!important;gap:6px!important;justify-content:flex-end!important;white-space:nowrap!important;min-width:48px!important;min-height:44px!important;}
      #summaryTiendaTicket .ticket-actions input.ticket-file-input,#summaryTiendaTicket .ticket-actions button:not([data-ce-v17-photo]):not(.ce-v17-doc-photo-btn):not(.ce-v17-doc-thumb-btn){display:none!important;visibility:hidden!important;pointer-events:none!important;}
      #summaryTiendaTicket .ce-v17-doc-photo-btn{width:31px!important;min-width:31px!important;height:31px!important;min-height:31px!important;padding:1px!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;font-size:15px!important;line-height:1!important;border-radius:8px!important;white-space:nowrap!important;background:#fff!important;color:#0f172a!important;-webkit-text-fill-color:#0f172a!important;}
      #summaryTiendaTicket .ce-v17-doc-thumb-btn{width:42px!important;height:42px!important;min-width:42px!important;min-height:42px!important;max-width:42px!important;max-height:42px!important;padding:0!important;border:1px solid #cbd5e1!important;border-radius:9px!important;background:#fff!important;overflow:hidden!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;}
      #summaryTiendaTicket .ce-v17-doc-thumb{width:42px!important;height:42px!important;min-width:42px!important;min-height:42px!important;max-width:42px!important;max-height:42px!important;object-fit:cover!important;border-radius:8px!important;display:block!important;cursor:pointer!important;}
      #summaryTiendaTicket .ce-v17-noimage{font-size:12px!important;color:#64748b!important;white-space:nowrap!important;}
      #summaryTiendaTicket .ce-v17-doc-row{min-height:54px!important;transition:none!important;animation:none!important;transform:none!important;will-change:auto!important;contain:layout paint!important;}
      #summaryTiendaTicket .ce-v17-doc-row.ce-v15hf6-summary-collapsed>span:first-child::after,#summaryTiendaTicket .ce-v17-doc-row.ce-v15hf7-summary-collapsed>span:first-child::after,#summaryTiendaTicket .ce-v17-doc-row.ce-hf9-collapsed>span:first-child::after{content:none!important;display:none!important;}
      #summaryTiendaTicket .ce-v17-doc-right{display:flex!important;align-items:center!important;gap:10px!important;justify-content:flex-end!important;min-width:150px!important;min-height:44px!important;}
      #summaryTiendaTicket .ce-v17-doc-sortbar button.active{background:#0f172a!important;color:#fff!important;border-color:#0f172a!important;}
      #summaryTiendaTicket .ce-hf10-label i,#summaryTiendaTicket .ce-v17-doc-row i{display:none!important;visibility:hidden!important;}
      #summaryTiendaTicket .ce-v17-doc-row{cursor:pointer!important;}
      .ce-v17-rowdetail-modal{position:fixed!important;inset:0!important;background:rgba(15,23,42,.38)!important;z-index:9800!important;display:flex!important;align-items:center!important;justify-content:center!important;padding:14px!important;}
      .ce-v17-rowdetail-card{width:min(980px,94vw)!important;max-height:78vh!important;overflow:auto!important;background:#fff!important;border-radius:18px!important;border:2px solid #0f172a!important;box-shadow:0 24px 80px rgba(15,23,42,.35)!important;padding:14px!important;color:#0f172a!important;}
      .ce-v17-rowdetail-head{display:flex!important;justify-content:space-between!important;gap:12px!important;align-items:flex-start!important;border-bottom:1px solid #e2e8f0!important;padding-bottom:8px!important;margin-bottom:8px!important;}
      .ce-v17-rowdetail-head h3{margin:0!important;font-size:18px!important;font-weight:950!important;}
      .ce-v17-rowdetail-head p{margin:4px 0 0!important;font-weight:850!important;color:#334155!important;}
      .ce-v17-rowdetail-close{border:0!important;background:#0f172a!important;color:#fff!important;border-radius:999px!important;width:46px!important;height:46px!important;font-size:30px!important;font-weight:950!important;line-height:1!important;cursor:pointer!important;}
      .ce-v17-rowdetail-total{display:flex!important;justify-content:space-between!important;gap:12px!important;align-items:center!important;background:#e0f2fe!important;border-radius:12px!important;padding:8px 10px!important;margin-bottom:8px!important;font-weight:950!important;}
      .ce-v17-rowdetail-total-right{display:inline-flex!important;align-items:center!important;justify-content:flex-end!important;gap:10px!important;min-height:50px!important;}
      .ce-v17-rowdetail-thumb{width:48px!important;height:48px!important;min-width:48px!important;min-height:48px!important;max-width:48px!important;max-height:48px!important;padding:0!important;border:1px solid #cbd5e1!important;border-radius:9px!important;background:#fff!important;overflow:hidden!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;cursor:pointer!important;}
      .ce-v17-rowdetail-thumb img{width:48px!important;height:48px!important;object-fit:cover!important;display:block!important;}
      .ce-v17-rowdetail-table-wrap{overflow:auto!important;border:1px solid #dbe4ee!important;border-radius:12px!important;}
      .ce-v17-rowdetail-table{border-collapse:separate!important;border-spacing:0!important;width:100%!important;min-width:680px!important;font-size:13px!important;}
      .ce-v17-rowdetail-table th,.ce-v17-rowdetail-table td{padding:7px 9px!important;border-bottom:1px solid #e2e8f0!important;border-right:1px solid #eef2f7!important;text-align:left!important;white-space:nowrap!important;}
      .ce-v17-rowdetail-table th{position:sticky!important;top:0!important;background:#f1f5f9!important;font-weight:950!important;z-index:1!important;}
      .ce-v17-rowdetail-table td:nth-last-child(-n+3),.ce-v17-rowdetail-table th:nth-last-child(-n+3){text-align:right!important;}
      .ce-v17-rowdetail-table td:first-child{font-weight:850!important;}
      .ce-v17-rowdetail-pre{white-space:pre-wrap!important;background:#f8fafc!important;border:1px solid #e2e8f0!important;border-radius:12px!important;padding:10px!important;max-height:55vh!important;overflow:auto!important;font-family:inherit!important;}

      #summaryTiendaTicket .ce-v17-gastos-corrientes .ce-hf10-label{color:#0f172a!important;font-weight:700!important;}
      #summaryTiendaTicket .ce-v17-gastos-corrientes .pill{background:#eef6ff!important;color:#0f172a!important;text-decoration:none!important;}
      #summaryTiendaTicket .ce-v17-pending .ce-hf10-label{color:#b91c1c!important;font-weight:950!important;}
      /* 2026-12-02: distinguir la donación pendiente en toda la fila, también al reutilizar filas previas. */
      #summaryTiendaTicket .summary-item.ce-v17-donation-pending{background:#fff1f2!important;border-color:#fecdd3!important;border-left:4px solid #dc2626!important;}
      #summaryTiendaTicket .summary-item.ce-v17-donation-pending .ce-hf10-label,#summaryTiendaTicket .summary-item.ce-v17-donation-pending .pill{color:#b91c1c!important;font-weight:950!important;text-decoration:none!important;}
      #summaryTiendaTicket .summary-item.ce-hf10-donation:not(.ce-v17-donation-pending){border-left:4px solid transparent!important;}

      #summaryTiendaTicket .ce-hf10-donation:not(.ce-v17-donation-pending) .ce-hf10-label,#summaryTiendaTicket .ce-hf10-donation:not(.ce-v17-donation-pending) .pill{color:#0f172a!important;text-decoration:none!important;}
      .ce-v17-rowdetail-modal.pending .ce-v17-rowdetail-head h3,.ce-v17-rowdetail-modal.pending .ce-v17-rowdetail-head p{color:#b91c1c!important;}
      .ce-v17-rowdetail-modal.pending .ce-v17-rowdetail-total{background:#fef2f2!important;color:#b91c1c!important;}
      #ceV104TicketDetail .ce-v104-close-row,#ceV103TicketDetail .ce-v103-close-row,#ceV102TicketDetail .ce-v102-close-row{position:sticky!important;bottom:0!important;z-index:20!important;background:linear-gradient(to top,#fff 72%,rgba(255,255,255,0))!important;padding:10px 4px 4px!important;margin-top:0!important;}
      #ceV104TicketDetail [data-ce-v104-close],#ceV103TicketDetail [data-ce-v103-close],#ceV102TicketDetail [data-ce-v102-close],#ceV101TicketDetail [data-ce-v101-close],#ceV100TicketDetail [data-ce-v100-close],#ceV96TicketDetail [data-ce-v96-close]{position:fixed!important;right:calc(2vw + 20px)!important;bottom:calc(3vh + 16px)!important;top:auto!important;z-index:10000080!important;min-width:96px!important;min-height:38px!important;font-weight:950!important;background:#fff!important;}
    `;
    document.head.appendChild(style);
  }
  function bustImgSrc(img,seed){
    try{
      const src=norm(img.currentSrc||img.src||'');
      if(!src||/^data:/i.test(src)||/^blob:/i.test(src))return;
      if(!/(ticket-images|storage|supabase|justificante|document|receipt|ingresos)/i.test(src))return;
      const u=new URL(src,location.href);
      u.searchParams.set('ce_refresh',seed||Date.now());
      img.src=u.toString();
    }catch(_){ }
  }
  function bustVisiblePhotoUrls(seed){
    document.querySelectorAll('#summaryTiendaTicket img,#tabIngresos img,#tabDocumentos img,.ce-doc-modal-v85 img,.ticket-thumb,.ce-doc-thumb').forEach(img=>bustImgSrc(img,seed));
  }
  async function refreshPhotosFromServer(reason){
    const seed=Date.now().toString(36);
    Object.keys(serverImages).forEach(k=>delete serverImages[k]); loadedEvent=''; fetchingEvent=''; fetchPromise=null;
    try{ await loadServerImages(true); }catch(_){ }
    const root=$('summaryTiendaTicket'); if(root)root.dataset.ceV17DocPhotoSig='';
    try{ redraw(); }catch(_){ }
    try{ window.ControlEventDocumentsV85?.render?.(); }catch(_){ }
    try{ if(typeof renderIngresos==='function')renderIngresos(); }catch(_){ }
    try{ if(typeof window.renderIngresos==='function')window.renderIngresos(); }catch(_){ }
    bustVisiblePhotoUrls(seed);
    [250,900,1800].forEach(ms=>setTimeout(()=>bustVisiblePhotoUrls(seed),ms));
  }
  function patchRefreshForPhotos(){
    if(window.__ceV17Fix9RefreshPhotosPatched)return;
    window.__ceV17Fix9RefreshPhotosPatched=true;
    const schedule=()=>[500,1400,2600,4200].forEach(ms=>setTimeout(()=>refreshPhotosFromServer('refresh-button'),ms));
    ['click','pointerup','touchend'].forEach(type=>{
      document.addEventListener(type,ev=>{
        if(ev.target?.closest?.('#btnSoftRefresh,#btnRefrescar,#btnRefresh,#ceBtnRefresV518,#ceBtnRefresV517,#ceBtnRefresV514,#ceBtnRefresV513,[data-ce-soft-refresh]')) schedule();
      },true);
    });
  }
  function stopLegacySummaryHover(ev){
    const target=ev.target?.nodeType===1?ev.target:ev.target?.parentElement;
    if(!target?.closest?.('#summaryTiendaTicket')) return;
    try{ev.stopImmediatePropagation();ev.stopPropagation();}catch(_){ }
  }
  ['mouseover','mouseout','mousemove','mouseenter','mouseleave','pointerover','pointerout'].forEach(type=>window.addEventListener(type,stopLegacySummaryHover,true));

  ['mouseover','mouseout'].forEach(type=>document.addEventListener(type,ev=>{
    const row=ev.target?.closest?.('#summaryTiendaTicket .ce-v17-doc-row');
    if(!row)return;
    try{ev.stopImmediatePropagation();}catch(_){ }
  },true));
  function install(){injectStyle();wrapGlobals();wrapRenderers();patchRefreshForPhotos();loadServerImages(false).then(redraw);redraw();}
  ['click','pointerup','touchend'].forEach(type=>{window.addEventListener(type,handleActivation,{capture:true,passive:false});document.addEventListener(type,handleActivation,{capture:true,passive:false});});
  document.addEventListener('change',ev=>{ if(ev.target&&ev.target.id==='selectedEvent'){ Object.keys(serverImages).forEach(k=>delete serverImages[k]); loadedEvent=''; tombstones.clear(); setTimeout(()=>loadServerImages(true).then(redraw),80); } },true);
  ['DOMContentLoaded','load','controlevent:runtime-ready','controlevent:app-ready','controlevent:event-loaded','controlevent:data-loaded','controlevent:module-mounted'].forEach(evt=>window.addEventListener(evt,()=>setTimeout(install,30),true));
  [0,250,1000].forEach(ms=>setTimeout(install,ms));
  window.ControlEventV17CalculosFotos={install,redraw,attachPhoto,removePhoto,loadServerImages,imageFor,serverImages,version:'v5.1_exp_fix937_finalized_view_thumbs_stable'};
})();
