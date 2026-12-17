// The home page shows only the newest annual board.
export function latestBoardYear(rows) {
  const years = (rows ?? []).map((r) => r.year).filter((y) => typeof y === 'number');
  return years.length ? Math.max(...years) : null;
}
