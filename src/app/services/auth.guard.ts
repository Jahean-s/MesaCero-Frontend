import { HttpClient } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, map, of } from 'rxjs';
import { UsuarioSesion } from '../models/restaurant.models';
import { SesionService } from './sesion.service';

/**
 * Guardia de rutas. Lee los roles permitidos de route.data['roles'] y confirma con GET /api/auth/me que la
 * sesión sigue viva y qué rol tiene AHORA la cuenta. Es solo comodidad de la interfaz: quien manda es el servidor.
 */
export const rolesGuard: CanActivateFn = (route, state) => {
  const sesion = inject(SesionService);
  const http = inject(HttpClient);
  const router = inject(Router);
  const permitidos = (route.data['roles'] as string[] | undefined) ?? [];
  const aAcceso = () => router.createUrlTree(['/personal/acceso'], { queryParams: { volver: state.url } });

  if (!sesion.token()) return aAcceso();
  return http.get<UsuarioSesion>('/api/auth/me').pipe(
    map(u => {
      sesion.actualizarUsuario({ ...sesion.usuario(), ...u });
      return permitidos.includes(u.rol) ? true : router.createUrlTree(['/error', 'acceso-denegado']);
    }),
    // 401/403: el interceptor ya cerró la sesión y navegó; si fue otro fallo (servidor caído), no se deja pasar.
    catchError(() => of(aAcceso()))
  );
};

export const PERSONAL = ['mesero', 'cajero', 'administrador'];
