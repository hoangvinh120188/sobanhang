/** Di chuyển một phần tử sang vị trí mới, luôn trả về mảng mới và không làm đổi mảng gốc. */
export function moveItem<T>(list: readonly T[], fromIndex: number, toIndex: number): T[] {
  if (
    !Number.isInteger(fromIndex) ||
    !Number.isInteger(toIndex) ||
    fromIndex < 0 ||
    fromIndex >= list.length ||
    toIndex < 0 ||
    toIndex >= list.length ||
    fromIndex === toIndex
  ) {
    return [...list];
  }
  const next = [...list];
  const [moved] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, moved);
  return next;
}

/**
 * Trộn lại danh sách ID toàn cục sau khi sắp xếp một tập con:
 * giữ nguyên vị trí các ID ngoài tập con, và điền các ID trong tập con theo thứ tự mới vào đúng các chỗ cũ của tập con đó.
 */
export function mergeReorderedIds(allIds: readonly string[], reorderedSubsetIds: readonly string[]): string[] {
  if (reorderedSubsetIds.length === 0) return [...allIds];

  const allSet = new Set(allIds);
  const subsetSet = new Set<string>();
  const cleanSubset: string[] = [];
  for (const id of reorderedSubsetIds) {
    if (allSet.has(id) && !subsetSet.has(id)) {
      subsetSet.add(id);
      cleanSubset.push(id);
    }
  }

  let cursor = 0;
  return allIds.map((id) => (subsetSet.has(id) && cursor < cleanSubset.length ? cleanSubset[cursor++] : id));
}
