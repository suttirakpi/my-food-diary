// frontend/src/pages/CalendarView.tsx
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import AppLayout from "../components/AppLayout";
import styles from "./CalendarView.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";

interface RawCalendarData {
  meals?: Array<Record<string, unknown>>;
  exercises?: Array<Record<string, unknown>>;
  water?: Array<Record<string, unknown>>;
  macros?: Array<Record<string, unknown>>;
  protein?: Array<Record<string, unknown>>;
}

interface DayStats {
  dateKey: string;
  calories: number;
  burned: number;
  net: number;
  water: number;
  protein: number;
  carbs: number;
  fats: number;
  hasData: boolean;
}

interface DayMealDetail {
  id: number;
  food_name?: string;
  name?: string;
  meal_type?: string;
  calories: number;
  protein?: number;
  carbs?: number;
  fats?: number;
}

interface DayExerciseDetail {
  id: number;
  activity_name?: string;
  name?: string;
  calories_burned?: number;
  calories?: number;
}

const WEEKDAYS = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const THAI_MONTHS = [
  "มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน",
  "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม",
];

const normalizeDateKey = (raw: unknown): string => {
  if (!raw) return "";
  const str = String(raw);
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) return str.slice(0, 10);
  const d = new Date(str);
  if (Number.isNaN(d.getTime())) return "";
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
};

const getTodayKey = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
};

export default function CalendarView() {
  const today = new Date();
  const [viewYear, setViewYear] = useState<number>(today.getFullYear());
  const [viewMonth, setViewMonth] = useState<number>(today.getMonth());
  const [loading, setLoading] = useState<boolean>(true);

  const [statsMap, setStatsMap] = useState<Record<string, DayStats>>({});
  const [calGoal, setCalGoal] = useState<number>(1400);

  // Day Detail Modal State
  const [selectedDay, setSelectedDay] = useState<DayStats | null>(null);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);
  const [dayMeals, setDayMeals] = useState<DayMealDetail[]>([]);
  const [dayExercises, setDayExercises] = useState<DayExerciseDetail[]>([]);

  useEffect(() => {
    const fetchCalendar = async () => {
      setLoading(true);
      try {
        const [calRes, settingsRes] = await Promise.all([
          axios.get<RawCalendarData>(`${API_BASE}/api/calendar`),
          axios.get(`${API_BASE}/api/settings`).catch(() => ({ data: null })),
        ]);

        if (settingsRes.data?.cal_goal) {
          setCalGoal(Number(settingsRes.data.cal_goal));
        }

        const raw = calRes.data || {};
        const map: Record<string, DayStats> = {};

        const ensure = (key: string): DayStats => {
          if (!map[key]) {
            map[key] = {
              dateKey: key,
              calories: 0,
              burned: 0,
              net: 0,
              water: 0,
              protein: 0,
              carbs: 0,
              fats: 0,
              hasData: false,
            };
          }
          return map[key];
        };

        (raw.meals || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.meal_date ?? row.log_date);
          if (!key) return;
          const d = ensure(key);
          d.calories += Number(row.total_calories ?? row.calories ?? 0);
          d.hasData = true;
        });

        (raw.exercises || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.exercise_date ?? row.log_date);
          if (!key) return;
          const d = ensure(key);
          d.burned += Number(row.total_burned ?? row.calories_burned ?? row.calories ?? 0);
          d.hasData = true;
        });

        (raw.water || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.log_date);
          if (!key) return;
          const d = ensure(key);
          d.water = Number(row.glasses ?? row.cups ?? 0);
          if (d.water > 0) d.hasData = true;
        });

        (raw.protein || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.log_date);
          if (!key) return;
          const d = ensure(key);
          const p = Number(row.protein ?? row.grams ?? 0);
          if (p > d.protein) d.protein = p;
          if (p > 0) d.hasData = true;
        });

        (raw.macros || []).forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.log_date);
          if (!key) return;
          const d = ensure(key);
          const p = Number(row.protein ?? 0);
          const c = Number(row.carbs ?? 0);
          const f = Number(row.fats ?? 0);
          if (p > 0 || d.protein === 0) d.protein = p;
          d.carbs = c;
          d.fats = f;
          if (p > 0 || c > 0 || f > 0) d.hasData = true;
        });

        Object.values(map).forEach((d: DayStats) => {
          d.net = Math.max(d.calories - d.burned, 0);
        });

        setStatsMap(map);
      } catch {
        toast.error("ดึงข้อมูลปฏิทินล้มเหลว ลองรีเฟรชใหม่อีกครั้งนะ");
      } finally {
        setLoading(false);
      }
    };

    fetchCalendar();
  }, []);

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const todayKey = getTodayKey();

  const blankCells = Array.from({ length: firstDayOfMonth }, (_: unknown, i: number) => i);
  const dayNumbers = Array.from({ length: daysInMonth }, (_: unknown, i: number) => i + 1);

  const monthSummary = useMemo(() => {
    let onTrack = 0;
    let overGoal = 0;
    let calSum = 0;
    let calDays = 0;
    let proSum = 0;
    let proDays = 0;

    for (let day = 1; day <= daysInMonth; day += 1) {
      const key = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(
        2,
        "0"
      )}`;
      const stat = statsMap[key];
      if (!stat || !stat.hasData) continue;

      if (stat.calories > 0) {
        calSum += stat.calories;
        calDays += 1;
        if (stat.net <= calGoal) onTrack += 1;
        else overGoal += 1;
      }
      if (stat.protein > 0) {
        proSum += stat.protein;
        proDays += 1;
      }
    }

    return {
      onTrack,
      overGoal,
      avgCal: calDays > 0 ? Math.round(calSum / calDays) : 0,
      avgPro: proDays > 0 ? Math.round(proSum / proDays) : 0,
    };
  }, [statsMap, viewYear, viewMonth, daysInMonth, calGoal]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleSelectDay = async (dateKey: string) => {
    const base: DayStats = statsMap[dateKey] || {
      dateKey,
      calories: 0,
      burned: 0,
      net: 0,
      water: 0,
      protein: 0,
      carbs: 0,
      fats: 0,
      hasData: false,
    };
    setSelectedDay(base);
    setDayMeals([]);
    setDayExercises([]);
    setDetailLoading(true);
    try {
      const [mRes, eRes] = await Promise.all([
        axios.get(`${API_BASE}/api/meals?date=${dateKey}`).catch(() => ({ data: [] })),
        axios.get(`${API_BASE}/api/exercises?date=${dateKey}`).catch(() => ({ data: [] })),
      ]);
      setDayMeals(Array.isArray(mRes.data) ? mRes.data : []);
      setDayExercises(Array.isArray(eRes.data) ? eRes.data : []);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <AppLayout isLoading={loading} loadingText="น้องไวท์มอลกำลังกางปฏิทินสุขภาพ...">
      {/* Header & Month Navigation */}
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Health Calendar</h1>
          <p className={styles.subtitle}>
            กรอบเขียว = Net ไม่เกิน {calGoal.toLocaleString()} kcal • คลิกแต่ละวันเพื่อดูเมนูละเอียด
          </p>
        </div>

        <div className={styles.monthNav}>
          <button type="button" className={styles.navBtn} onClick={handlePrevMonth}>
            ←
          </button>
          <span className={styles.monthLabel}>
            {THAI_MONTHS[viewMonth]} {viewYear + 543}
          </span>
          <button type="button" className={styles.navBtn} onClick={handleNextMonth}>
            →
          </button>
          <button
            type="button"
            className={styles.todayBtn}
            onClick={() => {
              setViewYear(today.getFullYear());
              setViewMonth(today.getMonth());
            }}
          >
            เดือนนี้
          </button>
        </div>
      </header>

      {/* Monthly KPI Strip */}
      <section className={styles.summaryStrip}>
        <div className={`${styles.summaryCard} ${styles.sumGreen}`}>
          <span>🟢 เข้าเป้าเดือนนี้</span>
          <strong>{monthSummary.onTrack} วัน</strong>
        </div>
        <div className={`${styles.summaryCard} ${styles.sumRose}`}>
          <span>🔴 เกินเป้าเดือนนี้</span>
          <strong>{monthSummary.overGoal} วัน</strong>
        </div>
        <div className={`${styles.summaryCard} ${styles.sumNeutral}`}>
          <span>🥗 แคลเฉลี่ย/วัน</span>
          <strong>{monthSummary.avgCal.toLocaleString()} kcal</strong>
        </div>
        <div className={`${styles.summaryCard} ${styles.sumMint}`}>
          <span>🥩 โปรตีนเฉลี่ย/วัน</span>
          <strong>{monthSummary.avgPro} g</strong>
        </div>
      </section>

      {/* Calendar Board */}
      <div className={styles.calendarCard}>
        <div className={styles.calendarScroll}>
          <div className={styles.weekdayRow}>
            {WEEKDAYS.map((dayName: string) => (
              <div key={dayName} className={styles.weekdayCell}>
                {dayName}
              </div>
            ))}
          </div>

          <div className={styles.daysGrid}>
            {blankCells.map((idx: number) => (
              <div key={`blank-${idx}`} className={styles.blankCell} />
            ))}

            {dayNumbers.map((dayNum: number) => {
              const dateKey = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(
                dayNum
              ).padStart(2, "0")}`;
              const stat = statsMap[dateKey];
              const isToday = dateKey === todayKey;

              let borderClass = styles.dayEmpty;
              if (stat && stat.calories > 0) {
                borderClass = stat.net <= calGoal ? styles.daySuccess : styles.dayOver;
              } else if (stat && stat.hasData) {
                borderClass = styles.dayPartial;
              }

              return (
                <button
                  key={dateKey}
                  type="button"
                  onClick={() => handleSelectDay(dateKey)}
                  className={`${styles.dayCell} ${borderClass} ${isToday ? styles.dayToday : ""
                    }`}
                >
                  <div className={styles.dayTop}>
                    <span className={`${styles.dayNum} ${isToday ? styles.todayNum : ""}`}>
                      {dayNum}
                    </span>
                    {stat && stat.calories > 0 && (
                      <span
                        className={`${styles.statusDot} ${stat.net <= calGoal ? styles.dotOk : styles.dotOver
                          }`}
                      />
                    )}
                  </div>

                  {stat && stat.hasData ? (
                    <div className={styles.metricsList}>
                      <span className={`${styles.pill} ${styles.pillCal}`}>
                        🥗 {stat.calories.toLocaleString()}
                      </span>
                      {stat.burned > 0 && (
                        <span className={`${styles.pill} ${styles.pillBurn}`}>
                          🔥 -{stat.burned}
                        </span>
                      )}
                      {stat.water > 0 && (
                        <span className={`${styles.pill} ${styles.pillWater}`}>
                          💧 {stat.water} แก้ว ({(stat.water * 0.65).toFixed(1)}L)
                        </span>
                      )}
                      {(stat.protein > 0 || stat.carbs > 0 || stat.fats > 0) && (
                        <div className={styles.macroMiniRow}>
                          <span className={styles.miniP}>P {stat.protein}</span>
                          <span className={styles.miniC}>C {stat.carbs}</span>
                          <span className={styles.miniF}>F {stat.fats}</span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <span className={styles.noLogLabel}>—</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Day Detail Glassmorphism Modal */}
      {selectedDay && (
        <div className={styles.modalBackdrop} onClick={() => setSelectedDay(null)}>
          <div className={styles.modalCard} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHead}>
              <div>
                <h3>📅 สรุปรายละเอียดวันที่ {selectedDay.dateKey}</h3>
                <p>
                  Net Calories:{" "}
                  <strong>{selectedDay.net.toLocaleString()} kcal</strong> / เป้า{" "}
                  {calGoal.toLocaleString()} kcal
                </p>
              </div>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setSelectedDay(null)}
              >
                ✕
              </button>
            </div>

            <div className={styles.modalStatsGrid}>
              <div className={styles.mStat}>
                <span>กินเข้า</span>
                <strong>{selectedDay.calories.toLocaleString()} kcal</strong>
              </div>
              <div className={styles.mStat}>
                <span>เบิร์น</span>
                <strong>{selectedDay.burned.toLocaleString()} kcal</strong>
              </div>
              <div className={styles.mStat}>
                <span>น้ำดื่ม</span>
                <strong>
                  {selectedDay.water} แก้ว ({(selectedDay.water * 0.65).toFixed(1)}L)
                </strong>
              </div>
              <div className={styles.mStat}>
                <span>Macros</span>
                <strong>
                  P{selectedDay.protein} • C{selectedDay.carbs} • F{selectedDay.fats}
                </strong>
              </div>
            </div>

            <div className={styles.detailBody}>
              <h4>🍽️ รายการอาหารในวันนี้</h4>
              {detailLoading ? (
                <p className={styles.mutedText}>กำลังโหลดรายการ...</p>
              ) : dayMeals.length === 0 ? (
                <p className={styles.mutedText}>ไม่มีบันทึกอาหารในวันนี้</p>
              ) : (
                <ul className={styles.detailList}>
                  {dayMeals.map((m: DayMealDetail) => (
                    <li key={m.id} className={styles.detailRow}>
                      <div>
                        <span className={styles.detailMealType}>{m.meal_type || "มื้อ"}</span>
                        <strong>{m.food_name || m.name}</strong>
                      </div>
                      <span className={styles.detailCal}>{m.calories} kcal</span>
                    </li>
                  ))}
                </ul>
              )}

              {dayExercises.length > 0 && (
                <>
                  <h4 style={{ marginTop: 14 }}>🔥 กิจกรรมออกกำลังกาย</h4>
                  <ul className={styles.detailList}>
                    {dayExercises.map((ex: DayExerciseDetail) => (
                      <li key={ex.id} className={styles.detailRow}>
                        <strong>{ex.activity_name || ex.name}</strong>
                        <span className={styles.detailBurn}>
                          -{ex.calories_burned ?? ex.calories ?? 0} kcal
                        </span>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </AppLayout>
  );
}