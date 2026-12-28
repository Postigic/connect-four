import { Router } from "express";
import { createGame } from "../controllers/gameController.js";

export const router = Router();

router.post("/api/games", createGame);

export default router;
