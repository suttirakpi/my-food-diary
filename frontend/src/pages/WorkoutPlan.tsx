// frontend/src/pages/WorkoutPlan.tsx
import { useEffect, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import AppLayout from "../components/AppLayout";
import styles from "./WorkoutPlan.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";

interface WorkoutTask {
  text: string;
  done: boolean;
}

interface WorkoutDay {
  title: string;
  target: string;
  tasks: WorkoutTask[];
}

const DAY_TABS = [
  { index: 1, short: "จ.", label: "วันจันทร์", emoji: "🔥" },
  { index: 2, short: "อ.", label: "วันอังคาร", emoji: "💪" },
  { index: 3, short: "พ.", label: "วันพุธ", emoji: "🏃" },
  { index: 4, short: "พฤ.", label: "วันพฤหัสฯ", emoji: "⚡" },
  { index: 5, short: "ศ.", label: "วันศุกร์", emoji: "🔥" },
  { index: 6, short: "ส.", label: "วันเสาร์", emoji: "👑" },
  { index: 0, short: "อา.", label: "วันอาทิตย์", emoji: "🌿" },
];

const EMPTY_DAY: WorkoutDay = {
  title: "ยังไม่ได้ตั้งชื่อแผนวันนี้",
  target: "กำหนดเป้าหมายประจำวัน...",
  tasks: [],
};

const normalizeDayPlan = (raw: unknown): WorkoutDay => {
  let obj: Record<string, unknown> = {};
  if (typeof raw === "string") {
    try {
      obj = JSON.parse(raw) as Record<string, unknown>;
    } catch {
      return { ...EMPTY_DAY };
    }
  } else if (raw && typeof raw === "object") {
    obj = raw as Record<string, unknown>;
  }

  const rawTasks = Array.isArray(obj.tasks) ? obj.tasks : [];
  const tasks: WorkoutTask[] = rawTasks.map((t: unknown) => {
    if (typeof t === "string") return { text: t, done: false };
    const item = t as Record<string, unknown>;
    return {
      text: String(item?.text ?? ""),
      done: Boolean(item?.done),
    };
  });

  return {
    title: String(obj.title ?? EMPTY_DAY.title),
    target: String(obj.target ?? EMPTY_DAY.target),
    tasks,
  };
};

export default function WorkoutPlan() {
  const todayDayIndex = new Date().getDay();
  const [selectedDay, setSelectedDay] = useState<number>(todayDayIndex);
  const [plans, setPlans] = useState<Record<number, WorkoutDay>>({});
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [newTaskText, setNewTaskText] = useState<string>("");

  useEffect(() => {
    const fetchPlans = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${API_BASE}/api/workout-plans`);
        const parsedMap: Record<number, WorkoutDay> = {};

        if (Array.isArray(res.data)) {
          res.data.forEach((row: Record<string, unknown>) => {
            const idx = Number(row.day_index);
            if (!Number.isNaN(idx)) {
              parsedMap[idx] = normalizeDayPlan(row.plan_data ?? row);
            }
          });
        } else if (res.data && typeof res.data === "object") {
          Object.entries(res.data as Record<string, unknown>).forEach(
            ([key, val]: [string, unknown]) => {
              const idx = Number(key);
              if (!Number.isNaN(idx)) {
                parsedMap[idx] = normalizeDayPlan(val);
              }
            }
          );
        }

        setPlans(parsedMap);
      } catch {
        toast.error("ดึงข้อมูลตารางออกกำลังกายไม่สำเร็จ");
      } finally {
        setLoading(false);
      }
    };

    fetchPlans();
  }, []);

  const currentPlan: WorkoutDay = plans[selectedDay] || EMPTY_DAY;

  const persistDayPlan = async (dayIdx: number, nextPlan: WorkoutDay, showToast = false) => {
    setPlans((prev) => ({ ...prev, [dayIdx]: nextPlan }));
    setSaving(true);
    try {
      await axios.post(`${API_BASE}/api/workout-plans`, {
        day_index: dayIdx,
        plan_data: nextPlan,
      });
      if (showToast) toast.success("บันทึกตารางออกกำลังกายลงฐานข้อมูลแล้ว ✅");
    } catch {
      try {
        await axios.put(`${API_BASE}/api/workout-plans/${dayIdx}`, {
          plan_data: nextPlan,
        });
        if (showToast) toast.success("บันทึกตารางออกกำลังกายลงฐานข้อมูลแล้ว ✅");
      } catch {
        toast.error("บันทึกข้อมูลไม่สำเร็จ ลองใหม่อีกครั้งนะ");
      }
    } finally {
      setSaving(false);
    }
  };

  const handleFieldChange = (field: "title" | "target", value: string) => {
    const updated: WorkoutDay = { ...currentPlan, [field]: value };
    setPlans((prev) => ({ ...prev, [selectedDay]: updated }));
  };

  const handleFieldBlur = () => {
    persistDayPlan(selectedDay, currentPlan, true);
  };

  const handleToggleTask = (taskIndex: number) => {
    const updatedTasks: WorkoutTask[] = currentPlan.tasks.map(
      (task: WorkoutTask, idx: number) =>
        idx === taskIndex ? { ...task, done: !task.done } : task
    );
    const updatedPlan: WorkoutDay = { ...currentPlan, tasks: updatedTasks };
    persistDayPlan(selectedDay, updatedPlan, false);

    const allDone =
      updatedTasks.length > 0 && updatedTasks.every((t: WorkoutTask) => t.done);
    if (allDone) {
      toast.success("ภารกิจออกกำลังกายวันนี้ครบ 100% แล้ว! สุดยอด 🏆🔥");
    }
  };

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTaskText.trim();
    if (!clean) return;

    const updatedPlan: WorkoutDay = {
      ...currentPlan,
      tasks: [...currentPlan.tasks, { text: clean, done: false }],
    };
    setNewTaskText("");
    persistDayPlan(selectedDay, updatedPlan, true);
  };

  const handleDeleteTask = (indexToRemove: number) => {
    const updatedTasks: WorkoutTask[] = currentPlan.tasks.filter(
      (_: WorkoutTask, idx: number) => idx !== indexToRemove
    );
    persistDayPlan(selectedDay, { ...currentPlan, tasks: updatedTasks }, true);
  };

  const handleResetDayChecks = () => {
    const resetTasks: WorkoutTask[] = currentPlan.tasks.map((t: WorkoutTask) => ({
      ...t,
      done: false,
    }));
    persistDayPlan(selectedDay, { ...currentPlan, tasks: resetTasks }, true);
  };

  const totalTasks = currentPlan.tasks.length;
  const completedTasks = currentPlan.tasks.filter((t: WorkoutTask) => t.done).length;
  const progressPct = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return (
    <AppLayout isLoading={loading} loadingText="น้องไวท์มอลกำลังเปิดตารางฝึก 7 วัน...">
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Workout Planner</h1>
          <p className={styles.subtitle}>
            จัดการตารางฝึกทั้ง 7 วัน ซิงค์ลง Database อัตโนมัติทุกเครื่อง
          </p>
        </div>
        {saving && <span className={styles.savingBadge}>กำลังบันทึก...</span>}
      </header>

      <div className={styles.layout}>
        {/* 7-Day Selector (Desktop Column / Mobile Horizontal Scroll) */}
        <aside className={styles.daySidebar}>
          {DAY_TABS.map((day) => {
            const p = plans[day.index];
            const count = p?.tasks?.length ?? 0;
            const doneCount = p?.tasks?.filter((t: WorkoutTask) => t.done).length ?? 0;
            const isSelected = selectedDay === day.index;
            const isToday = todayDayIndex === day.index;

            return (
              <button
                key={day.index}
                type="button"
                onClick={() => setSelectedDay(day.index)}
                className={`${styles.dayTab} ${isSelected ? styles.dayTabActive : ""}`}
              >
                <span className={styles.dayEmoji}>{day.emoji}</span>
                <div className={styles.dayTabInfo}>
                  <span className={styles.dayTabLabel}>
                    {day.label} {isToday && <em className={styles.todayChip}>วันนี้</em>}
                  </span>
                  <span className={styles.dayTabProgress}>
                    {count > 0 ? `เสร็จ ${doneCount}/${count} ท่า` : "ยังไม่มีท่า"}
                  </span>
                </div>
              </button>
            );
          })}
        </aside>

        {/* Active Day Workspace */}
        <section className={styles.planCard}>
          {/* Editable Title & Target */}
          <div className={styles.planHeader}>
            <div className={styles.planInputs}>
              <input
                type="text"
                className={styles.titleInput}
                value={currentPlan.title}
                onChange={(e) => handleFieldChange("title", e.target.value)}
                onBlur={handleFieldBlur}
                placeholder="ชื่อธีมการฝึกวันนี้..."
              />
              <input
                type="text"
                className={styles.targetInput}
                value={currentPlan.target}
                onChange={(e) => handleFieldChange("target", e.target.value)}
                onBlur={handleFieldBlur}
                placeholder="เป้าหมายของวันนี้..."
              />
            </div>

            {completedTasks > 0 && (
              <button
                type="button"
                className={styles.resetChecksBtn}
                onClick={handleResetDayChecks}
              >
                ↺ รีเซ็ตติ๊กถูก
              </button>
            )}
          </div>

          {/* Progress Bar */}
          <div className={styles.progressBox}>
            <div className={styles.progressTop}>
              <span>ความคืบหน้าวันนี้</span>
              <strong>
                {completedTasks} / {totalTasks} ท่า ({progressPct}%)
              </strong>
            </div>
            <div className={styles.progressTrack}>
              <div
                className={styles.progressFill}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Checklist */}
          <ul className={styles.taskList}>
            {currentPlan.tasks.length === 0 ? (
              <li className={styles.emptyTasks}>
                ยังไม่มีรายการฝึกในวันนี้ — พิมพ์เพิ่มด้านล่างได้เลย!
              </li>
            ) : (
              currentPlan.tasks.map((task: WorkoutTask, index: number) => (
                <li
                  key={`${selectedDay}-${index}`}
                  className={`${styles.taskItem} ${task.done ? styles.taskItemDone : ""}`}
                >
                  <label className={styles.checkboxLabel}>
                    <input
                      type="checkbox"
                      className={styles.checkbox}
                      checked={task.done}
                      onChange={() => handleToggleTask(index)}
                    />
                    <span className={styles.taskText}>{task.text}</span>
                  </label>

                  <button
                    type="button"
                    className={styles.deleteTaskBtn}
                    onClick={() => handleDeleteTask(index)}
                    title="ลบท่านี้"
                  >
                    🗑️
                  </button>
                </li>
              ))
            )}
          </ul>

          {/* Add New Task Form */}
          <form className={styles.addTaskForm} onSubmit={handleAddTask}>
            <input
              type="text"
              className={styles.addTaskInput}
              placeholder="เพิ่มท่าหรือภารกิจใหม่ เช่น วิ่ง Zone 2 25 นาที..."
              value={newTaskText}
              onChange={(e) => setNewTaskText(e.target.value)}
            />
            <button type="submit" className={styles.addTaskBtn}>
              ＋ เพิ่มรายการ
            </button>
          </form>
        </section>
      </div>
    </AppLayout>
  );
}