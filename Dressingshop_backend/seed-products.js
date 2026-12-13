import dotenv from "dotenv";
import { connectDB, disconnectDB } from "./config/database.js";
import { Product } from "./models/Product.js";

dotenv.config();

const products = [
  {
    name: "Kanchipuram Silk Saree - Royal Blue",
    price: 12999,
    originalPrice: 18999,
    image: "https://images.unsplash.com/photo-1610030469983-98e550d6193c?w=600&h=800&fit=crop",
    category: "Sarees",
    occasion: "Wedding",
    color: "Blue",
    size: ["Free Size"],
    rating: 4.8,
    reviews: 324,
    description: "Exquisite Kanchipuram silk saree with intricate zari work and traditional motifs.",
    badge: "Bestseller",
    isNew: false,
    sku: "SKU-KANCHIPURAM-001",
    stock: 50,
  },
  {
    name: "Banarasi Silk Saree - Maroon Gold",
    price: 15999,
    originalPrice: 22999,
    image: "/images/products/sarees/banarasi-maroon-gold.jpg?v=1",
    category: "Sarees",
    occasion: "Wedding",
    color: "Maroon",
    size: ["Free Size"],
    rating: 4.9,
    reviews: 512,
    description: "Luxurious Banarasi silk saree with rich gold zari border and pallu.",
    badge: "Premium",
    isNew: true,
    sku: "SKU-BANARASI-001",
    stock: 30,
  },
  {
    name: "Designer Lehenga - Bridal Pink",
    price: 24999,
    originalPrice: 35999,
    image: "https://images.unsplash.com/photo-1596783074918-c84cb06531ca?w=600&h=800&fit=crop",
    category: "Lehengas",
    occasion: "Wedding",
    color: "Pink",
    size: ["S", "M", "L", "XL"],
    rating: 4.7,
    reviews: 189,
    description: "Stunning bridal lehenga with heavy embroidery and mirror work.",
    badge: "Bridal Collection",
    isNew: false,
    sku: "SKU-LEHENGA-001",
    stock: 20,
  },
  {
    name: "Silk Kurta Set - Festival Gold",
    price: 4999,
    originalPrice: 7999,
    image: "https://images.unsplash.com/photo-1594938298603-c8148c4dae35?w=600&h=800&fit=crop",
    category: "Men",
    occasion: "Festival",
    color: "Gold",
    size: ["S", "M", "L", "XL", "XXL"],
    rating: 4.5,
    reviews: 267,
    description: "Premium silk kurta set perfect for festive occasions.",
    badge: null,
    isNew: false,
    sku: "SKU-KURTA-001",
    stock: 100,
  },
  {
    name: "Cotton Saree - Summer Collection",
    price: 2999,
    originalPrice: 4999,
    image: "/images/products/sarees/cotton-saree-summer.jpg?v=1",
    category: "Sarees",
    occasion: "Casual",
    color: "Green",
    size: ["Free Size"],
    rating: 4.3,
    reviews: 445,
    description: "Lightweight cotton saree perfect for daily wear.",
    badge: null,
    isNew: false,
    sku: "SKU-COTTON-001",
    stock: 150,
  },
  {
    name: "Anarkali Suit - Royal Purple",
    price: 8999,
    originalPrice: 12999,
    image: "/images/products/suits/anarkali-royal-purple.jpg?v=1",
    category: "Suits",
    occasion: "Party",
    color: "Purple",
    size: ["S", "M", "L", "XL"],
    rating: 4.6,
    reviews: 178,
    description: "Elegant Anarkali suit with flowing silhouette and delicate embroidery.",
    badge: null,
    isNew: true,
    sku: "SKU-ANARKALI-001",
    stock: 60,
  },
  {
    name: "Pattu Saree - Temple Border",
    price: 9999,
    originalPrice: 14999,
    image: "/images/products/sarees/pattu-saree-temple.jpg?v=1",
    category: "Sarees",
    occasion: "Festival",
    color: "Red",
    size: ["Free Size"],
    rating: 4.7,
    reviews: 298,
    description: "Traditional pattu saree with temple border design.",
    badge: "Festival Special",
    isNew: false,
    sku: "SKU-PATTU-001",
    stock: 40,
  },
  {
    name: "Men's Sherwani - Wedding Gold",
    price: 19999,
    originalPrice: 29999,
    image: "https://images.unsplash.com/photo-1593030761757-71fae45fa0e7?w=600&h=800&fit=crop",
    category: "Men",
    occasion: "Wedding",
    color: "Gold",
    size: ["S", "M", "L", "XL", "XXL"],
    rating: 4.8,
    reviews: 156,
    description: "Royal sherwani with heavy embroidery for the perfect wedding look.",
    badge: "Groom's Collection",
    isNew: false,
    sku: "SKU-SHERWANI-001",
    stock: 25,
  },
  {
    name: "Chiffon Saree - Party Wear",
    price: 5999,
    originalPrice: 8999,
    image: "https://images.unsplash.com/photo-1595777457583-95e059d581b8?w=600&h=800&fit=crop",
    category: "Sarees",
    occasion: "Party",
    color: "Pink",
    size: ["Free Size"],
    rating: 4.4,
    reviews: 334,
    description: "Glamorous chiffon saree with sequin work.",
    badge: null,
    isNew: false,
    sku: "SKU-CHIFFON-001",
    stock: 80,
  },
  {
    name: "Kids Lehenga - Little Princess",
    price: 3999,
    originalPrice: 5999,
    image: "https://images.unsplash.com/photo-1518611012118-696072aa579a?w=600&h=800&fit=crop",
    category: "Kids",
    occasion: "Festival",
    color: "Pink",
    size: ["2-4Y", "4-6Y", "6-8Y"],
    rating: 4.6,
    reviews: 201,
    description: "Adorable lehenga set for little princesses.",
    badge: null,
    isNew: true,
    sku: "SKU-KIDS-001",
    stock: 70,
  },
  {
    name: "Mysore Silk Saree - Ivory",
    price: 7999,
    originalPrice: 11999,
    image: "/images/products/sarees/mysore-silk-ivory.jpg?v=1",
    category: "Sarees",
    occasion: "Casual",
    color: "Cream",
    size: ["Free Size"],
    rating: 4.5,
    reviews: 189,
    description: "Elegant Mysore silk with subtle gold zari work.",
    badge: null,
    isNew: false,
    sku: "SKU-MYSORE-001",
    stock: 45,
  },
  {
    name: "Designer Kurta - Festive Red",
    price: 3999,
    originalPrice: 6999,
    image: "/images/products/mens/designer-kurta-festive-red.jpg?v=1",
    category: "Men",
    occasion: "Festival",
    color: "Red",
    size: ["S", "M", "L", "XL"],
    rating: 4.4,
    reviews: 223,
    description: "Festive red kurta with traditional block print.",
    badge: null,
    isNew: false,
    sku: "SKU-FESTIVE-001",
    stock: 90,
  },
];

const seedProducts = async () => {
  try {
    await connectDB();

    // Never wipe a live catalogue by accident: replacing existing products needs an explicit --reset.
    const existing = await Product.countDocuments();
    if (existing > 0 && !process.argv.includes("--reset")) {
      console.log(`The catalogue already has ${existing} products, so nothing was changed.`);
      console.log("To DELETE them all and load the demo products instead, run: npm run seed -- --reset");
      await disconnectDB();
      process.exit(0);
    }

    if (existing > 0) await Product.deleteMany({});
    const result = await Product.insertMany(products);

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
