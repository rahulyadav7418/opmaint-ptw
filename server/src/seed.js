import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import {
  User,
  Plant,
  Area,
  Equipment,
  Permit,
  Approval,
  AuditLog,
} from "./models/index.js";
await mongoose.connect(process.env.MONGODB_URI);
await Promise.all([
  User.deleteMany({}),
  Plant.deleteMany({}),
  Area.deleteMany({}),
  Equipment.deleteMany({}),
  Permit.deleteMany({}),
  Approval.deleteMany({}),
  AuditLog.deleteMany({}),
]);
const pw = await bcrypt.hash("Opmaint@2026", 12);
const plants = await Plant.create([
  {
    name: "Chennai Manufacturing Plant",
    code: "CHN-01",
    location: "Chennai, Tamil Nadu",
  },
  {
    name: "Sriperumbudur Assembly Plant",
    code: "SRP-02",
    location: "Sriperumbudur, Tamil Nadu",
  },
]);
const areas = await Area.create([
  { name: "Utilities", code: "UTL", plantId: plants[0]._id },
  { name: "Production Line A", code: "PLA", plantId: plants[0]._id },
  { name: "Boiler House", code: "BLR", plantId: plants[0]._id },
  { name: "Electrical Substation", code: "SUB", plantId: plants[1]._id },
  { name: "Paint Shop", code: "PNT", plantId: plants[1]._id },
  { name: "Warehouse", code: "WH", plantId: plants[1]._id },
]);
const equipment = await Equipment.create([
  { name: "Air Compressor 01", tag: "AC-001", areaId: areas[0]._id },
  { name: "Conveyor Belt A", tag: "CV-A-01", areaId: areas[1]._id },
  { name: "Boiler Unit 02", tag: "BLR-002", areaId: areas[2]._id },
  { name: "Main LT Panel", tag: "EL-LT-01", areaId: areas[3]._id },
  { name: "Paint Mixing Tank", tag: "PMT-04", areaId: areas[4]._id },
  { name: "Forklift Charging Bay", tag: "FCB-01", areaId: areas[5]._id },
]);
const [requester, owner, safety, admin] = await User.create([
  {
    name: "Arun Kumar",
    email: "requester@opmaint.demo",
    passwordHash: pw,
    role: "REQUESTER",
  },
  {
    name: "Priya Sharma",
    email: "owner@opmaint.demo",
    passwordHash: pw,
    role: "AREA_OWNER",
    assignedAreaIds: areas.map((a) => a._id),
  },
  {
    name: "Vikram Nair",
    email: "safety@opmaint.demo",
    passwordHash: pw,
    role: "SAFETY_OFFICER",
  },
  {
    name: "System Admin",
    email: "admin@opmaint.demo",
    passwordHash: pw,
    role: "ADMIN",
  },
]);
const now = Date.now();
const common = (i) => ({
  requesterId: requester._id,
  contractorTeam: [
    "ABC Industrial Services",
    "SafeWorks Contractors",
    "In-house Maintenance",
  ][i % 3],
  workDescription: [
    "Welding support bracket on utility pipe rack",
    "Inspect internal tank lining",
    "Replace high-bay lighting fixture",
    "Isolate motor for bearing replacement",
  ][i % 4],
  plantId: areas[i % 6].plantId,
  areaId: areas[i % 6]._id,
  equipmentId: equipment[i % 6]._id,
  plannedStart: new Date(now - 30 * 60_000),
  plannedEnd: new Date(now + ((i % 3) + 1) * 60 * 60_000),
  hazards: ["Fire / ignition", "Moving equipment", "Electrical energy"],
  requiredPpe: [
    "Safety helmet",
    "Safety shoes",
    "Safety glasses",
    "Hand gloves",
  ],
  safetyPrecautions: [
    "Barricade work area",
    "Verify isolation before work",
    "Keep fire extinguisher accessible",
  ],
});
const details = [
  {
    workType: "WELDING",
    fireWatch: "Ramesh",
    extinguisherType: "CO2",
    clearedRadiusMeters: 10,
    lel: 0,
    oxygen: 20.9,
    gasTestAt: new Date(),
  },
  {
    spaceId: "TK-204",
    entryPoint: "North manway",
    oxygen: 20.9,
    lel: 0,
    h2s: 0,
    co: 0,
    gasTestAt: new Date(),
    standbyAttendant: "Suresh",
    rescuePlan: "Tripod and retrieval winch at entry",
    ventilation: "Forced air blower",
    entryExitLog: [],
  },
  {
    workingHeightMeters: 8,
    accessMethod: "SCAFFOLD",
    fallArrestEquipment: "Full body harness with double lanyard",
    anchorPointChecked: true,
    barricadingBelow: true,
  },
  {
    equipmentTag: "EL-LT-01",
    voltage: "415V",
    isolationPoints: ["Main incomer breaker"],
    lockNumber: "L-104",
    tagNumber: "T-104",
    earthingDetails: "Temporary earth applied",
    testedDead: true,
    testedBy: "Vikram Nair",
  },
];
const states = [
  "DRAFT",
  "PENDING_APPROVAL",
  "APPROVED",
  "ACTIVE",
  "SUSPENDED",
  "CLOSED",
  "CLOSED_VERIFIED",
  "REJECTED",
  "EXPIRED",
  "CANCELLED",
];
const types = [
  "HOT_WORK",
  "CONFINED_SPACE",
  "WORKING_AT_HEIGHT",
  "ELECTRICAL_LOTO",
];
const permits = [];
for (let i = 0; i < 10; i++) {
  const start = new Date(
    now +
      (i === 0 ? 2 * 60 * 60_000 : i === 8 ? -3 * 60 * 60_000 : -30 * 60_000),
  );
  const end = new Date(
    now + (i === 0 ? 4 * 60 * 60_000 : i === 8 ? -60 * 60_000 : 90 * 60_000),
  );
  const p = await Permit.create({
    ...common(i),
    permitNumber: `PTW-DEMO-${String(i + 1).padStart(3, "0")}`,
    type: types[i % 4],
    typeDetails: details[i % 4],
    plannedStart: start,
    plannedEnd: end,
    status: states[i],
    submittedAt: i ? new Date(now - 60 * 60_000) : undefined,
    activatedAt: ["ACTIVE", "SUSPENDED", "CLOSED", "CLOSED_VERIFIED"].includes(
      states[i],
    )
      ? new Date(now - 20 * 60_000)
      : undefined,
    closedAt: ["CLOSED", "CLOSED_VERIFIED"].includes(states[i])
      ? new Date(now - 5 * 60_000)
      : undefined,
    completionNotes: ["CLOSED", "CLOSED_VERIFIED"].includes(states[i])
      ? "Work completed; tools removed and area handed back."
      : undefined,
    workAreaClean: ["CLOSED", "CLOSED_VERIFIED"].includes(states[i]),
  });
  permits.push(p);
  if (
    ["APPROVED", "ACTIVE", "SUSPENDED", "CLOSED", "CLOSED_VERIFIED"].includes(
      states[i],
    )
  ) {
    await Approval.create([
      {
        permitId: p._id,
        approverId: owner._id,
        role: "AREA_OWNER",
        decision: "APPROVED",
        comments: "Area conditions reviewed.",
      },
      {
        permitId: p._id,
        approverId: safety._id,
        role: "SAFETY_OFFICER",
        decision: "APPROVED",
        comments: "Safety precautions verified.",
      },
    ]);
  }
  if (states[i] === "REJECTED")
    await Approval.create({
      permitId: p._id,
      approverId: owner._id,
      role: "AREA_OWNER",
      decision: "REJECTED",
      comments: "Unsafe work window selected.",
    });
  await AuditLog.create({
    permitId: p._id,
    actorId: requester._id,
    action: "DEMO_PERMIT_CREATED",
    fromValue: null,
    toValue: states[i],
    comment: "Seeded demonstration record",
  });
}
console.log("Seed complete. Demo password: Opmaint@2026");
await mongoose.disconnect();
