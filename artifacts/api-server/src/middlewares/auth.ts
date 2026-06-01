import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env["JWT_SECRET"] ?? "craft-order-manager-secret-2024";

export function signToken(payload: { id: number; username: string }): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });
}

export function authMiddleware(req: Request, res: Response, next: NextFunction): void {
  // Allow token via query param for file downloads
  const queryToken = req.query["token"] as string | undefined;
  const authHeader = req.headers["authorization"];
  const token = queryToken ?? (authHeader?.startsWith("Bearer ") ? authHeader.slice(7) : null);

  if (!token) {
    res.status(401).json({ error: "Authentication required" });
    return;
  }

  try {
    const payload = jwt.verify(token, JWT_SECRET) as { id: number; username: string };
    (req as Request & { user: { id: number; username: string } }).user = payload;
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired token" });
  }
}
