// frontend/src/components/MascotWidget.tsx
import { useState } from "react";
import styles from "./MascotWidget.module.css";

interface MascotWidgetProps {
    netCalories: number;
    calGoal: number;
    protein: number;
    proteinGoal: number;
    waterGlasses: number;
    burnedCalories?: number;
}

const PET_QUOTES = [
    "จี๊ดๆ~ ลูบหัวแบบนี้มีแรงคุมแคลทั้งวันเลย! 💚",
    "สู้ๆ นะตูน หุ่นปังใกล้แค่เอื้อมแล้ว! ✨",
    "อย่าลืมจิบน้ำด้วยนะ น้องไวท์มอลเป็นห่วง 💧",
    "เก่งมากเลย! เอาเมล็ดทานตะวันไป 10 คะแนน 🌻",
];

export default function MascotWidget({
    netCalories,
    calGoal,
    protein,
    proteinGoal,
    waterGlasses,
    burnedCalories = 0,
}: MascotWidgetProps) {
    const [petCount, setPetCount] = useState(0);
    const [isBouncing, setIsBouncing] = useState(false);
    const [hearts, setHearts] = useState<number[]>([]);
    const [customQuote, setCustomQuote] = useState<string | null>(null);

    const getStatusMessage = () => {
        if (customQuote) return customQuote;
        if (netCalories > calGoal) {
            return `แคลเกินเป้ามา ${(netCalories - calGoal).toLocaleString()} kcal แล้วนะ พรุ่งนี้ค่อยลุยกันใหม่ได้ ไม่ต้องเครียด! 🌿`;
        }
        if (protein >= proteinGoal && proteinGoal > 0) {
            return `โปรตีนทะลุเป้า ${protein}g แล้ว! กล้ามเนื้อแฮปปี้สุดๆ 🏆`;
        }
        if (burnedCalories > 0) {
            return `เบิร์นไปแล้ว ${burnedCalories.toLocaleString()} kcal เยี่ยมมาก! เติมโปรตีนกับน้ำให้ถึงเป้านะ 🔥`;
        }
        if (waterGlasses >= 5) {
            return `ดื่มน้ำไปแล้ว ${waterGlasses} แก้ว ผิวใสระบบเผาผลาญลื่นปรื๊ด! 💧`;
        }
        return `วันนี้เหลือโควต้าอีก ${Math.max(calGoal - netCalories, 0).toLocaleString()} kcal ค่อยๆ จดไปด้วยกันนะ 🐹`;
    };

    const handlePet = () => {
        const nextCount = petCount + 1;
        setPetCount(nextCount);
        setIsBouncing(true);
        setCustomQuote(PET_QUOTES[nextCount % PET_QUOTES.length]);

        const id = Date.now();
        setHearts((prev) => [...prev, id]);

        window.setTimeout(() => setIsBouncing(false), 420);
        window.setTimeout(() => {
            setHearts((prev) => prev.filter((item) => item !== id));
        }, 900);
        window.setTimeout(() => setCustomQuote(null), 3200);
    };

    const moodTag =
        netCalories > calGoal
            ? { text: "โหมดชิลๆ", tone: "peach" }
            : protein >= proteinGoal && proteinGoal > 0
                ? { text: "โหมดเทพโปรตีน", tone: "mint" }
                : { text: "โหมดกำลังปั้นหุ่น", tone: "sky" };

    return (
        <div className={styles.card}>
            <button
                type="button"
                className={`${styles.avatarBtn} ${isBouncing ? styles.bouncing : ""}`}
                onClick={handlePet}
                title="กดลูบหัวน้องไวท์มอล"
            >
                <span className={styles.avatarEmoji}>🐹</span>
                {hearts.map((id) => (
                    <span key={id} className={styles.floatingHeart}>
                        💚
                    </span>
                ))}
            </button>

            <div className={styles.content}>
                <div className={styles.headerRow}>
                    <span className={styles.name}>น้องไวท์มอล</span>
                    <span className={`${styles.badge} ${styles[moodTag.tone]}`}>
                        {moodTag.text}
                    </span>
                    {petCount > 0 && (
                        <span className={styles.petCounter}>ลูบหัว {petCount} ครั้ง</span>
                    )}
                </div>
                <p className={styles.speech}>{getStatusMessage()}</p>
            </div>
        </div>
    );
}