import mongoose from "mongoose";

const MAX_RETRY_DELAY_MS = 30000;

const looksLikePlaceholderUri = (uri) => /[<>\s]/.test(uri || "");

export const isDbReady = () => mongoose.connection.readyState === 1;

const connectOnce = async (uri) => {
  const dbName = process.env.MONGODB_DB_NAME;

  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: Number(process.env.MONGOOSE_SERVER_SELECTION_TIMEOUT_MS || 15000),
    connectTimeoutMS: Number(process.env.MONGOOSE_CONNECT_TIMEOUT_MS || 15000),
    socketTimeoutMS: 45000,
    ...(dbName ? { dbName } : {}),
  });

  console.log(`MongoDB connected to ${mongoose.connection.host}/${mongoose.connection.name}`);
};

/**
 * Connects to MongoDB. With retry=true (the web server) it keeps retrying with backoff
 * instead of exiting, so the HTTP server stays up and answers with a clear 503
 * while the database is unreachable. Scripts use retry=false and fail fast.
 */
export const connectDB = async ({ retry = false } = {}) => {
  mongoose.set("bufferCommands", false);
  mongoose.set("strictQuery", true);

  const uri = process.env.MONGODB_URI;

  if (!uri) throw new Error("MONGODB_URI is not configured.");
  if (looksLikePlaceholderUri(uri)) {
    throw new Error(
      "MONGODB_URI looks invalid (contains spaces or <> placeholders). URL-encode special characters in the password (e.g. @ -> %40)."
    );
  }

  let attempt = 0;
  for (;;) {
    try {
      await connectOnce(uri);
      return;
    } catch (error) {
      attempt += 1;
      console.error(`MongoDB connection attempt ${attempt} failed: ${error.message}`);
      if (error?.code === "EREFUSED" && String(error?.message).includes("queryTxt")) {
        console.error("SRV DNS lookup was refused. Use the standard (non-SRV) mongodb:// connection string or another DNS.");
      }
      if (!retry) throw error;
      if (attempt === 1) {
        console.error("If this runs on Render, allow its outbound IPs (or 0.0.0.0/0) in MongoDB Atlas > Network Access.");
      }
      const delay = Math.min(MAX_RETRY_DELAY_MS, 2000 * 2 ** Math.min(attempt, 4));
      await new Promise((resolve) => setTimeout(resolve, delay));
    }
  }
};

export const disconnectDB = async () => {
  try {
    await mongoose.disconnect();
    console.log("MongoDB disconnected");
  } catch (error) {
    console.error("MongoDB disconnection error:", error);
  }
};
