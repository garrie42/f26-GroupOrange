// Referral API calls used by ReferralForm.
// Function names and return shapes are unchanged from the mock version,
// so the form only needed the "records optional" change (#27, #98).

import { apiFetch } from "./client";

// The form asks for patients and providers separately, but both come from one
// endpoint. Share a single request so the form doesn't make the call twice.
let formOptionsRequest = null;

function loadFormOptions() {
  if (!formOptionsRequest) {
    formOptionsRequest = apiFetch("/api/referrals/form-options").catch((error) => {
      formOptionsRequest = null; // let the next attempt retry
      throw error;
    });
  }
  return formOptionsRequest;
}

export async function getPatients() {
  const { patients } = await loadFormOptions();
  return patients;
}

export async function getProviders() {
  const { providers } = await loadFormOptions();
  return providers;
}

// Records are only created by uploading against an existing referral, so a
// patient has none to pick when a referral is first created. Records get
// attached after the referral exists (see the "records optional" decision).
// Swap this for a real request once records can exist before a referral.
export async function getPatientRecords() {
  return [];
}

// POST /api/referrals (#98). refProviderId is intentionally not sent:
// the backend takes it from the signed-in user.
export async function createReferral({ patientId, recProviderId, recordIds }) {
  const data = await apiFetch("/api/referrals", {
    method: "POST",
    body: { patientId, recProviderId, recordIds },
  });

  // New referrals change what's available next time; drop the cached options.
  formOptionsRequest = null;
  return data;
}

// Status lifecycle (matches backend/src/utils/referralStatus.js):
// PENDING -> IN_REVIEW -> ACCEPTED -> COMPLETE
export const NEXT_STATUS = {
  PENDING: "IN_REVIEW",
  IN_REVIEW: "ACCEPTED",
  ACCEPTED: "COMPLETE",
};

// PATCH /api/referrals/:id/status. The backend checks the transition and that
// the signed-in user is the referring or receiving provider, then broadcasts
// the change over WebSocket (#35) so other dashboards update live (#47).
export async function updateReferralStatus(referralId, status) {
  const data = await apiFetch(`/api/referrals/${referralId}/status`, {
    method: "PATCH",
    body: { status },
  });
  return data.referral;
}
// GET /api/referrals (#48). The backend returns only referrals the
// signed-in user is part of, so a patient only ever sees their own.
export async function getMyReferrals() {
  const data = await apiFetch("/api/referrals");
  return data.referrals;
}
