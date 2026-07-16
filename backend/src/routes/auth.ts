import { Router } from "express";
import bcrypt from "bcryptjs";
import { db, audit } from "../db/index.js";
import {
  signToken, issueRefreshToken, rotateRefreshToken,
  revokeRefreshToken, requireAuth, type AuthedRequest, type Role,
} from "../auth/index.js";

export const authRouter = Router();

authRouter.post("/login", (req, res) => {
  const { email, password } = req.body ?? {};
  if (!email || !password) {
    return res.status(400).json({ error: "email and password are required" });
  }
  const member = db.prepare(`SELECT * FROM members WHERE email = ?`).get(email) as any;
  if (!member || !bcrypt.compareSync(password, member.password_hash)) {
    return res.status(401).json({ error: "invalid credentials" });
  }
  if (!member.active) {
    return res.status(403).json({ error: "membership is not active" });
  }
  const user = {
    did: member.did, email: member.email,
    role: member.role as Role, entityName: member.entity_name,
  };
  const accessToken = signToken(user);
  const refreshToken = issueRefreshToken(member.did);
  audit(member.did, "LOGIN", { email });
  res.json({ accessToken, refreshToken, user });
});

authRouter.post("/refresh", (req, res) => {
  const { refreshToken } = req.body ?? {};
  if (!refreshToken) return res.status(400).json({ error: "refreshToken is required" });
  const result = rotateRefreshToken(refreshToken);
  if (!result) return res.status(401).json({ error: "refresh token invalid or expired" });
  res.json(result);
});

authRouter.post("/logout", (req, res) => {
  const { refreshToken } = req.body ?? {};
  if (refreshToken) revokeRefreshToken(refreshToken);
  res.status(204).send();
});

authRouter.get("/me", requireAuth, (req: AuthedRequest, res) => {
  res.json({ user: req.user });
});