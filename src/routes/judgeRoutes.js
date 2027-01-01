import { Router } from "express";
import { getAllJudges } from "../controllers/judgeController.js";

export const router = Router();

router.get("/api/judges", getAllJudges);

export default router;
