// frontend/src/pages/WeightTracker.tsx
import { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
} from "recharts";
import AppLayout from "../components/AppLayout";
import styles from "./WeightTracker.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";

interface WeightLog {
  id: number;
  log_date: string;
  weight: number;
  note?: string;
}

interface ChartPoint {
  dateKey: string;
  label: string;
  weight: number;
}

interface WeightTooltipProps {
  active?: boolean;
  payload?: Array<{ value?: number | string }>;
  label?: string;
}

const getTodayDateStr = (): string => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(
    now.getDate()
  ).padStart(2, "0")}`;
};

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

const formatShortDate = (dateKey: string): string => {
  const parts = dateKey.split("-");
  if (parts.length !== 3) return dateKey;
  return `${Number(parts[2])}/${Number(parts[1])}`;
};

function WeightCustomTooltip({ active, payload, label }: WeightTooltipProps) {
  if (!active || !payload || payload.length === 0) return null;
  const val = Number(payload[0]?.value ?? 0);
  return (
    <div className={styles.customTooltip}>
      <p className={styles.tooltipDate}>📅 {label}</p>
      <p className={styles.tooltipVal}>⚖️ {val.toFixed(1)} kg</p>
    </div>
  );
}

export default function WeightTracker() {
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);

  const [logs, setLogs] = useState<WeightLog[]>([]);
  const [targetWeight, setTargetWeight] = useState<number>(73);

  const [logDate, setLogDate] = useState<string>(getTodayDateStr());
  const [weightInput, setWeightInput] = useState<string>("");

  const fetchWeightData = useCallback(async () => {
    setLoading(true);
    try {
      const [weightsRes, settingsRes] = await Promise.all([
        axios.get(`${API_BASE}/api/weights`).catch(async () =>
          axios.get(`${API_BASE}/api/weight`).catch(() => ({ data: [] }))
        ),
        axios.get(`${API_BASE}/api/settings`).catch(() => ({ data: null })),
      ]);

      const rawList = Array.isArray(weightsRes.data) ? weightsRes.data : [];
      const normalized: WeightLog[] = rawList
        .map((row: Record<string, unknown>) => ({
          id: Number(row.id ?? 0),
          log_date: normalizeDateKey(row.log_date ?? row.date),
          weight: Number(row.weight ?? 0),
          note: row.note ? String(row.note) : undefined,
        }))
        .filter((item: WeightLog) => item.log_date && item.weight > 0)
        .sort((a: WeightLog, b: WeightLog) => a.log_date.localeCompare(b.log_date));

      setLogs(normalized);

      if (settingsRes.data?.target_weight) {
        setTargetWeight(Number(settingsRes.data.target_weight));
      }
    } catch {
      toast.error("ดึงข้อมูลน้ำหนักไม่สำเร็จ ลองรีเฟรชใหม่อีกครั้งนะ");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchWeightData();
  }, [fetchWeightData]);

  // บันทึกน้ำหนักใหม่ + อัปเดต current_weight ใน Settings โดยคงค่า Carbs/Fats เดิมครบทุกช่อง
  const handleSaveWeight = async (e: React.FormEvent) => {
    e.preventDefault();
    const numWeight = Number(weightInput);
    if (Number.isNaN(numWeight) || numWeight <= 0) {
      toast.error("กรุณากรอกน้ำหนักที่ถูกต้อง (kg)");
      return;
    }

    setSaving(true);
    try {
      await axios
        .post(`${API_BASE}/api/weights`, {
          log_date: logDate,
          date: logDate,
          weight: numWeight,
        })
        .catch(async () =>
          axios.post(`${API_BASE}/api/weight`, {
            log_date: logDate,
            date: logDate,
            weight: numWeight,
          })
        );

      // Sync current_weight -> /api/settings (รักษาค่า carbs_goal & fats_goal ไว้ครบ)
      try {
        const curSetRes = await axios.get(`${API_BASE}/api/settings`);
        const s = curSetRes.data || {};
        await axios.post(`${API_BASE}/api/settings`, {
          cal_goal: Number(s.cal_goal ?? 1400),
          protein_goal: Number(s.protein_goal ?? 140),
          carbs_goal: Number(s.carbs_goal ?? 150),
          fats_goal: Number(s.fats_goal ?? 50),
          water_goal: Number(s.water_goal ?? 6),
          current_weight: numWeight,
          target_weight: Number(s.target_weight ?? targetWeight),
        });
      } catch {
        // ไม่ขวางการทำงานหลักหาก settings API ช้า
      }

      toast.success(`บันทึกน้ำหนัก ${numWeight.toFixed(1)} kg และอัปเดตโปรไฟล์แล้ว ✨`);
      setWeightInput("");
      fetchWeightData();
    } catch {
      toast.error("บันทึกน้ำหนักไม่สำเร็จ ลองใหม่อีกครั้งนะ");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteWeight = async (id: number) => {
    try {
      await axios
        .delete(`${API_BASE}/api/weights/${id}`)
        .catch(async () => axios.delete(`${API_BASE}/api/weight/${id}`));
      toast.success("ลบรายการน้ำหนักแล้ว");
      fetchWeightData();
    } catch {
      toast.error("ลบรายการไม่สำเร็จ");
    }
  };

  // KPI Metrics
  const startWeight = logs.length > 0 ? logs[0].weight : 0;
  const latestWeight = logs.length > 0 ? logs[logs.length - 1].weight : 0;
  const totalDiff = logs.length >= 2 ? latestWeight - startWeight : 0;
  const remainingToTarget = latestWeight > 0 ? latestWeight - targetWeight : 0;

  const goalProgressPct = useMemo(() => {
    if (startWeight <= targetWeight || latestWeight <= 0) return 0;
    const totalToLose = startWeight - targetWeight;
    const lostSoFar = startWeight - latestWeight;
    return Math.min(Math.max(Math.round((lostSoFar / totalToLose) * 100), 0), 100);
  }, [startWeight, latestWeight, targetWeight]);

  const chartData: ChartPoint[] = useMemo(
    () =>
      logs.map((item: WeightLog) => ({
        dateKey: item.log_date,
        label: formatShortDate(item.log_date),
        weight: item.weight,
      })),
    [logs]
  );

  // History list (newest first) with delta from previous log
  const historyRows = useMemo(() => {
    const withDiff = logs.map((item: WeightLog, idx: number) => {
      const prevWeight = idx > 0 ? logs[idx - 1].weight : null;
      const diff = prevWeight !== null ? item.weight - prevWeight : null;
      return { ...item, diff };
    });
    return withDiff.reverse();
  }, [logs]);

  const yDomain = useMemo<[number, number]>(() => {
    const allVals = [...logs.map((l: WeightLog) => l.weight), targetWeight].filter(
      (v: number) => v > 0
    );
    if (allVals.length === 0) return [65, 90];
    const min = Math.floor(Math.min(...allVals) - 2);
    const max = Math.ceil(Math.max(...allVals) + 2);
    return [min, max];
  }, [logs, targetWeight]);

  return (
    <AppLayout
      isLoading={loading || saving}
      loadingText={
        saving
          ? "กำลังบันทึกน้ำหนักและซิงค์เข้า Settings..."
          : "น้องไวท์มอลกำลังดึงกราฟน้ำหนักตัว..."
      }
    >
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Weight Tracker</h1>
          <p className={styles.subtitle}>
            บันทึกน้ำหนักประจำสัปดาห์ พร้อมซิงค์เข้าหน้า Settings อัตโนมัติ
          </p>
        </div>
      </header>

      {/* Top 4 KPI Cards */}
      <section className={styles.kpiGrid}>
        <div className={`${styles.kpiCard} ${styles.kpiMint}`}>
          <span className={styles.kpiLabel}>⚖️ น้ำหนักล่าสุด</span>
          <strong className={styles.kpiVal}>
            {latestWeight > 0 ? `${latestWeight.toFixed(1)} kg` : "—"}
          </strong>
          <span className={styles.kpiSub}>
            เริ่มต้น {startWeight > 0 ? `${startWeight.toFixed(1)} kg` : "—"}
          </span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiSky}`}>
          <span className={styles.kpiLabel}>🏁 เป้าหมาย (Settings)</span>
          <strong className={styles.kpiVal}>{targetWeight.toFixed(1)} kg</strong>
          <span className={styles.kpiSub}>
            {remainingToTarget > 0
              ? `เหลืออีก ${remainingToTarget.toFixed(1)} kg`
              : latestWeight > 0
                ? "ถึงเป้าหมายแล้ว! 🎉"
                : "เริ่มบันทึกครั้งแรกเลย"}
          </span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiLavender}`}>
          <span className={styles.kpiLabel}>📉 เปลี่ยนแปลงสะสม</span>
          <strong
            className={`${styles.kpiVal} ${totalDiff < 0 ? styles.valDown : totalDiff > 0 ? styles.valUp : ""
              }`}
          >
            {logs.length >= 2
              ? `${totalDiff > 0 ? "+" : ""}${totalDiff.toFixed(1)} kg`
              : "0.0 kg"}
          </strong>
          <span className={styles.kpiSub}>เทียบจากวันแรกที่บันทึก</span>
        </div>

        <div className={`${styles.kpiCard} ${styles.kpiPeach}`}>
          <span className={styles.kpiLabel}>✨ ความสำเร็จสู่เป้า</span>
          <strong className={styles.kpiVal}>{goalProgressPct}%</strong>
          <div className={styles.miniBar}>
            <div
              className={styles.miniBarFill}
              style={{ width: `${goalProgressPct}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main Content: Log Form + Chart */}
      <section className={styles.mainGrid}>
        <form className={styles.formCard} onSubmit={handleSaveWeight}>
          <div className={styles.cardHead}>
            <span className={styles.iconBox}>📝</span>
            <div>
              <h2>บันทึกน้ำหนักใหม่</h2>
              <p>แนะนำชั่งตอนเช้าหลังเข้าห้องน้ำ</p>
            </div>
          </div>

          <div className={styles.field}>
            <label htmlFor="weightDate">วันที่ชั่ง</label>
            <input
              id="weightDate"
              type="date"
              className={styles.input}
              value={logDate}
              onChange={(e) => setLogDate(e.target.value)}
              required
            />
          </div>

          <div className={styles.field}>
            <label htmlFor="weightVal">น้ำหนัก (กิโลกรัม)</label>
            <input
              id="weightVal"
              type="number"
              step="0.1"
              min="20"
              max="300"
              className={`${styles.input} ${styles.weightInput}`}
              placeholder="เช่น 79.4"
              value={weightInput}
              onChange={(e) => setWeightInput(e.target.value)}
              required
            />
          </div>

          <button type="submit" className={styles.saveBtn} disabled={saving}>
            {saving ? "กำลังบันทึก..." : "💾 บันทึกน้ำหนัก & ซิงค์โปรไฟล์"}
          </button>
        </form>

        {/* Trend Area Chart */}
        <div className={styles.chartCard}>
          <div className={styles.chartHead}>
            <div>
              <h2>📈 กราฟแนวโน้มน้ำหนักตัว</h2>
              <p>เส้นประสีเขียว = เป้าหมาย {targetWeight.toFixed(1)} kg</p>
            </div>
            <span className={styles.chartBadge}>{logs.length} ครั้ง</span>
          </div>

          {chartData.length === 0 ? (
            <div className={styles.emptyChart}>
              <span>⚖️</span>
              <p>ยังไม่มีข้อมูลน้ำหนัก ลองบันทึกครั้งแรกด้านซ้ายได้เลย!</p>
            </div>
          ) : (
            <div className={styles.chartWrap}>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="weightMintGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#2bb67d" stopOpacity={0.34} />
                      <stop offset="95%" stopColor="#2bb67d" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5f2eb" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: "#587266" }} />
                  <YAxis domain={yDomain} tick={{ fontSize: 11, fill: "#587266" }} />
                  <Tooltip content={<WeightCustomTooltip />} />
                  <ReferenceLine
                    y={targetWeight}
                    stroke="#1e9665"
                    strokeDasharray="5 5"
                  />
                  <Area
                    type="monotone"
                    dataKey="weight"
                    name="น้ำหนัก (kg)"
                    stroke="#2bb67d"
                    strokeWidth={3}
                    fill="url(#weightMintGrad)"
                    dot={{ r: 4, fill: "#ffffff", stroke: "#2bb67d", strokeWidth: 2.5 }}
                    activeDot={{ r: 6, fill: "#1e9665" }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Weight History List */}
      <section className={styles.historyCard}>
        <div className={styles.historyHead}>
          <h2>🗂️ ประวัติการชั่งน้ำหนัก</h2>
        </div>

        {historyRows.length === 0 ? (
          <p className={styles.emptyHistory}>ยังไม่มีประวัติการชั่งน้ำหนัก</p>
        ) : (
          <div className={styles.historyList}>
            {historyRows.map((row) => (
              <div key={row.id || row.log_date} className={styles.historyRow}>
                <div className={styles.rowLeft}>
                  <span className={styles.rowDate}>📅 {row.log_date}</span>
                  <strong className={styles.rowWeight}>{row.weight.toFixed(1)} kg</strong>
                  {row.diff !== null && (
                    <span
                      className={`${styles.diffBadge} ${row.diff < 0
                        ? styles.diffDown
                        : row.diff > 0
                          ? styles.diffUp
                          : styles.diffSame
                        }`}
                    >
                      {row.diff > 0 ? `+${row.diff.toFixed(1)}` : row.diff.toFixed(1)} kg
                    </span>
                  )}
                </div>

                {row.id > 0 && (
                  <button
                    type="button"
                    className={styles.deleteBtn}
                    onClick={() => handleDeleteWeight(row.id)}
                    title="ลบรายการนี้"
                  >
                    🗑️
                  </button>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </AppLayout>
  );
}