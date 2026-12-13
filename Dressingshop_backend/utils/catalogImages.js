import { Order } from "../models/Order.js";
import { Product } from "../models/Product.js";
import { User } from "../models/User.js";

/** Photos for the original catalogue, served by the storefront from /images/catalog. */
const SEED_IMAGES = {
  "Kanchipuram Silk Saree - Royal Blue": "kanchipuram-royal-blue",
  "Banarasi Silk Saree - Maroon Gold": "banarasi-maroon-gold",
  "Designer Lehenga - Bridal Pink": "lehenga-bridal-pink",
  "Silk Kurta Set - Festival Gold": "silk-kurta-gold",
  "Cotton Saree - Summer Collection": "cotton-summer-green",
  "Anarkali Suit - Royal Purple": "anarkali-royal-purple",
  "Pattu Saree - Temple Border": "pattu-temple-red",
  "Men's Sherwani - Wedding Gold": "sherwani-wedding-gold",
  "Chiffon Saree - Party Wear": "chiffon-party-pink",
  "Kids Lehenga - Little Princess": "kids-lehenga-pink",
  "Mysore Silk Saree - Ivory": "mysore-silk-ivory",
  "Designer Kurta - Festive Red": "designer-kurta-red",
};

// The stock photos the catalogue was first seeded with: several are gone (404) and the rest show other garments.
const LEGACY_IMAGE = /^(https:\/\/images\.unsplash\.com\/photo-|\/images\/products\/)/;

/**
 * Swaps the original seed photos for the matching catalogue photos, in products, saved bags and
 * past orders. Idempotent, and it never touches an image an admin has set by hand.
 */
export const refreshSeedImages = async () => {
  try {
    let changed = 0;
    for (const [name, file] of Object.entries(SEED_IMAGES)) {
      const image = `/images/catalog/${file}.webp`;
      const legacy = { name, image: LEGACY_IMAGE };
      const product = await Product.updateOne(legacy, { $set: { image } });
      const carts = await User.updateMany(
        { cart: { $elemMatch: legacy } },
        { $set: { "cart.$[item].image": image } },
        { arrayFilters: [{ "item.name": name, "item.image": LEGACY_IMAGE }] }
      );
      const orders = await Order.updateMany(
        { items: { $elemMatch: legacy } },
        { $set: { "items.$[item].image": image } },
        { arrayFilters: [{ "item.name": name, "item.image": LEGACY_IMAGE }] }
      );
      changed += product.modifiedCount + carts.modifiedCount + orders.modifiedCount;
    }
    if (changed) console.log(`Catalogue photos refreshed (${changed} records).`);
  } catch (error) {
    console.error("Catalogue photo refresh skipped:", error.message);
  }
};
