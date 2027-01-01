export function writeHistoryUrl(href: string, mode: "push" | "replace") {
  if (mode === "push") window.history.pushState(null, "", href);
  else window.history.replaceState(null, "", href);
}

export function hrefWithQuery(pathname: string, params: URLSearchParams) {
  return pathname + (params.size ? "?" + params.toString() : "");
}
