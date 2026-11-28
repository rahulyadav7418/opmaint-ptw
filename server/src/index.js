import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import authRoutes from "./routes/auth.js";
import permitRoutes from "./routes/permits.js";
import metaRoutes from "./routes/meta.js";
import { authenticate } from "./middleware/auth.js";
import { startExpiryWorker } from "./services/expiry.js";
const app = express();
app.use(helmet());
app.use(
  cors({
    origin: process.env.CLIENT_URL?.split(",") || "http://localhost:5173",
  }),
);
app.use(express.json({ limit: "1mb" }));
app.use("/api/auth/login", rateLimit({ windowMs: 15 * 60 * 1000, limit: 30 }));
app.get("/api/health", (req, res) =>
  res.json({ status: "ok", service: "opmaint-ptw-api" }),
);
app.use("/api/auth", authRoutes);
app.use("/api/permits", authenticate, permitRoutes);
app.use("/api/meta", authenticate, metaRoutes);
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ error: "Unexpected server error" });
});
const port = process.env.PORT || 8080;
mongoose
  .connect(process.env.MONGODB_URI)
  .then(() => {
    app.listen(port, () => console.log(`PTW API listening on ${port}`));
    startExpiryWorker();
  })
  .catch((err) => {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1);
  });
export default app;
