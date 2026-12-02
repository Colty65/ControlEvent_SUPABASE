const fs=require('fs');
const vm=require('vm');
const assert=require('assert');
const s=fs.readFileSync('public/app/features/v17-hotfix-calculos-fotos-ingresos-style.js','utf8');
const f=(name,next)=>s.slice(s.indexOf('  function '+name+'('),s.indexOf('  function '+next+'('));
assert(s.includes('!!r.deliveryPending,!!r.attachable'));
assert(s.includes('ce-v17-donation-pending'));
const ctx={up:v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase(),
  norm:v=>String(v??'').trim(),
  arr:()=>ctx.data, eventId:()=> 'e1', ticketOf:r=>r.ticketDonacion,
  isDonationTicket:t=>String(t||'').startsWith('DONADO'),
  valueLine:r=>r.valor, storeName:r=>r.tienda, donorName:r=>r.donante,
  productName:r=>r.producto, units:r=>r.unidades, price:r=>r.precio,
  money:v=>String(v),fmtNum:v=>String(v),lineDonation:r=>[r.donante,r.producto],linePurchase:r=>[r.tienda,r.producto],
  isCurrentOrPending:t=>!t, isGastosCorrientes:()=>false,
  sortSummaryRowsFix15:rows=>rows};
vm.createContext(ctx);
vm.runInContext(f('donationDelivered','sortSummaryRowsFix15'),ctx);
vm.runInContext(f('detailedRowsFromState','hasFullDetail'),ctx);
const make=(donante,tipo,estado,valor=10)=>({eventId:'e1',donante,tienda:donante,producto:'producto',unidades:1,precio:valor,valor,ticketDonacion:tipo,donacionSituacion:estado});
ctx.data=[make('GALAN','DONADO TIENDA','Entregada'),make('GALAN','DONADO TIENDA','Comprometida'),make('SOCIO A','DONADO SOCIO','Entregada'),make('OTROS','DONADO OTROS','Supuesta'),{...make('TIENDA','TK01','',8)}];
let r=ctx.detailedRowsFromState();
const by=k=>r.find(x=>x.key.startsWith(k));
assert.strictEqual(by('GALAN').deliveryPending,true,'mixto debe ser rojo');
assert.strictEqual(by('SOCIO A').deliveryPending,false,'todo entregado debe ser negro');
assert.strictEqual(by('OTROS').deliveryPending,true,'supuesta debe ser rojo');
assert.strictEqual(by('TIENDA').pending,false,'ticket de compra no debe ser pendiente');
ctx.data=[make('GALAN','DONADO TIENDA','Entregada')];
r=ctx.detailedRowsFromState();
assert.strictEqual(r[0].deliveryPending,false,'tras entregar todas, debe pasar a negro');
assert.strictEqual(ctx.donationDelivered({donacion_situacion:'ENTREGADA'}),true);
assert.strictEqual(ctx.donationDelivered({donacionSituacion:'Comprometida'}),false);
assert.strictEqual(ctx.donationDelivered({}),false,'sin estado documentado no asumir entrega');
console.log('OK: 7 verificaciones de agrupación y estado de entrega');
