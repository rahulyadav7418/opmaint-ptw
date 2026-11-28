import mongoose from "mongoose";
const { Schema, model } = mongoose;
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true },
    role: {
      type: String,
      enum: ["REQUESTER", "AREA_OWNER", "SAFETY_OFFICER", "ADMIN"],
      required: true,
    },
    assignedAreaIds: [{ type: Schema.Types.ObjectId, ref: "Area" }],
    active: { type: Boolean, default: true },
  },
  { timestamps: true },
);
const plantSchema = new Schema(
  {
    name: { type: String, required: true },
    code: { type: String, required: true, unique: true },
    location: String,
  },
  { timestamps: true },
);
const areaSchema = new Schema(
  {
    name: { type: String, required: true },
    code: String,
    plantId: { type: Schema.Types.ObjectId, ref: "Plant", required: true },
  },
  { timestamps: true },
);
const equipmentSchema = new Schema(
  {
    name: { type: String, required: true },
    tag: { type: String, required: true, unique: true },
    areaId: { type: Schema.Types.ObjectId, ref: "Area", required: true },
    description: String,
  },
  { timestamps: true },
);
const permitSchema = new Schema(
  {
    permitNumber: { type: String, unique: true },
    type: {
      type: String,
      enum: [
        "HOT_WORK",
        "CONFINED_SPACE",
        "WORKING_AT_HEIGHT",
        "ELECTRICAL_LOTO",
      ],
      required: true,
    },
    requesterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    contractorTeam: { type: String, required: true },
    workDescription: { type: String, required: true },
    plantId: { type: Schema.Types.ObjectId, ref: "Plant", required: true },
    areaId: { type: Schema.Types.ObjectId, ref: "Area", required: true },
    equipmentId: {
      type: Schema.Types.ObjectId,
      ref: "Equipment",
      required: true,
    },
    plannedStart: { type: Date, required: true },
    plannedEnd: { type: Date, required: true },
    hazards: [String],
    requiredPpe: [String],
    safetyPrecautions: [String],
    typeDetails: { type: Schema.Types.Mixed, default: {} },
    status: {
      type: String,
      enum: [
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
      ],
      default: "DRAFT",
    },
    completionNotes: String,
    workAreaClean: { type: Boolean, default: false },
    activatedAt: Date,
    closedAt: Date,
    expiredAt: Date,
    submittedAt: Date,
  },
  { timestamps: true },
);
permitSchema.index({ status: 1, plannedEnd: 1 });
permitSchema.index({ areaId: 1, plannedStart: 1, plannedEnd: 1 });
const approvalSchema = new Schema(
  {
    permitId: { type: Schema.Types.ObjectId, ref: "Permit", required: true },
    approverId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    role: {
      type: String,
      enum: ["AREA_OWNER", "SAFETY_OFFICER"],
      required: true,
    },
    decision: { type: String, enum: ["APPROVED", "REJECTED"], required: true },
    comments: String,
  },
  { timestamps: true },
);
approvalSchema.index({ permitId: 1, role: 1 }, { unique: true });
const auditSchema = new Schema(
  {
    permitId: { type: Schema.Types.ObjectId, ref: "Permit", required: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    action: { type: String, required: true },
    fromValue: Schema.Types.Mixed,
    toValue: Schema.Types.Mixed,
    comment: String,
    metadata: Schema.Types.Mixed,
  },
  { timestamps: true },
);
auditSchema.pre("findOneAndUpdate", function () {
  throw new Error("Audit logs are append-only");
});
auditSchema.pre("updateOne", function () {
  throw new Error("Audit logs are append-only");
});
auditSchema.pre("deleteOne", function () {
  throw new Error("Audit logs are append-only");
});
const workLogSchema = new Schema(
  {
    permitId: { type: Schema.Types.ObjectId, ref: "Permit", required: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    description: { type: String, required: true },
  },
  { timestamps: true },
);
export const User = model("User", userSchema);
export const Plant = model("Plant", plantSchema);
export const Area = model("Area", areaSchema);
export const Equipment = model("Equipment", equipmentSchema);
export const Permit = model("Permit", permitSchema);
export const Approval = model("Approval", approvalSchema);
export const AuditLog = model("AuditLog", auditSchema);
export const WorkLog = model("WorkLog", workLogSchema);
