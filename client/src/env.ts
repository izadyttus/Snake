import { NET } from './config';

export function serverUrls(): { http: string; ws: string } {
  const raw = (import.meta.env.VITE_SERVER_URL as string | undefined) || NET.defaultServerUrl;
  const http = raw.replace(/\/+$/, '');
  return { http, ws: http.replace(/^http/, 'ws') + '/ws' };
}
