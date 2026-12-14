import mongoose from "mongoose";

/** One row per catalogue drop already added to this store (see data/catalog.js). */
const catalogDropSchema = new mongoose.Schema(
  {
    _id: { type: String, required: true },
    added: { type: Number, default: 0 },
    appliedAt: { type: Date, default: Date.now },
  },
  { versionKey: false }
);

export const CatalogDrop = mongoose.model("CatalogDrop", catalogDropSchema);
