import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { SesionService } from './sesion.service';

/** Rutas que necesitan sesión. El catálogo y el estado de mesas son públicos y no llevan token. */
function esProtegida(url: string, metodo: string): boolean {
  const ruta = url.split('?')[0];
  return ruta.startsWith('/api/admin/') || ruta.startsWith('/api/cliente/') || ruta === '/api/auth/me'
      || (ruta === '/api/reservas' && metodo === 'POST'); // con sesión, la reserva queda ligada al usuario
}

/**
 * Agrega Authorization a las llamadas protegidas. Si el servidor responde 401 (sesión vencida o cuenta
 * desactivada) o 403 (el rol no alcanza), cierra la sesión y manda a la pantalla de acceso que corresponda.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const sesion = inject(SesionService);
  const router = inject(Router);
  if (!esProtegida(req.url, req.method)) return next(req);

  const token = sesion.token();
  const conToken = token ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : req;
  return next(conToken).pipe(
    catchError((err: HttpErrorResponse) => {
      if ((err.status === 401 || err.status === 403) && sesion.token()) {
        sesion.cerrar();
        const enAreaPersonal = router.url.startsWith('/personal') || router.url.startsWith('/admin');
        router.navigate([enAreaPersonal ? '/personal/acceso' : '/acceso'], {
          queryParams: { motivo: err.status === 401 ? 'expirada' : 'denegada' }
        });
      }
      return throwError(() => err);
    })
  );
};
