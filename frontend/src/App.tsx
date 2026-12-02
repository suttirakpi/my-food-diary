// frontend/src/App.tsx
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import DailyLog from "./pages/DailyLog";
import AddMeal from "./pages/AddMeal";
import Trends from "./pages/Trends";
import MealHistory from "./pages/MealHistory";
import CalendarView from "./pages/CalendarView";
import WorkoutPlan from "./pages/WorkoutPlan";
import WeightTracker from "./pages/WeightTracker";
import Settings from "./pages/Settings";

function App() {
  return (
    <BrowserRouter>
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 2800,
          style: {
            fontFamily: "var(--font-body)",
            fontSize: "14px",
            fontWeight: 500,
            borderRadius: "16px",
            padding: "12px 18px",
            background: "rgba(255, 255, 255, 0.94)",
            backdropFilter: "blur(10px)",
            boxShadow: "0 12px 30px -6px rgba(30, 150, 101, 0.16)",
            border: "1px solid #d9f4e5",
            color: "#1b2e26",
          },
          success: {
            iconTheme: {
              primary: "#2bb67d",
              secondary: "#ffffff",
            },
          },
          error: {
            iconTheme: {
              primary: "#e5536b",
              secondary: "#ffffff",
            },
          },
        }}
      />
      <Routes>
        <Route path="/" element={<DailyLog />} />
        <Route path="/add-meal" element={<AddMeal />} />
        <Route path="/trends" element={<Trends />} />
        <Route path="/history" element={<MealHistory />} />
        <Route path="/calendar" element={<CalendarView />} />
        <Route path="/workout-plan" element={<WorkoutPlan />} />
        <Route path="/weight" element={<WeightTracker />} />
        <Route path="/settings" element={<Settings />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;