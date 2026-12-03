// frontend/src/components/AiFoodEstimator.tsx
import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { api } from "../lib/api";
import styles from "./AiFoodEstimator.module.css";

export interface AiEstimateResult {
    main_dish: string;
    item_type: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    note: string;
}

interface AiFoodEstimatorProps {
    onApply: (result: AiEstimateResult) => void;
}

const compressImageToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            const img = new Image();
            img.onload = () => {
                const maxWidth = 800;
                const scale = img.width > maxWidth ? maxWidth / img.width : 1;
                const canvas = document.createElement("canvas");
                canvas.width = Math.round(img.width * scale);
                canvas.height = Math.round(img.height * scale);
                const ctx = canvas.getContext("2d");
                if (!ctx) {
                    reject(new Error("Canvas not supported"));
                    return;
                }
                ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
                resolve(canvas.toDataURL("image/jpeg", 0.78));
            };
            img.onerror = reject;
            img.src = String(reader.result);
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });

export default function AiFoodEstimator({ onApply }: AiFoodEstimatorProps) {
    const [promptText, setPromptText] = useState<string>("");
    const [previewImg, setPreviewImg] = useState<string>("");
    const [analyzing, setAnalyzing] = useState<boolean>(false);
    const [lastNote, setLastNote] = useState<string>("");
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const compressed = await compressImageToBase64(file);
            setPreviewImg(compressed);
            toast.success("แนบรูปอาหารแล้ว กดปุ่มวิเคราะห์ได้เลย 📷");
        } catch {
            toast.error("อ่านไฟล์รูปไม่สำเร็จ ลองเลือกรูปใหม่นะ");
        } finally {
            e.target.value = "";
        }
    };

    const handleEstimate = async () => {
        if (!promptText.trim() && !previewImg) {
            toast.error("พิมพ์ชื่อเมนูหรือแนบรูปอาหารก่อนนะ");
            return;
        }

        setAnalyzing(true);
        setLastNote("");
        try {
            const res = await api.post<AiEstimateResult>("/api/ai/estimate-meal", {
                text: promptText.trim(),
                imageBase64: previewImg || undefined,
                mimeType: "image/jpeg",
            });
            onApply(res.data);
            setLastNote(res.data.note || "");
            toast.success(
                `AI เติมค่าให้แล้ว: ${res.data.calories} kcal (P${res.data.protein} C${res.data.carbs} F${res.data.fats}) ✨`
            );
        } catch {
            toast.error("วิเคราะห์ไม่สำเร็จ เช็คว่าตั้ง GEMINI_API_KEY บน Render แล้วหรือยัง");
        } finally {
            setAnalyzing(false);
        }
    };

    return (
        <section className={styles.card}>
            <div className={styles.head}>
                <span className={styles.badge}>🤖 AI Food Estimator</span>
                <h3 className={styles.title}>พิมพ์เมนูหรือถ่ายรูปจานข้าว ให้ AI กรอก Macros อัตโนมัติ</h3>
            </div>

            <div className={styles.inputRow}>
                <input
                    type="text"
                    className={styles.textInput}
                    placeholder="เช่น ข้าวโอ๊ต 40g + เวย์ 1 สกู๊ป + โยเกิร์ต หรือแนบรูปแล้วพิมพ์ปริมาณเพิ่ม..."
                    value={promptText}
                    onChange={(e) => setPromptText(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === "Enter") {
                            e.preventDefault();
                            handleEstimate();
                        }
                    }}
                />

                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    className={styles.hiddenInput}
                    onChange={handleFileChange}
                />

                <button
                    type="button"
                    className={styles.cameraBtn}
                    onClick={() => fileInputRef.current?.click()}
                    disabled={analyzing}
                >
                    📷 {previewImg ? "เปลี่ยนรูป" : "ถ่าย/เลือกรูป"}
                </button>

                <button
                    type="button"
                    className={styles.analyzeBtn}
                    onClick={handleEstimate}
                    disabled={analyzing}
                >
                    {analyzing ? "⏳ กำลังวิเคราะห์..." : "✨ วิเคราะห์"}
                </button>
            </div>

            {previewImg && (
                <div className={styles.previewWrap}>
                    <img src={previewImg} alt="Food preview" className={styles.previewImg} />
                    <div className={styles.previewMeta}>
                        <span>พร้อมส่งให้ AI วิเคราะห์แล้ว</span>
                        <button
                            type="button"
                            className={styles.removeImgBtn}
                            onClick={() => setPreviewImg("")}
                            disabled={analyzing}
                        >
                            ✕ ลบรูป
                        </button>
                    </div>
                </div>
            )}

            {lastNote && (
                <div className={styles.aiNote}>
                    <strong>💡 AI ประเมินว่า:</strong> {lastNote}
                </div>
            )}
        </section>
    );
}