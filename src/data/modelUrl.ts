export function formatModelUrl(fileName: string, baseUrl?: string): string {
  const cleanBase =
    typeof baseUrl === 'string' && baseUrl.trim().length > 0
      ? baseUrl.trim().replace(/\/+$/, '')
      : '/models';
  const cleanFile = fileName.trim().replace(/^\/+/, '');
  return `${cleanBase}/${cleanFile}`;
}

export function resolveModelUrl(fileName: string): string {
  return formatModelUrl(fileName, import.meta.env.VITE_MODELS_BASE_URL);
}
