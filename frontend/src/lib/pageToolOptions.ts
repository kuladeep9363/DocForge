/** Inclusive, one-based ranges. Semicolons separate output files. */
export function splitRangeGroups(text: string, count: number): number[][] {
  if (!text.trim() || text.length > 10000) throw new Error("Enter ranges such as 1-3;4-6.");
  const groups = text.split(";").map(group => {
    const pages = new Set<number>();
    for (const part of group.split(",")) {
      const match = /^\s*(\d+)\s*(?:-\s*(\d+)\s*)?$/.exec(part);
      if (!match) throw new Error("Enter ranges such as 1-3;4-6.");
      const first = Number(match[1]), last = Number(match[2] || match[1]);
      if (!Number.isSafeInteger(first) || !Number.isSafeInteger(last) || first < 1 || last < first || last > count)
        throw new Error(`Use page numbers between 1 and ${count}.`);
      for (let page = first; page <= last; page++) pages.add(page - 1);
    }
    return [...pages];
  });
  if (groups.length > 1000) throw new Error("Choose no more than 1,000 output files.");
  return groups;
}
