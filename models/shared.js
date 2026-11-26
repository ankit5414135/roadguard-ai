import mongoose from "mongoose";

// Small building blocks reused by several models.

// One line of history: "this happened, at this time, done by this person".
// Complaints and tickets keep a list of these, so EVERY status change is recorded.
export const timelineEntrySchema = new mongoose.Schema(
  {
    status: { type: String, required: true },
    note: { type: String, default: "", maxlength: 500 },
    by: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

// GPS position. Stored as plain numbers so they are easy to read and to put on a map.
export const locationFields = {
  latitude: { type: Number, min: -90, max: 90 },
  longitude: { type: Number, min: -180, max: 180 },
};
