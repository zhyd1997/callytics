import type { PageQuery } from "@/modules/dashboard/overview/model";

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export function pageQueryFromSearch(params: URLSearchParams): PageQuery {
  const query: PageQuery = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    query[key] = values.length > 1 ? values : values[0];
  }
  return query;
}

export function isInsightsView(params: PageQuery) {
  return first(params.view) === "insights";
}
