// frontend/src/pages/Trends.tsx
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  AreaChart,
  Bar,
  Line,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
} from "recharts";
import AppLayout from "../components/AppLayout";
import styles from "./Trends.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";

interface RawCalendarResponse {
  meals?: Array<Record<string, unknown>>;
  exercises?: Array<Record<string, unknown>>;
  water?: Array<Record<string, unknown>>;
  macros?: Array<Record<string, unknown>>;
  protein?: Array<Record<string, unknown>>;
}

interface DayMetric {
  dateKey: string;
  shortLabel: string;
  calories: number;
  burned: number;
  net: number;
  protein: number;
  carbs: number;
  fats: number;
  water: number;
}

interface PeriodSummary {
  label: string;
  avgCal: number;
  totalCal: number;
  avgBurned: number;
  daysLogged: number;
}

interface GoalSettings {
  cal_goal: number;
  protein_goal: number;
  carbs_goal: number;
  fats_goal: number;
  water_goal: number;
}

type TrendSection = "all" | "7days" | "30days" | "period";

interface TooltipEntry {
  name?: string;
  value?: number | string;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: TooltipEntry[];
  label?: string;
}

const normalizeDateKey = (raw: unknown): string => {
  if (!raw) return "";
  const str = String(raw);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10);
  }
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "";
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatDateKey = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatShortThaiDate = (dateKey: string): string => {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  return `${Number(parts[2])}/${Number(parts[1])}`;
};

const THAI_MONTH_SHORT = [
  "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
  "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
];

// Custom Tooltip สำหรับกราฟน้ำดื่ม (โชว์ แก้ว / oz / ลิตร)
function WaterCustomTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const glasses = Number(payload[0]?.value ?? 0);
  const oz = glasses * 22;
  const liters = (glasses * 0.65).toFixed(2);

  return (
    <div className={styles.customTooltip}>
      <p className={styles.tooltipTitle}>📅 วันที่ {label}</p>
      <p className={styles.tooltipRow}>
        <span>💧 ดื่มไป:</span>
        <strong>{glasses} แก้ว</strong>
      </p>
      <p className={styles.tooltipRow}>
        <span>🥤 เทียบเท่า:</span>
        <strong>{oz} oz / {liters} ลิตร</strong>
      </p>
    </div>
  );
}

// Custom Tooltip โทน Pastel กลางสำหรับกราฟทั่วไป
function PastelTooltip({ active, payload, label }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className={styles.customTooltip}>
      <p className={styles.tooltipTitle}>{label}</p>
      {payload.map((entry: TooltipEntry, idx: number) => (
        <p key={`${entry.name ?? "val"}-${idx}`} className={styles.tooltipRow}>
          <span className={styles.tooltipDotWrap}>
            <i
              className={styles.tooltipDot}
              style={{ backgroundColor: entry.color || "#2bb67d" }}
            />
            {entry.name}:
          </span>
          <strong>{Number(entry.value ?? 0).toLocaleString()}</strong>
        </p>
      ))}
    </div>
  );
}

export default function Trends() {
  const [loading, setLoading] = useState<boolean>(true);
  const [activeTab, setActiveTab] = useState<TrendSection>("all");
  const [dailyMap, setDailyMap] = useState<Record<string, DayMetric>>({});
  const [goals, setGoals] = useState<GoalSettings>({
    cal_goal: 1400,
    protein_goal: 140,
    carbs_goal: 150,
    fats_goal: 50,
    water_goal: 6,
  });

  useEffect(() => {
    const fetchTrendsData = async () => {
      setLoading(true);
      try {
        const [calRes, settingsRes] = await Promise.all([
          axios.get<RawCalendarResponse>(`${API_BASE}/api/calendar`),
          axios.get(`${API_BASE}/api/settings`).catch(() => ({ data: null })),
        ]);

        if (settingsRes.data) {
          setGoals({
            cal_goal: Number(settingsRes.data.cal_goal || 1400),
            protein_goal: Number(settingsRes.data.protein_goal || 140),
            carbs_goal: Number(settingsRes.data.carbs_goal || 150),
            fats_goal: Number(settingsRes.data.fats_goal || 50),
            water_goal: Number(settingsRes.data.water_goal || 6),
          });
        }

        const raw = calRes.data || {};
        const map: Record<string, DayMetric> = {};

        const ensureDay = (dateKey: string): DayMetric => {
          if (!map[dateKey]) {
            map[dateKey] = {
              dateKey,
              shortLabel: formatShortThaiDate(dateKey),
              calories: 0,
              burned: 0,
              net: 0,
              protein: 0,
              carbs: 0,
              fats: 0,
              water: 0,
            };
          }
          return map[dateKey];
        };

        // 1. Meals (บังคับ Number(...) กัน string concat)
        (raw.meals || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.meal_date ?? row.log_date);
          if (!key) return;
          const day = ensureDay(key);
          day.calories += Number(row.total_calories ?? row.calories ?? 0);
        });

        // 2. Exercises
        (raw.exercises || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.exercise_date ?? row.log_date);
          if (!key) return;
          const day = ensureDay(key);
          day.burned += Number(row.total_burned ?? row.calories_burned ?? row.calories ?? 0);
        });

        // 3. Water
        (raw.water || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.log_date);
          if (!key) return;
          const day = ensureDay(key);
          day.water = Number(row.glasses ?? row.cups ?? 0);
        });

        // 4. Legacy Protein table (fallback)
        (raw.protein || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.log_date);
          if (!key) return;
          const day = ensureDay(key);
          const grams = Number(row.protein ?? row.grams ?? 0);
          if (grams > day.protein) day.protein = grams;
        });

        // 5. Macros table (priority สูงสุด)
        (raw.macros || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.log_date);
          if (!key) return;
          const day = ensureDay(key);
          const p = Number(row.protein ?? 0);
          const c = Number(row.carbs ?? 0);
          const f = Number(row.fats ?? 0);
          if (p > 0 || day.protein === 0) day.protein = p;
          day.carbs = c;
          day.fats = f;
        });

        Object.values(map).forEach((d: DayMetric) => {
          d.net = Math.max(d.calories - d.burned, 0);
        });

        setDailyMap(map);
      } catch {
        toast.error("ดึงข้อมูลสถิติไม่สำเร็จ ลองรีเฟรชใหม่อีกครั้งนะ");
      } finally {
        setLoading(false);
      }
    };

    fetchTrendsData();
  }, []);

  // สร้าง Timeline ตามปฏิทินจริง (แก้ปัญหาข้ามเดือน 100%)
  const buildTimeline = (daysCount: number): DayMetric[] => {
    const today = new Date();
    const list: DayMetric[] = [];
    for (let i = daysCount - 1; i >= 0; i -= 1) {
      const d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i);
      const key = formatDateKey(d);
      if (dailyMap[key]) {
        list.push(dailyMap[key]);
      } else {
        list.push({
          dateKey: key,
          shortLabel: formatShortThaiDate(key),
          calories: 0,
          burned: 0,
          net: 0,
          protein: 0,
          carbs: 0,
          fats: 0,
          water: 0,
        });
      }
    }
    return list;
  };

  const last7DaysTrend = useMemo(() => buildTimeline(7), [dailyMap]);
  const last30DaysTrend = useMemo(() => buildTimeline(30), [dailyMap]);

  // สรุปรายสัปดาห์ (4 สัปดาห์ล่าสุด: เฉลี่ย + ยอดรวม)
  const weeklySummaries = useMemo<PeriodSummary[]>(() => {
    const last28 = buildTimeline(28);
    const weeks: PeriodSummary[] = [];
    for (let w = 0; w < 4; w += 1) {
      const slice = last28.slice(w * 7, w * 7 + 7);
      const loggedDays = slice.filter((d: DayMetric) => d.calories > 0);
      const totalCal = slice.reduce((sum: number, d: DayMetric) => sum + d.calories, 0);
      const totalBurned = slice.reduce((sum: number, d: DayMetric) => sum + d.burned, 0);
      const divisor = loggedDays.length > 0 ? loggedDays.length : 1;
      const startLabel = slice[0]?.shortLabel ?? "";
      const endLabel = slice[slice.length - 1]?.shortLabel ?? "";
      weeks.push({
        label: `W${w + 1} (${startLabel}-${endLabel})`,
        avgCal: loggedDays.length > 0 ? Math.round(totalCal / divisor) : 0,
        totalCal: Math.round(totalCal),
        avgBurned: Math.round(totalBurned / 7),
        daysLogged: loggedDays.length,
      });
    }
    return weeks;
  }, [dailyMap]);

  // สรุปรายเดือน (6 เดือนล่าสุด: เฉลี่ย + ยอดรวม)
  const monthlySummaries = useMemo<PeriodSummary[]>(() => {
    const now = new Date();
    const list: PeriodSummary[] = [];
    for (let offset = 5; offset >= 0; offset -= 1) {
      const dt = new Date(now.getFullYear(), now.getMonth() - offset, 1);
      const ymPrefix = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, "0")}`;
      const matched = Object.values(dailyMap).filter(
        (d: DayMetric) => d.dateKey.startsWith(ymPrefix) && d.calories > 0
      );
      const totalCal = matched.reduce((sum: number, d: DayMetric) => sum + d.calories, 0);
      const totalBurned = matched.reduce((sum: number, d: DayMetric) => sum + d.burned, 0);
      const thaiYearShort = String((dt.getFullYear() + 543) % 100);
      list.push({
        label: `${THAI_MONTH_SHORT[dt.getMonth()]} ${thaiYearShort}`,
        avgCal: matched.length > 0 ? Math.round(totalCal / matched.length) : 0,
        totalCal: Math.round(totalCal),
        avgBurned: matched.length > 0 ? Math.round(totalBurned / matched.length) : 0,
        daysLogged: matched.length,
      });
    }
    return list;
  }, [dailyMap]);

  // KPI 7 วันล่าสุด
  const kpi7 = useMemo(() => {
    const activeCalDays = last7DaysTrend.filter((d: DayMetric) => d.calories > 0);
    const activeProDays = last7DaysTrend.filter((d: DayMetric) => d.protein > 0);
    const avgCal =
      activeCalDays.length > 0
        ? Math.round(
          activeCalDays.reduce((s: number, d: DayMetric) => s + d.calories, 0) /
          activeCalDays.length
        )
        : 0;
    const avgPro =
      activeProDays.length > 0
        ? Math.round(
          activeProDays.reduce((s: number, d: DayMetric) => s + d.protein, 0) /
          activeProDays.length
        )
        : 0;
    const totalBurn = last7DaysTrend.reduce((s: number, d: DayMetric) => s + d.burned, 0);
    const avgWaterL = (
      (last7DaysTrend.reduce((s: number, d: DayMetric) => s + d.water, 0) / 7) *
      0.65
    ).toFixed(2);
    return { avgCal, avgPro, totalBurn, avgWaterL };
  }, [last7DaysTrend]);

  const show30 = activeTab === "all" || activeTab === "30days";
  const show7 = activeTab === "all" || activeTab === "7days";
  const showPeriod = activeTab === "all" || activeTab === "period";

  return (
    <AppLayout isLoading={loading} loadingText="น้องไวท์มอลกำลังวาดกราฟสถิติให้ตูน...">
      {/* Header + Filter Pills */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Health Trends & Analytics</h1>
          <p className={styles.subtitle}>
            ติดตามแคลอรี่ สารอาหาร 3 หมู่ น้ำดื่ม และการเบิร์นครบทุกช่วงเวลา
          </p>
        </div>

        <div className={styles.filterPills}>
          {(
            [
              { key: "all", label: "✨ ทั้งหมด" },
              { key: "7days", label: "📊 7 วันล่าสุด" },
              { key: "30days", label: "🗓️ 30 วัน" },
              { key: "period", label: "📈 รายสัปดาห์ / เดือน" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`${styles.pillBtn} ${activeTab === tab.key ? styles.pillBtnActive : ""
                }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {/* Top 4 KPI Strip (7 วันล่าสุด) */}
      <section className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiMint}`}>
          <span className={styles.kpiLabel}>🥗 เฉลี่ยกิน (7 วัน)</span>
          <strong className={styles.kpiVal}>{kpi7.avgCal.toLocaleString()}</strong>
          <span className={styles.kpiSub}>เป้า {goals.cal_goal.toLocaleString()} kcal/วัน</span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiPeach}`}>
          <span className={styles.kpiLabel}>🥩 โปรตีนเฉลี่ย (7 วัน)</span>
          <strong className={styles.kpiVal}>{kpi7.avgPro}g</strong>
          <span className={styles.kpiSub}>เป้า {goals.protein_goal}g / วัน</span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiRose}`}>
          <span className={styles.kpiLabel}>🔥 เบิร์นสะสม (7 วัน)</span>
          <strong className={styles.kpiVal}>{kpi7.totalBurn.toLocaleString()}</strong>
          <span className={styles.kpiSub}>kcal รวมทั้งสัปดาห์</span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiSky}`}>
          <span className={styles.kpiLabel}>💧 น้ำดื่มเฉลี่ย (7 วัน)</span>
          <strong className={styles.kpiVal}>{kpi7.avgWaterL} L</strong>
          <span className={styles.kpiSub}>เป้า {(goals.water_goal * 0.65).toFixed(1)} L / วัน</span>
        </div>
      </section>

      {/* ===== SECTION A: 30-DAY OVERVIEW ===== */}
      {show30 && (
        <section className={styles.sectionBlock}>
          <div className={styles.sectionTitleRow}>
            <h2>🌿 ภาพรวมระยะยาว (30 วันล่าสุด)</h2>
          </div>

          {/* 1. All-in-One Composed Chart (30 Days) */}
          <div className={styles.chartCardFull}>
            <div className={styles.chartHead}>
              <div>
                <h3>ภาพรวมโภชนาการครบจบในที่เดียว (30 วันล่าสุด)</h3>
                <p>แกนซ้าย: แคลอรี่กิน & เบิร์น (kcal) • แกนขวา: 3 สารอาหาร (g) & น้ำ (แก้ว)</p>
              </div>
              <span className={styles.tagMint}>All-in-One</span>
            </div>
            <div className={styles.chartWrapTall}>
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={last30DaysTrend} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5f2eb" />
                  <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: "#587266" }} />
                  <YAxis yAxisId="left" tick={{ fontSize: 11, fill: "#587266" }} />
                  <YAxis yAxisId="right" orientation="right" tick={{ fontSize: 11, fill: "#8ea59a" }} />
                  <Tooltip content={<PastelTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar yAxisId="right" dataKey="protein" stackId="macro" name="โปรตีน (g)" fill="#4cc892" radius={[0, 0, 0, 0]} />
                  <Bar yAxisId="right" dataKey="carbs" stackId="macro" name="คาร์บ (g)" fill="#7dd3fc" radius={[0, 0, 0, 0]} />
                  <Bar yAxisId="right" dataKey="fats" stackId="macro" name="ไขมัน (g)" fill="#fdba74" radius={[4, 4, 0, 0]} />
                  <Line yAxisId="left" type="monotone" dataKey="calories" name="แคลกิน (kcal)" stroke="#1e9665" strokeWidth={2.5} dot={{ r: 2.5 }} />
                  <Line yAxisId="left" type="monotone" dataKey="burned" name="เบิร์น (kcal)" stroke="#a78bfa" strokeWidth={2} strokeDasharray="5 4" dot={false} />
                  <Line yAxisId="right" type="monotone" dataKey="water" name="น้ำ (แก้ว)" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="3 3" dot={false} />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* 2. 30-Day Consumed vs Burned Area Chart */}
          <div className={styles.chartCardFull}>
            <div className={styles.chartHead}>
              <div>
                <h3>ภาพรวม กิน vs เบิร์น (30 วันล่าสุด)</h3>
                <p>ดูความนิ่งของแคลอรี่ขาเข้าเทียบกับการเผาผลาญรายวัน</p>
              </div>
              <span className={styles.tagRose}>Deficit Check</span>
            </div>
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={last30DaysTrend} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="gradIntake30" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2bb67d" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#2bb67d" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gradBurn30" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#fb7185" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#fb7185" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5f2eb" />
                  <XAxis dataKey="shortLabel" tick={{ fontSize: 11, fill: "#587266" }} />
                  <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                  <Tooltip content={<PastelTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine y={goals.cal_goal} stroke="#1e9665" strokeDasharray="4 4" />
                  <Area type="monotone" dataKey="calories" name="กินเข้า (kcal)" stroke="#2bb67d" strokeWidth={2.5} fill="url(#gradIntake30)" />
                  <Area type="monotone" dataKey="burned" name="เบิร์นออก (kcal)" stroke="#e5536b" strokeWidth={2} fill="url(#gradBurn30)" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* ===== SECTION B: 7-DAY DETAILED CHARTS ===== */}
      {show7 && (
        <section className={styles.sectionBlock}>
          <div className={styles.sectionTitleRow}>
            <h2>📊 สถิติเจาะลึก 7 วันล่าสุด</h2>
          </div>

          <div className={styles.twoColGrid}>
            {/* 3. กิน vs เบิร์น 7 วัน */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>กิน vs เบิร์น (7 วันล่าสุด)</h3>
                  <p>เส้นประ = เป้าหมาย {goals.cal_goal.toLocaleString()} kcal</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={last7DaysTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5f2eb" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <Legend wrapperStyle={{ fontSize: 12 }} />
                    <ReferenceLine y={goals.cal_goal} stroke="#1e9665" strokeDasharray="4 4" />
                    <Bar dataKey="calories" name="กินเข้า (kcal)" fill="#3ac389" radius={[8, 8, 0, 0]} />
                    <Bar dataKey="burned" name="เบิร์นออก (kcal)" fill="#fda4af" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 4. สถิติเบิร์น 7 วันล่าสุด */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>🔥 สถิติเบิร์น 7 วันล่าสุด</h3>
                  <p>ความสม่ำเสมอของการออกกำลังกาย</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={last7DaysTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="burnArea7" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#f43f5e" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#f43f5e" stopOpacity={0.03} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#fce7eb" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <Area type="monotone" dataKey="burned" name="เบิร์น (kcal)" stroke="#e5536b" strokeWidth={2.5} fill="url(#burnArea7)" />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 5. สถิติโปรตีน 7 วันล่าสุด */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>🥩 สถิติโปรตีน 7 วันล่าสุด</h3>
                  <p>เป้าหมาย {goals.protein_goal}g / วัน</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={last7DaysTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5f2eb" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <ReferenceLine y={goals.protein_goal} stroke="#e5536b" strokeDasharray="4 4" />
                    <Bar dataKey="protein" name="โปรตีน (g)" fill="#2bb67d" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 6. สถิติคาร์บ 7 วันล่าสุด */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>🍚 สถิติคาร์บ 7 วันล่าสุด</h3>
                  <p>เป้าหมาย {goals.carbs_goal}g / วัน</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={last7DaysTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e6f3fc" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <ReferenceLine y={goals.carbs_goal} stroke="#2589d8" strokeDasharray="4 4" />
                    <Bar dataKey="carbs" name="คาร์บ (g)" fill="#38bdf8" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 7. สถิติไขมัน 7 วันล่าสุด */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>🥑 สถิติไขมัน 7 วันล่าสุด</h3>
                  <p>เป้าหมาย {goals.fats_goal}g / วัน</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={last7DaysTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#fef0e1" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <ReferenceLine y={goals.fats_goal} stroke="#e87a3d" strokeDasharray="4 4" />
                    <Bar dataKey="fats" name="ไขมัน (g)" fill="#fb923c" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 8. สถิติน้ำดื่ม 7 วันล่าสุด (Custom Tooltip แสดง แก้ว / oz / ลิตร) */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>💧 ปริมาณน้ำดื่ม 7 วันล่าสุด</h3>
                  <p>ชี้แท่งกราฟเพื่อดูปริมาณ ออนซ์ (oz) และ ลิตร (L)</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={last7DaysTrend} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e6f3fc" />
                    <XAxis dataKey="shortLabel" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<WaterCustomTooltip />} />
                    <ReferenceLine y={goals.water_goal} stroke="#0284c7" strokeDasharray="4 4" />
                    <Bar dataKey="water" name="น้ำดื่ม (แก้ว)" fill="#60a5fa" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== SECTION C: WEEKLY & MONTHLY (ทั้งยอดเฉลี่ย และ ยอดรวมเต็ม) ===== */}
      {showPeriod && (
        <section className={styles.sectionBlock}>
          <div className={styles.sectionTitleRow}>
            <h2>📈 แคลอรี่รายสัปดาห์ & รายเดือน (เฉลี่ย + ยอดรวมเต็ม)</h2>
          </div>

          <div className={styles.twoColGrid}>
            {/* 9. เฉลี่ยรายสัปดาห์ */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>แคลอรี่เฉลี่ยรายสัปดาห์ (4 สัปดาห์ล่าสุด)</h3>
                  <p>เฉลี่ยต่อวัน (เฉพาะวันที่มีบันทึก)</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklySummaries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5f2eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <ReferenceLine y={goals.cal_goal} stroke="#1e9665" strokeDasharray="4 4" />
                    <Bar dataKey="avgCal" name="เฉลี่ย/วัน (kcal)" fill="#34d399" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 10. ยอดรวมรายสัปดาห์ */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>แคลอรี่รวมรายสัปดาห์ (ยอดเต็ม)</h3>
                  <p>ยอดสะสมทั้งสัปดาห์</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={weeklySummaries} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#efeafc" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <Bar dataKey="totalCal" name="รวมทั้งสัปดาห์ (kcal)" fill="#a78bfa" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 11. เฉลี่ยรายเดือน */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>แคลอรี่เฉลี่ยรายเดือน (6 เดือนล่าสุด)</h3>
                  <p>แนวโน้มแคลอรี่เฉลี่ยต่อวันในแต่ละเดือน</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySummaries} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5f2eb" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <ReferenceLine y={goals.cal_goal} stroke="#1e9665" strokeDasharray="4 4" />
                    <Bar dataKey="avgCal" name="เฉลี่ย/วัน (kcal)" fill="#2bb67d" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* 12. ยอดรวมรายเดือน */}
            <div className={styles.chartCard}>
              <div className={styles.chartHead}>
                <div>
                  <h3>แคลอรี่รวมรายเดือน (ยอดเต็ม)</h3>
                  <p>ยอดพลังงานสะสมทั้งหมดในแต่ละเดือน</p>
                </div>
              </div>
              <div className={styles.chartWrap}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySummaries} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#fef0e1" />
                    <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#587266" }} />
                    <YAxis tick={{ fontSize: 11, fill: "#587266" }} />
                    <Tooltip content={<PastelTooltip />} />
                    <Bar dataKey="totalCal" name="รวมทั้งเดือน (kcal)" fill="#f59e0b" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>
      )}
    </AppLayout>
  );
}