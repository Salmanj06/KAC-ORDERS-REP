import { Router, Request } from "express";
import { getDb } from "../db/database.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.use(authMiddleware);

router.get("/products", (_req, res) => {
  const db = getDb();
  const products = db.prepare("SELECT * FROM products ORDER BY name ASC").all();
  res.json(products.map(mapProduct));
});

router.post("/products", (req, res) => {
  const { name, description, costPrice, sellingPrice, unit } = req.body as {
    name: string;
    description?: string;
    costPrice: number;
    sellingPrice: number;
    unit: string;
  };

  if (!name || costPrice == null || sellingPrice == null || !unit) {
    res.status(400).json({ error: "name, costPrice, sellingPrice, and unit are required" });
    return;
  }

  const db = getDb();
  const result = db
    .prepare(
      "INSERT INTO products (name, description, cost_price, selling_price, unit) VALUES (?, ?, ?, ?, ?)"
    )
    .run(name, description ?? "", costPrice, sellingPrice, unit);

  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(result.lastInsertRowid);
  res.status(201).json(mapProduct(product));
});

router.put("/products/:id", (req, res) => {
  const id = parseInt(req.params["id"]!);
  const { name, description, costPrice, sellingPrice, unit } = req.body as {
    name: string;
    description?: string;
    costPrice: number;
    sellingPrice: number;
    unit: string;
  };

  const db = getDb();
  db.prepare(
    "UPDATE products SET name = ?, description = ?, cost_price = ?, selling_price = ?, unit = ? WHERE id = ?"
  ).run(name, description ?? "", costPrice, sellingPrice, unit, id);

  const product = db.prepare("SELECT * FROM products WHERE id = ?").get(id);
  if (!product) {
    res.status(404).json({ error: "Product not found" });
    return;
  }
  res.json(mapProduct(product));
});

router.delete("/products/:id", (req, res) => {
  const id = parseInt(req.params["id"]!);
  const db = getDb();

  // Check if product is used in any order
  const usage = db.prepare("SELECT COUNT(*) as count FROM order_items WHERE product_id = ?").get(id) as
    | { count: number }
    | undefined;
  if (usage && usage.count > 0) {
    res.status(400).json({ error: "Cannot delete product that is used in orders" });
    return;
  }

  db.prepare("DELETE FROM products WHERE id = ?").run(id);
  res.json({ message: "Product deleted" });
});

function mapProduct(p: unknown) {
  const product = p as {
    id: number;
    name: string;
    description: string;
    cost_price: number;
    selling_price: number;
    unit: string;
    created_at: string;
  };
  return {
    id: product.id,
    name: product.name,
    description: product.description,
    costPrice: product.cost_price,
    sellingPrice: product.selling_price,
    unit: product.unit,
    createdAt: product.created_at,
  };
}

export default router;
