import mongoose from "mongoose";

// Used when STORAGE_DRIVER=database (the default in production): the photo bytes live in MongoDB,
// so they survive on serverless hosting where the disk is temporary.
// Photos are limited to 4 MB, far below MongoDB's 16 MB document limit.
const uploadSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, unique: true }, // uuid.jpg
    contentType: { type: String, required: true },
    data: { type: Buffer, required: true },
  },
  { timestamps: true },
);

export default mongoose.models.Upload || mongoose.model("Upload", uploadSchema);
