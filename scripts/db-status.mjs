// npm run db:status  -> prints how many records each collection holds.
import mongoose from "mongoose";
import { getRecordCounts } from "../services/statsService.js";

try {
  const { counts, hasDemoData } = await getRecordCounts();
  console.log(`Connected to ${mongoose.connection.name}\n`);
  for (const [name, count] of Object.entries(counts)) console.log(`${name.padEnd(14)} ${count}`);
  console.log(hasDemoData ? "\nThe potholes in this database are DEMO data (npm run seed)." : "\nNo demo potholes found. Run: npm run seed");
} catch (error) {
  console.error("Could not read the database:", error.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
