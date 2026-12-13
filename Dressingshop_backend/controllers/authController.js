import { User } from "../models/User.js";
import { generateToken, publicUser, validateEmail, validatePassword } from "../utils/helpers.js";

const clean = (value, max = 80) => String(value ?? "").trim().slice(0, max);
const GENDERS = ["Male", "Female", "Other"];

export const register = async (req, res) => {
  try {
    const firstName = clean(req.body?.firstName);
    const lastName = clean(req.body?.lastName);
    const email = clean(req.body?.email, 254).toLowerCase();
    const phone = clean(req.body?.phone, 20);
    const { password } = req.body || {};

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ error: "First name, last name, email and password are required" });
    }
    if (!validateEmail(email)) return res.status(400).json({ error: "Invalid email format" });
    if (!validatePassword(password)) return res.status(400).json({ error: "Password must be 6 to 128 characters" });
    if (phone && phone.replace(/\D/g, "").length < 10) return res.status(400).json({ error: "Please enter a valid phone number" });

    if (await User.exists({ email })) {
      return res.status(409).json({ error: "An account with this email already exists. Please sign in." });
    }

    const user = await User.create({ firstName, lastName, email, password, phone: phone || undefined });
    return res.status(201).json({ message: "User registered successfully", token: generateToken(user), user: publicUser(user) });
  } catch (error) {
    if (error?.code === 11000) {
      return res.status(409).json({ error: "An account with this email already exists. Please sign in." });
    }
    console.error(error);
    return res.status(500).json({ error: "Registration failed" });
  }
};

export const login = async (req, res) => {
  try {
    const email = clean(req.body?.email, 254).toLowerCase();
    const { password } = req.body || {};

    if (!email || typeof password !== "string" || !password) {
      return res.status(400).json({ error: "Email and password are required" });
    }

    const user = await User.findOne({ email });
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ error: "Incorrect email or password" });
    }
    if (user.isActive === false) {
      return res.status(403).json({ error: "Your account has been disabled. Please contact the store." });
    }

    await User.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date() } });
    return res.json({ message: "Login successful", token: generateToken(user), user: publicUser(user) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Login failed" });
  }
};

export const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password -cart");
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({ user: publicUser(user) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to fetch profile" });
  }
};

export const updateProfile = async (req, res) => {
  try {
    const body = req.body || {};
    const $set = {};
    const $unset = {};

    if (body.firstName !== undefined) {
      if (!clean(body.firstName)) return res.status(400).json({ error: "First name is required" });
      $set.firstName = clean(body.firstName);
    }
    if (body.lastName !== undefined) {
      if (!clean(body.lastName)) return res.status(400).json({ error: "Last name is required" });
      $set.lastName = clean(body.lastName);
    }
    if (body.phone !== undefined) $set.phone = clean(body.phone, 20);
    if (body.dateOfBirth) {
      const date = new Date(body.dateOfBirth);
      if (Number.isNaN(date.getTime()) || date > new Date()) return res.status(400).json({ error: "Invalid date of birth" });
      $set.dateOfBirth = date;
    } else if (body.dateOfBirth === "") $unset.dateOfBirth = "";
    if (GENDERS.includes(body.gender)) $set.gender = body.gender;
    else if (body.gender === "") $unset.gender = "";

    const update = {};
    if (Object.keys($set).length) update.$set = $set;
    if (Object.keys($unset).length) update.$unset = $unset;

    const user = await User.findByIdAndUpdate(req.user.id, update, { new: true, runValidators: true }).select("-password -cart");
    if (!user) return res.status(404).json({ error: "User not found" });
    return res.json({ message: "Profile updated successfully", user: publicUser(user) });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ error: "Failed to update profile" });
  }
};
