import { isNativeApp } from './native';

export type ExportResult = 'downloaded' | 'copied';

export const deliverJson = async (baseName: string, data: unknown): Promise<ExportResult> => {
  const json = JSON.stringify(data, null, 2);
  if (isNativeApp()) {
    await navigator.clipboard.writeText(json);
    return 'copied';
  }
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${baseName}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
  return 'downloaded';
};