import { Router } from "express";
import { getDb } from "../db/database.js";
import { authMiddleware } from "../middlewares/auth.js";

const router = Router();

router.use(authMiddleware);

function generateOrderNumber(): string {
  const now = new Date();
  const yy = String(now.getFullYear()).slice(2);
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 9000) + 1000;
  return `ORD-${yy}${mm}${dd}-${rand}`;
}

function mapOrder(o: Record<string, unknown>) {
  return {
    id: o["id"],
    orderNumber: o["order_number"],
    customerName: o["customer_name"],
    customerPhone: o["customer_phone"],
    orderDate: o["order_date"],
    status: o["status"],
    notes: o["notes"],
    totalAmount: o["total_amount"],
    totalCost: o["total_cost"],
    profit: o["profit"],
    createdAt: o["created_at"],
  };
}

function mapItem(i: Record<string, unknown>) {
  return {
    id: i["id"],
    productId: i["product_id"],
    productName: i["product_name"],
    quantity: i["quantity"],
    unitPrice: i["unit_price"],
    costPrice: i["cost_price"],
    totalPrice: i["total_price"],
  };
}

router.get("/orders", (req, res) => {
  const db = getDb();
  const { status, startDate, endDate } = req.query as {
    status?: string;
    startDate?: string;
    endDate?: string;
  };

  let sql = "SELECT * FROM orders WHERE 1=1";
  const params: unknown[] = [];

  if (status) {
    sql += " AND status = ?";
    params.push(status);
  }
  if (startDate) {
    sql += " AND order_date >= ?";
    params.push(startDate);
  }
  if (endDate) {
    sql += " AND order_date <= ?";
    params.push(endDate);
  }

  sql += " ORDER BY created_at DESC";

  const orders = db.prepare(sql).all(...params);
  res.json(orders.map((o) => mapOrder(o as Record<string, unknown>)));
});

router.post("/orders", (req, res) => {
  const { customerName, customerPhone, orderDate, status, notes, items } = req.body as {
    customerName: string;
    customerPhone?: string;
    orderDate: string;
    status: string;
    notes?: string;
    items: Array<{ productId: number; quantity: number; unitPrice: number }>;
  };

  if (!customerName || !orderDate || !items || items.length === 0) {
    res.status(400).json({ error: "customerName, orderDate, and at least one item are required" });
    return;
  }

  const db = getDb();

  let totalAmount = 0;
  let totalCost = 0;

  const enrichedItems = items.map((item) => {
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(item.productId) as
      | { id: number; name: string; cost_price: number }
      | undefined;
    if (!product) throw new Error(`Product ${item.productId} not found`);

    const itemTotal = item.quantity * item.unitPrice;
    const itemCost = item.quantity * product.cost_price;
    totalAmount += itemTotal;
    totalCost += itemCost;

    return { ...item, productName: product.name, costPrice: product.cost_price, totalPrice: itemTotal, itemCost };
  });

  const profit = totalAmount - totalCost;
  const orderNumber = generateOrderNumber();

  const insertOrder = db.prepare(
    "INSERT INTO orders (order_number, customer_name, customer_phone, order_date, status, notes, total_amount, total_cost, profit) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
  );

  const insertItem = db.prepare(
    "INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, cost_price, total_price) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );

  const transaction = db.transaction(() => {
    const result = insertOrder.run(
      orderNumber, customerName, customerPhone ?? "", orderDate, status, notes ?? "", totalAmount, totalCost, profit
    );
    const orderId = result.lastInsertRowid;

    for (const item of enrichedItems) {
      insertItem.run(orderId, item.productId, item.productName, item.quantity, item.unitPrice, item.costPrice, item.totalPrice);
    }

    return orderId;
  });

  const orderId = transaction();
  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(orderId);
  const orderItems = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(orderId);

  res.status(201).json({
    ...mapOrder(order as Record<string, unknown>),
    items: orderItems.map((i) => mapItem(i as Record<string, unknown>)),
  });
});

router.get("/orders/:id", (req, res) => {
  const id = parseInt(req.params["id"]!);
  const db = getDb();

  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const items = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(id);
  res.json({
    ...mapOrder(order as Record<string, unknown>),
    items: items.map((i) => mapItem(i as Record<string, unknown>)),
  });
});

router.put("/orders/:id", (req, res) => {
  const id = parseInt(req.params["id"]!);
  const { customerName, customerPhone, orderDate, status, notes, items } = req.body as {
    customerName: string;
    customerPhone?: string;
    orderDate: string;
    status: string;
    notes?: string;
    items: Array<{ productId: number; quantity: number; unitPrice: number }>;
  };

  const db = getDb();

  const existing = db.prepare("SELECT id FROM orders WHERE id = ?").get(id);
  if (!existing) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  let totalAmount = 0;
  let totalCost = 0;

  const enrichedItems = items.map((item) => {
    const product = db.prepare("SELECT * FROM products WHERE id = ?").get(item.productId) as
      | { id: number; name: string; cost_price: number }
      | undefined;
    if (!product) throw new Error(`Product ${item.productId} not found`);

    const itemTotal = item.quantity * item.unitPrice;
    const itemCost = item.quantity * product.cost_price;
    totalAmount += itemTotal;
    totalCost += itemCost;

    return { ...item, productName: product.name, costPrice: product.cost_price, totalPrice: itemTotal };
  });

  const profit = totalAmount - totalCost;

  const transaction = db.transaction(() => {
    db.prepare(
      "UPDATE orders SET customer_name=?, customer_phone=?, order_date=?, status=?, notes=?, total_amount=?, total_cost=?, profit=? WHERE id=?"
    ).run(customerName, customerPhone ?? "", orderDate, status, notes ?? "", totalAmount, totalCost, profit, id);

    db.prepare("DELETE FROM order_items WHERE order_id = ?").run(id);

    for (const item of enrichedItems) {
      db.prepare(
        "INSERT INTO order_items (order_id, product_id, product_name, quantity, unit_price, cost_price, total_price) VALUES (?, ?, ?, ?, ?, ?, ?)"
      ).run(id, item.productId, item.productName, item.quantity, item.unitPrice, item.costPrice, item.totalPrice);
    }
  });

  transaction();

  const order = db.prepare("SELECT * FROM orders WHERE id = ?").get(id);
  const orderItems = db.prepare("SELECT * FROM order_items WHERE order_id = ?").all(id);

  res.json({
    ...mapOrder(order as Record<string, unknown>),
    items: orderItems.map((i) => mapItem(i as Record<string, unknown>)),
  });
});

router.delete("/orders/:id", (req, res) => {
  const id = parseInt(req.params["id"]!);
  const db = getDb();

  const existing = db.prepare("SELECT id FROM orders WHERE id = ?").get(id);
  if (!existing) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  db.prepare("DELETE FROM orders WHERE id = ?").run(id);
  res.json({ message: "Order deleted" });
});

export default router;
