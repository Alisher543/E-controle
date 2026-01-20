// src/components/RequireAuth.tsx
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getAccessToken } from "../api/auth";
import { fetchMe } from "../api/monitoring"; // <-- ВАЖНО: именно fetchMe

interface Props {
  children: ReactNode;
}

type Status = "checking" | "ok" | "unauth";

export function RequireAuth({ children }: Props) {
  const location = useLocation();
  const [status, setStatus] = useState<Status>("checking");
  const token = getAccessToken();

  useEffect(() => {
    let cancelled = false;

    // нет токена → сразу считаем неавторизованным
    if (!token) {
      setStatus("unauth");
      return;
    }

    async function checkAuth() {
      try {
        // проверяем, что бэк жив и токен рабочий
        await fetchMe();
        if (!cancelled) {
          setStatus("ok");
        }
      } catch (err) {
        console.error("Auth check failed:", err);
        // 401 или Network Error → считаем неавторизованным
        if (!cancelled) {
          setStatus("unauth");
        }
      }
    }

    checkAuth();

    return () => {
      cancelled = true;
    };
  }, [token]);

  if (status === "checking") {
    return <div>Проверка авторизации...</div>;
  }

  if (status === "unauth") {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // status === "ok"
  return <>{children}</>;
}
