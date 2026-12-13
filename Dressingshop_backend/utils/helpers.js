import jwt from "jsonwebtoken";

export const generateToken = (user) =>
  jwt.sign(
    {
      id: String(user._id),
      email: user.email,
      role: user.role,
      firstName: user.firstName,
      lastName: user.lastName,
    },
    process.env.JWT_SECRET,
    { expiresIn: "7d" }
  );

export const validateEmail = (email) => typeof email === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 254;

export const validatePassword = (password) => typeof password === "string" && password.length >= 6 && password.length <= 128;

/** The user shape the storefront works with (never includes the password hash). */
export const publicUser = (user) => ({
  id: String(user._id),
  firstName: user.firstName,
  lastName: user.lastName,
  email: user.email,
  phone: user.phone,
  role: user.role,
  gender: user.gender,
  dateOfBirth: user.dateOfBirth,
  preferences: user.preferences,
  createdAt: user.createdAt,
});
