const fs=require('fs');const vm=require('vm');const assert=require('assert');
const src=fs.readFileSync(require('path').join(__dirname,'../public/app/features/v24-cuadre-banco.js'),'utf8');
function extract(name,next){const a=src.indexOf('  function '+name+'(');const b=src.indexOf('  '+next,a+10);assert(a>0&&b>a);return src.slice(a,b);}
const code=extract('imageValue','function normalizeTicketUi');
const ctx={text:x=>x==null?'':String(x).trim(),arr:x=>Array.isArray(x)?x:[],activeEventId:()=> 'event-A',root:{ControlEventV17CalculosFotos:{imageFor:label=>label==='Cafés Mora | TK12'?'https://example.com/image.jpg':'',loadServerImages:async()=>({})}}};
vm.createContext(ctx);
vm.runInContext(code+ '\n'+src.slice(src.indexOf('  function normalizeTicketUi('),src.indexOf('  function movementForMedia(')),ctx);
// fallback is declared after lookup; part of extract code. 
(async()=>{
assert.equal(ctx.ticketImageFromBag({'event-A|Cafés Mora | TK12':{url:'OK'}},'event-A','TK12'),'OK');
assert.equal(ctx.ticketImageFromBag({'event-A|Cafés Mora | TK120':{url:'WRONG'}},'event-A','TK12'),'');
assert.equal(ctx.ticketImageFromBag({'event-B|Cafés Mora | TK12':{url:'WRONG'}},'event-A','TK12'),'');
assert.equal(ctx.ticketImageFromBag({'event-A|Cafés Mora | TK12':{url:'OK'}},'event-A','TK012'),'OK');
assert.equal(await ctx.ticketImageFallbackFromSummary('event-A','TK12',{stores:['Cafés Mora']}),'https://example.com/image.jpg');
assert.equal(await ctx.ticketImageFallbackFromSummary('event-B','TK12',{stores:['Cafés Mora']}),'');
console.log('6/6 test TK12 matching, same event, fallback passed');
})().catch(err=>{console.error(err);process.exit(1)});
