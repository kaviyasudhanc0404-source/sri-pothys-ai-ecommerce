import express from "express";
import mongoose from "mongoose";
import { validateEmail } from "../utils/helpers.js";

const router = express.Router();

const Subscriber =
  mongoose.models.Subscriber ||
  mongoose.model(
    "Subscriber",
    new mongoose.Schema(
      { email: { type: String, required: true, unique: true, lowercase: true, trim: true } },
      { timestamps: true }
    )
  );

router.post("/", async (req, res, next) => {
  try {
    const email = String(req.body?.email || "").trim().toLowerCase();
    if (!validateEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }
    await Subscriber.updateOne({ email }, { $setOnInsert: { email } }, { upsert: true });
    return res.status(201).json({ message: "You're on the list." });
  } catch (error) {
    return next(error);
  }
});

export default router;
