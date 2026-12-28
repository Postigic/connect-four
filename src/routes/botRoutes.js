import { Router } from "express";
import { getAllBots } from "../controllers/botController.js";

export const router = Router();

router.get("/api/bots", getAllBots);

export default router;
