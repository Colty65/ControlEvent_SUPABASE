import { randomUUID } from 'node:crypto';
import express from 'express';
import { asyncHandler } from './_async.js';
import { runZuzuUserTurn, runZuzuVNextUserTurn, planificacionInicialZuzu, readZuzuLedgerTurnPresentation } from '../services/event-ai.service.js';
import { classifyZuzuShadow } from '../services/zuzu-router-shadow.service.js';
import { readZuzuConversation, listZuzuConversations, diagnoseZuzuMemory, diagnoseZuzuPersistence } from '../services/zuzu-conversation-ledger.service.js';

import { requireZuzuSession, signZuzuContext, trustedZuzuHistory } from '../services/zuzu-session.service.js';

const router = express.Router();

router.post('/event-ai/analyze', asyncHandler(async (req, res) => {
  const actor = requireZuzuSession(req);
  const { prompt, selectedEventId, voiceConversation, conversationLanguage, clientTimeZone,
    conversationHistory, conversationId } = req.body || {};
  res.json(await runZuzuUserTurn({ prompt, selectedEventId, voiceConversation,
    conversationLanguage, clientTimeZone, usuarioLogado: actor, conversationId,
    conversationHistory: trustedZuzuHistory(actor, conversationId, conversationHistory) }));
}));


router.post('/event-ai/analyze-vnext', asyncHandler(async (req, res) => {
  const actor = requireZuzuSession(req);
  const { prompt, selectedEventId, voiceConversation, conversationLanguage, clientTimeZone,
    conversationHistory, conversationId: requestedId } = req.body || {};
  const conversationId = (typeof requestedId === 'string' && requestedId.trim().slice(0, 120)) || randomUUID();
  const result = await runZuzuVNextUserTurn({
    prompt, selectedEventId, voiceConversation, conversationLanguage, clientTimeZone, conversationId,
    usuarioLogado: actor, conversationHistory: trustedZuzuHistory(actor, conversationId, conversationHistory)
  });
  const elapsed = result.meta?.performance?.totalMs;
  if (Number.isFinite(elapsed)) res.setHeader('Server-Timing', 'ce-zuzu;dur=' + elapsed);
  const context = result.meta?.resultContext;
  if (context) context._signature = signZuzuContext(actor, conversationId, context);
  res.json(result);
}));


router.post('/event-ai/conversations/read', asyncHandler(async (req,res)=>{
  const body=req.body||{};res.json({ok:true,data:await readZuzuConversation({conversationId:body.conversationId,actor:requireZuzuSession(req),limit:body.limit||500})});
}));
router.post('/event-ai/conversations/list', asyncHandler(async (req,res)=>{
  const body=req.body||{};res.json({ok:true,conversations:await listZuzuConversations({actor:requireZuzuSession(req),limit:body.limit||40})});
}));
router.post('/event-ai/memory/audit', asyncHandler(async (req,res)=>{
  const body=req.body||{};res.json(await diagnoseZuzuMemory({actor:requireZuzuSession(req),query:body.query||'',conversationId:body.conversationId||'',nowIso:body.nowIso||'',limit:body.limit||80}));
}));
router.post('/event-ai/persistence/audit', asyncHandler(async (req,res)=>{
  const body=req.body||{};res.json(await diagnoseZuzuPersistence({actor:requireZuzuSession(req),limit:body.limit||20}));
}));

router.post('/event-ai/conversations/turn', asyncHandler(async (req,res)=>{
  const body=req.body||{};const data=await readZuzuLedgerTurnPresentation({turnId:body.turnId,actor:requireZuzuSession(req)});if(!data)return res.status(404).json({ok:false,error:'Turno Zuzu no encontrado.'});res.json({ok:true,data});
}));

// v5.1_exp · nueva arquitectura en SOMBRA: clasifica la misma pregunta, pero NO interviene
// en la respuesta actual ni consulta/modifica datos de ControlEvent. La UI la ejecuta después
// de recibir la respuesta principal para no añadir latencia ni riesgo al Zuzu vigente.
router.post('/event-ai/router-shadow', asyncHandler(async (req, res) => {
  res.json(await classifyZuzuShadow(req.body || {}));
}));

router.post('/event-ai/planificacion-propuesta', asyncHandler(async (req, res) => {
  res.json(await planificacionInicialZuzu(req.body || {}));
}));

export default router;
