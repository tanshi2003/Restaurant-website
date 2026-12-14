export function formatPrice(value: number): string {
  return "₹" + Math.round(value).toLocaleString("en-IN");
}

export function imageUrl(path: string): string {
  if (/^https?:\/\//i.test(path)) return path;
  return "https://tanshi2003.github.io/Restaurant-website/" + path.replace(/^\//, "");
}
