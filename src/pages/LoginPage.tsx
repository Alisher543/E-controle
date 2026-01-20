import { useState } from "react";
import type { FormEvent } from "react";

import { useNavigate } from "react-router-dom";
import { login } from "../api/auth";
import "./LoginPage.css";

export function LoginPage() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);

    try {
      await login(username, password);
      navigate("/schools", { replace: true });
    } catch (err: any) {
      console.error(err);
      if (err.response?.status === 401) {
        setError("Неверные логин или пароль.");
      } else if (err.response?.status === 403) {
        setError("У вас нет доступа к модулю мониторинга.");
      } else {
        setError("Ошибка входа. Попробуйте ещё раз.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="login">
      <div className="login__card">
        <div className="login__logo">
          <div className="login__logo-mark">E</div>
          <div className="login__logo-text">
            <span className="login__logo-title">E-Control</span>
            <span className="login__logo-sub">Monitoring</span>
          </div>
        </div>

        <h1 className="login__title">Вход в систему</h1>
        <p className="login__subtitle">
          Введите учётные данные инспектора ДОКСО или Центра.
        </p>

        <form className="login__form" onSubmit={handleSubmit}>
          <div className="login__field">
            <label>Логин</label>
            <input
              className="input"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="username"
              autoComplete="username"
            />
          </div>

          <div className="login__field">
            <label>Пароль</label>
            <div className="login__password-wrapper">
              <input
                className="input login__password-input"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
              />
              <button
                type="button"
                className="login__password-toggle"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"}
              >
                <span className="login__password-icon">
                  {showPassword ? "🙈" : "👁"}
                </span>
              </button>
            </div>
          </div>

          {error && <div className="login__error">{error}</div>}

          <button
            className="btn btn--primary login__button"
            type="submit"
            disabled={loading}
          >
            {loading ? "Входим..." : "Войти"}
          </button>
        </form>

        <p className="login__hint">
          Доступ выдаёт администратор: создаёт пользователя и привязывает к
          региону/району в админке.
        </p>
      </div>
    </div>
  );
}
