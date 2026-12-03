// frontend/src/pages/AddMeal.tsx
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import AppLayout from "../components/AppLayout";
import styles from "./AddMeal.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";

interface QuickPreset {
  food_name: string;
  item_type: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

const DEFAULT_PRESETS: QuickPreset[] = [
  { food_name: "อกไก่นุ่ม 7-11", item_type: "อาหาร", calories: 110, protein: 23, carbs: 1, fats: 1.5 },
  { food_name: "ไข่ต้ม 2 ฟอง", item_type: "อาหาร", calories: 140, protein: 12, carbs: 1, fats: 10 },
  { food_name: "เวย์โปรตีน 1 สกู๊ป", item_type: "เครื่องดื่ม", calories: 130, protein: 27, carbs: 3, fats: 1 },
  { food_name: "Overnight Oats + เวย์", item_type: "อาหาร", calories: 360, protein: 35, carbs: 38, fats: 7 },
  { food_name: "อเมริกาโน่ไม่หวาน", item_type: "เครื่องดื่ม", calories: 10, protein: 0, carbs: 2, fats: 0 },
];

const MEAL_TYPE_OPTIONS = [
  { value: "เช้า", label: "มื้อเช้า", emoji: "🌅", hint: "00:00 - 11:59" },
  { value: "เที่ยง", label: "มื้อเที่ยง", emoji: "☀️", hint: "12:00 - 15:59" },
  { value: "เย็น", label: "มื้อเย็น", emoji: "🌙", hint: "16:00 - 23:59" },
  { value: "ของว่าง", label: "ของว่าง", emoji: "🍵", hint: "ทานเล่น" },
];

const ITEM_TYPE_OPTIONS = [
  { value: "อาหาร", label: "อาหาร", emoji: "🍽️" },
  { value: "เครื่องดื่ม", label: "เครื่องดื่ม", emoji: "🧋" },
  { value: "ขนม", label: "ขนม", emoji: "🍪" },
];

const getTodayDateStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const getCurrentTimeStr = () => {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${h}:${min}`;
};

const detectMealTypeByTime = (timeStr: string): string => {
  const hour = Number(timeStr.split(":")[0]);
  if (Number.isNaN(hour)) return "เที่ยง";
  if (hour >= 12 && hour <= 15) return "เที่ยง";
  if (hour >= 16 && hour <= 23) return "เย็น";
  return "เช้า";
};

export default function AddMeal() {
  const navigate = useNavigate();
  const initialTime = getCurrentTimeStr();

  const [mealDate, setMealDate] = useState<string>(getTodayDateStr());
  const [mealTime, setMealTime] = useState<string>(initialTime);
  const [mealType, setMealType] = useState<string>(detectMealTypeByTime(initialTime));
  const [itemType, setItemType] = useState<string>("อาหาร");

  const [foodName, setFoodName] = useState<string>("");
  const [calories, setCalories] = useState<string>("");
  const [protein, setProtein] = useState<string>("");
  const [carbs, setCarbs] = useState<string>("");
  const [fats, setFats] = useState<string>("");

  const [recentPresets, setRecentPresets] = useState<QuickPreset[]>(DEFAULT_PRESETS);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // ดึงเมนูที่เคยบันทึกไว้ล่าสุดมาเป็นปุ่ม Quick-Pick (ถ้าไม่มีใช้ DEFAULT_PRESETS)
  useEffect(() => {
    const fetchRecent = async () => {
      setIsLoading(true);
      try {
        const res = await axios.get(`${API_BASE}/api/meals`);
        if (Array.isArray(res.data) && res.data.length > 0) {
          const seen = new Set<string>();
          const dynamicList: QuickPreset[] = [];
          for (const row of res.data) {
            const name = String(row.food_name || row.name || "").trim();
            if (!name || seen.has(name)) continue;
            seen.add(name);
            dynamicList.push({
              food_name: name,
              item_type: row.item_type || "อาหาร",
              calories: Number(row.calories || 0),
              protein: Number(row.protein || 0),
              carbs: Number(row.carbs || 0),
              fats: Number(row.fats || 0),
            });
            if (dynamicList.length >= 4) break;
          }
          // ผสมเมนูที่เคยกินกับเมนูลีนประจำ
          const merged = [...dynamicList];
          for (const preset of DEFAULT_PRESETS) {
            if (!seen.has(preset.food_name) && merged.length < 6) {
              merged.push(preset);
            }
          }
          setRecentPresets(merged);
        }
      } catch {
        // ใช้ DEFAULT_PRESETS ต่อไปได้เงียบๆ
      } finally {
        setIsLoading(false);
      }
    };
    fetchRecent();
  }, []);

  const handleTimeChange = (nextTime: string) => {
    setMealTime(nextTime);
    setMealType(detectMealTypeByTime(nextTime));
  };

  const applyPreset = (preset: QuickPreset) => {
    setFoodName(preset.food_name);
    setItemType(preset.item_type);
    setCalories(String(preset.calories));
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFats(String(preset.fats));
    toast.success(`เติมข้อมูล "${preset.food_name}" ให้แล้ว ✨`);
  };

  const pNum = Math.max(0, Number(protein || 0));
  const cNum = Math.max(0, Number(carbs || 0));
  const fNum = Math.max(0, Number(fats || 0));
  const estimatedCal = Math.round(pNum * 4 + cNum * 4 + fNum * 9);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const calNum = Number(calories);

    if (!foodName.trim()) {
      toast.error("กรอกชื่อเมนูก่อนนะครับ");
      return;
    }
    if (Number.isNaN(calNum) || calNum < 0) {
      toast.error("กรุณากรอกแคลอรี่ให้ถูกต้อง");
      return;
    }

    setIsSubmitting(true);
    try {
      const mealPayload = {
        // รองรับ snake_case
        meal_date: mealDate,
        meal_time: mealTime,
        meal_type: mealType,
        item_type: itemType,
        food_name: foodName.trim(),
        date: mealDate,
        mealDate,
        mealTime,
        mealType,
        itemType,
        foodName: foodName.trim(),
        name: foodName.trim(),
        calories: Math.round(calNum),
        protein: Math.round(pNum),
        carbs: Math.round(cNum),
        fats: Math.round(fNum),
      };

      await axios.post(`${API_BASE}/api/meals`, mealPayload);

      // ซิงค์บวกเพิ่มเข้า daily_macros อัตโนมัติเหมือนระบบเดิม
      if (pNum > 0 || cNum > 0 || fNum > 0) {
        try {
          const macroRes = await axios.get(`${API_BASE}/api/macros?date=${mealDate}`);
          const currentP = Number(macroRes.data?.protein ?? 0);
          const currentC = Number(macroRes.data?.carbs ?? 0);
          const currentF = Number(macroRes.data?.fats ?? 0);

          await axios.post(`${API_BASE}/api/macros`, {
            date: mealDate,
            log_date: mealDate,
            protein: Math.round(currentP + pNum),
            carbs: Math.round(currentC + cNum),
            fats: Math.round(currentF + fNum),
          });
        } catch {
          // ไม่ให้ขวางการบันทึกมื้ออาหารหลัก
        }
      }

      toast.success(`บันทึก "${foodName.trim()}" เรียบร้อยแล้ว 🌿`);
      navigate("/");
    } catch {
      toast.error("บันทึกมื้ออาหารไม่สำเร็จ ลองกดใหม่อีกครั้งนะ");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AppLayout
      isLoading={isLoading || isSubmitting}
      loadingText={
        isSubmitting
          ? "น้องไวท์มอลกำลังจดมื้อนี้ลงสมุด..."
          : "กำลังเตรียมเมนูโปรดให้ตูน..."
      }
    >
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Add New Meal</h1>
          <p className={styles.subtitle}>
            จดมื้ออาหารพร้อมสารอาหารครบ 3 หมู่ (ระบบซิงค์หลอด Macros ให้ทันที)
          </p>
        </div>
        <button
          type="button"
          className={styles.backBtn}
          onClick={() => navigate("/")}
        >
          ← กลับหน้าหลัก
        </button>
      </header>

      {/* Quick Pick Bar */}
      <section className={styles.quickPickCard}>
        <div className={styles.quickPickHead}>
          <span className={styles.quickPickTitle}>⚡ เมนูกินบ่อย / กดเติมไว</span>
          <span className={styles.quickPickHint}>จิ้มเพื่อกรอกอัตโนมัติ</span>
        </div>
        <div className={styles.presetChips}>
          {recentPresets.map((item) => (
            <button
              key={item.food_name}
              type="button"
              className={styles.presetChip}
              onClick={() => applyPreset(item)}
            >
              <span className={styles.chipName}>{item.food_name}</span>
              <span className={styles.chipCal}>{item.calories} kcal</span>
            </button>
          ))}
        </div>
      </section>

      {/* Main Form Card */}
      <form className={styles.formCard} onSubmit={handleSubmit}>
        {/* Date & Time Row */}
        <div className={styles.twoCol}>
          <div className={styles.field}>
            <label htmlFor="mealDate">วันที่บันทึก</label>
            <input
              id="mealDate"
              type="date"
              className={styles.input}
              value={mealDate}
              onChange={(e) => setMealDate(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="mealTime">
              เวลาที่ทาน <span className={styles.autoTag}>Auto มื้ออาหาร</span>
            </label>
            <input
              id="mealTime"
              type="time"
              className={styles.input}
              value={mealTime}
              onChange={(e) => handleTimeChange(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Meal Time Pill Selector */}
        <div className={styles.field}>
          <label>ช่วงมื้ออาหาร (Meal Time)</label>
          <div className={styles.mealTypeGrid}>
            {MEAL_TYPE_OPTIONS.map((opt) => {
              const active = mealType === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setMealType(opt.value)}
                  className={`${styles.mealPill} ${active ? styles.mealPillActive : ""}`}
                >
                  <span className={styles.pillEmoji}>{opt.emoji}</span>
                  <span className={styles.pillLabel}>{opt.label}</span>
                  <span className={styles.pillHint}>{opt.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Item Type Segmented Control */}
        <div className={styles.field}>
          <label>หมวดหมู่รายการ</label>
          <div className={styles.itemTypeRow}>
            {ITEM_TYPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setItemType(opt.value)}
                className={`${styles.segmentBtn} ${itemType === opt.value ? styles.segmentActive : ""
                  }`}
              >
                <span>{opt.emoji}</span> {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Food Name & Calories */}
        <div className={styles.foodRow}>
          <div className={styles.fieldGrow}>
            <label htmlFor="foodName">ชื่อเมนูอาหาร / เครื่องดื่ม</label>
            <input
              id="foodName"
              type="text"
              className={styles.input}
              placeholder="เช่น วุ้นเส้นผัดไข่อกไก่, ข้าวกะเพราอกไก่..."
              value={foodName}
              onChange={(e) => setFoodName(e.target.value)}
              required
            />
          </div>

          <div className={styles.fieldCal}>
            <label htmlFor="calories">พลังงาน (kcal)</label>
            <input
              id="calories"
              type="number"
              min="0"
              className={`${styles.input} ${styles.calInput}`}
              placeholder="350"
              value={calories}
              onChange={(e) => setCalories(e.target.value)}
              required
            />
          </div>
        </div>

        {/* Macros 3 Pastel Boxes */}
        <div className={styles.macrosBox}>
          <div className={styles.macrosHead}>
            <div>
              <strong>สารอาหารหลัก (Macros)</strong>
              <p className={styles.macrosSub}>กรอกเพื่อบวกเข้าหลอดเป้าหมายรายวันอัตโนมัติ</p>
            </div>
            {estimatedCal > 0 && (
              <button
                type="button"
                className={styles.calcBtn}
                onClick={() => setCalories(String(estimatedCal))}
                title="คำนวณจาก 4P + 4C + 9F"
              >
                ✨ คำนวณได้ ~{estimatedCal} kcal (ใช้ค่านี้)
              </button>
            )}
          </div>

          <div className={styles.macroGrid}>
            <div className={`${styles.macroCard} ${styles.macroProtein}`}>
              <label htmlFor="protein">🥩 Protein (g)</label>
              <input
                id="protein"
                type="number"
                min="0"
                step="0.5"
                placeholder="0"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
              />
            </div>

            <div className={`${styles.macroCard} ${styles.macroCarbs}`}>
              <label htmlFor="carbs">🍚 Carbs (g)</label>
              <input
                id="carbs"
                type="number"
                min="0"
                step="0.5"
                placeholder="0"
                value={carbs}
                onChange={(e) => setCarbs(e.target.value)}
              />
            </div>

            <div className={`${styles.macroCard} ${styles.macroFats}`}>
              <label htmlFor="fats">🥑 Fats (g)</label>
              <input
                id="fats"
                type="number"
                min="0"
                step="0.5"
                placeholder="0"
                value={fats}
                onChange={(e) => setFats(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Actions */}
        <div className={styles.footerActions}>
          <button
            type="button"
            className={styles.resetBtn}
            onClick={() => {
              setFoodName("");
              setCalories("");
              setProtein("");
              setCarbs("");
              setFats("");
            }}
          >
            ล้างฟอร์ม
          </button>
          <button
            type="submit"
            className={styles.submitBtn}
            disabled={isSubmitting}
          >
            {isSubmitting ? "กำลังบันทึก..." : "🌿 บันทึกมื้ออาหาร"}
          </button>
        </div>
      </form>
    </AppLayout>
  );
}