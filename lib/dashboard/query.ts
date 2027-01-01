import type { PageQuery } from "@/modules/dashboard/overview/model";

const first = (value: string | string[] | undefined) =>
  Array.isArray(value) ? value[0] : value;

export function isInsightsQuery(params: PageQuery) {
  return first(params.view) === "insights";
}

export function pageQueryKey(params: PageQuery) {
  return JSON.stringify(
    Object.keys(params)
      .sort()
      .map((key) => [key, params[key] ?? null]),
  );
}

export function parsePageQueryKey(key: string): PageQuery {
  const entries = JSON.parse(key) as Array<[string, string | string[] | null]>;
  return Object.fromEntries(entries.map(([name, value]) => [name, value ?? undefined]));
}
