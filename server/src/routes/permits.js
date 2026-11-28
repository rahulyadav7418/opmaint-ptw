import { Router } from "express";
import mongoose from "mongoose";
import {
  Permit,
  Approval,
  AuditLog,
  Area,
  Equipment,
  Plant,
  User,
  WorkLog,
} from "../models/index.js";
import { writeAudit } from "../services/audit.js";
import {
  isValidTransition,
  isSelfApproval,
  areaOwnerCanApprove,
  canActivateWithinWindow,
} from "../services/rules.js";
const router = Router();
const TYPES = [
  "HOT_WORK",
  "CONFINED_SPACE",
  "WORKING_AT_HEIGHT",
  "ELECTRICAL_LOTO",
];
const TERMINAL = ["CLOSED_VERIFIED", "REJECTED", "EXPIRED", "CANCELLED"];
const validId = (id) => mongoose.isValidObjectId(id);
const clean = (s) => String(s ?? "").trim();
function validateDetails(type, d = {}) {
  const fields = {
    HOT_WORK: [
      "workType",
      "fireWatch",
      "extinguisherType",
      "clearedRadiusMeters",
      "lel",
      "oxygen",
      "gasTestAt",
    ],
    CONFINED_SPACE: [
      "spaceId",
      "entryPoint",
      "oxygen",
      "lel",
      "h2s",
      "co",
      "gasTestAt",
      "standbyAttendant",
      "rescuePlan",
      "ventilation",
      "entryExitLog",
    ],
    WORKING_AT_HEIGHT: [
      "workingHeightMeters",
      "accessMethod",
      "fallArrestEquipment",
      "anchorPointChecked",
      "barricadingBelow",
    ],
    ELECTRICAL_LOTO: [
      "equipmentTag",
      "voltage",
      "isolationPoints",
      "lockNumber",
      "tagNumber",
      "earthingDetails",
      "testedDead",
      "testedBy",
    ],
  };
  const missing = (fields[type] || []).filter(
    (k) =>
      d[k] === undefined ||
      d[k] === null ||
      d[k] === "" ||
      (Array.isArray(d[k]) && !d[k].length),
  );
  if (missing.length) return `Please complete: ${missing.join(", ")}`;
  for (const k of [
    "oxygen",
    "lel",
    "h2s",
    "co",
    "clearedRadiusMeters",
    "workingHeightMeters",
  ])
    if (
      d[k] !== undefined &&
      (!Number.isFinite(Number(d[k])) || Number(d[k]) < 0)
    )
      return `${k} must be a valid non-negative number`;
  if (
    ["HOT_WORK", "CONFINED_SPACE"].includes(type) &&
    (Number(d.oxygen) < 19.5 || Number(d.oxygen) > 23.5)
  )
    return "Oxygen reading must be between 19.5% and 23.5%";
  if (type === "WORKING_AT_HEIGHT" && Number(d.workingHeightMeters) <= 0)
    return "Working height must be greater than zero";
  if (
    type === "WORKING_AT_HEIGHT" &&
    (d.anchorPointChecked !== true || d.barricadingBelow !== true)
  )
    return "Confirm anchor point and barricading checks";
  if (type === "ELECTRICAL_LOTO" && d.testedDead !== true)
    return "Equipment must be confirmed tested dead";
  return null;
}
function validCore(b) {
  const required = [
    "contractorTeam",
    "workDescription",
    "plantId",
    "areaId",
    "equipmentId",
    "plannedStart",
    "plannedEnd",
  ];
  for (const k of required) if (!b[k] && b[k] !== 0) return `${k} is required`;
  if (!validId(b.plantId) || !validId(b.areaId) || !validId(b.equipmentId))
    return "Invalid plant, area or equipment ID";
  const start = new Date(b.plannedStart),
    end = new Date(b.plannedEnd);
  if (
    !Number.isFinite(start.getTime()) ||
    !Number.isFinite(end.getTime()) ||
    end <= start
  )
    return "Planned end must be after planned start";
  if (!Array.isArray(b.hazards) || !b.hazards.length)
    return "At least one hazard is required";
  if (!Array.isArray(b.requiredPpe) || !b.requiredPpe.length)
    return "At least one PPE item is required";
  if (!Array.isArray(b.safetyPrecautions) || !b.safetyPrecautions.length)
    return "At least one precaution is required";
  return null;
}
async function validateLocation(b) {
  const [plant, area, equipment] = await Promise.all([
    Plant.findById(b.plantId),
    Area.findById(b.areaId),
    Equipment.findById(b.equipmentId),
  ]);
  if (
    !plant ||
    !area ||
    String(area.plantId) !== String(plant._id) ||
    !equipment ||
    String(equipment.areaId) !== String(area._id)
  )
    return "Selected plant, area and equipment do not belong together";
  return null;
}
function serialize(p) {
  const x = p.toObject ? p.toObject() : p;
  return {
    ...x,
    id: String(x._id),
    _id: undefined,
    requesterId: String(x.requesterId),
    plantId: String(x.plantId),
    areaId: String(x.areaId),
    equipmentId: String(x.equipmentId),
  };
}
function allowedView(u, p) {
  return (
    u.role === "ADMIN" ||
    u.role === "SAFETY_OFFICER" ||
    String(p.requesterId) === u.id ||
    (u.role === "AREA_OWNER" &&
      areaOwnerCanApprove(u.assignedAreaIds, p.areaId))
  );
}
async function getPermit(id) {
  return validId(id) ? Permit.findById(id) : null;
}
router.get("/", async (req, res) => {
  const q = {};
  if (req.query.plantId && validId(req.query.plantId))
    q.plantId = req.query.plantId;
  if (req.query.status === "OPEN")
    q.status = {
      $in: ["DRAFT", "PENDING_APPROVAL", "APPROVED", "ACTIVE", "SUSPENDED"],
    };
  else if (req.query.status === "CLOSED")
    q.status = { $in: ["CLOSED", "CLOSED_VERIFIED"] };
  else if (req.query.status) q.status = req.query.status;
  if (req.query.type) q.type = req.query.type;
  if (req.query.areaId && validId(req.query.areaId))
    q.areaId = req.query.areaId;
  if (req.query.from || req.query.to) {
    q.plannedStart = {};
    if (req.query.from) q.plannedStart.$gte = new Date(req.query.from);
    if (req.query.to) {
      const endDate = new Date(String(req.query.to));
      if (String(req.query.to).length === 10) endDate.setHours(23, 59, 59, 999);
      q.plannedStart.$lte = endDate;
    }
  }
  if (req.query.search)
    q.$or = [
      { permitNumber: new RegExp(String(req.query.search), "i") },
      { workDescription: new RegExp(String(req.query.search), "i") },
      { contractorTeam: new RegExp(String(req.query.search), "i") },
    ];
  const u = req.user;
  if (u.role === "REQUESTER") q.requesterId = u.id;
  else if (u.role === "AREA_OWNER") q.areaId = { $in: u.assignedAreaIds };
  if (req.query.minePending === "true") {
    q.status = "PENDING_APPROVAL";
    const done = await Approval.find({ approverId: u.id }).distinct("permitId");
    q._id = { $nin: done };
  }
  const docs = await Permit.find(q)
    .populate("requesterId", "name email")
    .populate("plantId", "name")
    .populate("areaId", "name")
    .populate("equipmentId", "name tag")
    .sort({ createdAt: -1 })
    .lean();
  res.json(
    docs.map((p) => ({
      ...p,
      id: String(p._id),
      requester: {
        name: p.requesterId?.name || "Unknown",
        email: p.requesterId?.email,
      },
      requesterId: String(p.requesterId?._id || p.requesterId),
      plant: { name: p.plantId?.name },
      area: { name: p.areaId?.name },
      equipment: { name: p.equipmentId?.name, tag: p.equipmentId?.tag },
    })),
  );
});
router.get("/stats/summary", async (req, res) => {
  const match = {};
  if (req.query.plantId && validId(req.query.plantId))
    match.plantId = new mongoose.Types.ObjectId(req.query.plantId);
  if (req.user.role === "REQUESTER")
    match.requesterId = new mongoose.Types.ObjectId(req.user.id);
  if (req.user.role === "AREA_OWNER")
    match.areaId = {
      $in: req.user.assignedAreaIds.map((x) => new mongoose.Types.ObjectId(x)),
    };
  const rows = await Permit.aggregate([
    { $match: match },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const stats = Object.fromEntries(rows.map((x) => [x._id, x.count]));
  const active = await Permit.find({
    ...match,
    status: "ACTIVE",
    plannedEnd: {
      $gt: new Date(),
      $lte: new Date(Date.now() + 2 * 60 * 60 * 1000),
    },
  }).countDocuments();
  res.json({
    total: Object.values(stats).reduce((a, b) => a + b, 0),
    byStatus: stats,
    expiringSoon: active,
  });
});
router.post("/", async (req, res) => {
  if (!["REQUESTER", "ADMIN"].includes(req.user.role))
    return res
      .status(403)
      .json({ error: "Only requesters can create permits" });
  const b = req.body || {};
  if (!TYPES.includes(b.type))
    return res.status(400).json({ error: "Choose a valid permit type" });
  const core = validCore(b);
  if (core) return res.status(400).json({ error: core });
  const location = await validateLocation(b);
  if (location) return res.status(400).json({ error: location });
  const detail = validateDetails(b.type, b.typeDetails);
  if (detail) return res.status(400).json({ error: detail });
  const p = await Permit.create({
    type: b.type,
    requesterId: req.user.id,
    contractorTeam: clean(b.contractorTeam),
    workDescription: clean(b.workDescription),
    plantId: b.plantId,
    areaId: b.areaId,
    equipmentId: b.equipmentId,
    plannedStart: new Date(b.plannedStart),
    plannedEnd: new Date(b.plannedEnd),
    hazards: b.hazards,
    requiredPpe: b.requiredPpe,
    safetyPrecautions: b.safetyPrecautions,
    typeDetails: b.typeDetails,
    permitNumber: `PTW-${Date.now().toString().slice(-8)}-${Math.floor(10 + Math.random() * 90)}`,
    status: "DRAFT",
  });
  await writeAudit(p._id, req.user.id, "PERMIT_CREATED", null, "DRAFT");
  const conflicts =
    TYPES.includes(p.type) && ["HOT_WORK", "CONFINED_SPACE"].includes(p.type)
      ? await Permit.find({
          _id: { $ne: p._id },
          areaId: p.areaId,
          status: {
            $in: ["PENDING_APPROVAL", "APPROVED", "ACTIVE", "SUSPENDED"],
          },
          plannedStart: { $lt: p.plannedEnd },
          plannedEnd: { $gt: p.plannedStart },
          type: p.type === "HOT_WORK" ? "CONFINED_SPACE" : "HOT_WORK",
        }).select("permitNumber type status")
      : [];
  res.status(201).json({ permit: serialize(p), conflicts });
});
router.get("/:id", async (req, res) => {
  const p = await getPermit(req.params.id);
  if (!p) return res.status(404).json({ error: "Permit not found" });
  if (!allowedView(req.user, p))
    return res.status(403).json({ error: "You cannot view this permit" });
  const [requester, plant, area, equipment, approvals, auditLogs, workLogs] =
    await Promise.all([
      User.findById(p.requesterId).select("name email role"),
      Plant.findById(p.plantId).select("name code"),
      Area.findById(p.areaId).select("name code"),
      Equipment.findById(p.equipmentId).select("name tag"),
      Approval.find({ permitId: p._id })
        .populate("approverId", "name role")
        .sort({ createdAt: 1 })
        .lean(),
      AuditLog.find({ permitId: p._id })
        .populate("actorId", "name role")
        .sort({ createdAt: 1 })
        .lean(),
      WorkLog.find({ permitId: p._id })
        .populate("userId", "name")
        .sort({ createdAt: 1 })
        .lean(),
    ]);
  res.json({
    ...serialize(p),
    requester,
    plant,
    area,
    equipment,
    approvals: approvals.map((a) => ({
      ...a,
      approver: a.approverId,
      approverId: undefined,
    })),
    auditLogs: auditLogs.map((a) => ({
      ...a,
      actor: a.actorId || { name: "System", role: "SYSTEM" },
      actorId: undefined,
    })),
    workLogs,
  });
});
router.patch("/:id", async (req, res) => {
  const p = await getPermit(req.params.id);
  if (!p) return res.status(404).json({ error: "Permit not found" });
  if (p.status !== "DRAFT")
    return res.status(409).json({ error: "Only draft permits can be edited" });
  if (String(p.requesterId) !== req.user.id && req.user.role !== "ADMIN")
    return res
      .status(403)
      .json({ error: "Only the requester can edit this draft" });
  const b = { ...p.toObject(), ...req.body };
  const core = validCore(b);
  if (core) return res.status(400).json({ error: core });
  const location = await validateLocation(b);
  if (location) return res.status(400).json({ error: location });
  const detail = validateDetails(b.type, b.typeDetails);
  if (detail) return res.status(400).json({ error: detail });
  const old = p.toObject();
  for (const k of [
    "type",
    "contractorTeam",
    "workDescription",
    "plantId",
    "areaId",
    "equipmentId",
    "plannedStart",
    "plannedEnd",
    "hazards",
    "requiredPpe",
    "safetyPrecautions",
    "typeDetails",
  ])
    if (req.body[k] !== undefined) p[k] = req.body[k];
  await p.save();
  await writeAudit(
    p._id,
    req.user.id,
    "DRAFT_UPDATED",
    "DRAFT",
    "DRAFT",
    "Draft details updated",
    { changedFields: Object.keys(req.body) },
  );
  res.json(serialize(p));
});
router.post("/:id/submit", async (req, res) => {
  const p = await getPermit(req.params.id);
  if (!p) return res.status(404).json({ error: "Permit not found" });
  if (String(p.requesterId) !== req.user.id && req.user.role !== "ADMIN")
    return res.status(403).json({ error: "Only the requester can submit" });
  if (p.status !== "DRAFT")
    return res
      .status(409)
      .json({ error: "Only draft permits can be submitted" });
  p.status = "PENDING_APPROVAL";
  p.submittedAt = new Date();
  if (!isValidTransition(p.status, "PENDING_APPROVAL"))
    return res
      .status(409)
      .json({ error: "Invalid permit lifecycle transition" });
  await p.save();
  await writeAudit(
    p._id,
    req.user.id,
    "SUBMITTED",
    "DRAFT",
    "PENDING_APPROVAL",
  );
  res.json(serialize(p));
});
router.post("/:id/decision", async (req, res) => {
  const p = await getPermit(req.params.id);
  if (!p) return res.status(404).json({ error: "Permit not found" });
  const { decision, comments = "" } = req.body || {};
  if (!["APPROVED", "REJECTED"].includes(decision))
    return res
      .status(400)
      .json({ error: "Decision must be APPROVED or REJECTED" });
  if (decision === "REJECTED" && !clean(comments))
    return res.status(400).json({ error: "A rejection reason is mandatory" });
  if (p.status !== "PENDING_APPROVAL")
    return res.status(409).json({ error: "Permit is not awaiting approval" });
  const u = req.user;
  if (isSelfApproval(p.requesterId, u.id))
    return res
      .status(403)
      .json({ error: "You cannot approve or reject your own permit" });
  let role;
  if (
    u.role === "AREA_OWNER" &&
    areaOwnerCanApprove(u.assignedAreaIds, p.areaId)
  )
    role = "AREA_OWNER";
  else if (u.role === "SAFETY_OFFICER") role = "SAFETY_OFFICER";
  else if (u.role === "ADMIN")
    role = req.body.role === "SAFETY_OFFICER" ? "SAFETY_OFFICER" : "AREA_OWNER";
  else
    return res
      .status(403)
      .json({ error: "You are not an approver for this permit" });
  if (
    role === "AREA_OWNER" &&
    u.role === "AREA_OWNER" &&
    !u.assignedAreaIds.includes(String(p.areaId))
  )
    return res
      .status(403)
      .json({ error: "Permit is outside your assigned area" });
  const prior = await Approval.findOne({ permitId: p._id, role });
  if (prior)
    return res
      .status(409)
      .json({ error: `${role.replace("_", " ")} has already made a decision` });
  if (role === "SAFETY_OFFICER" && decision === "APPROVED") {
    const areaApproval = await Approval.findOne({
      permitId: p._id,
      role: "AREA_OWNER",
      decision: "APPROVED",
    });
    if (!areaApproval)
      return res
        .status(409)
        .json({ error: "Area Owner approval is required first" });
  }
  await Approval.create({
    permitId: p._id,
    approverId: u.id,
    role,
    decision,
    comments: clean(comments),
  });
  const before = p.status;
  if (decision === "REJECTED") p.status = "REJECTED";
  else if (role === "SAFETY_OFFICER") {
    p.status = "APPROVED";
  }
  if (!isValidTransition(before, p.status))
    return res
      .status(409)
      .json({ error: "Invalid permit lifecycle transition" });
  await p.save();
  await writeAudit(p._id, u.id, decision, before, p.status, clean(comments), {
    role,
  });
  res.json({ status: p.status });
});
router.post("/:id/action", async (req, res) => {
  const p = await getPermit(req.params.id);
  if (!p) return res.status(404).json({ error: "Permit not found" });
  const {
    action,
    reason = "",
    completionNotes = "",
    workAreaClean,
  } = req.body || {};
  const u = req.user,
    owner = String(p.requesterId) === u.id,
    now = new Date(),
    before = p.status;
  const fail = (code, msg) => res.status(code).json({ error: msg });
  if (TERMINAL.includes(p.status))
    return fail(409, "This permit is in a terminal state");
  let comment = clean(reason);
  switch (action) {
    case "ACTIVATE":
      if (!owner && u.role !== "ADMIN")
        return fail(403, "Only the requester can activate this permit");
      if (p.status !== "APPROVED")
        return fail(
          409,
          "All required approvals must be complete before activation",
        );
      if (!canActivateWithinWindow(p.plannedStart, p.plannedEnd, now))
        return fail(
          409,
          "Activation is allowed only within the approved time window",
        );
      p.status = "ACTIVE";
      p.activatedAt = now;
      break;
    case "SUSPEND":
      if (!["SAFETY_OFFICER", "ADMIN"].includes(u.role))
        return fail(403, "Safety Officer permission required");
      if (p.status !== "ACTIVE")
        return fail(409, "Only active permits can be suspended");
      if (!comment) return fail(400, "Suspension reason is mandatory");
      p.status = "SUSPENDED";
      break;
    case "RESUME":
      if (!["SAFETY_OFFICER", "ADMIN"].includes(u.role))
        return fail(403, "Safety Officer permission required");
      if (p.status !== "SUSPENDED")
        return fail(409, "Only suspended permits can be resumed");
      if (now > p.plannedEnd)
        return fail(409, "Expired permits cannot be reactivated");
      if (!comment) return fail(400, "Resumption note is mandatory");
      p.status = "ACTIVE";
      break;
    case "CLOSE":
      if (!owner && u.role !== "ADMIN")
        return fail(403, "Only the requester can close this permit");
      if (p.status !== "ACTIVE")
        return fail(409, "Only active permits can be closed");
      if (!clean(completionNotes) || workAreaClean !== true)
        return fail(
          400,
          "Completion notes and clean-area confirmation are required",
        );
      p.status = "CLOSED";
      p.completionNotes = clean(completionNotes);
      p.workAreaClean = true;
      p.closedAt = now;
      comment = clean(completionNotes);
      break;
    case "VERIFY_CLOSURE":
      if (!["SAFETY_OFFICER", "ADMIN"].includes(u.role))
        return fail(403, "Safety Officer permission required");
      if (p.status !== "CLOSED")
        return fail(409, "Permit is not awaiting closure verification");
      if (workAreaClean !== true)
        return fail(400, "Confirm the work area is clean before verification");
      p.status = "CLOSED_VERIFIED";
      p.workAreaClean = true;
      break;
    case "CANCEL":
      if (!owner && u.role !== "ADMIN")
        return fail(403, "Only the requester or admin can cancel");
      if (!comment) return fail(400, "Cancellation reason is mandatory");
      p.status = "CANCELLED";
      break;
    default:
      return fail(400, "Unknown permit action");
  }
  if (!isValidTransition(before, p.status))
    return fail(409, "Invalid permit lifecycle transition");
  await p.save();
  await writeAudit(p._id, u.id, action, before, p.status, comment);
  res.json(serialize(p));
});
router.post("/:id/work-logs", async (req, res) => {
  const p = await getPermit(req.params.id);
  if (!p) return res.status(404).json({ error: "Permit not found" });
  if (p.status !== "ACTIVE")
    return res
      .status(409)
      .json({ error: "Work can only be logged while the permit is ACTIVE" });
  if (
    String(p.requesterId) !== req.user.id &&
    !["ADMIN", "SAFETY_OFFICER"].includes(req.user.role)
  )
    return res
      .status(403)
      .json({ error: "You cannot add work logs to this permit" });
  const description = clean(req.body?.description);
  if (description.length < 3)
    return res
      .status(400)
      .json({
        error: "Work log description must contain at least 3 characters",
      });
  const log = await WorkLog.create({
    permitId: p._id,
    userId: req.user.id,
    description,
  });
  await writeAudit(
    p._id,
    req.user.id,
    "WORK_LOG_ADDED",
    null,
    null,
    description,
  );
  res.status(201).json(log);
});
export default router;
