/* CE v6.1 — Donación -> compra pendiente. Misma fila en ce_compras;
   nunca crea ni borra registros. Funciona sobre el CRUD explícito fila a fila. */
(function(){
  'use strict';
  if(window.__ceDonacionACompra20261209) return;
  window.__ceDonacionACompra20261209=true;
  const SCOPE='row-crud-v8-5-compras-directo';
  const DONATIONS=new Set(['DONADO TIENDA','DONADO SOCIO','DONADO OTROS']);
  const processing=new Set();
  const text=v=>String(v??'').trim();
  const upper=v=>text(v).toUpperCase();
  function currentState(){
    try{if(typeof state!=='undefined'&&state)return state;}catch(_){}
    return window.state||{};
  }
  function matchStoreId(row){
    // Exclusivamente la tienda DONANTE del registro; no inferirla del producto.
    if(upper(row.ticketDonacion||row.ticket_donacion)!=='DONADO TIENDA')return '';
    const donor=text(row.donorRef||row.donor_ref);
    const match=/^T:([^\s].*)$/i.exec(donor);
    if(!match)return '';
    const id=text(match[1]);
    return id; // Si el catálogo aún no está en memoria, conservar su ID original.
  }
  function payloadFor(row){
    return {
      id:text(row.id),
      eventId:text(row.eventId||row.event_id),
      productoId:text(row.productoId||row.producto_id),
      unidades:Number(row.unidades)||0,
      precio:Number(row.precio)||0,
      ticketDonacion:'', // vacío = Pte.Compra u otros gastos en CE
      donorRef:'',
      tiendaId:matchStoreId(row),
      responsableId:text(row.responsableId||row.responsable_id),
      __crudRowOnly:true
    };
  }
  function decorate(){
    const list=document.getElementById('donacionesList');
    if(!list)return;
    list.querySelectorAll('button[data-action="delete-donacion"]').forEach(btn=>{
      if(btn.closest('.ce-donation-to-purchase'))return;
      const wrap=document.createElement('div');
      wrap.className='ce-donation-to-purchase';
      const label=document.createElement('label');
      label.className='ce-donation-to-purchase-label';
      const check=document.createElement('input');
      check.type='checkbox';check.className='ce-donation-to-purchase-check';
      check.setAttribute('aria-label','Convertir esta donación en compra pendiente');
      const span=document.createElement('span');span.textContent='Pasar a compras';
      label.append(check,span);
      btn.parentNode.insertBefore(wrap,btn);
      wrap.append(label,btn);
      check.addEventListener('change',()=>{
        btn.textContent=check.checked?'Traspasar':'Eliminar';
        btn.title=check.checked?'Convertir en compra pendiente':'Eliminar donación';
      });
    });
  }
  function install(){
    const list=document.getElementById('donacionesList');
    if(!list)return;
    decorate();
    new MutationObserver(decorate).observe(list,{childList:true});
  }
  window.addEventListener('click',async e=>{
    const btn=e.target?.closest?.('#donacionesList button[data-action="delete-donacion"]');
    const selected=btn?.closest('.ce-donation-to-purchase')?.querySelector('input.ce-donation-to-purchase-check');
    if(!btn||!selected?.checked)return;
    e.preventDefault();e.stopPropagation();e.stopImmediatePropagation();
    const id=text(btn.dataset.id);
    if(!id||processing.has(id))return;
    const s=currentState();
    const row=(s.compras||[]).find(r=>text(r.id)===id);
    if(!row){alert('No se encuentra la donación. Actualiza la aplicación e inténtalo de nuevo.');return;}
    if(!DONATIONS.has(upper(row.ticketDonacion||row.ticket_donacion))){alert('El registro ya no es una donación. Actualiza los datos.');return;}
    const eventId=text(row.eventId||row.event_id);
    if(eventId!==text(s.selectedEventId)){alert('La donación no pertenece al evento activo. Operación cancelada.');return;}
    const evt=(s.eventos||[]).find(r=>text(r.id)===eventId);
    if(upper(evt?.situacion)==='FINALIZADO'){
      alert('El evento está finalizado. No se puede modificar la donación.');return;
    }
    if(!text(row.productoId||row.producto_id)){alert('La donación no tiene producto identificado. Operación cancelada.');return;}
    const payload=payloadFor(row);
    const product=(s.productos||[]).find(r=>text(r.id)===payload.productoId);
    const store=(s.tiendas||[]).find(r=>text(r.id)===payload.tiendaId);
    const message=`¿Pasar «${text(product?.nombre)||'Producto'}» de Donaciones a Compras?\n\nEstado: Pte.Compra u otros gastos\nTienda: ${text(store?.nombre)||'Sin informar'}\nSe conservan producto, unidades, precio, evento y responsable.\nSe actualizará el mismo registro, sin duplicados.\n\nLa operación cambiará los totales de Compras y Donaciones.`;
    if(!confirm(message))return;
    processing.add(id);btn.disabled=true;btn.textContent='Traspasando…';
    try{
      const res=await fetch('/api/crud/compras/'+encodeURIComponent(id),{
        method:'PUT',cache:'no-store',
        headers:{'Content-Type':'application/json','X-ControlEvent-Write-Scope':SCOPE,'X-ControlEvent-Row-Only':'1'},
        body:JSON.stringify(payload)
      });
      const data=await res.json().catch(()=>({}));
      if(!res.ok||data.ok===false)throw Error(data.error||data.message||'HTTP '+res.status);
      const saved=data.item||payload;
      const at=s.compras.findIndex(r=>text(r.id)===id);
      if(at>=0)s.compras[at]={...s.compras[at],...saved,ticketDonacion:'',donorRef:'',tiendaId:payload.tiendaId};
      // El PUT ya ha persistido el cambio en Supabase: no guardar el estado completo.
      try{if(typeof render==='function')render();else{window.renderDonaciones?.();window.renderCompras?.();}}catch(err){console.warn('CE traspaso: render',err);}
      alert('Donación traspasada a Compras como Pte.Compra u otros gastos.');
    }catch(err){
      console.error('CE traspaso donación → compra',err);
      alert('No se ha realizado el traspaso: '+(err?.message||String(err)));
      btn.disabled=false;btn.textContent='Traspasar';
    }finally{processing.delete(id);}
  },true);
  const css=document.createElement('style');
  css.textContent='.ce-donation-to-purchase{display:flex;flex-direction:column;align-items:center;gap:5px;min-width:112px}.ce-donation-to-purchase-label{display:flex;align-items:center;gap:5px;white-space:nowrap;font-size:11px;font-weight:700;color:#344054;cursor:pointer}.ce-donation-to-purchase-check{width:16px;height:16px;accent-color:#08796e;cursor:pointer}.ce-donation-to-purchase .danger{width:100%;max-width:112px}';
  document.head.appendChild(css);
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',install,{once:true});else install();
})();
