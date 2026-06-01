import { Router, Request } from "express";
import bcrypt from "bcryptjs";
import { getDb } from "../db/database.js";
import { authMiddleware, signToken } from "../middlewares/auth.js";

interface AuthUser {
  id: number;
  username: string;
  password_hash: string;
}

interface AuthRequest extends Request {
  user?: { id: number; username: string };
}

const router = Router();

router.post("/auth/login", (req, res) => {
  const { username, password } = req.body as { username: string; password: string };

  if (!username || !password) {
    res.status(400).json({ error: "Username and password are required" });
    return;
  }

  const db = getDb();
  const user = db.prepare("SELECT * FROM users WHERE username = ?").get(username) as AuthUser | undefined;

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    res.status(401).json({ error: "Invalid username or password" });
    return;
  }

  const token = signToken({ id: user.id, username: user.username });
  res.json({ token, username: user.username });
});

router.put("/auth/update-credentials", authMiddleware, (req: AuthRequest, res) => {
  const { currentPassword, newUsername, newPassword } = req.body as {
    currentPassword: string;
    newUsername?: string;
    newPassword?: string;
  };

  if (!req.user) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }

  const db = getDb();
  const existingUser = db.prepare("SELECT * FROM users WHERE id = ?").get(req.user.id) as AuthUser | undefined;

  if (!existingUser || !bcrypt.compareSync(currentPassword, existingUser.password_hash)) {
    res.status(401).json({ error: "Current password is incorrect" });
    return;
  }

  if (newUsername && newUsername.trim()) {
    db.prepare("UPDATE users SET username = ? WHERE id = ?").run(newUsername.trim(), req.user.id);
  }

  if (newPassword && newPassword.trim()) {
    const newHash = bcrypt.hashSync(newPassword, 10);
    db.prepare("UPDATE users SET password_hash = ? WHERE id = ?").run(newHash, req.user.id);
  }

  res.json({ message: "Credentials updated successfully" });
});

export default router;
