import mongoose from "mongoose";

// A chat between one user and the RoadGuard assistant (Stage 14). One conversation per person; clearing the chat deletes it.
const chatConversationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, default: "New conversation", maxlength: 120 },
    messages: [
      {
        role: { type: String, enum: ["user", "assistant"], required: true },
        content: { type: String, required: true, maxlength: 4000 },
        links: [{ label: { type: String, maxlength: 80 }, href: { type: String, maxlength: 200 }, _id: false }], // pages the answer points to
        createdAt: { type: Date, default: Date.now },
        _id: false,
      },
    ],
    // What the user was looking at, so the assistant can answer "why is THIS pothole critical?"
    context: {
      page: { type: String, default: "" },
      entityType: { type: String, default: "" }, // "pothole" | "complaint" | "ticket"
      entityId: { type: String, default: "" }, // "PTH-1024"
    },
    isDemo: { type: Boolean, default: false },
  },
  { timestamps: true }
);

chatConversationSchema.index({ user: 1, updatedAt: -1 });

export default mongoose.models.ChatConversation || mongoose.model("ChatConversation", chatConversationSchema);
