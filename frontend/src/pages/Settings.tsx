// frontend/src/pages/Settings.tsx
import { useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import AppLayout from "../components/AppLayout";
import styles from "./Settings.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";

interface SettingsForm {
  cal_goal: string;
  protein_goal: string;
  carbs_goal: string;
  fats_goal: string;
  water_goal: string;
  current_weight: string;
  target_weight: string;
}

const GOAL_PRESETS = [
  {
    name: "🔥 โหมดลีน (1,400 kcal)",
    desc: "คุมแคลเข้ม + โปรตีนสูง",
    values: { cal_goal: "1400", protein_goal: "130", carbs_goal: "120", fats_goal: "44", water_goal: "6" },
  },
  {
    name: "🌿 โหมดสมดุล (1,600 kcal)",
    desc: "ลดแบบยั่งยืน มีแรงวิ่ง",
    values: { cal_goal: "1600", protein_goal: "140", carbs_goal: "150", fats_goal: "49", water_goal: "6" },
  },
  {
    name: "💪 โหมดปั้นกล้าม (1,850 kcal)",
    desc: "เติมคาร์บ+โปรตีนซ่อมกล้ามเนื้อ",
    values: { cal_goal: "1850", protein_goal: "150", carbs_goal: "195", fats_goal: "52", water_goal: "7" },
  },
];

export default function Settings() {
  const [form, setForm] = useState<SettingsForm>({
    cal_goal: "1400",
    protein_goal: "140",
    carbs_goal: "150",
    fats_goal: "50",
    water_goal: "6",
    current_weight: "80",
    target_weight: "73",
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  useEffect(() => {
    const fetchSettings = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${API_BASE}/api/settings`);
        if (res.data) {
          setForm({
            cal_goal: String(res.data.cal_goal ?? 1400),
            protein_goal: String(res.data.protein_goal ?? 140),
            carbs_goal: String(res.data.carbs_goal ?? 150),
            fats_goal: String(res.data.fats_goal ?? 50),
            water_goal: String(res.data.water_goal ?? 6),
            current_weight: String(res.data.current_weight ?? 80),
            target_weight: String(res.data.target_weight ?? 73),
          });
        }
      } catch {
        toast.error("ดึงข้อมูลการตั้งค่าไม่สำเร็จ ใช้ค่าเริ่มต้นชั่วคราว");
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const updateField = (key: keyof SettingsForm, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const applyPreset = (preset: (typeof GOAL_PRESETS)[number]) => {
    setForm((prev) => ({ ...prev, ...preset.values }));
    toast.success(`ใช้ค่าแนะนำ "${preset.name}" แล้ว (อย่าลืมกดบันทึกนะ)`);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await axios.post(`${API_BASE}/api/settings`, {
        cal_goal: Number(form.cal_goal || 1400),
        protein_goal: Number(form.protein_goal || 140),
        carbs_goal: Number(form.carbs_goal || 150),
        fats_goal: Number(form.fats_goal || 50),
        water_goal: Number(form.water_goal || 6),
        current_weight: Number(form.current_weight || 0),
        target_weight: Number(form.target_weight || 0),
      });
      toast.success("บันทึกการตั้งค่าเป้าหมายเรียบร้อยแล้ว ✨");
    } catch {
      toast.error("บันทึกการตั้งค่าไม่สำเร็จ ลองใหม่อีกครั้งนะ");
    } finally {
      setSaving(false);
    }
  };

  // Live Preview Calculations
  const pCal = Math.max(0, Number(form.protein_goal || 0)) * 4;
  const cCal = Math.max(0, Number(form.carbs_goal || 0)) * 4;
  const fCal = Math.max(0, Number(form.fats_goal || 0)) * 9;
  const totalMacroCal = pCal + cCal + fCal;

  const pPct = totalMacroCal > 0 ? Math.round((pCal / totalMacroCal) * 100) : 0;
  const cPct = totalMacroCal > 0 ? Math.round((cCal / totalMacroCal) * 100) : 0;
  const fPct = totalMacroCal > 0 ? Math.max(0, 100 - pPct - cPct) : 0;

  const waterGlasses = Math.max(0, Number(form.water_goal || 0));
  const waterLiters = (waterGlasses * 0.65).toFixed(2);
  const waterOz = waterGlasses * 22;

  const curW = Number(form.current_weight || 0);
  const tarW = Number(form.target_weight || 0);
  const weightDiff = curW - tarW;

  return (
    <AppLayout
      isLoading={loading || saving}
      loadingText={
        saving
          ? "กำลังบันทึกเป้าหมายใหม่ลงฐานข้อมูล..."
          : "กำลังโหลดการตั้งค่าส่วนตัว..."
      }
    >
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Goal Settings</h1>
          <p className={styles.subtitle}>
            ปรับเป้าหมายแคลอรี่ สารอาหาร น้ำดื่ม และน้ำหนักให้ตรงกับแผนของตูน
          </p>
        </div>
      </header>

      {/* Preset Strip */}
      <section className={styles.presetGrid}>
        {GOAL_PRESETS.map((preset) => (
          <button
            key={preset.name}
            type="button"
            className={styles.presetCard}
            onClick={() => applyPreset(preset)}
          >
            <strong>{preset.name}</strong>
            <span>{preset.desc}</span>
          </button>
        ))}
      </section>

      <form className={styles.layoutGrid} onSubmit={handleSave}>
        {/* Left: Nutrition & Hydration Goals */}
        <div className={styles.card}>
          <div className={styles.cardHead}>
            <span className={styles.cardIcon}>🥗</span>
            <div>
              <h2>เป้าหมายโภชนาการประจำวัน</h2>
              <p>ใช้คำนวณวงแหวน Net Calories และหลอด 3 สารอาหาร</p>
            </div>
          </div>

          <div className={styles.twoCol}>
            <div className={styles.field}>
              <label htmlFor="calGoal">เป้าหมายแคลอรี่ (kcal / วัน)</label>
              <input
                id="calGoal"
                type="number"
                min="800"
                className={`${styles.input} ${styles.highlightInput}`}
                value={form.cal_goal}
                onChange={(e) => updateField("cal_goal", e.target.value)}
                required
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="waterGoal">เป้าหมายน้ำดื่ม (แก้ว / วัน)</label>
              <input
                id="waterGoal"
                type="number"
                min="1"
                className={styles.input}
                value={form.water_goal}
                onChange={(e) => updateField("water_goal", e.target.value)}
                required
              />
              <span className={styles.helperText}>
                เทียบเท่า {waterOz} oz หรือ {waterLiters} ลิตร/วัน
              </span>
            </div>
          </div>

          <div className={styles.macroInputs}>
            <div className={`${styles.macroField} ${styles.toneMint}`}>
              <label htmlFor="proteinGoal">🥩 Protein (g)</label>
              <input
                id="proteinGoal"
                type="number"
                min="0"
                value={form.protein_goal}
                onChange={(e) => updateField("protein_goal", e.target.value)}
                required
              />
            </div>

            <div className={`${styles.macroField} ${styles.toneSky}`}>
              <label htmlFor="carbsGoal">🍚 Carbs (g)</label>
              <input
                id="carbsGoal"
                type="number"
                min="0"
                value={form.carbs_goal}
                onChange={(e) => updateField("carbs_goal", e.target.value)}
                required
              />
            </div>

            <div className={`${styles.macroField} ${styles.tonePeach}`}>
              <label htmlFor="fatsGoal">🥑 Fats (g)</label>
              <input
                id="fatsGoal"
                type="number"
                min="0"
                value={form.fats_goal}
                onChange={(e) => updateField("fats_goal", e.target.value)}
                required
              />
            </div>
          </div>

          {/* Live Stacked Ratio Preview */}
          <div className={styles.ratioBox}>
            <div className={styles.ratioTop}>
              <span>สัดส่วนพลังงานจาก Macros</span>
              <strong>{totalMacroCal.toLocaleString()} kcal</strong>
            </div>

            <div className={styles.ratioBar}>
              <div className={styles.ratioP} style={{ width: `${pPct}%` }} />
              <div className={styles.ratioC} style={{ width: `${cPct}%` }} />
              <div className={styles.ratioF} style={{ width: `${fPct}%` }} />
            </div>

            <div className={styles.ratioLegend}>
              <span>
                <i className={styles.dotP} /> Protein {pPct}%
              </span>
              <span>
                <i className={styles.dotC} /> Carbs {cPct}%
              </span>
              <span>
                <i className={styles.dotF} /> Fats {fPct}%
              </span>
            </div>
          </div>
        </div>

        {/* Right: Weight Goals + Save Action */}
        <div className={styles.rightStack}>
          <div className={styles.card}>
            <div className={styles.cardHead}>
              <span className={styles.cardIcon}>⚖️</span>
              <div>
                <h2>เป้าหมายน้ำหนักตัว</h2>
                <p>เชื่อมอัตโนมัติกับหน้า Weight Tracker</p>
              </div>
            </div>

            <div className={styles.twoCol}>
              <div className={styles.field}>
                <label htmlFor="curWeight">น้ำหนักปัจจุบัน (kg)</label>
                <input
                  id="curWeight"
                  type="number"
                  step="0.1"
                  className={styles.input}
                  value={form.current_weight}
                  onChange={(e) => updateField("current_weight", e.target.value)}
                />
              </div>

              <div className={styles.field}>
                <label htmlFor="tarWeight">น้ำหนักเป้าหมาย (kg)</label>
                <input
                  id="tarWeight"
                  type="number"
                  step="0.1"
                  className={styles.input}
                  value={form.target_weight}
                  onChange={(e) => updateField("target_weight", e.target.value)}
                />
              </div>
            </div>

            <div className={styles.weightSummary}>
              <div className={styles.weightBadge}>
                {weightDiff > 0 ? (
                  <>
                    <span>เหลืออีก</span>
                    <strong>{weightDiff.toFixed(1)} kg</strong>
                    <span>ก็จะถึงเป้า {tarW} kg แล้ว! 🏁</span>
                  </>
                ) : weightDiff < 0 ? (
                  <>
                    <span>เป้าหมายเพิ่มน้ำหนักอีก</span>
                    <strong>{Math.abs(weightDiff).toFixed(1)} kg</strong>
                    <span>สู่ {tarW} kg 💪</span>
                  </>
                ) : (
                  <strong>ถึงน้ำหนักเป้าหมายเรียบร้อยแล้ว! 🏆</strong>
                )}
              </div>
            </div>
          </div>

          <button type="submit" className={styles.saveBtn} disabled={saving}>
            {saving ? "กำลังบันทึก..." : "💾 บันทึกการตั้งค่าทั้งหมด"}
          </button>
        </div>
      </form>
    </AppLayout>
  );
}