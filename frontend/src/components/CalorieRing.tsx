// frontend/src/components/CalorieRing.tsx
import styles from "./CalorieRing.module.css";

interface CalorieRingProps {
    consumed: number;
    burned: number;
    goal: number;
}

export default function CalorieRing({ consumed, burned, goal }: CalorieRingProps) {
    const safeGoal = goal > 0 ? goal : 1400;
    const netCalories = Math.max(consumed - burned, 0);
    const remaining = safeGoal - netCalories;
    const isOver = remaining < 0;

    const radius = 84;
    const strokeWidth = 14;
    const circumference = 2 * Math.PI * radius;
    const progressRatio = Math.min(Math.max(netCalories / safeGoal, 0), 1);
    const strokeDashoffset = circumference * (1 - progressRatio);
    const percent = Math.round((netCalories / safeGoal) * 100);

    return (
        <div className={styles.card}>
            <div className={styles.cardHeader}>
                <div>
                    <h3 className={styles.title}>Net Calories</h3>
                    <p className={styles.subtitle}>เป้าหมายประจำวัน {safeGoal.toLocaleString()} kcal</p>
                </div>
                <span className={`${styles.badge} ${isOver ? styles.badgeOver : styles.badgeOk}`}>
                    {isOver ? `เกิน ${percent - 100}%` : `${percent}% ของเป้า`}
                </span>
            </div>

            <div className={styles.ringWrap}>
                <svg className={styles.svg} viewBox="0 0 210 210" aria-label="Net Calories Progress">
                    <defs>
                        <linearGradient id="mintRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#6ee7b7" />
                            <stop offset="55%" stopColor="#2bb67d" />
                            <stop offset="100%" stopColor="#1e9665" />
                        </linearGradient>
                        <linearGradient id="roseRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stopColor="#fda4af" />
                            <stop offset="100%" stopColor="#e5536b" />
                        </linearGradient>
                    </defs>

                    <circle
                        className={styles.track}
                        cx="105"
                        cy="105"
                        r={radius}
                        strokeWidth={strokeWidth}
                    />
                    <circle
                        className={styles.progress}
                        cx="105"
                        cy="105"
                        r={radius}
                        strokeWidth={strokeWidth}
                        stroke={isOver ? "url(#roseRingGrad)" : "url(#mintRingGrad)"}
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeDashoffset}
                    />
                </svg>

                <div className={styles.centerText}>
                    <span className={styles.netLabel}>NET KCAL</span>
                    <strong className={styles.netValue}>{netCalories.toLocaleString()}</strong>
                    <span className={styles.netUnit}>/ {safeGoal.toLocaleString()} kcal</span>

                    <div
                        className={`${styles.remainingPill} ${isOver ? styles.remainingOver : styles.remainingOk
                            }`}
                    >
                        {isOver
                            ? `เกินเป้า ${Math.abs(remaining).toLocaleString()} kcal`
                            : `กินได้อีก ${remaining.toLocaleString()} kcal`}
                    </div>
                </div>
            </div>

            <div className={styles.statsRow}>
                <div className={styles.statBox}>
                    <span className={styles.statLabel}>กินเข้าไป</span>
                    <strong className={`${styles.statVal} ${styles.statMint}`}>
                        {consumed.toLocaleString()}
                    </strong>
                </div>
                <div className={styles.statBox}>
                    <span className={styles.statLabel}>เบิร์นออก</span>
                    <strong className={`${styles.statVal} ${styles.statRose}`}>
                        -{burned.toLocaleString()}
                    </strong>
                </div>
                <div className={styles.statBox}>
                    <span className={styles.statLabel}>เป้าหมาย</span>
                    <strong className={`${styles.statVal} ${styles.statMuted}`}>
                        {safeGoal.toLocaleString()}
                    </strong>
                </div>
            </div>
        </div>
    );
}