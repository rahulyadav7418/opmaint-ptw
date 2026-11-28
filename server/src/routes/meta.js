import { Router } from "express";
import { Plant, Area, Equipment, User } from "../models/index.js";
import { allow } from "../middleware/auth.js";
const router = Router();
router.get("/", async (req, res) => {
  const [plants, areas, equipment, users] = await Promise.all([
    Plant.find().lean(),
    Area.find().populate("plantId", "name").lean(),
    Equipment.find().populate("areaId", "name").lean(),
    req.user.role === "ADMIN"
      ? User.find().select("name email role assignedAreaIds").lean()
      : [],
  ]);
  res.json({ plants, areas, equipment, users });
});
router.post("/plants", allow("ADMIN"), async (req, res) => {
  const { name, code, location } = req.body || {};
  if (!name || !code)
    return res.status(400).json({ error: "Plant name and code are required" });
  try {
    res.status(201).json(await Plant.create({ name, code, location }));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
router.post("/areas", allow("ADMIN"), async (req, res) => {
  const { name, code, plantId } = req.body || {};
  if (!name || !plantId)
    return res.status(400).json({ error: "Area name and plant are required" });
  try {
    res.status(201).json(await Area.create({ name, code, plantId }));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
router.post("/equipment", allow("ADMIN"), async (req, res) => {
  const { name, tag, areaId, description } = req.body || {};
  if (!name || !tag || !areaId)
    return res
      .status(400)
      .json({ error: "Equipment name, tag and area are required" });
  try {
    res
      .status(201)
      .json(await Equipment.create({ name, tag, areaId, description }));
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
router.post("/users", allow("ADMIN"), async (req, res) => {
  const bcrypt = (await import("bcryptjs")).default;
  const { name, email, password, role, assignedAreaIds = [] } = req.body || {};
  if (!name || !email || !password || !role)
    return res
      .status(400)
      .json({ error: "Name, email, password and role are required" });
  if (!["REQUESTER", "AREA_OWNER", "SAFETY_OFFICER", "ADMIN"].includes(role))
    return res.status(400).json({ error: "Invalid role" });
  try {
    const user = await User.create({
      name,
      email,
      passwordHash: await bcrypt.hash(password, 12),
      role,
      assignedAreaIds,
    });
    res
      .status(201)
      .json({
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});
export default router;
