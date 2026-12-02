// frontend/src/pages/DailyLog.tsx
import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import AppLayout from "../components/AppLayout";
import MascotWidget from "../components/MascotWidget";
import CalorieRing from "../components/CalorieRing";
import WaterWaveCard from "../components/WaterWaveCard";
import styles from "./DailyLog.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";

interface MealItem {
  id: number;
  meal_date?: string;
  meal_time?: string;
  meal_type: string;
  item_type?: string;
  food_name?: string;
  name?: string;
  calories: number;
  protein?: number;
  carbs?: number;
  fats?: number;
}

interface ExerciseItem {
  id: number;
  exercise_date?: string;
  activity_name?: string;
  name?: string;
  calories_burned?: number;
  calories?: number;
}

interface UserSettings {
  cal_goal: number;
  protein_goal: number;
  carbs_goal: number;
  fats_goal: number;
  water_goal: number;
}

interface DailyMacros {
  protein: number;
  carbs: number;
  fats: number;
}

type MacroKey = "protein" | "carbs" | "fats";

const getTodayDateStr = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const MEAL_GROUPS = [
  { key: "เช้า", altKeys: ["Breakfast", "เช้า", "มื้อเช้า"], label: "มื้อเช้า", emoji: "🌅", cardClass: "mealMorning" },
  { key: "เที่ยง", altKeys: ["Lunch", "เที่ยง", "มื้อเที่ยง"], label: "มื้อเที่ยง", emoji: "☀️", cardClass: "mealLunch" },
  { key: "เย็น", altKeys: ["Dinner", "เย็น", "มื้อเย็น"], label: "มื้อเย็น", emoji: "🌙", cardClass: "mealDinner" },
  { key: "ของว่าง", altKeys: ["Snack", "ของว่าง", "เครื่องดื่ม"], label: "ของว่าง & อื่นๆ", emoji: "🍵", cardClass: "mealSnack" },
] as const;

export default function DailyLog() {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState<string>(getTodayDateStr());
  const [loading, setLoading] = useState<boolean>(true);

  const [meals, setMeals] = useState<MealItem[]>([]);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [waterGlasses, setWaterGlasses] = useState<number>(0);
  const [macros, setMacros] = useState<DailyMacros>({ protein: 0, carbs: 0, fats: 0 });
  const [settings, setSettings] = useState<UserSettings>({
    cal_goal: 1400,
    protein_goal: 140,
    carbs_goal: 150,
    fats_goal: 50,
    water_goal: 6,
  });

  // Exercise Quick Drawer
  const [showExerciseForm, setShowExerciseForm] = useState<boolean>(false);
  const [newExName, setNewExName] = useState<string>("");
  const [newExCal, setNewExCal] = useState<string>("");

  // Modal 1: Edit Meal
  const [editingMeal, setEditingMeal] = useState<MealItem | null>(null);
  const [editMealForm, setEditMealForm] = useState({
    food_name: "",
    meal_type: "เที่ยง",
    item_type: "อาหาร",
    calories: "",
    protein: "",
    carbs: "",
    fats: "",
  });

  // Modal 2: Add / Edit Macro
  const [macroModal, setMacroModal] = useState<{
    open: boolean;
    field: MacroKey;
    mode: "add" | "edit";
    value: string;
  }>({ open: false, field: "protein", mode: "add", value: "" });

  // Modal 3: Edit Exercise
  const [editingEx, setEditingEx] = useState<ExerciseItem | null>(null);
  const [editExName, setEditExName] = useState<string>("");
  const [editExCal, setEditExCal] = useState<string>("");

  const fetchDayData = useCallback(async (dateStr: string) => {
    setLoading(true);
    try {
      const [mealsRes, exRes, waterRes, macrosRes, settingsRes] = await Promise.all([
        axios.get(`${API_BASE}/api/meals?date=${dateStr}`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE}/api/exercises?date=${dateStr}`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE}/api/water?date=${dateStr}`).catch(() => ({ data: { glasses: 0 } })),
        axios.get(`${API_BASE}/api/macros?date=${dateStr}`).catch(() => ({ data: { protein: 0, carbs: 0, fats: 0 } })),
        axios.get(`${API_BASE}/api/settings`).catch(() => ({ data: null })),
      ]);

      setMeals(Array.isArray(mealsRes.data) ? mealsRes.data : []);
      setExercises(Array.isArray(exRes.data) ? exRes.data : []);
      setWaterGlasses(Number(waterRes.data?.glasses ?? waterRes.data?.cups ?? 0));
      setMacros({
        protein: Number(macrosRes.data?.protein ?? 0),
        carbs: Number(macrosRes.data?.carbs ?? 0),
        fats: Number(macrosRes.data?.fats ?? 0),
      });

      if (settingsRes.data) {
        setSettings({
          cal_goal: Number(settingsRes.data.cal_goal || 1400),
          protein_goal: Number(settingsRes.data.protein_goal || 140),
          carbs_goal: Number(settingsRes.data.carbs_goal || 150),
          fats_goal: Number(settingsRes.data.fats_goal || 50),
          water_goal: Number(settingsRes.data.water_goal || 6),
        });
      }
    } catch {
      toast.error("โหลดข้อมูลไม่สำเร็จ ลองรีเฟรชใหม่อีกครั้งนะ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDayData(selectedDate);
  }, [selectedDate, fetchDayData]);

  // Derived Totals
  const totalCalories = meals.reduce((sum, item) => sum + Number(item.calories || 0), 0);
  const totalBurned = exercises.reduce(
    (sum, item) => sum + Number(item.calories_burned ?? item.calories ?? 0),
    0
  );
  const netCalories = Math.max(totalCalories - totalBurned, 0);

  // Sync Daily Macros helper
  const saveMacrosToServer = async (next: DailyMacros) => {
    const clean: DailyMacros = {
      protein: Math.max(0, Math.round(next.protein)),
      carbs: Math.max(0, Math.round(next.carbs)),
      fats: Math.max(0, Math.round(next.fats)),
    };
    setMacros(clean);
    await axios.post(`${API_BASE}/api/macros`, {
      date: selectedDate,
      log_date: selectedDate,
      ...clean,
    });
  };

  // Water Handler
  const handleWaterChange = async (delta: number) => {
    const next = Math.max(0, waterGlasses + delta);
    setWaterGlasses(next);
    try {
      await axios.post(`${API_BASE}/api/water`, {
        date: selectedDate,
        log_date: selectedDate,
        glasses: next,
      });
      if (next === settings.water_goal && delta > 0) {
        toast.success("ดื่มน้ำครบเป้าวันนี้แล้ว! สุดยอด 💧✨");
      }
    } catch {
      setWaterGlasses(waterGlasses);
      toast.error("บันทึกน้ำดื่มไม่สำเร็จ");
    }
  };

  // Exercise Add / Edit / Delete
  const handleAddExercise = async (e: React.FormEvent) => {
    e.preventDefault();
    const cal = Number(newExCal);
    if (!newExName.trim() || cal <= 0) {
      toast.error("กรอกชื่อกิจกรรมและแคลอรี่ที่เบิร์นก่อนนะ");
      return;
    }
    try {
      await axios.post(`${API_BASE}/api/exercises`, {
        exercise_date: selectedDate,
        date: selectedDate,
        activity_name: newExName.trim(),
        calories_burned: cal,
      });
      toast.success(`บันทึกเบิร์น ${cal} kcal แล้ว 🔥`);
      setNewExName("");
      setNewExCal("");
      setShowExerciseForm(false);
      fetchDayData(selectedDate);
    } catch {
      toast.error("บันทึกการออกกำลังกายไม่สำเร็จ");
    }
  };

  const openEditExercise = (ex: ExerciseItem) => {
    setEditingEx(ex);
    setEditExName(ex.activity_name || ex.name || "");
    setEditExCal(String(ex.calories_burned ?? ex.calories ?? 0));
  };

  const handleSaveExerciseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEx) return;
    const cal = Number(editExCal);
    if (!editExName.trim() || cal <= 0) {
      toast.error("กรุณากรอกข้อมูลให้ครบ");
      return;
    }
    try {
      await axios.put(`${API_BASE}/api/exercises/${editingEx.id}`, {
        activity_name: editExName.trim(),
        calories_burned: cal,
      });
      toast.success("อัปเดตรายการออกกำลังกายแล้ว ✅");
      setEditingEx(null);
      fetchDayData(selectedDate);
    } catch {
      toast.error("แก้ไขไม่สำเร็จ");
    }
  };

  const handleDeleteExercise = async (id: number) => {
    try {
      await axios.delete(`${API_BASE}/api/exercises/${id}`);
      toast.success("ลบรายการออกกำลังกายแล้ว");
      fetchDayData(selectedDate);
    } catch {
      toast.error("ลบไม่สำเร็จ");
    }
  };

  // Meal Edit / Delete (Auto-sync Macros 300%)
  const openEditMeal = (meal: MealItem) => {
    setEditingMeal(meal);
    setEditMealForm({
      food_name: meal.food_name || meal.name || "",
      meal_type: meal.meal_type || "เที่ยง",
      item_type: meal.item_type || "อาหาร",
      calories: String(meal.calories ?? 0),
      protein: String(meal.protein ?? 0),
      carbs: String(meal.carbs ?? 0),
      fats: String(meal.fats ?? 0),
    });
  };

  const handleSaveMealEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMeal) return;

    const nextCal = Number(editMealForm.calories || 0);
    const nextP = Number(editMealForm.protein || 0);
    const nextC = Number(editMealForm.carbs || 0);
    const nextF = Number(editMealForm.fats || 0);

    try {
      await axios.put(`${API_BASE}/api/meals/${editingMeal.id}`, {
        food_name: editMealForm.food_name.trim(),
        meal_type: editMealForm.meal_type,
        item_type: editMealForm.item_type,
        calories: nextCal,
        protein: nextP,
        carbs: nextC,
        fats: nextF,
      });

      const deltaP = nextP - Number(editingMeal.protein || 0);
      const deltaC = nextC - Number(editingMeal.carbs || 0);
      const deltaF = nextF - Number(editingMeal.fats || 0);

      if (deltaP !== 0 || deltaC !== 0 || deltaF !== 0) {
        await saveMacrosToServer({
          protein: macros.protein + deltaP,
          carbs: macros.carbs + deltaC,
          fats: macros.fats + deltaF,
        });
      }

      toast.success("แก้ไขมื้ออาหารเรียบร้อย ✨");
      setEditingMeal(null);
      fetchDayData(selectedDate);
    } catch {
      toast.error("แก้ไขมื้ออาหารไม่สำเร็จ");
    }
  };

  const handleDeleteMeal = async (meal: MealItem) => {
    try {
      await axios.delete(`${API_BASE}/api/meals/${meal.id}`);
      const mealP = Number(meal.protein || 0);
      const mealC = Number(meal.carbs || 0);
      const mealF = Number(meal.fats || 0);

      if (mealP > 0 || mealC > 0 || mealF > 0) {
        await saveMacrosToServer({
          protein: macros.protein - mealP,
          carbs: macros.carbs - mealC,
          fats: macros.fats - mealF,
        });
      }

      toast.success("ลบมื้ออาหารและหักยอดสารอาหารแล้ว");
      fetchDayData(selectedDate);
    } catch {
      toast.error("ลบมื้ออาหารไม่สำเร็จ");
    }
  };

  // Macro Modal Handlers
  const openMacroModal = (field: MacroKey, mode: "add" | "edit") => {
    setMacroModal({
      open: true,
      field,
      mode,
      value: mode === "edit" ? String(macros[field]) : "",
    });
  };

  const handleConfirmMacro = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(macroModal.value);
    if (Number.isNaN(num) || num < 0) {
      toast.error("กรุณากรอกตัวเลขที่ถูกต้อง");
      return;
    }

    const updatedValue =
      macroModal.mode === "add" ? macros[macroModal.field] + num : num;

    try {
      await saveMacrosToServer({
        ...macros,
        [macroModal.field]: updatedValue,
      });
      toast.success(
        macroModal.mode === "add"
          ? `บวกเพิ่ม ${num}g เรียบร้อย 💚`
          : `อัปเดตยอดเป็น ${num}g แล้ว ✅`
      );
      setMacroModal((prev) => ({ ...prev, open: false }));
    } catch {
      toast.error("อัปเดตสารอาหารไม่สำเร็จ");
    }
  };

  const macroConfigs: Array<{
    key: MacroKey;
    label: string;
    current: number;
    goal: number;
    color: string;
    bg: string;
  }> = [
      {
        key: "protein",
        label: "Protein",
        current: macros.protein,
        goal: settings.protein_goal,
        color: "#2bb67d",
        bg: "#e7f8ef",
      },
      {
        key: "carbs",
        label: "Carbs",
        current: macros.carbs,
        goal: settings.carbs_goal,
        color: "#38bdf8",
        bg: "#eef7ff",
      },
      {
        key: "fats",
        label: "Fats",
        current: macros.fats,
        goal: settings.fats_goal,
        color: "#f59e0b",
        bg: "#fff6e6",
      },
    ];

  const getMealsForGroup = (altKeys: readonly string[], isFallbackGroup: boolean) => {
    const allKnown: readonly string[] = MEAL_GROUPS.slice(0, 3).flatMap((g) => [...g.altKeys]);
    return meals.filter((m) => {
      const t = (m.meal_type || "").trim();
      if (isFallbackGroup) {
        return altKeys.includes(t) || !allKnown.includes(t);
      }
      return altKeys.includes(t);
    });
  };

  const macroLabelMap: Record<MacroKey, string> = {
    protein: "โปรตีน (Protein)",
    carbs: "คาร์โบไฮเดรต (Carbs)",
    fats: "ไขมัน (Fats)",
  };

  return (
    <AppLayout isLoading={loading} loadingText="น้องไวท์มอลกำลังดึงบันทึกประจำวัน...">
      {/* Header + Date Switcher */}
      <header className={styles.headerBar}>
        <div>
          <h1 className={styles.pageTitle}>Daily Dashboard</h1>
          <p className={styles.pageSub}>สรุปพลังงาน สารอาหาร และกิจกรรมวันนี้</p>
        </div>

        <div className={styles.dateGroup}>
          <input
            type="date"
            className={styles.dateInput}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />
          {selectedDate !== getTodayDateStr() && (
            <button
              type="button"
              className={styles.todayBtn}
              onClick={() => setSelectedDate(getTodayDateStr())}
            >
              วันนี้
            </button>
          )}
        </div>
      </header>

      {/* Interactive Mascot */}
      <MascotWidget
        netCalories={netCalories}
        calGoal={settings.cal_goal}
        protein={macros.protein}
        proteinGoal={settings.protein_goal}
        waterGlasses={waterGlasses}
        burnedCalories={totalBurned}
      />

      {/* Top Quick KPI Strip */}
      <section className={styles.topStatsGrid}>
        <div className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statIcon}>🥗</span>
            <span className={styles.statTitle}>แคลอรี่ที่กิน</span>
          </div>
          <strong className={styles.statBig}>{totalCalories.toLocaleString()}</strong>
          <span className={styles.statSub}>{meals.length} รายการวันนี้</span>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statIcon}>🔥</span>
            <span className={styles.statTitle}>แคลอรี่ที่เบิร์น</span>
            <button
              type="button"
              className={styles.logExToggleBtn}
              onClick={() => setShowExerciseForm((prev) => !prev)}
            >
              {showExerciseForm ? "ปิด" : "+ Log"}
            </button>
          </div>
          <strong className={styles.statBig}>{totalBurned.toLocaleString()}</strong>
          <span className={styles.statSub}>{exercises.length} กิจกรรม</span>
        </div>

        <div className={styles.statCard}>
          <div className={styles.statTop}>
            <span className={styles.statIcon}>🥩</span>
            <span className={styles.statTitle}>โปรตีนสะสม</span>
          </div>
          <strong className={styles.statBig}>
            {macros.protein}
            <small> / {settings.protein_goal}g</small>
          </strong>
          <span className={styles.statSub}>
            {macros.protein >= settings.protein_goal ? "ถึงเป้าแล้ว 🏆" : "อีกนิดเดียว สู้ๆ!"}
          </span>
        </div>
      </section>

      {/* Expandable Inline Exercise Logger */}
      {showExerciseForm && (
        <form className={styles.exerciseDrawer} onSubmit={handleAddExercise}>
          <input
            type="text"
            className={styles.exInput}
            placeholder="ชื่อกิจกรรม เช่น วิ่งโซน 2, บอดี้เวท..."
            value={newExName}
            onChange={(e) => setNewExName(e.target.value)}
          />
          <input
            type="number"
            className={styles.exInputSmall}
            placeholder="แคลที่เบิร์น (kcal)"
            value={newExCal}
            onChange={(e) => setNewExCal(e.target.value)}
          />
          <button type="submit" className={styles.exSubmitBtn}>
            บันทึกเบิร์น 🔥
          </button>
        </form>
      )}

      {/* Main Bento Grid: Ring + Macros | Wavy Water + Quick Add */}
      <section className={styles.bentoGrid}>
        <div className={styles.leftCol}>
          <CalorieRing
            consumed={totalCalories}
            burned={totalBurned}
            goal={settings.cal_goal}
          />
        </div>

        <div className={styles.rightCol}>
          <WaterWaveCard
            glasses={waterGlasses}
            goal={settings.water_goal}
            onChange={handleWaterChange}
          />

          {/* 3-Color Macros Card */}
          <div className={styles.macrosCard}>
            <div className={styles.sectionHeader}>
              <h3 className={styles.sectionTitle}>Daily Macros</h3>
              <span className={styles.sectionHint}>เป้าหมายจาก Settings</span>
            </div>

            <div className={styles.macroList}>
              {macroConfigs.map((m) => {
                const pct = m.goal > 0 ? Math.min((m.current / m.goal) * 100, 100) : 0;
                return (
                  <div key={m.key} className={styles.macroItem}>
                    <div className={styles.macroTop}>
                      <div className={styles.macroNameWrap}>
                        <span
                          className={styles.macroDot}
                          style={{ backgroundColor: m.color }}
                        />
                        <span className={styles.macroLabel}>{m.label}</span>
                        <span className={styles.macroNums}>
                          <strong>{m.current}g</strong> / {m.goal}g
                        </span>
                      </div>

                      <div className={styles.macroActions}>
                        <button
                          type="button"
                          className={styles.miniAddBtn}
                          onClick={() => openMacroModal(m.key, "add")}
                        >
                          +Add
                        </button>
                        <button
                          type="button"
                          className={styles.miniEditBtn}
                          onClick={() => openMacroModal(m.key, "edit")}
                        >
                          Edit
                        </button>
                      </div>
                    </div>

                    <div className={styles.barTrack} style={{ backgroundColor: m.bg }}>
                      <div
                        className={styles.barFill}
                        style={{ width: `${pct}%`, backgroundColor: m.color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Direct Add Meal CTA */}
          <div className={styles.ctaCard}>
            <div>
              <strong>พร้อมจดมื้อถัดไปหรือยัง?</strong>
              <p className={styles.ctaText}>ระบบเลือกช่วงมื้ออาหารให้อัตโนมัติตามเวลา</p>
            </div>
            <button
              type="button"
              className={styles.addMealBtn}
              onClick={() => navigate("/add-meal")}
            >
              ＋ Add New Meal
            </button>
          </div>
        </div>
      </section>

      {/* Pastel Meal Cards & Workout Card */}
      <section className={styles.mealsSection}>
        <div className={styles.sectionHeader}>
          <h2 className={styles.sectionHeading}>บันทึกมื้ออาหาร & การออกกำลังกาย</h2>
        </div>

        <div className={styles.mealsGrid}>
          {MEAL_GROUPS.map((group, idx) => {
            const items = getMealsForGroup(group.altKeys, idx === 3);
            const groupTotal = items.reduce((sum, i) => sum + Number(i.calories || 0), 0);

            return (
              <div
                key={group.key}
                className={`${styles.mealCard} ${styles[group.cardClass]}`}
              >
                <div className={styles.mealCardHead}>
                  <div className={styles.mealTitleGroup}>
                    <span className={styles.mealEmoji}>{group.emoji}</span>
                    <h3 className={styles.mealTitle}>{group.label}</h3>
                  </div>
                  <span className={styles.mealTotalBadge}>
                    {groupTotal.toLocaleString()} kcal
                  </span>
                </div>

                {items.length === 0 ? (
                  <p className={styles.emptyText}>ยังไม่ได้บันทึกมื้อนี้</p>
                ) : (
                  <ul className={styles.mealList}>
                    {items.map((meal) => (
                      <li key={meal.id} className={styles.mealRow}>
                        <div className={styles.mealInfo}>
                          <span className={styles.mealName}>
                            {meal.food_name || meal.name}
                          </span>
                          {(Number(meal.protein || 0) > 0 ||
                            Number(meal.carbs || 0) > 0 ||
                            Number(meal.fats || 0) > 0) && (
                              <div className={styles.mealMacroTags}>
                                <span className={styles.tagP}>P {meal.protein ?? 0}g</span>
                                <span className={styles.tagC}>C {meal.carbs ?? 0}g</span>
                                <span className={styles.tagF}>F {meal.fats ?? 0}g</span>
                              </div>
                            )}
                        </div>

                        <div className={styles.mealRight}>
                          <span className={styles.mealCal}>
                            {Number(meal.calories).toLocaleString()}
                          </span>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            onClick={() => openEditMeal(meal)}
                            title="แก้ไขรายการ"
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            className={`${styles.iconBtn} ${styles.deleteBtn}`}
                            onClick={() => handleDeleteMeal(meal)}
                            title="ลบรายการ"
                          >
                            🗑️
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })}

          {/* Pastel Rose Workout Card */}
          <div className={`${styles.mealCard} ${styles.mealWorkout}`}>
            <div className={styles.mealCardHead}>
              <div className={styles.mealTitleGroup}>
                <span className={styles.mealEmoji}>🔥</span>
                <h3 className={styles.mealTitle}>Workout Burned</h3>
              </div>
              <span className={styles.mealTotalBadge}>
                -{totalBurned.toLocaleString()} kcal
              </span>
            </div>

            {exercises.length === 0 ? (
              <p className={styles.emptyText}>ยังไม่มีบันทึกการออกกำลังกายวันนี้</p>
            ) : (
              <ul className={styles.mealList}>
                {exercises.map((ex) => (
                  <li key={ex.id} className={styles.mealRow}>
                    <div className={styles.mealInfo}>
                      <span className={styles.mealName}>
                        {ex.activity_name || ex.name}
                      </span>
                    </div>
                    <div className={styles.mealRight}>
                      <span className={styles.mealCal}>
                        -{Number(ex.calories_burned ?? ex.calories ?? 0).toLocaleString()}
                      </span>
                      <button
                        type="button"
                        className={styles.iconBtn}
                        onClick={() => openEditExercise(ex)}
                        title="แก้ไขการออกกำลังกาย"
                      >
                        ✏️
                      </button>
                      <button
                        type="button"
                        className={`${styles.iconBtn} ${styles.deleteBtn}`}
                        onClick={() => handleDeleteExercise(ex.id)}
                        title="ลบการออกกำลังกาย"
                      >
                        🗑️
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* ===== MODAL 1: Edit Meal ===== */}
      {editingMeal && (
        <div className={styles.modalBackdrop} onClick={() => setEditingMeal(null)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>✏️ แก้ไขมื้ออาหาร</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setEditingMeal(null)}
              >
                ✕
              </button>
            </div>

            <form className={styles.formGrid} onSubmit={handleSaveMealEdit}>
              <div className={styles.formGroup}>
                <label>ชื่ออาหาร</label>
                <input
                  className={styles.input}
                  value={editMealForm.food_name}
                  onChange={(e) =>
                    setEditMealForm({ ...editMealForm, food_name: e.target.value })
                  }
                  required
                />
              </div>

              <div className={styles.twoCol}>
                <div className={styles.formGroup}>
                  <label>ช่วงมื้อ</label>
                  <select
                    className={styles.select}
                    value={editMealForm.meal_type}
                    onChange={(e) =>
                      setEditMealForm({ ...editMealForm, meal_type: e.target.value })
                    }
                  >
                    <option value="เช้า">เช้า</option>
                    <option value="เที่ยง">เที่ยง</option>
                    <option value="เย็น">เย็น</option>
                    <option value="ของว่าง">ของว่าง</option>
                  </select>
                </div>

                <div className={styles.formGroup}>
                  <label>ประเภท</label>
                  <select
                    className={styles.select}
                    value={editMealForm.item_type}
                    onChange={(e) =>
                      setEditMealForm({ ...editMealForm, item_type: e.target.value })
                    }
                  >
                    <option value="อาหาร">อาหาร</option>
                    <option value="เครื่องดื่ม">เครื่องดื่ม</option>
                    <option value="ขนม">ขนม</option>
                  </select>
                </div>
              </div>

              <div className={styles.formGroup}>
                <label>แคลอรี่ (kcal)</label>
                <input
                  type="number"
                  className={styles.input}
                  value={editMealForm.calories}
                  onChange={(e) =>
                    setEditMealForm({ ...editMealForm, calories: e.target.value })
                  }
                  required
                />
              </div>

              <div className={styles.macroInputRow}>
                <div className={styles.formGroup}>
                  <label>Protein (g)</label>
                  <input
                    type="number"
                    className={styles.input}
                    value={editMealForm.protein}
                    onChange={(e) =>
                      setEditMealForm({ ...editMealForm, protein: e.target.value })
                    }
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Carbs (g)</label>
                  <input
                    type="number"
                    className={styles.input}
                    value={editMealForm.carbs}
                    onChange={(e) =>
                      setEditMealForm({ ...editMealForm, carbs: e.target.value })
                    }
                  />
                </div>
                <div className={styles.formGroup}>
                  <label>Fats (g)</label>
                  <input
                    type="number"
                    className={styles.input}
                    value={editMealForm.fats}
                    onChange={(e) =>
                      setEditMealForm({ ...editMealForm, fats: e.target.value })
                    }
                  />
                </div>
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setEditingMeal(null)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className={styles.saveBtn}>
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODAL 2: Add / Edit Macro ===== */}
      {macroModal.open && (
        <div
          className={styles.modalBackdrop}
          onClick={() => setMacroModal((prev) => ({ ...prev, open: false }))}
        >
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>
                {macroModal.mode === "add" ? "＋ เพิ่ม" : "✏️ แก้ไขยอดรวม"}{" "}
                {macroLabelMap[macroModal.field]}
              </h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setMacroModal((prev) => ({ ...prev, open: false }))}
              >
                ✕
              </button>
            </div>

            <form className={styles.formGrid} onSubmit={handleConfirmMacro}>
              <div className={styles.formGroup}>
                <label>
                  {macroModal.mode === "add"
                    ? `ปริมาณที่ต้องการบวกเพิ่ม (ปัจจุบัน ${macros[macroModal.field]}g)`
                    : "กรอกยอดรวมใหม่ของวันนี้ (กรัม)"}
                </label>
                <input
                  type="number"
                  className={styles.input}
                  placeholder="เช่น 25"
                  value={macroModal.value}
                  onChange={(e) =>
                    setMacroModal((prev) => ({ ...prev, value: e.target.value }))
                  }
                  autoFocus
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setMacroModal((prev) => ({ ...prev, open: false }))}
                >
                  ยกเลิก
                </button>
                <button type="submit" className={styles.saveBtn}>
                  {macroModal.mode === "add" ? "บวกเพิ่มเลย" : "บันทึกยอดใหม่"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== MODAL 3: Edit Exercise ===== */}
      {editingEx && (
        <div className={styles.modalBackdrop} onClick={() => setEditingEx(null)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>🔥 แก้ไขการออกกำลังกาย</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setEditingEx(null)}
              >
                ✕
              </button>
            </div>

            <form className={styles.formGrid} onSubmit={handleSaveExerciseEdit}>
              <div className={styles.formGroup}>
                <label>ชื่อกิจกรรม</label>
                <input
                  className={styles.input}
                  value={editExName}
                  onChange={(e) => setEditExName(e.target.value)}
                  required
                />
              </div>

              <div className={styles.formGroup}>
                <label>แคลอรี่ที่เบิร์น (kcal)</label>
                <input
                  type="number"
                  className={styles.input}
                  value={editExCal}
                  onChange={(e) => setEditExCal(e.target.value)}
                  required
                />
              </div>

              <div className={styles.modalActions}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setEditingEx(null)}
                >
                  ยกเลิก
                </button>
                <button type="submit" className={styles.saveBtn}>
                  บันทึกการแก้ไข
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppLayout>
  );
}