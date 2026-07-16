/**
 * routes/engine.ts — exposes the pure repo math engine over REST.
 * These are stateless calculators used by the Trade Desk live preview.
 */

import { Router } from "express";
import {
  calculateEligibleBorrowValue,
  calculateReadyLegConsideration,
  calculateRolloverObligation,
} from "../engine/repoEngine.js";

export const engineRouter = Router();

engineRouter.post("/collateral/eligible-value", (req, res) => {
  try {
    res.json(calculateEligibleBorrowValue(req.body));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

engineRouter.post("/repo/ready-leg", (req, res) => {
  try {
    res.json(calculateReadyLegConsideration(req.body));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});

engineRouter.post("/repo/rollover", (req, res) => {
  try {
    res.json(calculateRolloverObligation(req.body));
  } catch (err) {
    res.status(400).json({ error: (err as Error).message });
  }
});
