import express from "express";
import judgeRoutes from "./src/routes/judgeRoutes.js";
import userRoutes from "./src/routes/userRoutes.js";
import trialRoutes from "./src/routes/trialRoutes.js";

const app = express();
const PORT = 3000;

app.use(express.json());

app.use(judgeRoutes);
app.use(userRoutes);
app.use(trialRoutes);

const server = app.listen(PORT, () => {
    console.log(`Server running at http://localhost:${PORT}`);
});

server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
        console.error(
            `Port ${PORT} is already in use. Stop the other process, or change the PORT value in index.js.`,
        );
        process.exit(1);
    }
    throw err;
});

export default app;
