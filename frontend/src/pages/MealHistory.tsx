// frontend/src/pages/MealHistory.tsx
import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import toast from "react-hot-toast";
import AppLayout from "../components/AppLayout";
import styles from "./MealHistory.module.css";

const API_BASE = "https://my-food-diary-n1tf.onrender.com";
const DAYS_PER_PAGE = 7;
const ITEMS_PER_FLAT_PAGE = 20;

interface MealRecord {
  id: number;
  meal_date?: string;
  date?: string;
  meal_time?: string;
  meal_type?: string;
  item_type?: string;
  food_name?: string;
  name?: string;
  calories: number;
  protein?: number;
  carbs?: number;
  fats?: number;
}

type SortOption = "date_desc" | "cal_desc" | "cal_asc" | "pro_desc";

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

const formatThaiDate = (dateKey: string): string => {
  if (!dateKey) return "-";
  const [y, m, d] = dateKey.split("-");
  const months = [
    "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.",
    "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค.",
  ];
  const monthLabel = months[Number(m) - 1] || m;
  return `${Number(d)} ${monthLabel} ${Number(y) + 543}`;
};

export default function MealHistory() {
  const [loading, setLoading] = useState<boolean>(true);
  const [meals, setMeals] = useState<MealRecord[]>([]);
  const [waterMap, setWaterMap] = useState<Record<string, number>>({});

  // Filters & Sort
  const [searchText, setSearchText] = useState<string>("");
  const [minCal, setMinCal] = useState<string>("");
  const [maxCal, setMaxCal] = useState<string>("");
  const [onlyHighProtein, setOnlyHighProtein] = useState<boolean>(false);
  const [sortBy, setSortBy] = useState<SortOption>("date_desc");
  const [currentPage, setCurrentPage] = useState<number>(1);

  useEffect(() => {
    const fetchHistory = async () => {
      setLoading(true);
      try {
        const [mealsRes, calRes] = await Promise.all([
          axios.get(`${API_BASE}/api/meals`),
          axios.get(`${API_BASE}/api/calendar`).catch(() => ({ data: { water: [] } })),
        ]);

        const list: MealRecord[] = Array.isArray(mealsRes.data) ? mealsRes.data : [];
        setMeals(list);

        const wMap: Record<string, number> = {};
        const waterRows = Array.isArray(calRes.data?.water) ? calRes.data.water : [];
        waterRows.forEach((row: Record<string, unknown>) => {
          const key = normalizeDateKey(row.date ?? row.log_date);
          if (key) {
            wMap[key] = Number(row.glasses ?? row.cups ?? 0);
          }
        });
        setWaterMap(wMap);
      } catch {
        toast.error("ดึงข้อมูลประวัติอาหารไม่สำเร็จ ลองรีเฟรชใหม่อีกครั้งนะ");
      } finally {
        setLoading(false);
      }
    };

    fetchHistory();
  }, []);

  // Reset to page 1 when filters/sort change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchText, minCal, maxCal, onlyHighProtein, sortBy]);

  const filteredMeals = useMemo(() => {
    const keyword = searchText.trim().toLowerCase();
    const minVal = minCal !== "" ? Number(minCal) : null;
    const maxVal = maxCal !== "" ? Number(maxCal) : null;

    return meals.filter((item: MealRecord) => {
      const name = String(item.food_name || item.name || "").toLowerCase();
      const cal = Number(item.calories || 0);
      const pro = Number(item.protein || 0);

      if (keyword && !name.includes(keyword)) return false;
      if (minVal !== null && !Number.isNaN(minVal) && cal < minVal) return false;
      if (maxVal !== null && !Number.isNaN(maxVal) && cal > maxVal) return false;
      if (onlyHighProtein && pro < 20) return false;
      return true;
    });
  }, [meals, searchText, minCal, maxCal, onlyHighProtein]);

  const isGroupedMode = sortBy === "date_desc";

  // Mode A: Group by Date (7 days/page)
  const groupedDays = useMemo(() => {
    const groups: Record<string, MealRecord[]> = {};
    filteredMeals.forEach((m: MealRecord) => {
      const key = normalizeDateKey(m.meal_date ?? m.date);
      const safeKey = key || "ไม่ระบุวันที่";
      if (!groups[safeKey]) groups[safeKey] = [];
      groups[safeKey].push(m);
    });

    return Object.entries(groups)
      .sort(([dateA]: [string, MealRecord[]], [dateB]: [string, MealRecord[]]) =>
        dateB.localeCompare(dateA)
      )
      .map(([dateKey, items]: [string, MealRecord[]]) => ({
        dateKey,
        items,
        totalCal: items.reduce((sum: number, i: MealRecord) => sum + Number(i.calories || 0), 0),
        totalProtein: items.reduce((sum: number, i: MealRecord) => sum + Number(i.protein || 0), 0),
        waterGlasses: waterMap[dateKey] || 0,
      }));
  }, [filteredMeals, waterMap]);

  // Mode B: Flat Ranked List across all days
  const flatSortedMeals = useMemo(() => {
    const copy = [...filteredMeals];
    if (sortBy === "cal_desc") {
      copy.sort((a: MealRecord, b: MealRecord) => Number(b.calories || 0) - Number(a.calories || 0));
    } else if (sortBy === "cal_asc") {
      copy.sort((a: MealRecord, b: MealRecord) => Number(a.calories || 0) - Number(b.calories || 0));
    } else if (sortBy === "pro_desc") {
      copy.sort((a: MealRecord, b: MealRecord) => Number(b.protein || 0) - Number(a.protein || 0));
    }
    return copy;
  }, [filteredMeals, sortBy]);

  const totalPages = isGroupedMode
    ? Math.max(1, Math.ceil(groupedDays.length / DAYS_PER_PAGE))
    : Math.max(1, Math.ceil(flatSortedMeals.length / ITEMS_PER_FLAT_PAGE));

  const paginatedGroups = groupedDays.slice(
    (currentPage - 1) * DAYS_PER_PAGE,
    currentPage * DAYS_PER_PAGE
  );

  const paginatedFlat = flatSortedMeals.slice(
    (currentPage - 1) * ITEMS_PER_FLAT_PAGE,
    currentPage * ITEMS_PER_FLAT_PAGE
  );

  const renderMacroBadges = (m: MealRecord) => {
    const p = Number(m.protein || 0);
    const c = Number(m.carbs || 0);
    const f = Number(m.fats || 0);
    if (p === 0 && c === 0 && f === 0) {
      return <span className={styles.noMacroText}>ไม่มีข้อมูล</span>;
    }
    return (
      <div className={styles.macroBadges}>
        <span className={styles.badgeP}>P {p}g</span>
        <span className={styles.badgeC}>C {c}g</span>
        <span className={styles.badgeF}>F {f}g</span>
      </div>
    );
  };

  return (
    <AppLayout isLoading={loading} loadingText="น้องไวท์มอลกำลังเปิดสมุดประวัติอาหาร...">
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>Meal History Ledger</h1>
          <p className={styles.subtitle}>
            ค้นหาย้อนหลัง กรองช่วงแคลอรี่ เช็คสารอาหารรายเมนู และดูน้ำดื่มแต่ละวัน
          </p>
        </div>
        <div className={styles.countBadge}>
          พบ <strong>{filteredMeals.length.toLocaleString()}</strong> รายการ
        </div>
      </header>

      {/* Filter Toolbar */}
      <section className={styles.filterCard}>
        <div className={styles.filterGrid}>
          <div className={styles.searchWrap}>
            <span className={styles.searchIcon}>🔍</span>
            <input
              type="text"
              className={styles.searchInput}
              placeholder="ค้นหาชื่อเมนู เช่น อกไก่, กะเพรา, โอ๊ต..."
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
            />
          </div>

          <div className={styles.rangeWrap}>
            <input
              type="number"
              min="0"
              className={styles.calInput}
              placeholder="Min kcal"
              value={minCal}
              onChange={(e) => setMinCal(e.target.value)}
            />
            <span className={styles.rangeDash}>–</span>
            <input
              type="number"
              min="0"
              className={styles.calInput}
              placeholder="Max kcal"
              value={maxCal}
              onChange={(e) => setMaxCal(e.target.value)}
            />
          </div>

          <select
            className={styles.sortSelect}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as SortOption)}
          >
            <option value="date_desc">📅 แยกตามวัน (ล่าสุด)</option>
            <option value="cal_desc">🔥 แคลอรี่: มากไปน้อย (รวมทุกวัน)</option>
            <option value="cal_asc">🥗 แคลอรี่: น้อยไปมาก (รวมทุกวัน)</option>
            <option value="pro_desc">🥩 โปรตีน: มากไปน้อย (รวมทุกวัน)</option>
          </select>
        </div>

        <div className={styles.filterFooter}>
          <button
            type="button"
            className={`${styles.quickFilterBtn} ${onlyHighProtein ? styles.quickFilterActive : ""
              }`}
            onClick={() => setOnlyHighProtein((prev) => !prev)}
          >
            🥩 เฉพาะเมนูโปรตีนสูง (≥ 20g)
          </button>

          {(searchText || minCal || maxCal || onlyHighProtein || sortBy !== "date_desc") && (
            <button
              type="button"
              className={styles.clearFilterBtn}
              onClick={() => {
                setSearchText("");
                setMinCal("");
                setMaxCal("");
                setOnlyHighProtein(false);
                setSortBy("date_desc");
              }}
            >
              ล้างตัวกรอง
            </button>
          )}
        </div>
      </section>

      {/* Empty State */}
      {filteredMeals.length === 0 ? (
        <div className={styles.emptyCard}>
          <span className={styles.emptyEmoji}>🍃</span>
          <h3>ไม่พบรายการอาหารที่ตรงกับเงื่อนไข</h3>
          <p>ลองล้างตัวกรองหรือค้นหาด้วยคำอื่นดูนะ</p>
        </div>
      ) : isGroupedMode ? (
        /* ===== MODE A: GROUPED BY DATE (7 DAYS / PAGE) ===== */
        <section className={styles.groupsStack}>
          {paginatedGroups.map((group) => {
            const waterLiters = (group.waterGlasses * 0.65).toFixed(2);
            return (
              <div key={group.dateKey} className={styles.dayCard}>
                <div className={styles.dayBanner}>
                  <div className={styles.dayLeft}>
                    <span className={styles.dayDate}>📅 {formatThaiDate(group.dateKey)}</span>
                    <span className={styles.waterPill}>
                      💧 น้ำ {group.waterGlasses} แก้ว ({waterLiters} L)
                    </span>
                  </div>
                  <div className={styles.dayRight}>
                    <span className={styles.dayTotalCal}>
                      รวม {group.totalCal.toLocaleString()} kcal
                    </span>
                    {group.totalProtein > 0 && (
                      <span className={styles.dayTotalPro}>P {group.totalProtein}g</span>
                    )}
                  </div>
                </div>

                <div className={styles.tableWrap}>
                  <table className={styles.table}>
                    <thead>
                      <tr>
                        <th>มื้อ</th>
                        <th>เมนูอาหาร</th>
                        <th>สารอาหาร (P / C / F)</th>
                        <th className={styles.alignRight}>พลังงาน</th>
                      </tr>
                    </thead>
                    <tbody>
                      {group.items.map((meal: MealRecord) => (
                        <tr key={meal.id}>
                          <td>
                            <span className={styles.mealTypePill}>
                              {meal.meal_type || "ทั่วไป"}
                            </span>
                          </td>
                          <td>
                            <strong className={styles.foodName}>
                              {meal.food_name || meal.name}
                            </strong>
                            {meal.meal_time && (
                              <span className={styles.timeTag}>
                                {String(meal.meal_time).slice(0, 5)} น.
                              </span>
                            )}
                          </td>
                          <td>{renderMacroBadges(meal)}</td>
                          <td className={styles.alignRight}>
                            <span className={styles.calCell}>
                              {Number(meal.calories || 0).toLocaleString()} kcal
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        /* ===== MODE B: FLAT RANKED TABLE ACROSS ALL DAYS ===== */
        <div className={styles.dayCard}>
          <div className={styles.dayBanner}>
            <span className={styles.dayDate}>
              🏆 จัดอันดับรวมทุกวัน ({sortBy === "cal_desc"
                ? "แคลอรี่สูงสุด → ต่ำสุด"
                : sortBy === "cal_asc"
                  ? "แคลอรี่ต่ำสุด → สูงสุด"
                  : "โปรตีนสูงสุด → ต่ำสุด"})
            </span>
          </div>
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>วันที่</th>
                  <th>มื้อ</th>
                  <th>เมนูอาหาร</th>
                  <th>สารอาหาร (P / C / F)</th>
                  <th className={styles.alignRight}>พลังงาน</th>
                </tr>
              </thead>
              <tbody>
                {paginatedFlat.map((meal: MealRecord) => {
                  const dKey = normalizeDateKey(meal.meal_date ?? meal.date);
                  return (
                    <tr key={meal.id}>
                      <td className={styles.dateCol}>{formatThaiDate(dKey)}</td>
                      <td>
                        <span className={styles.mealTypePill}>
                          {meal.meal_type || "ทั่วไป"}
                        </span>
                      </td>
                      <td>
                        <strong className={styles.foodName}>
                          {meal.food_name || meal.name}
                        </strong>
                      </td>
                      <td>{renderMacroBadges(meal)}</td>
                      <td className={styles.alignRight}>
                        <span className={styles.calCell}>
                          {Number(meal.calories || 0).toLocaleString()} kcal
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Pagination Bar */}
      {totalPages > 1 && (
        <div className={styles.pagination}>
          <button
            type="button"
            className={styles.pageBtn}
            disabled={currentPage <= 1}
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
          >
            ← หน้าก่อนหน้า
          </button>

          <span className={styles.pageInfo}>
            หน้า <strong>{currentPage}</strong> / {totalPages}
          </span>

          <button
            type="button"
            className={styles.pageBtn}
            disabled={currentPage >= totalPages}
            onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
          >
            หน้าถัดไป →
          </button>
        </div>
      )}
    </AppLayout>
  );
}