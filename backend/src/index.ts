// backend/index.ts
import crypto from "crypto";
import dotenv from "dotenv";
import express, { Request, Response, NextFunction, ErrorRequestHandler } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import mysql, { RowDataPacket, ResultSetHeader } from "mysql2/promise";

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);

// =========================================================
// 1. DATABASE CONNECTION POOL (TiDB Cloud / MySQL)
// =========================================================
const createDbPool = (): mysql.Pool => {
  const sslConfig =
    process.env.DB_SSL === "false"
      ? undefined
      : { minVersion: "TLSv1.2" as const, rejectUnauthorized: true };

  if (process.env.DATABASE_URL) {
    const parsed = new URL(process.env.DATABASE_URL);
    return mysql.createPool({
      host: parsed.hostname,
      port: Number(parsed.port || 4000),
      user: decodeURIComponent(parsed.username),
      password: decodeURIComponent(parsed.password),
      database: parsed.pathname.replace(/^\//, "") || "test",
      ssl: sslConfig,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      enableKeepAlive: true,
    });
  }

  const host = process.env.DB_HOST || "127.0.0.1";
  const isLocal = host === "localhost" || host === "127.0.0.1";

  return mysql.createPool({
    host,
    port: Number(process.env.DB_PORT || 4000),
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: process.env.DB_NAME || "test",
    ssl: isLocal ? undefined : sslConfig,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
  });
};

const db = createDbPool();

// =========================================================
// 2. SECURITY MIDDLEWARE (Helmet, CORS, Rate Limit, API Key)
// =========================================================
app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use(helmet());

const ALLOWED_ORIGINS = [
  ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(",") : []),
  "http://localhost:5173",
  "http://localhost:4173",
]
  .map((url) => url.trim().replace(/\/$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      // ถ้ายังไม่ตั้ง FRONTEND_URL บน Render จะอนุญาตไว้ก่อนเพื่อไม่ให้เว็บเดิมพัง
      if (
        !origin ||
        !process.env.FRONTEND_URL ||
        ALLOWED_ORIGINS.includes(origin.replace(/\/$/, ""))
      ) {
        return callback(null, true);
      }
      return callback(new Error("Not allowed by CORS"));
    },
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "x-api-key"],
  })
);

app.use(express.json({ limit: "3mb" }));

const apiLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 นาที
  max: 120, // สูงสุด 120 คำขอ/นาที/IP
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "ยิงคำขอถี่เกินไป กรุณารอสักครู่แล้วลองใหม่" },
});
app.use("/api/", apiLimiter);

const requireApiKey = (req: Request, res: Response, next: NextFunction): void => {
  if (req.method === "OPTIONS") {
    next();
    return;
  }

  const expectedKey = process.env.API_SECRET_KEY;
  if (!expectedKey) {
    // เปิดใช้งานอัตโนมัติทันทีเมื่อตั้ง API_SECRET_KEY บน Render
    next();
    return;
  }

  const providedKey = String(req.headers["x-api-key"] || "");
  const a = Buffer.from(providedKey);
  const b = Buffer.from(expectedKey);

  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  next();
};
app.use("/api/", requireApiKey);

// =========================================================
// 3. VALIDATION & SAFE ERROR HELPERS
// =========================================================
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const TIME_REGEX = /^\d{2}:\d{2}(:\d{2})?$/;

const isValidDate = (val: unknown): val is string =>
  typeof val === "string" && DATE_REGEX.test(val.trim());

const toSafeTime = (val: unknown): string => {
  const s = String(val ?? "").trim();
  if (TIME_REGEX.test(s)) return s.length === 5 ? `${s}:00` : s;
  return "12:00:00";
};

const toSafeText = (val: unknown, maxLen = 150, fallback = ""): string => {
  const s = String(val ?? "").trim();
  if (!s) return fallback;
  return s.slice(0, maxLen);
};

const toSafeInt = (val: unknown, min = 0, max = 50000): number => {
  const num = Math.round(Number(val));
  if (!Number.isFinite(num)) return min;
  return Math.min(Math.max(num, min), max);
};

const toSafeFloat = (val: unknown, min = 0, max = 500): number => {
  const num = Number(val);
  if (!Number.isFinite(num)) return min;
  return Math.round(Math.min(Math.max(num, min), max) * 10) / 10;
};

const toSafeId = (val: unknown): number | null => {
  const id = Number(val);
  return Number.isInteger(id) && id > 0 ? id : null;
};

const sendServerError = (res: Response, context: string, err: unknown): void => {
  console.error(`[API ERROR] ${context}:`, err);
  res.status(500).json({ error: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" });
};

// =========================================================
// 4. HEALTH CHECK
// =========================================================
app.get("/", (_req: Request, res: Response) => {
  res.json({ status: "ok", service: "My-Food Diary API" });
});

// เส้นปลุก Server ให้ตื่นตลอดเวลา (ไม่แตะ DB และไม่ติด Auth)
app.get("/api/ping", (_req: Request, res: Response) => {
  res.status(200).json({ ok: true, time: Date.now() });
});

app.get("/api/health", async (_req: Request, res: Response) => {
  try {
    await db.query("SELECT 1");
    res.json({ status: "ok", database: "connected" });
  } catch (err) {
    sendServerError(res, "GET /api/health", err);
  }
});

// =========================================================
// 5. MEALS API (ตาราง meals + meal_options)
//    คอลัมน์จริง: id, meal_date, meal_time, main_dish,
//    category, item_type, calories, protein, carbs, fats
// =========================================================
const MEAL_SELECT_COLUMNS = `
  id,
  DATE_FORMAT(meal_date, '%Y-%m-%d') AS meal_date,
  meal_time,
  main_dish,
  main_dish AS food_name,
  category,
  category AS meal_type,
  item_type,
  calories,
  COALESCE(protein, 0) AS protein,
  COALESCE(carbs, 0) AS carbs,
  COALESCE(fats, 0) AS fats
`;

app.get("/api/meals", async (req: Request, res: Response) => {
  try {
    const dateParam = req.query.date;
    if (dateParam !== undefined && dateParam !== "") {
      if (!isValidDate(dateParam)) {
        res.status(400).json({ error: "รูปแบบวันที่ไม่ถูกต้อง (ต้องเป็น YYYY-MM-DD)" });
        return;
      }
      const [rows] = await db.query<RowDataPacket[]>(
        `SELECT ${MEAL_SELECT_COLUMNS}
         FROM meals
         WHERE meal_date = ?
         ORDER BY meal_time ASC, id ASC`,
        [dateParam]
      );
      res.json(rows);
      return;
    }

    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT ${MEAL_SELECT_COLUMNS}
       FROM meals
       ORDER BY meal_date DESC, meal_time DESC, id DESC
       LIMIT 1000`
    );
    res.json(rows);
  } catch (err) {
    sendServerError(res, "GET /api/meals", err);
  }
});

app.post("/api/meals", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const mealDate = body.meal_date ?? body.mealDate ?? body.date;
    const mainDish = toSafeText(
      body.main_dish ?? body.food_name ?? body.foodName ?? body.name,
      150
    );

    if (!isValidDate(mealDate)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }
    if (!mainDish) {
      res.status(400).json({ error: "กรุณาระบุชื่อเมนูอาหาร" });
      return;
    }

    const mealTime = toSafeTime(body.meal_time ?? body.mealTime ?? body.time);
    const category = toSafeText(body.category ?? body.meal_type ?? body.mealType, 50, "เที่ยง");
    const itemType = toSafeText(body.item_type ?? body.itemType, 50, "อาหาร");
    const calories = toSafeInt(body.calories, 0, 20000);
    const protein = toSafeInt(body.protein, 0, 1000);
    const carbs = toSafeInt(body.carbs, 0, 2000);
    const fats = toSafeInt(body.fats, 0, 1000);

    const [result] = await db.query<ResultSetHeader>(
      `INSERT INTO meals
        (meal_date, meal_time, main_dish, category, item_type, calories, protein, carbs, fats)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [mealDate, mealTime, mainDish, category, itemType, calories, protein, carbs, fats]
    );

    // บันทึก meal_options เพิ่มเติมหากหน้าบ้านส่ง options เป็น Array มาด้วย
    if (Array.isArray(body.options) && body.options.length > 0 && result.insertId) {
      const cleanOptions = body.options
        .map((opt: unknown) => toSafeText(opt, 100))
        .filter(Boolean)
        .slice(0, 20);

      for (const optName of cleanOptions) {
        await db.query(
          "INSERT INTO meal_options (meal_id, option_name) VALUES (?, ?)",
          [result.insertId, optName]
        );
      }
    }

    res.status(201).json({
      id: result.insertId,
      message: "บันทึกมื้ออาหารเรียบร้อย",
    });
  } catch (err) {
    sendServerError(res, "POST /api/meals", err);
  }
});

app.put("/api/meals/:id", async (req: Request, res: Response) => {
  try {
    const id = toSafeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "ID ไม่ถูกต้อง" });
      return;
    }

    const body = req.body || {};
    const mainDish = toSafeText(
      body.main_dish ?? body.food_name ?? body.foodName ?? body.name,
      150
    );
    if (!mainDish) {
      res.status(400).json({ error: "กรุณาระบุชื่อเมนูอาหาร" });
      return;
    }

    const category = toSafeText(body.category ?? body.meal_type ?? body.mealType, 50, "เที่ยง");
    const itemType = toSafeText(body.item_type ?? body.itemType, 50, "อาหาร");
    const calories = toSafeInt(body.calories, 0, 20000);
    const protein = toSafeInt(body.protein, 0, 1000);
    const carbs = toSafeInt(body.carbs, 0, 2000);
    const fats = toSafeInt(body.fats, 0, 1000);

    await db.query(
      `UPDATE meals
       SET main_dish = ?, category = ?, item_type = ?, calories = ?, protein = ?, carbs = ?, fats = ?
       WHERE id = ?`,
      [mainDish, category, itemType, calories, protein, carbs, fats, id]
    );

    res.json({ message: "อัปเดตมื้ออาหารเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "PUT /api/meals/:id", err);
  }
});

app.delete("/api/meals/:id", async (req: Request, res: Response) => {
  try {
    const id = toSafeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "ID ไม่ถูกต้อง" });
      return;
    }

    // ลบ option ลูกก่อน ป้องกัน Foreign Key Error 500
    await db.query("DELETE FROM meal_options WHERE meal_id = ?", [id]);
    await db.query("DELETE FROM meals WHERE id = ?", [id]);
    res.json({ message: "ลบมื้ออาหารเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "DELETE /api/meals/:id", err);
  }
});

// =========================================================
// 6. EXERCISES API (ตาราง exercises)
//    คอลัมน์จริง: id, exercise_date, activity_name, calories_burned
// =========================================================
app.get("/api/exercises", async (req: Request, res: Response) => {
  try {
    const dateParam = req.query.date;
    if (dateParam !== undefined && dateParam !== "") {
      if (!isValidDate(dateParam)) {
        res.status(400).json({ error: "รูปแบบวันที่ไม่ถูกต้อง (YYYY-MM-DD)" });
        return;
      }
      const [rows] = await db.query<RowDataPacket[]>(
        `SELECT id,
                DATE_FORMAT(exercise_date, '%Y-%m-%d') AS exercise_date,
                activity_name,
                calories_burned
         FROM exercises
         WHERE exercise_date = ?
         ORDER BY id ASC`,
        [dateParam]
      );
      res.json(rows);
      return;
    }

    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT id,
              DATE_FORMAT(exercise_date, '%Y-%m-%d') AS exercise_date,
              activity_name,
              calories_burned
       FROM exercises
       ORDER BY exercise_date DESC, id DESC
       LIMIT 500`
    );
    res.json(rows);
  } catch (err) {
    sendServerError(res, "GET /api/exercises", err);
  }
});

app.post("/api/exercises", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const exerciseDate = body.exercise_date ?? body.date;
    const activityName = toSafeText(body.activity_name ?? body.name, 150);
    const caloriesBurned = toSafeInt(body.calories_burned ?? body.calories, 0, 10000);

    if (!isValidDate(exerciseDate)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }
    if (!activityName || caloriesBurned <= 0) {
      res.status(400).json({ error: "กรุณาระบุชื่อกิจกรรมและแคลอรี่ที่เบิร์น" });
      return;
    }

    const [result] = await db.query<ResultSetHeader>(
      `INSERT INTO exercises (exercise_date, activity_name, calories_burned)
       VALUES (?, ?, ?)`,
      [exerciseDate, activityName, caloriesBurned]
    );

    res.status(201).json({
      id: result.insertId,
      message: "บันทึกการออกกำลังกายเรียบร้อย",
    });
  } catch (err) {
    sendServerError(res, "POST /api/exercises", err);
  }
});

app.put("/api/exercises/:id", async (req: Request, res: Response) => {
  try {
    const id = toSafeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "ID ไม่ถูกต้อง" });
      return;
    }

    const body = req.body || {};
    const activityName = toSafeText(body.activity_name ?? body.name, 150);
    const caloriesBurned = toSafeInt(body.calories_burned ?? body.calories, 0, 10000);

    if (!activityName || caloriesBurned <= 0) {
      res.status(400).json({ error: "กรุณาระบุชื่อกิจกรรมและแคลอรี่ที่เบิร์น" });
      return;
    }

    await db.query(
      `UPDATE exercises
       SET activity_name = ?, calories_burned = ?
       WHERE id = ?`,
      [activityName, caloriesBurned, id]
    );

    res.json({ message: "อัปเดตการออกกำลังกายเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "PUT /api/exercises/:id", err);
  }
});

app.delete("/api/exercises/:id", async (req: Request, res: Response) => {
  try {
    const id = toSafeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "ID ไม่ถูกต้อง" });
      return;
    }

    await db.query("DELETE FROM exercises WHERE id = ?", [id]);
    res.json({ message: "ลบการออกกำลังกายเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "DELETE /api/exercises/:id", err);
  }
});

// =========================================================
// 7. WATER LOGS API (ตาราง water_logs: log_date, glasses)
// =========================================================
app.get("/api/water", async (req: Request, res: Response) => {
  try {
    const dateParam = req.query.date;
    if (!isValidDate(dateParam)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }

    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT COALESCE(glasses, 0) AS glasses FROM water_logs WHERE log_date = ?",
      [dateParam]
    );
    res.json({
      log_date: dateParam,
      glasses: rows.length > 0 ? Number(rows[0].glasses) : 0,
    });
  } catch (err) {
    sendServerError(res, "GET /api/water", err);
  }
});

app.post("/api/water", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const logDate = body.log_date ?? body.date;
    if (!isValidDate(logDate)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }

    const glasses = toSafeInt(body.glasses ?? body.cups, 0, 50);

    await db.query(
      `INSERT INTO water_logs (log_date, glasses)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE glasses = VALUES(glasses)`,
      [logDate, glasses]
    );

    res.json({ log_date: logDate, glasses, message: "บันทึกน้ำดื่มเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "POST /api/water", err);
  }
});

// =========================================================
// 8. DAILY MACROS & LEGACY PROTEIN API
//    ตาราง daily_macros: log_date, protein, carbs, fats
//    ตาราง daily_protein: id, log_date, total_grams
// =========================================================
app.get("/api/macros", async (req: Request, res: Response) => {
  try {
    const dateParam = req.query.date;
    if (!isValidDate(dateParam)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }

    const [macroRows] = await db.query<RowDataPacket[]>(
      `SELECT COALESCE(protein, 0) AS protein,
              COALESCE(carbs, 0) AS carbs,
              COALESCE(fats, 0) AS fats
       FROM daily_macros
       WHERE log_date = ?`,
      [dateParam]
    );

    if (macroRows.length > 0) {
      res.json({
        log_date: dateParam,
        protein: Number(macroRows[0].protein),
        carbs: Number(macroRows[0].carbs),
        fats: Number(macroRows[0].fats),
      });
      return;
    }

    // Fallback ไปดึงโปรตีนเก่าจาก daily_protein เผื่อวันเก่าๆ ยังไม่เคยมีใน daily_macros
    const [legacyRows] = await db.query<RowDataPacket[]>(
      "SELECT COALESCE(total_grams, 0) AS total_grams FROM daily_protein WHERE log_date = ? LIMIT 1",
      [dateParam]
    );

    res.json({
      log_date: dateParam,
      protein: legacyRows.length > 0 ? Number(legacyRows[0].total_grams) : 0,
      carbs: 0,
      fats: 0,
    });
  } catch (err) {
    sendServerError(res, "GET /api/macros", err);
  }
});

app.post("/api/macros", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const logDate = body.log_date ?? body.date;
    if (!isValidDate(logDate)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }

    const protein = toSafeInt(body.protein, 0, 2000);
    const carbs = toSafeInt(body.carbs, 0, 3000);
    const fats = toSafeInt(body.fats, 0, 1000);

    await db.query(
      `INSERT INTO daily_macros (log_date, protein, carbs, fats)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         protein = VALUES(protein),
         carbs = VALUES(carbs),
         fats = VALUES(fats)`,
      [logDate, protein, carbs, fats]
    );

    res.json({ log_date: logDate, protein, carbs, fats, message: "บันทึกสารอาหารเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "POST /api/macros", err);
  }
});

// รองรับเส้นเก่า /api/protein เผื่อมีโค้ดส่วนอื่นเรียก
app.get("/api/protein", async (req: Request, res: Response) => {
  try {
    const dateParam = req.query.date;
    if (!isValidDate(dateParam)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }
    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT COALESCE(total_grams, 0) AS total_grams FROM daily_protein WHERE log_date = ? LIMIT 1",
      [dateParam]
    );
    const grams = rows.length > 0 ? Number(rows[0].total_grams) : 0;
    res.json({ log_date: dateParam, total_grams: grams, protein: grams });
  } catch (err) {
    sendServerError(res, "GET /api/protein", err);
  }
});

app.post("/api/protein", async (req: Request, res: Response) => {
  try {
    const body = req.body || {};
    const logDate = body.log_date ?? body.date;
    if (!isValidDate(logDate)) {
      res.status(400).json({ error: "กรุณาระบุวันที่ให้ถูกต้อง (YYYY-MM-DD)" });
      return;
    }
    const grams = toSafeInt(body.total_grams ?? body.protein ?? body.grams, 0, 2000);

    const [existing] = await db.query<RowDataPacket[]>(
      "SELECT id FROM daily_protein WHERE log_date = ? LIMIT 1",
      [logDate]
    );
    if (existing.length > 0) {
      await db.query("UPDATE daily_protein SET total_grams = ? WHERE id = ?", [
        grams,
        existing[0].id,
      ]);
    } else {
      await db.query("INSERT INTO daily_protein (log_date, total_grams) VALUES (?, ?)", [
        logDate,
        grams,
      ]);
    }

    // ซิงค์เข้า daily_macros ด้วย
    await db.query(
      `INSERT INTO daily_macros (log_date, protein, carbs, fats)
       VALUES (?, ?, 0, 0)
       ON DUPLICATE KEY UPDATE protein = VALUES(protein)`,
      [logDate, grams]
    );

    res.json({ log_date: logDate, total_grams: grams, message: "บันทึกโปรตีนเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "POST /api/protein", err);
  }
});

// =========================================================
// 9. USER SETTINGS API (ตาราง user_settings)
//    คอลัมน์จริง: id, cal_goal, protein_goal, water_goal,
//    current_weight, target_weight, carbs_goal, fats_goal
// =========================================================
app.get("/api/settings", async (_req: Request, res: Response) => {
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT id,
              COALESCE(cal_goal, 1400) AS cal_goal,
              COALESCE(protein_goal, 140) AS protein_goal,
              COALESCE(carbs_goal, 150) AS carbs_goal,
              COALESCE(fats_goal, 50) AS fats_goal,
              COALESCE(water_goal, 6) AS water_goal,
              COALESCE(current_weight, 80) AS current_weight,
              COALESCE(target_weight, 73) AS target_weight
       FROM user_settings
       WHERE id = 1
       LIMIT 1`
    );

    if (rows.length > 0) {
      res.json(rows[0]);
      return;
    }

    res.json({
      id: 1,
      cal_goal: 1400,
      protein_goal: 140,
      carbs_goal: 150,
      fats_goal: 50,
      water_goal: 6,
      current_weight: 80,
      target_weight: 73,
    });
  } catch (err) {
    sendServerError(res, "GET /api/settings", err);
  }
});

const saveSettingsHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body || {};

    // ดึงค่าเดิมมาก่อน เผื่อหน้าอื่นส่งมาอัปเดตแค่บางฟิลด์ จะได้ไม่ทับค่าคาร์บ/ไขมันเป็น 0
    const [existingRows] = await db.query<RowDataPacket[]>(
      "SELECT * FROM user_settings WHERE id = 1 LIMIT 1"
    );
    const prev = existingRows[0] || {};

    const calGoal = toSafeInt(body.cal_goal ?? prev.cal_goal ?? 1400, 500, 15000);
    const proteinGoal = toSafeInt(body.protein_goal ?? prev.protein_goal ?? 140, 0, 1000);
    const carbsGoal = toSafeInt(body.carbs_goal ?? prev.carbs_goal ?? 150, 0, 2000);
    const fatsGoal = toSafeInt(body.fats_goal ?? prev.fats_goal ?? 50, 0, 1000);
    const waterGoal = toSafeInt(body.water_goal ?? prev.water_goal ?? 6, 1, 30);
    const currentWeight = toSafeFloat(body.current_weight ?? prev.current_weight ?? 80, 0, 300);
    const targetWeight = toSafeFloat(body.target_weight ?? prev.target_weight ?? 73, 0, 300);

    await db.query(
      `INSERT INTO user_settings
        (id, cal_goal, protein_goal, carbs_goal, fats_goal, water_goal, current_weight, target_weight)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         cal_goal = VALUES(cal_goal),
         protein_goal = VALUES(protein_goal),
         carbs_goal = VALUES(carbs_goal),
         fats_goal = VALUES(fats_goal),
         water_goal = VALUES(water_goal),
         current_weight = VALUES(current_weight),
         target_weight = VALUES(target_weight)`,
      [calGoal, proteinGoal, carbsGoal, fatsGoal, waterGoal, currentWeight, targetWeight]
    );

    res.json({
      id: 1,
      cal_goal: calGoal,
      protein_goal: proteinGoal,
      carbs_goal: carbsGoal,
      fats_goal: fatsGoal,
      water_goal: waterGoal,
      current_weight: currentWeight,
      target_weight: targetWeight,
      message: "บันทึกการตั้งค่าเรียบร้อย",
    });
  } catch (err) {
    sendServerError(res, "SAVE /api/settings", err);
  }
};

app.post("/api/settings", saveSettingsHandler);
app.put("/api/settings", saveSettingsHandler);

// =========================================================
// 10. WORKOUT PLANS API (ตาราง workout_plans: day_index, plan_data)
//     แก้ Error 404 ทั้ง GET / POST / PUT
// =========================================================
app.get("/api/workout-plans", async (_req: Request, res: Response) => {
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      "SELECT day_index, plan_data FROM workout_plans ORDER BY day_index ASC"
    );
    res.json(rows);
  } catch (err) {
    sendServerError(res, "GET /api/workout-plans", err);
  }
});

const saveWorkoutHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const rawDay = req.params.day_index ?? req.body?.day_index;
    const dayIndex = Number(rawDay);
    if (!Number.isInteger(dayIndex) || dayIndex < 0 || dayIndex > 6) {
      res.status(400).json({ error: "day_index ต้องเป็นตัวเลข 0 ถึง 6 เท่านั้น" });
      return;
    }

    const planData = req.body?.plan_data;
    if (!planData || typeof planData !== "object") {
      res.status(400).json({ error: "ข้อมูล plan_data ไม่ถูกต้อง" });
      return;
    }

    await db.query(
      `INSERT INTO workout_plans (day_index, plan_data)
       VALUES (?, ?)
       ON DUPLICATE KEY UPDATE plan_data = VALUES(plan_data)`,
      [dayIndex, JSON.stringify(planData)]
    );

    res.json({ day_index: dayIndex, message: "บันทึกตารางออกกำลังกายเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "SAVE /api/workout-plans", err);
  }
};

app.post("/api/workout-plans", saveWorkoutHandler);
app.put("/api/workout-plans/:day_index", saveWorkoutHandler);

// =========================================================
// 11. WEIGHT LOGS API (ตาราง weight_logs)
//     รองรับทั้ง /api/weights และ /api/weight กัน 404
// =========================================================
const getWeightsHandler = async (_req: Request, res: Response): Promise<void> => {
  try {
    const [rows] = await db.query<RowDataPacket[]>(
      `SELECT id,
              DATE_FORMAT(log_date, '%Y-%m-%d') AS log_date,
              weight
       FROM weight_logs
       ORDER BY log_date ASC, id ASC`
    );
    res.json(rows);
  } catch (err) {
    sendServerError(res, "GET /api/weights", err);
  }
};

const saveWeightHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const body = req.body || {};
    const logDate = body.log_date ?? body.date;
    const weight = toSafeFloat(body.weight, 20, 300);

    if (!isValidDate(logDate) || weight < 20) {
      res.status(400).json({ error: "กรุณาระบุวันที่และน้ำหนักให้ถูกต้อง" });
      return;
    }

    const [existing] = await db.query<RowDataPacket[]>(
      "SELECT id FROM weight_logs WHERE log_date = ? LIMIT 1",
      [logDate]
    );

    if (existing.length > 0) {
      await db.query("UPDATE weight_logs SET weight = ? WHERE id = ?", [weight, existing[0].id]);
    } else {
      await db.query("INSERT INTO weight_logs (log_date, weight) VALUES (?, ?)", [
        logDate,
        weight,
      ]);
    }

    res.status(201).json({ log_date: logDate, weight, message: "บันทึกน้ำหนักเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "POST /api/weights", err);
  }
};

const deleteWeightHandler = async (req: Request, res: Response): Promise<void> => {
  try {
    const id = toSafeId(req.params.id);
    if (!id) {
      res.status(400).json({ error: "ID ไม่ถูกต้อง" });
      return;
    }

    await db.query("DELETE FROM weight_logs WHERE id = ?", [id]);
    res.json({ message: "ลบรายการน้ำหนักเรียบร้อย" });
  } catch (err) {
    sendServerError(res, "DELETE /api/weights/:id", err);
  }
};

app.get("/api/weights", getWeightsHandler);
app.get("/api/weight", getWeightsHandler);
app.post("/api/weights", saveWeightHandler);
app.post("/api/weight", saveWeightHandler);
app.delete("/api/weights/:id", deleteWeightHandler);
app.delete("/api/weight/:id", deleteWeightHandler);

// =========================================================
// 12. CALENDAR & TRENDS AGGREGATION API
// =========================================================
app.get("/api/calendar", async (_req: Request, res: Response) => {
  try {
    const [mealRows] = await db.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(meal_date, '%Y-%m-%d') AS date,
              COALESCE(SUM(calories), 0) AS total_calories
       FROM meals
       GROUP BY DATE_FORMAT(meal_date, '%Y-%m-%d')`
    );

    const [exerciseRows] = await db.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(exercise_date, '%Y-%m-%d') AS date,
              COALESCE(SUM(calories_burned), 0) AS total_burned
       FROM exercises
       GROUP BY DATE_FORMAT(exercise_date, '%Y-%m-%d')`
    );

    const [waterRows] = await db.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(log_date, '%Y-%m-%d') AS date,
              COALESCE(glasses, 0) AS glasses
       FROM water_logs`
    );

    const [macroRows] = await db.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(log_date, '%Y-%m-%d') AS date,
              COALESCE(protein, 0) AS protein,
              COALESCE(carbs, 0) AS carbs,
              COALESCE(fats, 0) AS fats
       FROM daily_macros`
    );

    const [proteinRows] = await db.query<RowDataPacket[]>(
      `SELECT DATE_FORMAT(log_date, '%Y-%m-%d') AS date,
              COALESCE(total_grams, 0) AS protein
       FROM daily_protein`
    );

    res.json({
      meals: mealRows,
      exercises: exerciseRows,
      water: waterRows,
      macros: macroRows,
      protein: proteinRows,
    });
  } catch (err) {
    sendServerError(res, "GET /api/calendar", err);
  }
});

// =========================================================
// AI FOOD ESTIMATOR (พิมพ์ข้อความหรือส่งรูปให้ Gemini ประเมิน Macros)
// =========================================================
const aiLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 นาที
  max: 25, // สูงสุด 25 ครั้ง / 10 นาที ป้องกันยิงรัวจนเกินโควต้าฟรี
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "ใช้ AI วิเคราะห์ถี่เกินไป กรุณารอสักครู่แล้วลองใหม่" },
});

app.post("/api/ai/estimate-meal", aiLimiter, async (req: Request, res: Response) => {
  try {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({ error: "ยังไม่ได้ตั้งค่า GEMINI_API_KEY บนเซิร์ฟเวอร์" });
      return;
    }

    const text = toSafeText(req.body?.text, 300);
    const imageBase64 = typeof req.body?.imageBase64 === "string" ? req.body.imageBase64 : "";
    const mimeType =
      typeof req.body?.mimeType === "string" && req.body.mimeType.startsWith("image/")
        ? req.body.mimeType
        : "image/jpeg";

    if (!text && !imageBase64) {
      res.status(400).json({ error: "กรุณาพิมพ์ชื่อเมนูหรือแนบรูปภาพอาหารก่อน" });
      return;
    }

    const prompt = `คุณคือนักโภชนาการผู้เชี่ยวชาญอาหารไทย อาหารคลีน อาหารตามสั่ง และสินค้า 7-Eleven ประเทศไทย
ประเมินพลังงานและสารอาหารของมื้ออาหารจากข้อความและ/หรือรูปภาพที่ให้มาให้แม่นยำสมเหตุสมผลที่สุด
ตอบกลับเป็น JSON Object เดียวเท่านั้น (ห้ามใส่ข้อความนอก JSON) ตามโครงสร้างนี้เป๊ะๆ:
{
  "main_dish": "ชื่อเมนูสั้นกระชับภาษาไทย",
  "item_type": "อาหาร" หรือ "เครื่องดื่ม" หรือ "ขนม",
  "calories": ตัวเลขจำนวนเต็ม (kcal),
  "protein": ตัวเลขจำนวนเต็ม (กรัม),
  "carbs": ตัวเลขจำนวนเต็ม (กรัม),
  "fats": ตัวเลขจำนวนเต็ม (กรัม),
  "note": "อธิบายแยกส่วนประกอบและเหตุผลสั้นๆ 1 บรรทัดภาษาไทย"
}`;

    const parts: Array<Record<string, unknown>> = [
      {
        text: text
          ? `${prompt}\n\nรายละเอียดเพิ่มเติมจากผู้ใช้: ${text}`
          : prompt,
      },
    ];

    if (imageBase64) {
      const pureBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "");
      parts.push({
        inline_data: {
          mime_type: mimeType,
          data: pureBase64,
        },
      });
    }

    const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`;

    const aiRes = await fetch(geminiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
    });

    if (!aiRes.ok) {
      const errDetail = await aiRes.text();
      console.error("[GEMINI API ERROR]", aiRes.status, errDetail);
      res.status(502).json({ error: "เชื่อมต่อ AI ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" });
      return;
    }

    const aiJson = (await aiRes.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };

    const rawText = (aiJson.candidates?.[0]?.content?.parts?.[0]?.text || "{}")
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();

    const parsed = JSON.parse(rawText) as Record<string, unknown>;

    const rawItemType = toSafeText(parsed.item_type, 30, "อาหาร");
    const safeItemType = ["อาหาร", "เครื่องดื่ม", "ขนม"].includes(rawItemType)
      ? rawItemType
      : "อาหาร";

    res.json({
      main_dish: toSafeText(parsed.main_dish, 120, text || "เมนูจากรูปภาพ"),
      item_type: safeItemType,
      calories: toSafeInt(parsed.calories, 0, 5000),
      protein: toSafeInt(parsed.protein, 0, 300),
      carbs: toSafeInt(parsed.carbs, 0, 600),
      fats: toSafeInt(parsed.fats, 0, 300),
      note: toSafeText(parsed.note, 220, "ประเมินโดย AI"),
    });
  } catch (err) {
    sendServerError(res, "POST /api/ai/estimate-meal", err);
  }
});

// =========================================================
// 13. GLOBAL 404 & ERROR HANDLER
// =========================================================
app.use("/api/", (_req: Request, res: Response) => {
  res.status(404).json({ error: "ไม่พบ API เส้นทางนี้" });
});

const globalErrorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof Error && err.message === "Not allowed by CORS") {
    res.status(403).json({ error: "CORS policy blocked this request" });
    return;
  }
  console.error("[UNHANDLED ERROR]:", err);
  res.status(500).json({ error: "เกิดข้อผิดพลาดภายในเซิร์ฟเวอร์" });
};
app.use(globalErrorHandler);

// =========================================================
// 14. START SERVER
// =========================================================
app.listen(PORT, () => {
  console.log(`🚀 My-Food Diary API running on port ${PORT}`);
});