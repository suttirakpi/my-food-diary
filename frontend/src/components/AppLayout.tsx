// frontend/src/components/AppLayout.tsx
import type { ReactNode } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import styles from "./AppLayout.module.css";

interface AppLayoutProps {
  children: ReactNode;
  isLoading?: boolean;
  loadingText?: string;
}

interface NavItem {
  label: string;
  path: string;
  icon: ReactNode;
}

const NAV_ITEMS: NavItem[] = [
  {
    label: "Daily Log",
    path: "/",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
        <polyline points="9 22 9 12 15 12 15 22" />
      </svg>
    ),
  },
  {
    label: "Add Meal",
    path: "/add-meal",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="16" />
        <line x1="8" y1="12" x2="16" y2="12" />
      </svg>
    ),
  },
  {
    label: "Trends",
    path: "/trends",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
      </svg>
    ),
  },
  {
    label: "Calendar",
    path: "/calendar",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="4" width="18" height="18" rx="3" />
        <line x1="16" y1="2" x2="16" y2="6" />
        <line x1="8" y1="2" x2="8" y2="6" />
        <line x1="3" y1="10" x2="21" y2="10" />
      </svg>
    ),
  },
  {
    label: "Workout",
    path: "/workout-plan",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6.5 6.5h11" />
        <path d="M6.5 17.5h11" />
        <path d="M4 10v4" />
        <path d="M20 10v4" />
        <path d="M7 7v10" />
        <path d="M17 7v10" />
      </svg>
    ),
  },
  {
    label: "History",
    path: "/history",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <polyline points="12 7 12 12 15 15" />
      </svg>
    ),
  },
  {
    label: "Weight",
    path: "/weight",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="4" />
        <path d="M8 10a4 4 0 0 1 8 0" />
        <line x1="12" y1="10" x2="14" y2="7" />
      </svg>
    ),
  },
  {
    label: "Settings",
    path: "/settings",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.604.852.997 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
      </svg>
    ),
  },
];

export function HamsterLoader({
  text = "น้องไวท์มอลกำลังปั่นไฟปลุกเซิร์ฟเวอร์...",
}: {
  text?: string;
}) {
  return (
    <div className={styles.loadingOverlay}>
      <div className={styles.loaderCard}>
        <div className={styles.wheelWrapper}>
          <div className={styles.wheelRing} />
          <span className={styles.hamsterEmoji} role="img" aria-label="hamster">
            🐹
          </span>
        </div>
        <p className={styles.loaderTitle}>My-Food Diary</p>
        <p className={styles.loaderSubtitle}>{text}</p>
        <div className={styles.loaderBar}>
          <div className={styles.loaderBarFill} />
        </div>
      </div>
    </div>
  );
}

export default function AppLayout({
  children,
  isLoading = false,
  loadingText,
}: AppLayoutProps) {
  const location = useLocation();
  const navigate = useNavigate();

  return (
    <div className={styles.appLayout}>
      {/* Sidebar Desktop / Top Bar Mobile */}
      <aside className={styles.sidebar}>
        <div className={styles.brand} onClick={() => navigate("/")}>
          <div className={styles.brandIcon}>🌿</div>
          <div className={styles.brandText}>
            <span className={styles.brandTitle}>My-Food Diary</span>
            <span className={styles.brandSub}>Matcha Health Log</span>
          </div>
        </div>

        <nav className={styles.navList} aria-label="Main Navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = location.pathname === item.path;
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => navigate(item.path)}
                className={`${styles.navItem} ${isActive ? styles.navItemActive : ""}`}
              >
                <span className={styles.navIcon}>{item.icon}</span>
                <span className={styles.navLabel}>{item.label}</span>
                {isActive && <span className={styles.activeDot} />}
              </button>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <button
            type="button"
            className={styles.quickAddBtn}
            onClick={() => navigate("/add-meal")}
          >
            <span>＋</span> จดมื้ออาหารใหม่
          </button>
          <div className={styles.mascotPill}>
            <span className={styles.mascotPillIcon}>🐹</span>
            <div>
              <strong>น้องไวท์มอล</strong>
              <p>พร้อมดูแลวันนี้แล้ว!</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className={styles.mainContent}>
        <div className={styles.pageContainer}>{children}</div>
      </main>

      {isLoading && <HamsterLoader text={loadingText} />}
    </div>
  );
}