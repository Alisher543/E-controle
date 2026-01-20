import { useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import "./Layout.css";
import { fetchMe } from "../api/monitoring";
import type { MeResponse } from "../api/monitoring";
import { logout } from "../api/auth";

interface Props {
  children: React.ReactNode;
}

export function Layout({ children }: Props) {
  const [me, setMe] = useState<MeResponse | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    fetchMe()
      .then(setMe)
      .catch(() => {
        // если ошибка — просто не показываем пользователя
      });
  }, []);

  const profile = me?.monitoring_profile;

  let roleLabel = "";
  if (profile) {
    roleLabel =
      profile.role === "center" ? "Центр мониторинга" : "Инспектор ДОКСО";
  } else if (me?.user?.is_superuser) {
    roleLabel = "Администратор";
  }

  const regionLabel =
    profile?.region?.name ||
    (me?.user?.is_superuser ? "Все регионы" : "") ||
    "";

  const fullName =
    me &&
    (me.user.first_name || me.user.last_name
      ? `${me.user.last_name} ${me.user.first_name}`.trim()
      : me.user.username);

  const handleLogout = () => {
    logout();
    navigate("/login", { replace: true });
  };

  return (
    <div className="layout">
      <aside className="layout__sidebar">
        <div className="layout__logo">
          <div className="layout__logo-mark">E</div>
          <div className="layout__logo-text">
            <span className="layout__logo-title">E-Control</span>
            <span className="layout__logo-sub">Мониторинг</span>
          </div>
        </div>

        <nav className="layout__nav">
          <NavLink
            to="/schools"
            className={({ isActive }) =>
              "layout__nav-item" + (isActive ? " layout__nav-item--active" : "")
            }
          >
            🏫 Школы
          </NavLink>
          <NavLink
            to="/inspections"
            className={({ isActive }) =>
              "layout__nav-item" + (isActive ? " layout__nav-item--active" : "")
            }
          >
            📋 Проверки
          </NavLink>
        </nav>

        <div className="layout__footer">
          <span className="layout__footer-label">zhas</span>
          <span className="layout__footer-text">galam.kz</span>
        </div>
      </aside>

      <div className="layout__main">
        <header className="layout__header">
          <div>
            <h1 className="layout__title">Мониторинг</h1>
            <p className="layout__subtitle">
              Выбор организаций, создание актов проверок и заполнение критериев.
            </p>
          </div>

          <div className="layout__header-meta">
            <span className="layout__badge">2026 учебный год</span>

            {fullName && (
              <div className="layout__user-block">
                <div className="layout__user-info">
                  <span className="layout__user-name">{fullName}</span>
                  {roleLabel && (
                    <span className="layout__user-role">
                      {roleLabel}
                      {regionLabel ? ` · ${regionLabel}` : ""}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  className="layout__logout-btn"
                  onClick={handleLogout}
                >
                  Выйти
                </button>
              </div>
            )}
          </div>
        </header>

        <main className="layout__content">{children}</main>
      </div>
    </div>
  );
}
