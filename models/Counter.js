import mongoose from "mongoose";

// One small document per kind of record, holding the last number used.
// It lets us hand out PTH-1001, PTH-1002, ... without ever repeating a number.
const counterSchema = new mongoose.Schema({
  key: { type: String, required: true, unique: true }, // "pothole", "complaint", ...
  seq: { type: Number, default: 0 },
});

export default mongoose.models.Counter || mongoose.model("Counter", counterSchema);
