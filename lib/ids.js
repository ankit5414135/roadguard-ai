import Counter from "../models/Counter.js";

// Human-friendly IDs:  PTH-1001, CMP-1001, TKT-3001, INS-2001, SCN-4001
const PREFIX = { pothole: "PTH", complaint: "CMP", ticket: "TKT", inspection: "INS", scan: "SCN" };
const FIRST_NUMBER = { pothole: 1001, complaint: 1001, ticket: 3001, inspection: 2001, scan: 4001 };

// Hands out the next ID for a kind of record. The database does the counting atomically
// ($inc), so two people creating a ticket at the same moment can never get the same number.
//   const ticketId = await generateId("ticket");   // "TKT-3025"
export async function generateId(kind) {
  if (!PREFIX[kind]) throw new Error(`Unknown id kind: "${kind}"`);

  const counter = await Counter.findOneAndUpdate(
    { key: kind },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
  );

  return `${PREFIX[kind]}-${FIRST_NUMBER[kind] + counter.seq - 1}`;
}
