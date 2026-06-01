import { Router } from "express";
import { getDb } from "../db/database.js";
import { authMiddleware } from "../middlewares/auth.js";
import PDFDocument from "pdfkit";
import * as XLSX from "xlsx";

const router = Router();

router.use(authMiddleware);

function getDateRange(period: string): { start: string; end: string } {
  const now = new Date();
  const end = now.toISOString().split("T")[0]!;
  let start: string;

  switch (period) {
    case "week": {
      const d = new Date(now);
      d.setDate(d.getDate() - 7);
      start = d.toISOString().split("T")[0]!;
      break;
    }
    case "quarter": {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 3);
      start = d.toISOString().split("T")[0]!;
      break;
    }
    case "year": {
      const d = new Date(now);
      d.setFullYear(d.getFullYear() - 1);
      start = d.toISOString().split("T")[0]!;
      break;
    }
    case "all":
      start = "2000-01-01";
      break;
    case "month":
    default: {
      const d = new Date(now);
      d.setMonth(d.getMonth() - 1);
      start = d.toISOString().split("T")[0]!;
      break;
    }
  }

  return { start, end };
}

router.get("/analytics/revenue", (req, res) => {
  const period = (req.query["period"] as string) ?? "month";
  const { start, end } = getDateRange(period);
  const db = getDb();

  // Summary
  const summary = db
    .prepare(
      `SELECT
        COALESCE(SUM(total_amount), 0) as total_revenue,
        COALESCE(SUM(total_cost), 0) as total_cost,
        COALESCE(SUM(profit), 0) as total_profit,
        COUNT(*) as total_orders,
        COUNT(CASE WHEN status = 'completed' THEN 1 END) as completed_orders
      FROM orders WHERE order_date BETWEEN ? AND ?`
    )
    .get(start, end) as {
    total_revenue: number;
    total_cost: number;
    total_profit: number;
    total_orders: number;
    completed_orders: number;
  };

  const profitMargin =
    summary.total_revenue > 0
      ? Math.round((summary.total_profit / summary.total_revenue) * 10000) / 100
      : 0;

  // Period breakdown (last 8 periods)
  let groupFormat: string;
  if (period === "week") {
    groupFormat = "strftime('%w', order_date)"; // day of week
  } else if (period === "year" || period === "all") {
    groupFormat = "strftime('%Y-%m', order_date)"; // monthly
  } else {
    groupFormat = "strftime('%Y-%m-%d', order_date)"; // daily
  }

  const periodData = db
    .prepare(
      `SELECT
        ${groupFormat} as label,
        COALESCE(SUM(total_amount), 0) as revenue,
        COALESCE(SUM(total_cost), 0) as cost,
        COALESCE(SUM(profit), 0) as profit,
        COUNT(*) as order_count
      FROM orders
      WHERE order_date BETWEEN ? AND ?
      GROUP BY ${groupFormat}
      ORDER BY label ASC
      LIMIT 30`
    )
    .all(start, end) as Array<{
    label: string;
    revenue: number;
    cost: number;
    profit: number;
    order_count: number;
  }>;

  // Top products
  const topProducts = db
    .prepare(
      `SELECT
        oi.product_name as product_name,
        SUM(oi.quantity) as quantity_sold,
        SUM(oi.total_price) as revenue,
        SUM(oi.total_price - oi.cost_price * oi.quantity) as profit
      FROM order_items oi
      JOIN orders o ON o.id = oi.order_id
      WHERE o.order_date BETWEEN ? AND ?
      GROUP BY oi.product_name
      ORDER BY revenue DESC
      LIMIT 10`
    )
    .all(start, end) as Array<{
    product_name: string;
    quantity_sold: number;
    revenue: number;
    profit: number;
  }>;

  res.json({
    totalRevenue: summary.total_revenue,
    totalCost: summary.total_cost,
    totalProfit: summary.total_profit,
    profitMargin,
    totalOrders: summary.total_orders,
    completedOrders: summary.completed_orders,
    periodData: periodData.map((p) => ({
      label: p.label,
      revenue: p.revenue,
      cost: p.cost,
      profit: p.profit,
      orderCount: p.order_count,
    })),
    topProducts: topProducts.map((p) => ({
      productName: p.product_name,
      quantitySold: p.quantity_sold,
      revenue: p.revenue,
      profit: p.profit,
    })),
  });
});

router.get("/reports/download", (req, res) => {
  const format = req.query["format"] as string;
  const startDate = (req.query["startDate"] as string) ?? "2000-01-01";
  const endDate = (req.query["endDate"] as string) ?? new Date().toISOString().split("T")[0]!;

  const db = getDb();

  const orders = db
    .prepare(
      `SELECT o.*, GROUP_CONCAT(oi.product_name || ' x' || oi.quantity || ' @' || oi.unit_price, ', ') as items_summary
       FROM orders o
       LEFT JOIN order_items oi ON oi.order_id = o.id
       WHERE o.order_date BETWEEN ? AND ?
       GROUP BY o.id
       ORDER BY o.order_date DESC`
    )
    .all(startDate, endDate) as Array<Record<string, unknown>>;

  if (format === "excel") {
    const rows = orders.map((o) => ({
      "Order #": o["order_number"],
      Customer: o["customer_name"],
      Phone: o["customer_phone"],
      Date: o["order_date"],
      Status: o["status"],
      "Items": o["items_summary"],
      "Revenue (₹)": o["total_amount"],
      "Cost (₹)": o["total_cost"],
      "Profit (₹)": o["profit"],
      Notes: o["notes"],
    }));

    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.json_to_sheet(rows);

    // Column widths
    ws["!cols"] = [
      { wch: 18 }, { wch: 20 }, { wch: 14 }, { wch: 12 }, { wch: 12 },
      { wch: 40 }, { wch: 14 }, { wch: 12 }, { wch: 12 }, { wch: 20 },
    ];

    XLSX.utils.book_append_sheet(wb, ws, "Orders");

    // Summary sheet
    const summary = db
      .prepare(
        `SELECT COALESCE(SUM(total_amount),0) as total_revenue, COALESCE(SUM(total_cost),0) as total_cost, COALESCE(SUM(profit),0) as total_profit, COUNT(*) as total_orders FROM orders WHERE order_date BETWEEN ? AND ?`
      )
      .get(startDate, endDate) as Record<string, number>;

    const summaryRows = [
      { "Metric": "Total Revenue", "Value (₹)": summary["total_revenue"] },
      { "Metric": "Total Cost", "Value (₹)": summary["total_cost"] },
      { "Metric": "Total Profit", "Value (₹)": summary["total_profit"] },
      { "Metric": "Total Orders", "Value (₹)": summary["total_orders"] },
      { "Metric": "Period", "Value (₹)": `${startDate} to ${endDate}` },
    ];
    const ws2 = XLSX.utils.json_to_sheet(summaryRows);
    XLSX.utils.book_append_sheet(wb, ws2, "Summary");

    const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

    res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    res.setHeader("Content-Disposition", `attachment; filename="orders-report-${endDate}.xlsx"`);
    res.send(buffer);
    return;
  }

  if (format === "pdf") {
    const doc = new PDFDocument({ margin: 40, size: "A4" });
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="orders-report-${endDate}.pdf"`);
    doc.pipe(res);

    // Header
    doc.fontSize(20).font("Helvetica-Bold").text("Craft Order Manager", { align: "center" });
    doc.fontSize(12).font("Helvetica").text(`Order Report: ${startDate} to ${endDate}`, { align: "center" });
    doc.moveDown();

    // Summary
    const summary = db
      .prepare(
        `SELECT COALESCE(SUM(total_amount),0) as total_revenue, COALESCE(SUM(total_cost),0) as total_cost, COALESCE(SUM(profit),0) as total_profit, COUNT(*) as total_orders FROM orders WHERE order_date BETWEEN ? AND ?`
      )
      .get(startDate, endDate) as Record<string, number>;

    doc.fontSize(13).font("Helvetica-Bold").text("Summary");
    doc.fontSize(10).font("Helvetica");
    doc.text(`Total Orders: ${summary["total_orders"]}`);
    doc.text(`Total Revenue: ₹${summary["total_revenue"]?.toFixed(2)}`);
    doc.text(`Total Cost: ₹${summary["total_cost"]?.toFixed(2)}`);
    doc.text(`Total Profit: ₹${summary["total_profit"]?.toFixed(2)}`);
    doc.moveDown();

    // Table header
    doc.fontSize(12).font("Helvetica-Bold").text("Orders");
    doc.moveDown(0.5);

    const col = { num: 40, customer: 130, date: 260, status: 330, revenue: 395, profit: 465 };

    doc.fontSize(8).font("Helvetica-Bold");
    doc.text("Order #", col.num, doc.y, { continued: false, width: 85 });
    const headerY = doc.y - 10;
    doc.text("Order #", col.num, headerY);
    doc.text("Customer", col.customer, headerY);
    doc.text("Date", col.date, headerY);
    doc.text("Status", col.status, headerY);
    doc.text("Revenue", col.revenue, headerY);
    doc.text("Profit", col.profit, headerY);
    doc.moveDown(0.3);
    doc.moveTo(40, doc.y).lineTo(555, doc.y).stroke();
    doc.moveDown(0.3);

    doc.font("Helvetica").fontSize(8);
    for (const order of orders) {
      if (doc.y > 740) doc.addPage();
      const y = doc.y;
      doc.text(String(order["order_number"]), col.num, y, { width: 85 });
      doc.text(String(order["customer_name"]), col.customer, y, { width: 125 });
      doc.text(String(order["order_date"]), col.date, y, { width: 65 });
      doc.text(String(order["status"]), col.status, y, { width: 60 });
      doc.text(`₹${Number(order["total_amount"]).toFixed(2)}`, col.revenue, y, { width: 65 });
      doc.text(`₹${Number(order["profit"]).toFixed(2)}`, col.profit, y, { width: 65 });
      doc.moveDown(0.8);
    }

    doc.end();
    return;
  }

  res.status(400).json({ error: "Invalid format. Use pdf or excel." });
});

export default router;
