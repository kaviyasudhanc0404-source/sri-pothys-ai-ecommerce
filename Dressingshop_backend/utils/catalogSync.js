import { CATALOG, CATALOG_DROPS } from "../data/catalog.js";
import { CatalogDrop } from "../models/CatalogDrop.js";
import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { User } from "../models/User.js";

// Photos the store manages itself: the original stock links and anything hosted with the storefront.
// A link an admin pastes (any other https:// URL) is never replaced.
const MANAGED_IMAGE = /^(https:\/\/images\.unsplash\.com\/photo-|\/images\/)/;

/** Adds each catalogue drop once. Names that already exist are skipped, so nothing is duplicated. */
const addNewDrops = async () => {
  const applied = new Set((await CatalogDrop.find().select("_id").lean()).map((drop) => drop._id));
  for (const drop of CATALOG_DROPS) {
    if (applied.has(drop.id)) continue;
    const names = drop.products.map((product) => product.name);
    const existing = new Set((await Product.find({ name: { $in: names } }).select("name").lean()).map((product) => product.name));
    const missing = drop.products.filter((product) => !existing.has(product.name));
    let added = 0;
    if (missing.length) {
      try {
        added = (await Product.insertMany(missing, { ordered: false })).length;
      } catch (error) {
        // A clashing SKU skips that one product; the rest of the drop still goes in.
        if (error?.code !== 11000 && !error?.writeErrors) throw error;
        added = error.insertedDocs?.length ?? missing.length - (error.writeErrors?.length || 0);
      }
    }
    await CatalogDrop.create({ _id: drop.id, added });
    console.log(`Catalogue drop "${drop.id}": ${added} new product(s).`);
  }
};

/** Points catalogue products, saved bags and past orders at the current catalogue photos. */
const refreshPhotos = async () => {
  let changed = 0;
  for (const { name, image } of CATALOG) {
    const stale = { $regex: MANAGED_IMAGE, $ne: image };
    const product = await Product.updateOne({ name, image: stale }, { $set: { image } });
    const filter = [{ "item.name": name, "item.image": stale }];
    const carts = await User.updateMany({ cart: { $elemMatch: { name, image: stale } } }, { $set: { "cart.$[item].image": image } }, { arrayFilters: filter });
    const orders = await Order.updateMany({ items: { $elemMatch: { name, image: stale } } }, { $set: { "items.$[item].image": image } }, { arrayFilters: filter });
    changed += product.modifiedCount + carts.modifiedCount + orders.modifiedCount;
  }
  if (changed) console.log(`Catalogue photos refreshed (${changed} records).`);
};

/** Runs after the database connects. Safe to repeat on every start; failures are logged, never fatal. */
export const syncCatalog = async () => {
  try {
    await addNewDrops();
    await refreshPhotos();
  } catch (error) {
    console.error("Catalogue sync skipped:", error.message);
  }
};
