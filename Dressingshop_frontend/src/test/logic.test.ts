import { describe, expect, it } from "vitest";
import { colorSwatch, discountPercent, formatPrice, shippingFor, FREE_SHIPPING_THRESHOLD, SHIPPING_FEE } from "@/lib/utils";
import { validateAddress, EMPTY_ADDRESS } from "@/lib/address";
import { audienceOf, isInStock, isTrending, normalizeProduct, PLACEHOLDER_IMAGE } from "@/services/catalog";

describe("pricing helpers", () => {
  it("formats rupees without decimals", () => {
    expect(formatPrice(12499)).toMatch(/12,499/);
    expect(formatPrice(Number.NaN)).toMatch(/0/);
  });

  it("computes discount percentage only when there is a markdown", () => {
    expect(discountPercent(750, 1000)).toBe(25);
    expect(discountPercent(1000, 1000)).toBe(0);
    expect(discountPercent(1200, 1000)).toBe(0);
  });

  it("charges shipping below the free threshold, matching the server", () => {
    expect(shippingFor(0)).toBe(0);
    expect(shippingFor(FREE_SHIPPING_THRESHOLD - 1)).toBe(SHIPPING_FEE);
    expect(shippingFor(FREE_SHIPPING_THRESHOLD)).toBe(0);
  });

  it("maps colour names to swatches, using the last known word", () => {
    expect(colorSwatch("Maroon")).toBe("#6d1028");
    expect(colorSwatch("Royal Blue")).toBe("#2557b5");
    expect(colorSwatch("Unobtainium")).toContain("var(--muted-foreground)");
  });
});

describe("address validation", () => {
  const valid = { name: "Priya", phone: "9876543210", address: "12 North St", city: "Kumbakonam", state: "Tamil Nadu", pincode: "612302" };

  it("accepts a complete address", () => {
    expect(validateAddress(valid)).toEqual({});
  });

  it("flags every empty field", () => {
    expect(Object.keys(validateAddress(EMPTY_ADDRESS)).sort()).toEqual(["address", "city", "name", "phone", "pincode", "state"]);
  });

  it("rejects bad pincodes and short phone numbers", () => {
    const errors = validateAddress({ ...valid, pincode: "61230", phone: "12345" });
    expect(errors.pincode).toBeDefined();
    expect(errors.phone).toBeDefined();
  });
});

describe("catalog normalisation", () => {
  it("classifies audiences like the server does", () => {
    expect(audienceOf("Sarees", "Kanchipuram Silk Saree")).toBe("women");
    expect(audienceOf("Men's Wear", "Cotton Kurta Set")).toBe("men");
    expect(audienceOf("Kids", "Girl's Lehenga")).toBe("kids");
    expect(audienceOf("Accessories", "Clutch")).toBe("any");
    expect(audienceOf("Kurtis", "Embroidered Cotton Kurti - Coral Red")).toBe("women");
    expect(audienceOf("Men", "Linen Kurta - Sky Blue")).toBe("men");
  });

  it("normalises API products with safe defaults", () => {
    const product = normalizeProduct({
      _id: "65a1b2c3d4e5f6a7b8c9d0e1",
      name: "Silk Saree",
      price: 4999,
      originalPrice: 3000,
      image: "blob:http://localhost/abc",
      category: "Sarees",
      occasion: "Wedding",
      color: "Maroon",
      reviewEntries: [{ _id: "r1", user: "u1", name: "Asha", rating: 5, comment: "Lovely" }],
    });
    expect(product.id).toBe("65a1b2c3d4e5f6a7b8c9d0e1");
    expect(product.originalPrice).toBe(4999);
    expect(product.image).toBe(PLACEHOLDER_IMAGE);
    expect(product.size).toEqual(["Free Size"]);
    expect(product.audience).toBe("women");
    expect(product.reviewEntries[0]).toMatchObject({ id: "r1", userId: "u1", rating: 5 });
  });

  it("treats products without a stock count as available", () => {
    expect(isInStock({ stock: undefined })).toBe(true);
    expect(isInStock({ stock: 0 })).toBe(false);
    expect(isInStock({ stock: 3 })).toBe(true);
  });
});

describe("trending products", () => {
  it("are the ones tagged Trending", () => {
    expect(isTrending({ badge: "Trending" })).toBe(true);
    expect(isTrending({ badge: "Bestseller" })).toBe(false);
    expect(isTrending({})).toBe(false);
  });
});
