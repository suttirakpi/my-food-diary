// frontend/src/components/WaterWaveCard.tsx
import styles from "./WaterWaveCard.module.css";

interface WaterWaveCardProps {
    glasses: number;
    goal: number;
    onChange: (delta: number) => void;
    disabled?: boolean;
}

export default function WaterWaveCard({
    glasses,
    goal,
    onChange,
    disabled = false,
}: WaterWaveCardProps) {
    const safeGoal = goal > 0 ? goal : 6;
    const fillPercent = Math.min(Math.max((glasses / safeGoal) * 100, 0), 100);
    const oz = glasses * 22;
    const liters = (glasses * 0.65).toFixed(2);
    const reachedGoal = glasses >= safeGoal;

    return (
        <div className={styles.card}>
            {/* Animated Wavy Water Fill */}
            <div
                className={styles.waveBg}
                style={{ height: `${Math.max(fillPercent, glasses > 0 ? 14 : 0)}%` }}
                aria-hidden="true"
            >
                <svg className={styles.waveLayer1} viewBox="0 0 1200 120" preserveAspectRatio="none">
                    <path
                        d="M0,45 C150,90 350,0 600,45 C850,90 1050,0 1200,45 L1200,120 L0,120 Z"
                        fill="rgba(56, 189, 248, 0.22)"
                    />
                </svg>
                <svg className={styles.waveLayer2} viewBox="0 0 1200 120" preserveAspectRatio="none">
                    <path
                        d="M0,55 C200,10 400,95 600,55 C800,15 1000,95 1200,55 L1200,120 L0,120 Z"
                        fill="rgba(43, 182, 125, 0.16)"
                    />
                </svg>
            </div>

            <div className={styles.content}>
                <div className={styles.header}>
                    <div className={styles.titleWrap}>
                        <div className={styles.iconBox}>💧</div>
                        <div>
                            <h3 className={styles.title}>Water Tracker</h3>
                            <p className={styles.subtitle}>1 แก้ว = 22 oz (0.65 L)</p>
                        </div>
                    </div>

                    <span className={`${styles.goalBadge} ${reachedGoal ? styles.doneBadge : ""}`}>
                        {reachedGoal ? "ครบเป้าแล้ว! ✨" : `เป้า ${safeGoal} แก้ว`}
                    </span>
                </div>

                <div className={styles.middle}>
                    <div className={styles.countRow}>
                        <strong className={styles.bigCount}>{glasses}</strong>
                        <span className={styles.glassUnit}>/ {safeGoal} แก้ว</span>
                    </div>

                    <div className={styles.subMetrics}>
                        <span className={styles.metricChip}>{oz} oz</span>
                        <span className={styles.metricChip}>{liters} ลิตร</span>
                    </div>
                </div>

                <div className={styles.controls}>
                    <button
                        type="button"
                        className={styles.minusBtn}
                        onClick={() => onChange(-1)}
                        disabled={disabled || glasses <= 0}
                        aria-label="ลดน้ำ 1 แก้ว"
                    >
                        −1
                    </button>
                    <button
                        type="button"
                        className={styles.plusBtn}
                        onClick={() => onChange(1)}
                        disabled={disabled}
                    >
                        + ดื่มเพิ่ม 1 แก้ว 💧
                    </button>
                </div>
            </div>
        </div>
    );
}