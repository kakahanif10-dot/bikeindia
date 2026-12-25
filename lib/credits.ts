/**
 * Single source of truth for per-video generation credit cost.
 * Enforced strictly server-side inside Firestore transactions — never trusted from client bodies.
 */
export const VIDEO_CREDIT_COST = 10;
