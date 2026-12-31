import { Router } from "express";
import {
    getTrialById,
    createTrial,
    playMove,
    concedeTrial,
} from "../controllers/trialController.js";

export const router = Router();

router.get("/api/trials/:id", getTrialById);
router.post("/api/trials", createTrial);
router.post("/api/trials/:id/moves", playMove);
router.post("/api/trials/:id/concede", concedeTrial);

export default router;
