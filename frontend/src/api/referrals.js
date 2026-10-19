// TEMPORARY MOCK DATA, shaped like the Prisma schema and the real
// POST /api/referrals response (#98). When the list endpoints exist,
// replace each function body with a real request. The form won't change.

const MOCK_PATIENTS = [
  { patientId: "p-1", firstName: "Robert", dob: "1957-01-14" },
  { patientId: "p-2", firstName: "Maria", dob: "1984-06-02" },
];

const MOCK_PROVIDERS = [
  { userId: "u-1", name: "Dr. James Park", organization: { name: "Regional Hospital", type: "Hospital" } },
  { userId: "u-2", name: "Dr. Lena Ortiz", organization: { name: "Bayside Cardiology", type: "Specialty clinic" } },
];

const MOCK_RECORDS = [
  { recordId: "r-1", patientId: "p-1", fileType: "application/pdf", uploadDate: "2026-09-03T14:00:00Z" },
  { recordId: "r-2", patientId: "p-1", fileType: "application/pdf", uploadDate: "2026-09-01T10:30:00Z" },
  { recordId: "r-3", patientId: "p-1", fileType: "image/png", uploadDate: "2026-08-20T09:15:00Z" },
  { recordId: "r-4", patientId: "p-2", fileType: "application/pdf", uploadDate: "2026-09-10T16:45:00Z" },
];

// Set to true to test the submit error screen without a backend.
// Set it back to false before committing.
const MOCK_SUBMIT_FAILS = false;

// Fake network delay so loading states show up while testing
function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getPatients() {
  await delay(300);
  return MOCK_PATIENTS;
}

export async function getProviders() {
  await delay(300);
  return MOCK_PROVIDERS;
}

export async function getPatientRecords(patientId) {
  await delay(300);
  return MOCK_RECORDS.filter((r) => r.patientId === patientId);
}

// Matches POST /api/referrals (#98). refProviderId is intentionally not
// sent: the backend takes it from the session.
export async function createReferral({ patientId, recProviderId, recordIds }) {
  await delay(600);

  if (MOCK_SUBMIT_FAILS) {
    throw new Error("The server isn't responding right now. Please try again in a moment.");
  }

  return {
    message: "Referral created successfully",
    referral: {
      referralId: "mock-ref-1",
      patientId,
      recProviderId,
      status: "PENDING",
      createdAt: new Date().toISOString(),
      records: recordIds.map((recordId) => ({ referralId: "mock-ref-1", recordId })),
    },
  };
}
