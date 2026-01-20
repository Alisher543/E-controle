import api from "./http";

// ---------- Базовые типы ----------

export interface Region {
  id: number;
  name: string;
}

export interface District {
  id: number;
  name: string;
  region: Region;
}

export interface School {
  id: number;
  os_id: number | null;
  name: string;
  name_kz: string;
  name_kz_full: string;
  name_ru_full: string;
  locality: string;
  region: Region;
  district: District;
  is_private: boolean;
}

export interface InspectionType {
  id: number;
  code: string;
  name: string;
  description?: string;
}

export interface Criterion {
  id: number;
  category: number;
  code: string;
  name: string;
  value_type: "bool" | "int" | "decimal" | "text" | "date";
  max_score: number | null;
  order: number;
  is_active: boolean;
}

export interface CriterionCategory {
  id: number;
  inspection_type: number;
  name: string;
  order: number;
  criterias: Criterion[];
}

export interface Inspection {
  id: number;
  inspection_type: InspectionType;
  school: School;
  region: Region;
  district: District;
  year: number;
  date_visit: string | null;
  status: string;
  total_score: number | null;
  comment: string;

  // ✅ егер бэкте бар болса — өте дұрыс
  submitted_at?: string | null; // ISO string
}

// ---------- /me ----------

export type MonitoringRole = "center" | "inspector";

export interface MeUser {
  id: number;
  username: string;
  first_name: string;
  last_name: string;
  email: string;
  is_superuser: boolean;
}

export interface MonitoringProfile {
  id: number;
  role: MonitoringRole;
  region: Region | null;
  district: District | null;
}

export interface MeResponse {
  user: MeUser;
  monitoring_profile: MonitoringProfile | null;
}

export async function fetchMe(): Promise<MeResponse> {
  const { data } = await api.get<MeResponse>("/api/monitoring/me/");
  return data;
}

// ---------- Справочники ----------

export async function fetchRegions() {
  const { data } = await api.get<Region[]>("/api/monitoring/regions/");
  return data;
}

export async function fetchDistricts(regionId?: number) {
  const { data } = await api.get<District[]>("/api/monitoring/districts/", {
    params: regionId ? { region: regionId } : {},
  });
  return data;
}

export async function fetchSchools(params: {
  region?: number;
  district?: number;
  is_private?: boolean;
  search?: string;
}) {
  const { data } = await api.get<School[]>("/api/monitoring/schools/", {
    params: {
      ...params,
      is_private: params.is_private ? "true" : undefined,
      search: params.search || undefined,
    },
  });
  return data;
}

export async function fetchInspectionTypes() {
  const { data } = await api.get<InspectionType[]>(
    "/api/monitoring/inspection-types/",
  );
  return data;
}

export async function fetchInspectionTypeWithCategories(id: number) {
  const { data } = await api.get<InspectionType>(
    `/api/monitoring/inspection-types/${id}/`,
  );
  return data;
}

// ---------- Акты проверок ----------

export async function createInspection(payload: {
  inspection_type_id: number;
  school_id: number;

  // ⚠️ егер бэкте region/district автоподставка болса — бұларды жібермей-ақ қоюға болады
  region_id: number;
  district_id: number;

  year: number;
  date_visit?: string;
  comment?: string;
}) {
  const { data } = await api.post<Inspection>(
    "/api/monitoring/inspections/",
    payload,
  );
  return data;
}

export async function fetchInspection(id: number) {
  const { data } = await api.get<Inspection>(
    `/api/monitoring/inspections/${id}/`,
  );
  return data;
}

// ===== Результаты проверки (InspectionResult) =====

export interface InspectionResult {
  id: number;
  inspection: number;

  // сенде string деп тұр — қалдырамыз
  criterion: string;

  value_bool: boolean | null;
  value_int: number | null;
  value_decimal: number | null;
  value_text: string;

  // ✅ егер бэкте бар болса
  value_date?: string | null;

  score: number | null;
  has_violation: boolean;
  violation_comment: string;
}

export async function fetchInspectionResults(
  inspectionId: number,
): Promise<InspectionResult[]> {
  const { data } = await api.get<InspectionResult[]>(
    "/api/monitoring/inspection-results/",
    { params: { inspection: inspectionId } },
  );
  return data;
}

export type InspectionResultUpdatePayload = {
  value_bool?: boolean | null;
  value_int?: number | null;
  value_decimal?: number | null;
  value_text?: string;
  value_date?: string | null;
  score?: number | null;
  has_violation?: boolean;
  violation_comment?: string;
};

export async function updateInspectionResult(
  id: number,
  payload: InspectionResultUpdatePayload,
): Promise<InspectionResult> {
  const { data } = await api.patch<InspectionResult>(
    `/api/monitoring/inspection-results/${id}/`,
    payload,
  );
  return data;
}

export async function submitInspection(id: number): Promise<Inspection> {
  const { data } = await api.post<Inspection>(
    `/api/monitoring/inspections/${id}/submit/`,
  );
  return data;
}

export async function approveInspection(id: number) {
  const { data } = await api.post<Inspection>(
    `/api/monitoring/inspections/${id}/approve/`,
  );
  return data;
}

// ---------- Фильтры списка/статистики/экспорта ----------

// ✅ осыны фронтта бір типпен қолданамыз
export type InspectionsQuery = {
  region?: number;
  district?: number;
  school?: number;

  status?: string;

  // ✅ жаңа фильтрлер
  inspection_type?: number;
  year?: number;

  // ✅ submitted_at бойынша (YYYY-MM-DD)
  date_from?: string; // 2026-01-01
  date_to?: string;   // 2026-01-31
};

export async function fetchInspections(params?: InspectionsQuery) {
  const { data } = await api.get<Inspection[]>("/api/monitoring/inspections/", {
    params,
  });
  return data;
}

export interface InspectionStatsRegionRow {
  region_id: number | null;
  region_name: string | null;
  total: number;
  completed: number;
  approved: number;
}

export interface InspectionStats {
  total: number;
  total_completed: number;
  total_approved: number;
  by_region: InspectionStatsRegionRow[];
}

export async function fetchInspectionStats(params?: InspectionsQuery) {
  const { data } = await api.get<InspectionStats>(
    "/api/monitoring/inspections/stats/",
    { params },
  );
  return data;
}

export async function exportInspectionsExcel(params?: InspectionsQuery) {
  const response = await api.get<Blob>(
    "/api/monitoring/inspections/export/",
    {
      params,
      responseType: "blob",
    },
  );
  return response.data;
}
