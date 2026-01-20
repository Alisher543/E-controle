import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
  fetchInspection,
  fetchInspectionResults,
  updateInspectionResult,
  submitInspection,
  approveInspection,
  fetchMe,
} from "../api/monitoring";
import type { Inspection, InspectionResult } from "../api/monitoring";

import "./InspectionChecklistPage.css";

type ValueType = "bool" | "int" | "decimal" | "text" | "date";

type CriterionInResult = {
  id: number;
  code?: string | null;
  name: string;
  value_type: ValueType;
  max_score?: number | string | null;

  // optional (если сериализатор отдаёт)
  category_name?: string | null;
  parent_id?: number | null;
  parent_name?: string | null;
};

// Что реально может прийти с API: criterion иногда строка, иногда объект
type ApiResultRow = Omit<InspectionResult, "criterion"> & {
  criterion: string | CriterionInResult;
  value_date?: string | null; // "YYYY-MM-DD"
};

// То, что мы хотим иметь в UI: criterion всегда объект
type ResultRow = Omit<InspectionResult, "criterion"> & {
  criterion: CriterionInResult;
  value_date?: string | null;
};

// Патч, который НЕЛЬЗЯ использовать для изменения criterion/id/inspection
type ResultPatch = Partial<Omit<ResultRow, "criterion" | "id" | "inspection">>;

type Role = "center" | "inspector" | string | null;

const STATUS_LABELS: Record<string, string> = {
  draft: "Черновик",
  in_progress: "В процессе",
  completed: "Отправлен в центр",
  approved: "Утверждён центром",
};

function fmtDateTimeRu(iso?: string | null) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  return d.toLocaleString("ru-RU", { dateStyle: "medium", timeStyle: "short" });
}

function normalizeRow(r: ApiResultRow): ResultRow {
  const crit = r.criterion;

  // Если API вернул строку — делаем объект по умолчанию
  const criterionObj: CriterionInResult =
    typeof crit === "string"
      ? {
          id: 0,
          code: null,
          name: crit,
          value_type: "bool", // дефолт (лучше, чем падать)
          max_score: null,
        }
      : crit;

  return {
    ...(r as any),
    criterion: criterionObj,
  } as ResultRow;
}

export function InspectionChecklistPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const inspectionId = Number(id);

  // расширим inspection, чтобы можно было показывать submitted_at/approved_at, если они есть
  const [inspection, setInspection] = useState<
    (Inspection & { submitted_at?: string | null; approved_at?: string | null }) | null
  >(null);

  const [results, setResults] = useState<ResultRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [approving, setApproving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [role, setRole] = useState<Role>(null);

  const isInspector = role === "inspector";
  const isCenter = role === "center";

  // Можно редактировать только инспектору и только draft / in_progress
  const canEdit =
    !!inspection &&
    isInspector &&
    (inspection.status === "draft" || inspection.status === "in_progress");

  const statusLabel = useMemo(() => {
    return STATUS_LABELS[inspection?.status ?? ""] ?? inspection?.status ?? "";
  }, [inspection?.status]);

  // --- загрузка роли ---
  useEffect(() => {
    fetchMe()
      .then((me: any) => setRole(me?.monitoring_profile?.role ?? null))
      .catch((e) => console.error(e));
  }, []);

  // --- загрузка проверки и результатов ---
  useEffect(() => {
    if (!inspectionId) return;

    const load = async () => {
      try {
        setLoading(true);
        setError(null);

        const [insp, res] = await Promise.all([
          fetchInspection(inspectionId),
          fetchInspectionResults(inspectionId),
        ]);

        setInspection(insp as any);

        const normalized = (res as ApiResultRow[]).map(normalizeRow);
        setResults(normalized);
      } catch (e: any) {
        console.error(e);
        setError("Ошибка загрузки проверки");
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [inspectionId]);

  // --- helper: локально обновляем + PATCH на сервер ---
  const patchAndSave = (resultId: number, patch: ResultPatch) => {
    setResults((prev) =>
      prev.map((r) =>
        r.id === resultId ? ({ ...r, ...patch } as ResultRow) : r,
      ),
    );

    // updateInspectionResult у тебя типизирован как Partial<InspectionResult>,
    // а patch у нас шире (в т.ч. value_date). Поэтому один каст на вызов.
    updateInspectionResult(resultId, patch as any).catch((err) => {
      console.error(err);
      alert("Не удалось сохранить изменение. Обновите страницу и попробуйте снова.");
    });
  };

  const handleValueChange = (row: ResultRow, raw: string | boolean) => {
    if (!canEdit) return;

    const vt = row.criterion.value_type;
    const rid = row.id;

    if (vt === "bool") {
      patchAndSave(rid, { value_bool: Boolean(raw) as any });
      return;
    }

    const str = String(raw);

    if (vt === "int") {
      patchAndSave(rid, { value_int: str === "" ? null : Number(str) } as any);
      return;
    }

    if (vt === "decimal") {
      patchAndSave(rid, { value_decimal: str === "" ? null : Number(str) } as any);
      return;
    }

    if (vt === "text") {
      patchAndSave(rid, { value_text: str } as any);
      return;
    }

    if (vt === "date") {
      // input[type="date"] возвращает "YYYY-MM-DD"
      patchAndSave(rid, { value_date: str === "" ? null : str });
      return;
    }
  };

  const handleScoreChange = (row: ResultRow, str: string) => {
    if (!canEdit) return;
    patchAndSave(row.id, { score: str === "" ? null : Number(str) } as any);
  };

  // --- отправка в центр (инспектор) ---
  const handleSubmit = async () => {
    if (!inspectionId || !inspection) return;
    if (!canEdit) return;

    if (
      !window.confirm(
        "Отправить акт в центр? После этого вы не сможете его редактировать.",
      )
    ) {
      return;
    }

    try {
      setSubmitting(true);
      const updated = await submitInspection(inspectionId);
      setInspection(updated as any);
    } catch (e: any) {
      console.error(e);
      alert("Ошибка при отправке акта в центр");
    } finally {
      setSubmitting(false);
    }
  };

  // --- утверждение центром ---
  const handleApprove = async () => {
    if (!inspectionId || !inspection) return;
    if (!isCenter || inspection.status !== "completed") return;

    if (!window.confirm("Утвердить акт? После утверждения он будет только для чтения.")) {
      return;
    }

    try {
      setApproving(true);
      const updated = await approveInspection(inspectionId);
      setInspection(updated as any);
    } catch (e: any) {
      console.error(e);
      alert("Ошибка при утверждении акта");
    } finally {
      setApproving(false);
    }
  };

  // --- состояния ---
  if (!inspectionId) return <div className="page-shell">Некорректный ID проверки</div>;
  if (loading) return <div className="page-shell">Загрузка проверки...</div>;

  if (error || !inspection) {
    return (
      <div className="page-shell">
        <div className="card">
          <p className="muted">{error ?? "Проверка не найдена"}</p>
          <button className="btn" onClick={() => navigate(-1)}>
            Назад
          </button>
        </div>
      </div>
    );
  }

  const submittedAt = (inspection as any)?.submitted_at ?? null;
  const approvedAt = (inspection as any)?.approved_at ?? null;

  return (
    <div className="page-shell">
      <div className="card header-card">
        <div className="header-top">
          <div className="header-title">
            <h2 className="h2">
              Акт проверки: <span className="accent">{inspection.school.name}</span>{" "}
              {inspection.year ? (
                <span className="muted">({inspection.year} г.)</span>
              ) : null}
            </h2>

            <div className="meta-grid">
              <div className="meta-item">
                <div className="meta-label">Вид проверки</div>
                <div className="meta-value">{inspection.inspection_type.name}</div>
              </div>
              <div className="meta-item">
                <div className="meta-label">Регион</div>
                <div className="meta-value">{inspection.region.name}</div>
              </div>
              <div className="meta-item">
                <div className="meta-label">Район</div>
                <div className="meta-value">{inspection.district.name}</div>
              </div>
              <div className="meta-item">
                <div className="meta-label">Статус</div>
                <div className="meta-value">
                  <span className={`status-pill status-${inspection.status}`}>
                    {statusLabel}
                  </span>
                </div>
              </div>

              {submittedAt ? (
                <div className="meta-item">
                  <div className="meta-label">Отправлено</div>
                  <div className="meta-value">{fmtDateTimeRu(submittedAt)}</div>
                </div>
              ) : null}

              {approvedAt ? (
                <div className="meta-item">
                  <div className="meta-label">Утверждено</div>
                  <div className="meta-value">{fmtDateTimeRu(approvedAt)}</div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="header-actions">
            <button className="btn" onClick={() => navigate(-1)}>
              Назад к списку
            </button>

            {canEdit && (
              <button className="btn btn-primary" onClick={handleSubmit} disabled={submitting}>
                {submitting ? "Отправка..." : "Отправить в центр"}
              </button>
            )}

            {isCenter && inspection.status === "completed" && (
              <button className="btn btn-secondary" onClick={handleApprove} disabled={approving}>
                {approving ? "Утверждаем..." : "Утвердить акт"}
              </button>
            )}
          </div>
        </div>

        {inspection.total_score !== null && inspection.total_score !== undefined && (
          <div className="total-line">
            <span className="muted">Итоговый балл:</span>{" "}
            <span className="total-score">{inspection.total_score}</span>
          </div>
        )}
      </div>

      <div className="card table-card">
        <div className="table-head">
          <div className="table-title">Чек-лист критериев</div>
          <div className="table-hint muted">
            {canEdit ? "Изменения сохраняются сразу" : "Режим просмотра"}
          </div>
        </div>

        <div className="table-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th className="col-n">№</th>
                <th className="col-code">Код</th>
                <th className="col-crit">Критерий</th>
                <th className="col-val">Значение</th>
                <th className="col-score">Балл</th>
                <th className="col-vio">Наруш.</th>
                <th className="col-com">Комментарий</th>
              </tr>
            </thead>

            <tbody>
              {results.map((r, idx) => {
                const vt = r.criterion?.value_type;
                const disabled = !canEdit;

                const groupLine =
                  r.criterion?.parent_name || r.criterion?.category_name
                    ? `${r.criterion?.category_name ?? ""}${
                        r.criterion?.parent_name ? ` · ${r.criterion.parent_name}` : ""
                      }`
                    : "";

                return (
                  <tr key={r.id} className={disabled ? "row-disabled" : ""}>
                    <td className="col-n">{idx + 1}</td>
                    <td className="col-code">{r.criterion?.code ?? "-"}</td>

                    <td className="col-crit">
                      <div className="crit-name">{r.criterion?.name ?? ""}</div>
                      {groupLine ? <div className="crit-sub muted">{groupLine}</div> : null}
                    </td>

                    {/* Значение */}
                    <td className="col-val">
                      {vt === "bool" && (
                        <label className={`switch ${disabled ? "is-disabled" : ""}`}>
                          <input
                            type="checkbox"
                            checked={!!(r as any).value_bool}
                            disabled={disabled}
                            onChange={(e) => handleValueChange(r, e.target.checked)}
                          />
                          <span className="switch-ui" />
                          <span className="switch-label">Да / Нет</span>
                        </label>
                      )}

                      {vt === "int" && (
                        <input
                          className="input"
                          type="number"
                          step={1}
                          value={(r as any).value_int ?? ""}
                          disabled={disabled}
                          onChange={(e) => handleValueChange(r, e.target.value)}
                        />
                      )}

                      {vt === "decimal" && (
                        <input
                          className="input"
                          type="number"
                          step="0.01"
                          value={(r as any).value_decimal ?? ""}
                          disabled={disabled}
                          onChange={(e) => handleValueChange(r, e.target.value)}
                        />
                      )}

                      {vt === "text" && (
                        <input
                          className="input"
                          type="text"
                          value={(r as any).value_text ?? ""}
                          disabled={disabled}
                          onChange={(e) => handleValueChange(r, e.target.value)}
                        />
                      )}

                      {vt === "date" && (
                        <input
                          className="input"
                          type="date"
                          value={(r as any).value_date ?? ""}
                          disabled={disabled}
                          onChange={(e) => handleValueChange(r, e.target.value)}
                        />
                      )}

                      {!vt && <span className="muted">—</span>}
                    </td>

                    {/* Балл */}
                    <td className="col-score">
                      <div className="score-wrap">
                        <input
                          className="input input-score"
                          type="number"
                          step="0.1"
                          value={(r as any).score ?? ""}
                          disabled={disabled}
                          onChange={(e) => handleScoreChange(r, e.target.value)}
                        />
                        {r.criterion?.max_score ? (
                          <span className="muted score-max">/ {r.criterion.max_score}</span>
                        ) : null}
                      </div>
                    </td>

                    {/* Нарушение */}
                    <td className="col-vio">
                      <input
                        type="checkbox"
                        checked={!!(r as any).has_violation}
                        disabled={disabled}
                        onChange={(e) =>
                          patchAndSave(r.id, { has_violation: e.target.checked } as any)
                        }
                      />
                    </td>

                    {/* Комментарий */}
                    <td className="col-com">
                      <textarea
                        className="textarea"
                        value={(r as any).violation_comment || ""}
                        disabled={disabled}
                        onChange={(e) =>
                          patchAndSave(r.id, { violation_comment: e.target.value } as any)
                        }
                        rows={2}
                      />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {!results.length ? <div className="empty muted">Нет критериев для этой проверки</div> : null}
      </div>
    </div>
  );
}
