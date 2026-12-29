import { Router } from "express";
import { getGameById, createGame } from "../controllers/gameController.js";

export const router = Router();

router.get("/api/games/:id", getGameById);
router.post("/api/games", createGame);

export default router;
