/** Tabulka žebříčku přes DOM — data jdou jen do textContent, nikdy do innerHTML. */
export function leaderTable(
  headers: string[], rows: (string | number)[][], doc: Document = document,
): HTMLTableElement {
  const table = doc.createElement('table')
  table.className = 'lb-table'
  const addRow = (tag: 'th' | 'td', cells: (string | number)[]): void => {
    const tr = doc.createElement('tr')
    for (const c of cells) {
      const cell = doc.createElement(tag)
      cell.textContent = String(c)
      tr.appendChild(cell)
    }
    table.appendChild(tr)
  }
  addRow('th', headers)
  for (const r of rows) addRow('td', r)
  return table
}
