import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { User } from "../models/index.js";
import { authenticate } from "../middleware/auth.js";
const router = Router();
router.post("/login", async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password)
    return res.status(400).json({ error: "Email and password are required" });
  const user = await User.findOne({
    email: String(email).toLowerCase().trim(),
  });
  if (
    !user ||
    !user.active ||
    !(await bcrypt.compare(password, user.passwordHash))
  )
    return res.status(401).json({ error: "Invalid email or password" });
  const token = jwt.sign({ sub: String(user._id) }, process.env.JWT_SECRET, {
    expiresIn: "12h",
  });
  res.json({
    token,
    user: {
      id: String(user._id),
      name: user.name,
      email: user.email,
      role: user.role,
      assignedAreaIds: user.assignedAreaIds.map(String),
    },
  });
});
router.get("/me", authenticate, (req, res) => res.json({ user: req.user }));
export default router;
