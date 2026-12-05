const FORMULA_START = /^[=+\-@\t\r]/;

const escapeCell = (value: unknown): string => {
  if (typeof value === 'number') {
    return value.toLocaleString('es-AR', { useGrouping: false, maximumFractionDigits: 2 });
  }
  let text = value === null || value === undefined ? '' : String(value);
  if (FORMULA_START.test(text)) text = `'${text}`;
  if (/[";\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
};

export const downloadCsv = (filename: string, headers: string[], rows: unknown[][]): void => {
  const lines = [headers, ...rows].map((row) => row.map(escapeCell).join(';'));
  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};