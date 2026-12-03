import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { classifyZuzuDirectIntent } from '../services/zuzu-direct-intent.service.js';
const names=['Pocholo y Celes','Colty','Anais','Javier','Pablo y Gema'];
const classify=(q,opts={})=>classifyZuzuDirectIntent(q,{names,hasEvent:true,...opts});
const cases=[
 ['sabes quien ssoy yo?','identity'],
 ['¿Cómo me llamo según mi usuario de Control Event?','identity'],
 ['y de pocholo que me dices?','person'],
 ['busca TODOS los eventos en donde Pocholo (solo o acompañado) haya participado','person'],
 ['Busca a Pocholo en todos los eventos y dime su historial como colaborador','person'],
 ['Pocholo y Celes: aportaciones','person'],
 ['dime las compras','list'],
 ['dime las donaciones','list'],
 ['dime los ingresos','list'],
 ['y quienes no han ingresado aún?','list'],
 ['dame las donaciones en las que haya participado','person',{previousSubject:'Pocholo'}],
 ['¿En qué eventos ha participado?','person',{previousSubject:'Pocholo'}],
 ['ahora las de Colty','person',{previousSubject:'Pocholo'}],
 ['no veo la tabla','list',{previousKind:'list_incomes'}],
 ['dame el detalle registro a registro','list',{previousKind:'list_incomes'}],
 ['siguiente','list',{previousKind:'list_purchases'}],
 ['pagina 2','list',{previousKind:'list_purchases'}]
];
for(const [query,kind,context] of cases){const result=classify(query,context);assert.equal(result?.kind,kind,`${query}: ${JSON.stringify(result)}`);}
assert.equal(classify('y que sabes hacer?'),null,'No interceptar preguntas generales');
assert.equal(classify('cuento de la jornada'),null,'No interceptar relatos');
assert.equal(classify('dime compras',{hasEvent:false}),null,'No listar sin evento');
assert.equal(classify('dime las donaciones en las que haya participado',{previousSubject:'Pocholo'})?.focus,'donations');
assert.equal(classify('ahora las de Colty',{previousSubject:'Pocholo'})?.person,'Colty');
assert.equal(classify('quienes no han ingresado aun')?.pendingOnly,true);
const source=readFileSync(new URL('../services/event-ai.service.js',import.meta.url),'utf8');
const directIndex=source.indexOf('const direct=await ceDirectConversationQuery(');
const bankIndex=source.indexOf("const bank=await exportBankData({accountId:'TODOS'",directIndex);
assert.ok(directIndex>0&&bankIndex>directIndex,'Consultas directas deben preceder al Cuadre Banco');
assert.ok(source.includes('const dossier=await v26ToolPersonDossier('),'Debe reutilizar dossier canónico, no construir identidades sintéticas');
assert.ok(source.includes('const incomeHelper=v26PersonHistoryHelpers(state)'), 'Ingresos deben proceder de datos canónicos sin emparejamiento por índice');
assert.ok(source.includes("interactionCalls:0"),'Ruta sin llamadas innecesarias a Gemini');
assert.ok(source.includes("const direct=await ceDirectConversationQuery"),'Ruta conectada al motor actual');
console.log(`OK · ${cases.length+8} comprobaciones de intención, continuidad y acoplamiento`);
