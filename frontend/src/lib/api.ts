// frontend/src/lib/api.ts
import axios from "axios";

// บนเว็บจริง (Vercel) จะยิงผ่าน /api/... (vercel.json ส่งต่อไป Render ให้)
// ตอนรันในเครื่อง (npm run dev) จะยิงไปที่ Render ตรงๆ
export const api = axios.create({
    baseURL:
        import.meta.env.VITE_API_URL ||
        (import.meta.env.DEV ? "https://my-food-diary-n1tf.onrender.com" : ""),
    withCredentials: true,
    timeout: 30000,
    headers: {
        "Content-Type": "application/json",
    },
});