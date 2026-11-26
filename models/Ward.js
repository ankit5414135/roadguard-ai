import mongoose from "mongoose";

// A ward is an administrative area of the city. Roads belong to wards.
const wardSchema = new mongoose.Schema(
  {
    number: { type: Number, required: true, unique: true, min: 1 }, // 8 -> displayed as "Ward 08"
    name: { type: String, required: true, trim: true, maxlength: 80 }, // "Model Town"
    population: { type: Number, min: 0, default: 0 },
    isDemo: { type: Boolean, default: false }, // true = created by the seed script
  },
  { timestamps: true }
);

export default mongoose.models.Ward || mongoose.model("Ward", wardSchema);
