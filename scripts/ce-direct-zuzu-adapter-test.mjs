import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFileSync} from 'node:fs';
import {classifyZuzuDirectIntent} from '../services/zuzu-direct-intent.service.js';
const source=readFileSync(new URL('../services/event-ai.service.js',import.meta.url),'utf8');
const a=source.indexOf('async function ceDirectConversationQuery('),b=source.indexOf('async function runZuzuV6Agent(',a);
assert.ok(a>0&&b>a);
const ctx={classifyZuzuDirectIntent,Date,JSON,console,
 trim:x=>String(x??'').trim(),arr:x=>Array.isArray(x)?x:[],byId:items=>new Map((items||[]).map(x=>[x.id,x])),v26Money:x=>Number(x).toFixed(2)+' €',v26FormatEuro:x=>Number(x).toFixed(2)+' €',
 zuzuTracePush:(tr,name,status,detail)=>tr.push({name,status,detail}),
 v26ResolvePersonFamily:(_,name)=>({ok:true,nombre:name,shared_pair_warning:name==='Pocholo'?'Ficha conjunta con Celes':''}),
 v26ToolPersonDossier:async()=>({tables:[
   {key:'summary_by_event',title:'Resumen por evento',rows:[{Evento:'ELA', 'Ingresos vinculados':'40 €'},{Evento:'Verano', 'Ingresos vinculados':'60 €'}]},
   {key:'participation',title:'Participaciones',rows:[{Evento:'ELA', 'Registrado como':'Pocholo y Celes'}]},
   {key:'donations_by_event',title:'Donaciones por evento',rows:[{Evento:'ELA', Importe:'60 €'}]},
   {key:'donations',title:'Detalle donaciones',rows:[{Evento:'ELA',Producto:'Aceite',Importe:'60 €'}]}
 ]}),
 v26PersonHistoryHelpers:()=>({income:()=>({identity:{name:'Colty',range:'SOCIO'},number:1,mandatory:40,voluntary:20,total:60})}),
 v29DonationRowsForEvent:()=>[{Producto:'Aceite',Donante:'Galan','Tipo de donación':'DONADO TIENDA','Situación entrega':'Comprometida',Unidades:10,Valor:50}],
 v6Rows:(_,domain)=>domain==='purchases'?Array.from({length:45},()=>({event_id:'e1',product_id:'prod1',store_id:'t1',units:3,amount:30,status:'PENDING',ticket:'Pte.Compra'})):[],
};
vm.runInNewContext(source.slice(a,b),ctx,{timeout:1000});
const state={personas:[{id:'p1',nombre:'Pocholo y Celes'},{id:'p2',nombre:'Colty'}],eventos:[{id:'e1',titulo:'ELA'}],colaboradores:[{eventId:'e1',personaId:'p2',situacion:'Banco'}],productos:[{id:'prod1',nombre:'Vasos'}],tiendas:[{id:'t1',nombre:'Galan'}]};
const run=async(prompt,history=[])=>ctx.ceDirectConversationQuery({userPrompt:prompt,state,selectedEventId:'e1',conversationHistory:history,flowTrace:[],started:0});
const first=await run('y de Pocholo qué me dices?');
assert.ok(first.answer.includes('Pocholo'));assert.equal(first.tables[0].rows.length,2);assert.equal(first.meta.performance.interactionCalls,0);assert.equal(first.meta.resultContext._ceDirect.subject,'Pocholo');
const second=await run('dame las donaciones en las que haya participado',[{user:'...',resultContext:first.meta.resultContext}]);
assert.equal(second.tables[0].key,'donations_by_event');assert.equal(second.tables[1].key,'donations');
const purchase=await run('dime las compras');assert.equal(purchase.tables[0].rows[0].Producto,'Vasos');assert.equal(purchase.tables[0].rows[0].Tienda,'Galan');assert.equal(purchase.tables[0].rows.length,40);
const next=await run('siguiente',[{resultContext:purchase.meta.resultContext}]);assert.equal(next.tables[0].rows.length,5);assert.match(next.answer,/Página 2 de 2/);
const donation=await run('dime las donaciones');assert.equal(donation.tables[0].rows[0].Donante,'Galan');assert.equal(donation.tables[0].rows[0].Entrega,'Comprometida');
const income=await run('dime los ingresos');assert.equal(income.tables[0].rows[0].Persona,'Colty');assert.equal(income.tables[0].rows[0].Importe,'60.00 €');
const repeat=await run('no veo la tabla',[{resultContext:income.meta.resultContext}]);assert.equal(repeat.tables[0].rows.length,1);
const pending=await run('quienes no han ingresado aun');assert.equal(pending.tables[0].rows.length,0);
const identity=await run('sabes quien ssoy yo?');assert.match(identity.answer,/No tengo un nombre verificado/);
console.log('OK · 18 aserciones de integración sintética de la ruta directa');
