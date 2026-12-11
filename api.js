const atharOrigin = 'https://tfpngcgewvlhizfmpsmd.supabase.co';
const atharKey = 'sb_publishable_yOT33QnRBfaryBBy6j5Y0g_Nmm4w4d8';

async function atharApi(path, options = {}, token) {
  const headers = { apikey: atharKey, 'Content-Type': 'application/json', ...options.headers };
  if (token) headers.Authorization = 'Bearer ' + token;
  const response = await fetch(atharOrigin + path, { ...options, headers, cache: 'no-store' });
  if (!response.ok) throw new Error(String(response.status));
  const body = await response.text();
  return body ? JSON.parse(body) : null;
}
