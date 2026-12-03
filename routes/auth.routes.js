import express from 'express';
import { asyncHandler } from './_async.js';
import { changePassword, login } from '../services/auth.service.js';

import { clearZuzuSession, setZuzuSession } from '../services/zuzu-session.service.js';

const router = express.Router();

router.post('/login', asyncHandler(async (req, res) => {
  const user = await login(req.body || {});
  setZuzuSession(res, user);
  res.json({ ok: true, user });
}));

router.post('/logout', (req, res) => {
  clearZuzuSession(res);
  res.json({ ok: true });
});

router.post('/change-password', asyncHandler(async (req, res) => {
  res.json(await changePassword(req.body || {}));
}));

export default router;
