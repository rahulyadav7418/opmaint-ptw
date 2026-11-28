export const TRANSITIONS = {
  DRAFT: ["PENDING_APPROVAL", "CANCELLED", "EXPIRED"],
  PENDING_APPROVAL: ["APPROVED", "REJECTED", "CANCELLED", "EXPIRED"],
  APPROVED: ["ACTIVE", "CANCELLED", "EXPIRED"],
  ACTIVE: ["SUSPENDED", "CLOSED", "CANCELLED", "EXPIRED"],
  SUSPENDED: ["ACTIVE", "CANCELLED", "EXPIRED"],
  CLOSED: ["CLOSED_VERIFIED", "CANCELLED"],
  CLOSED_VERIFIED: [],
  REJECTED: [],
  EXPIRED: [],
  CANCELLED: [],
};
export const isValidTransition = (from, to) =>
  from === to || Boolean(TRANSITIONS[from]?.includes(to));
export const isSelfApproval = (requesterId, approverId) =>
  String(requesterId) === String(approverId);
export const areaOwnerCanApprove = (assignedAreaIds, permitAreaId) =>
  assignedAreaIds.map(String).includes(String(permitAreaId));
export const canActivateWithinWindow = (
  plannedStart,
  plannedEnd,
  now = new Date(),
) => now >= new Date(plannedStart) && now <= new Date(plannedEnd);
