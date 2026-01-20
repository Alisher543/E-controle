import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchInspections,
  fetchInspectionStats,
  exportInspectionsExcel,
  fetchRegions,
  fetchDistricts,
  fetchInspectionTypes,
  fetchMe,
} from "../api/monitoring";
import type {
  Inspection,
  InspectionStats,
  Region,
  District,
  InspectionType,
  MonitoringRole,
  InspectionsQuery,
} from "../api/monitoring";
import "./InspectionsListPage.css";

const STATUS_LABELS: Record<string, string> = {
  draft: "Черновик",
  in_progress: "В процессе",
  completed: "Отправлен в центр",
  approved: "Утверждён центром",
};

// helper: string -> number | undefined
function toNum(v: string): number | undefined {
  const s = (v ?? "").trim();
  if (!s) return undefined;
  const n = Number(s);
  return Number.isFinite(n) ? n : undefined;
}

export function InspectionsListPage() {
  const [inspections, setInspections] = useState<Inspection[]>([]);
  const [stats, setStats] = useState<InspectionStats | null>(null);

  const [role, setRole] = useState<MonitoringRole | null>(null);

  // ✅ фикс регион инспектора (чтобы Reset не сбрасывал)
  const [fixedRegionId, setFixedRegionId] = useState<string>("");

  // filters (в UI храним string — удобно для select/input)
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [inspectionTypeId, setInspectionTypeId] = useState<string>("");
  const [regionId, setRegionId] = useState<string>("");
  const [districtId, setDistrictId] = useState<string>("");
  const [year, setYear] = useState<string>("");
  const [dateFrom, setDateFrom] = useState<string>(""); // YYYY-MM-DD
  const [dateTo, setDateTo] = useState<string>("");     // YYYY-MM-DD

  // dictionaries
  const [regions, setRegions] = useState<Region[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [inspectionTypes, setInspectionTypes] = useState<InspectionType[]>([]);

  const [loading, setLoading] = useState(false);
  const [exporting, setExporting] = useState(false);

  // 1) load ME + dictionaries
  useEffect(() => {
    const init = async () => {
      try {
        const me = await fetchMe();
        const r = me.monitoring_profile?.role ?? null;
        setRole(r);

        const [types, regs] = await Promise.all([
          fetchInspectionTypes(),
          fetchRegions(),
        ]);

        setInspectionTypes(types);
        setRegions(regs);

        // ✅ фиксированный регион инспектора
        const meRegionId = me.monitoring_profile?.region?.id;
        if (meRegionId) {
          const rid = String(meRegionId);
          setFixedRegionId(rid);
          setRegionId(rid);
        }

        // ✅ центр: по умолчанию показывать "Отправлены в центр"
        if (r === "center") {
          setStatusFilter("completed");
        }
      } catch (e) {
        console.error(e);
      }
    };

    init();
  }, []);

  // 2) load districts on region change
  useEffect(() => {
    const loadDistricts = async () => {
      try {
        setDistricts([]);
        setDistrictId("");

        const rid = toNum(regionId);
        if (!rid) return;

        const d = await fetchDistricts(rid); // ✅ fetchDistricts(number)
        setDistricts(d);
      } catch (e) {
        console.error(e);
      }
    };

    loadDistricts();
  }, [regionId]);

  // 3) role-based: center не должен выбирать draft/in_progress
  useEffect(() => {
    if (
      role === "center" &&
      (statusFilter === "draft" || statusFilter === "in_progress")
    ) {
      setStatusFilter("completed");
    }
  }, [role, statusFilter]);

  // ✅ Build query params (numbers where needed)
  const params: InspectionsQuery = useMemo(() => {
    const p: InspectionsQuery = {};

    if (statusFilter) p.status = statusFilter;

    const it = toNum(inspectionTypeId);
    if (it !== undefined) p.inspection_type = it;

    const rg = toNum(regionId);
    if (rg !== undefined) p.region = rg;

    const ds = toNum(districtId);
    if (ds !== undefined) p.district = ds;

    const y = toNum(year);
    if (y !== undefined) p.year = y;

    if (dateFrom) p.date_from = dateFrom;
    if (dateTo) p.date_to = dateTo;

    return p;
  }, [statusFilter, inspectionTypeId, regionId, districtId, year, dateFrom, dateTo]);

  // 4) load list + stats on filters
  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const [list, s] = await Promise.all([
          fetchInspections(params),
          fetchInspectionStats(params),
        ]);
        setInspections(list);
        setStats(s);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };

    load();
  }, [params]);

  const handleReset = () => {
    setStatusFilter(role === "center" ? "completed" : "");
    setInspectionTypeId("");

    // ✅ инспекторда фикс регион болса — қалдырамыз
    if (fixedRegionId) {
      setRegionId(fixedRegionId);
    } else {
      setRegionId("");
    }

    setDistrictId("");
    setYear("");
    setDateFrom("");
    setDateTo("");
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const blob = await exportInspectionsExcel(params);

      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "inspections.xlsx";
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (e) {
      console.error(e);
      alert("Не удалось сформировать Excel-файл");
    } finally {
      setExporting(false);
    }
  };

  const statusOptions =
    role === "center"
      ? [
          { value: "", label: "Все статусы" },
          { value: "completed", label: "Отправлены в центр" },
          { value: "approved", label: "Утверждены центром" },
        ]
      : [
          { value: "", label: "Все статусы" },
          { value: "draft", label: "Черновики" },
          { value: "in_progress", label: "В процессе" },
          { value: "completed", label: "Отправлены в центр" },
          { value: "approved", label: "Утверждены центром" },
        ];

  return (
    <div className="inspections">
      <section className="inspections__filters-card">
        <div className="inspections__filters-header">
          <div>
            <h2 className="inspections__title">Проверки (акты)</h2>
            <p className="inspections__subtitle">
              Сводный список актов проверок частных школ.
            </p>
          </div>

          <div className="inspections__actions" style={{ gap: 12, flexWrap: "wrap" }}>
            <label className="inspections__field">
              <span>Статус</span>
              <select
                className="select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                {statusOptions.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="inspections__field">
              <span>Вид проверки</span>
              <select
                className="select"
                value={inspectionTypeId}
                onChange={(e) => setInspectionTypeId(e.target.value)}
              >
                <option value="">Все</option>
                {inspectionTypes.map((t) => (
                  <option key={t.id} value={String(t.id)}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="inspections__field">
              <span>Регион</span>
              <select
                className="select"
                value={regionId}
                onChange={(e) => setRegionId(e.target.value)}
                disabled={!!fixedRegionId} // ✅ если регион фиксированный — нельзя менять
              >
                <option value="">Все</option>
                {regions.map((r) => (
                  <option key={r.id} value={String(r.id)}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="inspections__field">
              <span>Район / город</span>
              <select
                className="select"
                value={districtId}
                onChange={(e) => setDistrictId(e.target.value)}
                disabled={!regionId}
              >
                <option value="">Все</option>
                {districts.map((d) => (
                  <option key={d.id} value={String(d.id)}>
                    {d.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="inspections__field">
              <span>Год</span>
              <input
                className="input"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                placeholder="2026"
              />
            </label>

            <label className="inspections__field">
              <span>Дата (от)</span>
              <input
                className="input"
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
              />
            </label>

            <label className="inspections__field">
              <span>Дата (до)</span>
              <input
                className="input"
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
              />
            </label>

            <button className="btn btn--ghost" onClick={handleReset} disabled={loading}>
              Сбросить
            </button>

            <button
              className="btn btn--ghost"
              onClick={handleExport}
              disabled={exporting || loading}
            >
              {exporting ? "Формируем…" : "Выгрузить в Excel"}
            </button>
          </div>
        </div>

        {stats && (
          <div className="inspections__stats">
            <div className="inspections__stat-card">
              <div className="inspections__stat-label">Всего актов</div>
              <div className="inspections__stat-value">{stats.total}</div>
            </div>
            <div className="inspections__stat-card">
              <div className="inspections__stat-label">Отправлено в центр</div>
              <div className="inspections__stat-value">{stats.total_completed}</div>
            </div>
            <div className="inspections__stat-card">
              <div className="inspections__stat-label">Утверждено центром</div>
              <div className="inspections__stat-value">{stats.total_approved}</div>
            </div>
          </div>
        )}
      </section>

      <section className="inspections__table-card">
        <div className="inspections__table-header">
          <h3 className="inspections__table-title">
            Найдено актов: {loading ? "..." : inspections.length}
          </h3>
        </div>

        <div className="inspections__table-wrapper">
          {loading ? (
            <div className="inspections__empty">Загружаем проверки…</div>
          ) : inspections.length === 0 ? (
            <div className="inspections__empty">Пока нет ни одной проверки.</div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>№</th>
                  <th>Школа</th>
                  <th>Регион</th>
                  <th>Район / город</th>
                  <th>Вид проверки</th>
                  <th>Год</th>
                  <th>Дата выезда</th>
                  <th>Статус</th>
                  <th>Итоговый балл</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {inspections.map((ins, index) => (
                  <tr key={ins.id}>
                    <td>{index + 1}</td>
                    <td>{ins.school?.name}</td>
                    <td>{ins.region?.name}</td>
                    <td>{ins.district?.name}</td>
                    <td>{ins.inspection_type?.name}</td>
                    <td>{ins.year ?? "—"}</td>
                    <td>
                      {ins.date_visit
                        ? new Date(ins.date_visit).toLocaleDateString("ru-RU")
                        : "—"}
                    </td>
                    <td>{STATUS_LABELS[ins.status] ?? ins.status}</td>
                    <td>{ins.total_score ?? "—"}</td>
                    <td>
                      <Link className="btn btn--secondary" to={`/inspections/${ins.id}`}>
                        Открыть
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
