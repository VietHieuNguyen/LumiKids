/** Keep complete counters for screens that group by state across multiple pages. */
export async function assignmentPages<T extends {assignmentId: string}>(
  load: (query: string) => Promise<T[]>,
) {
  const items: T[] = [];
  const seen = new Set<string>();
  let after = "";
  for (;;) {
    const page = await load("?limit=50" + (after ? "&after=" + encodeURIComponent(after) : ""));
    for (const row of page) {
      if (!seen.has(row.assignmentId)) items.push(row);
      seen.add(row.assignmentId);
    }
    if (page.length < 50) return items;
    const last = page[page.length - 1].assignmentId;
    if (last === after) throw new Error("Không thể tải trang bài giao tiếp theo.");
    after = last;
  }
}
