import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  fetchRegions,
  fetchDistricts,
  fetchSchools,
  fetchInspectionTypes,
  createInspection,
} from "../api/monitoring";
import type {
  Region,
  District,
  School,
  InspectionType,
} from "../api/monitoring";
import "./SchoolsPage.css";

export function SchoolsPage() {
  const [regions, setRegions] = useState<Region[]>([]);
  const [districts, setDistricts] = useState<District[]>([]);
  const [schools, setSchools] = useState<School[]>([]);

  const [inspectionTypes, setInspectionTypes] = useState<InspectionType[]>([]);
  const [inspectionTypeId, setInspectionTypeId] = useState<number | "">("");

  const [regionId, setRegionId] = useState<number | undefined>();
  const [districtId, setDistrictId] = useState<number | undefined>();
  const [search, setSearch] = useState("");
  const [onlyPrivate, setOnlyPrivate] = useState(true);

  const [loading, setLoading] = useState(false);
  const [creatingId, setCreatingId] = useState<number | null>(null); // для disabled кнопки

  const navigate = useNavigate();

  // регионы + виды проверок
  useEffect(() => {
    fetchRegions().then(setRegions);
    fetchInspectionTypes().then(setInspectionTypes);
  }, []);

  // районы по региону
  useEffect(() => {
    if (regionId) {
      fetchDistricts(regionId).then(setDistricts);
    } else {
      setDistricts([]);
      setDistrictId(undefined);
    }
  }, [regionId]);

  // загрузка школ
  useEffect(() => {
    setLoading(true);
    fetchSchools({
      region: regionId,
      district: districtId,
      is_private: onlyPrivate,
      search,
    })
      .then(setSchools)
      .finally(() => setLoading(false));
  }, [regionId, districtId, onlyPrivate, search]);

  const handleCreateInspection = async (school: School) => {
    if (!inspectionTypeId) {
      alert("Сначала выберите вид проверки.");
      return;
    }

    try {
      setCreatingId(school.id);
      const year = new Date().getFullYear();

      const inspection = await createInspection({
        inspection_type_id: Number(inspectionTypeId),
        school_id: school.id,
        region_id: school.region.id, // бэк всё равно сверит с школой
        district_id: school.district.id,
        year,
      });

      // сразу переходим на страницу заполнения акта
      navigate(`/inspections/${inspection.id}`);
    } catch (e) {
      console.error(e);
      alert("Ошибка при создании акта проверки.");
    } finally {
      setCreatingId(null);
    }
  };

  return (
    <div className="schools">
      <section className="schools__filters-card">
        <div className="schools__filters-header">
          <div>
            <h2 className="schools__filters-title">Организации образования</h2>
            <p className="schools__filters-subtitle">
              Выберите вид проверки, регион и школу для создания акта.
            </p>
          </div>
          <button
            className="btn btn--ghost"
            onClick={() => {
              setRegionId(undefined);
              setDistrictId(undefined);
              setSearch("");
              setOnlyPrivate(true);
            }}
          >
            Сбросить фильтры
          </button>
        </div>

        <div className="schools__filters-grid">
          <div className="schools__field">
            <label>Вид проверки</label>
            <select
              className="select"
              value={inspectionTypeId}
              onChange={(e) =>
                setInspectionTypeId(
                  e.target.value ? Number(e.target.value) : ""
                )
              }
            >
              <option value="">Не выбрано</option>
              {inspectionTypes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div className="schools__field">
            <label>Регион</label>
            <select
              className="select"
              value={regionId ?? ""}
              onChange={(e) =>
                setRegionId(
                  e.target.value ? Number(e.target.value) : undefined
                )
              }
            >
              <option value="">Все регионы</option>
              {regions.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>

          <div className="schools__field">
            <label>Район / город</label>
            <select
              className="select"
              value={districtId ?? ""}
              onChange={(e) =>
                setDistrictId(
                  e.target.value ? Number(e.target.value) : undefined
                )
              }
            >
              <option value="">Все районы</option>
              {districts.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>

          <div className="schools__field">
            <label>Поиск по названию / НП</label>
            <input
              className="input"
              placeholder="Например, «№15» или «Шымкент»"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>

          <div className="schools__field schools__field--checkbox">
            <label className="schools__checkbox-label">
              <input
                type="checkbox"
                checked={onlyPrivate}
                onChange={(e) => setOnlyPrivate(e.target.checked)}
              />
              <span>Только частные школы</span>
            </label>
            <span className="schools__hint">
              данные из ОСО, признак определяется полем «частная»
            </span>
          </div>
        </div>
      </section>

      <section className="schools__table-card">
        <div className="schools__table-header">
          <div>
            <h3 className="schools__table-title">
              Найдено школ: {loading ? "..." : schools.length}
            </h3>
            <p className="schools__table-subtitle">
              Выберите организацию и создайте акт проверки.
            </p>
          </div>
        </div>

        <div className="schools__table-wrapper">
          {loading ? (
            <div className="schools__empty">Загружаем школы…</div>
          ) : schools.length === 0 ? (
            <div className="schools__empty">
              Ничего не найдено. Измените фильтры или запрос.
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>#</th>
                  <th>Регион</th>
                  <th>Район / город</th>
                  <th>Организация</th>
                  <th>Населённый пункт</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {schools.map((s, idx) => (
                  <tr key={s.id}>
                    <td>{idx + 1}</td>
                    <td>{s.region?.name}</td>
                    <td>{s.district?.name}</td>
                    <td>{s.name}</td>
                    <td>{s.locality}</td>
                    <td>
                      <button
                        className="btn btn--primary"
                        disabled={!inspectionTypeId || creatingId === s.id}
                        onClick={() => handleCreateInspection(s)}
                      >
                        {creatingId === s.id
                          ? "Создаём..."
                          : "Создать проверку"}
                      </button>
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
