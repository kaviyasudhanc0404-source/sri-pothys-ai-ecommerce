import dotenv from "dotenv";
import { connectDB, disconnectDB } from "./config/database.js";
import { Product } from "./models/Product.js";
import { CATALOG } from "./data/catalog.js";

dotenv.config();

const seedProducts = async () => {
  try {
    await connectDB();

    // Never wipe a live catalogue by accident: replacing existing products needs an explicit --reset.
    const existing = await Product.countDocuments();
    if (existing > 0 && !process.argv.includes("--reset")) {
      console.log(`The catalogue already has ${existing} products, so nothing was changed.`);
      console.log("To DELETE them all and load the store catalogue instead, run: npm run seed -- --reset");
      await disconnectDB();
      process.exit(0);
    }

    if (existing > 0) await Product.deleteMany({});
    const result = await Product.insertMany(CATALOG);

    console.log(`Seeded ${result.length} products successfully`);
    await disconnectDB();
    process.exit(0);
  } catch (error) {
    console.error("Seeding failed:", error);
    await disconnectDB();
    process.exit(1);
  }
};

seedProducts();
