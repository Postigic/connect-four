import { Router } from "express";
import { getAllBosses } from "../controllers/bossController.js";

export const router = Router();

router.get("/api/bosses", getAllBosses);

export default router;
