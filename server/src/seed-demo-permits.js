import "dotenv/config";
import mongoose from "mongoose";

import {
  User,
  Plant,
  Area,
  Equipment,
  Permit,
  Approval,
  AuditLog,
} from "./models/index.js";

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

const areaCodes = ["UTL", "PLA", "BLR", "SUB", "PNT", "WH"];

const equipmentTags = [
  "AC-001",
  "CV-A-01",
  "BLR-002",
  "EL-LT-01",
  "PMT-04",
  "FCB-01",
];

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

async function seedDemoPermits() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log("Connected to MongoDB Atlas");

    // Fetch demo users
    const requester = await User.findOne({
      email: "requester@opmaint.demo",
    });

    const owner = await User.findOne({
      email: "owner@opmaint.demo",
    });

    const safety = await User.findOne({
      email: "safety@opmaint.demo",
    });

    if (!requester || !owner || !safety) {
      throw new Error("Required demo users are missing.");
    }

    // Fetch existing areas and equipment
    const areas = await Area.find({
      code: { $in: areaCodes },
    });

    const equipment = await Equipment.find({
      tag: { $in: equipmentTags },
    });

    if (areas.length !== 6 || equipment.length !== 6) {
      throw new Error("Required areas or equipment are missing.");
    }

    const areaMap = new Map(
      areas.map((area) => [area.code, area])
    );

    const equipmentMap = new Map(
      equipment.map((item) => [item.tag, item])
    );

    const now = Date.now();

    for (let i = 0; i < 10; i++) {
      const area = areaMap.get(areaCodes[i % 6]);
      const equipmentItem = equipmentMap.get(
        equipmentTags[i % 6]
      );

      if (!area || !equipmentItem) {
        throw new Error(`Missing asset for demo permit ${i + 1}`);
      }

      const start = new Date(
        now +
          (i === 0
            ? 2 * 60 * 60_000
            : i === 8
              ? -3 * 60 * 60_000
              : -30 * 60_000)
      );

      const end = new Date(
        now +
          (i === 0
            ? 4 * 60 * 60_000
            : i === 8
              ? -60 * 60_000
              : 90 * 60_000)
      );

      const status = states[i];

      const completed = [
        "CLOSED",
        "CLOSED_VERIFIED",
      ].includes(status);

      const activated = [
        "ACTIVE",
        "SUSPENDED",
        "CLOSED",
        "CLOSED_VERIFIED",
      ].includes(status);

      const permitNumber = `PTW-DEMO-${String(i + 1).padStart(3, "0")}`;

      // Create permit only if it doesn't already exist
      await Permit.updateOne(
        { permitNumber },
        {
          $setOnInsert: {
            permitNumber,
            type: types[i % 4],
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
            plantId: area.plantId,
            areaId: area._id,
            equipmentId: equipmentItem._id,
            plannedStart: start,
            plannedEnd: end,
            hazards: [
              "Fire / ignition",
              "Moving equipment",
              "Electrical energy",
            ],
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
            typeDetails: details[i % 4],
            status,
            submittedAt: i
              ? new Date(now - 60 * 60_000)
              : undefined,
            activatedAt: activated
              ? new Date(now - 20 * 60_000)
              : undefined,
            closedAt: completed
              ? new Date(now - 5 * 60_000)
              : undefined,
            completionNotes: completed
              ? "Work completed; tools removed and area handed back."
              : undefined,
            workAreaClean: completed,
          },
        },
        { upsert: true }
      );

      const permit = await Permit.findOne({ permitNumber });

      console.log(`Permit ready: ${permitNumber}`);

      // Create approvals only for applicable statuses
      if (
        [
          "APPROVED",
          "ACTIVE",
          "SUSPENDED",
          "CLOSED",
          "CLOSED_VERIFIED",
        ].includes(status)
      ) {
        for (const approver of [
          {
            user: owner,
            role: "AREA_OWNER",
            comments: "Area conditions reviewed.",
          },
          {
            user: safety,
            role: "SAFETY_OFFICER",
            comments: "Safety precautions verified.",
          },
        ]) {
          await Approval.updateOne(
            {
              permitId: permit._id,
              role: approver.role,
            },
            {
              $setOnInsert: {
                permitId: permit._id,
                approverId: approver.user._id,
                role: approver.role,
                decision: "APPROVED",
                comments: approver.comments,
              },
            },
            { upsert: true }
          );
        }
      }

      if (status === "REJECTED") {
        await Approval.updateOne(
          {
            permitId: permit._id,
            role: "AREA_OWNER",
          },
          {
            $setOnInsert: {
              permitId: permit._id,
              approverId: owner._id,
              role: "AREA_OWNER",
              decision: "REJECTED",
              comments: "Unsafe work window selected.",
            },
          },
          { upsert: true }
        );
      }

      // Audit logs are append-only; avoid duplicate creation
      const existingAudit = await AuditLog.findOne({
        permitId: permit._id,
        action: "DEMO_PERMIT_CREATED",
      });

      if (!existingAudit) {
        await AuditLog.create({
          permitId: permit._id,
          actorId: requester._id,
          action: "DEMO_PERMIT_CREATED",
          fromValue: null,
          toValue: status,
          comment: "Seeded demonstration record",
        });
      }
    }

    console.log("\nDemo permit setup completed successfully.");

    console.log({
      permits: await Permit.countDocuments({
        permitNumber: /^PTW-DEMO-/,
      }),
      approvals: await Approval.countDocuments(),
      auditLogs: await AuditLog.countDocuments(),
    });

  } catch (error) {
    console.error("Setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await mongoose.disconnect();
  }
}

seedDemoPermits();