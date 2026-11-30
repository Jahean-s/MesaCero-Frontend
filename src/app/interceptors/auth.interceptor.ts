import { HttpInterceptorFn } from '@angular/common/http';

const ROLES_PERSONAL = new Set(['administrador', 'mesero', 'cajero']);

function leerStorage(clave: string): string | null {
  if (typeof sessionStorage === 'undefined') return null;
  return sessionStorage.getItem(clave);
}

function rolUsuarioActual(): string | null {
  const raw = leerStorage('mesacero_usuario');
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as { rol?: string };
    return parsed?.rol ?? null;
  } catch {
    return null;
  }
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const token = leerStorage('mesacero_token');
  const adminKey = leerStorage('mesacero_admin_key');
  const rol = rolUsuarioActual();
  const esRutaAdmin = req.url.includes('/api/admin/');

  const headers: Record<string, string> = {};

  if (esRutaAdmin && adminKey && (!token || !rol || !ROLES_PERSONAL.has(rol))) {
    headers['X-Admin-Key'] = adminKey;
  } else if (token && !req.headers.has('Authorization')) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  if (Object.keys(headers).length === 0) {
    return next(req);
  }

  return next(req.clone({ setHeaders: headers }));
};
