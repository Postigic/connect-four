import { Router } from "express";
import {
    getGameById,
    createGame,
    playMove,
    resignGame,
} from "../controllers/gameController.js";

export const router = Router();

router.get("/api/games/:id", getGameById);
router.post("/api/games", createGame);
router.post("/api/games/:id/moves", playMove);
router.post("/api/games/:id/resign", resignGame);

export default router;
