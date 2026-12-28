import { Router } from "express";
import {
    getUserById,
    createUser,
    patchUser,
    deleteUser,
    getUserGames,
} from "../controllers/userController.js";

export const router = Router();

router.get("/api/users/:id", getUserById);
router.post("/api/users", createUser);
router.patch("/api/users/:id", patchUser);
router.delete("/api/users/:id", deleteUser);
router.get("/api/users/:id/games", getUserGames);

export default router;
