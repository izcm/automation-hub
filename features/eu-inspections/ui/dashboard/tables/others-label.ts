// the text on the "Others" row when only some of it is selected
export function othersLabel(name: string, selectedCount: number) {
  return `${name} — ${selectedCount} selected`;
}
