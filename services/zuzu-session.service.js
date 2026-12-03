import { createHmac, timingSafeEqual } from 'node:crypto';
import { ceRoleCan } from './ce-role-policy.service.js';

const cookieName = 'ce_zuzu_session';
const lifetime = 8 * 60 * 60;

function signature(purpose, data) {
  const secret = process.env.CONTROLEVENT_SESSION_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!secret) return '';
  return createHmac('sha256', secret).update(purpose).update('\0').update(data).digest('base64url');
}

function verifies(expected, actual) {
  return typeof actual === 'string' && expected.length > 0 && expected.length === actual.length &&
    Buffer.byteLength(actual) === expected.length && timingSafeEqual(Buffer.from(expected), Buffer.from(actual));
}

function cookieOptions() {
  return { httpOnly: true, sameSite: 'strict', secure: Boolean(process.env.VERCEL), path: '/api' };
}

export function setZuzuSession(res, user) {
  const actor = { identificacion: user.identificacion, nombre: user.nombre, nivel: user.nivel };
  const payload = Buffer.from(JSON.stringify({ actor, expires: Date.now() + lifetime * 1000 })).toString('base64url');
  const mac = signature('session', payload);
  if (mac) res.cookie(cookieName, payload + '.' + mac, { ...cookieOptions(), maxAge: lifetime * 1000 });
}

export function clearZuzuSession(res) {
  res.clearCookie(cookieName, cookieOptions());
}

export function requireZuzuSession(req) {
  const raw = String(req.headers.cookie || '').split(';').map(value => value.trim())
    .find(value => value.startsWith(cookieName + '='))?.slice(cookieName.length + 1);
  const [payload, mac] = (raw || '').split('.');
  if (payload && verifies(signature('session', payload), mac)) {
    const { actor, expires } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (expires > Date.now() && actor?.identificacion) {
      if (ceRoleCan(actor.nivel, 'READ')) return actor;
      throw Object.assign(new Error('Tu perfil no tiene permiso de consulta en Control Event.'), { status: 403 });
    }
  }
  throw Object.assign(new Error('Inicia sesión de nuevo para consultar Zuzu.'), { status: 401 });
}

export function signZuzuContext(actor, conversationId, context) {
  return signature('context', JSON.stringify([actor.identificacion, actor.nivel, conversationId, context]));
}

export function trustedZuzuHistory(actor, conversationId, history) {
  if (!Array.isArray(history)) return [];
  return history.slice(-20).map(turn => {
    const { _signature, ...context } = turn?.resultContext || {};
    const valid = _signature && verifies(signZuzuContext(actor, conversationId, context), _signature);
    return {
      user: typeof turn?.user === 'string' ? turn.user.slice(0, 700) : '',
      assistant: typeof turn?.assistant === 'string' ? turn.assistant.slice(0, 1200) : '',
      ...(valid ? { resultContext: context } : {})
    };
  });
}
