import { Injectable, signal } from '@angular/core';
import { UsuarioSesion } from '../models/restaurant.models';

/**
 * Guarda el token y el usuario de la sesión (sessionStorage). No depende de HttpClient a propósito:
 * el interceptor HTTP lo necesita y así se evitan dependencias circulares.
 * El rol guardado aquí sirve solo para la interfaz; el servidor vuelve a validarlo en cada petición.
 */
@Injectable({ providedIn: 'root' })
export class SesionService {
  readonly token = signal<string | null>(this.leer('mesacero_token'));
  readonly usuario = signal<UsuarioSesion | null>(this.leerUsuario());

  iniciar(token: string, usuario: UsuarioSesion): void {
    this.token.set(token);
    this.usuario.set(usuario);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('mesacero_token', token);
      sessionStorage.setItem('mesacero_usuario', JSON.stringify(usuario));
    }
  }

  actualizarUsuario(usuario: UsuarioSesion): void {
    this.usuario.set(usuario);
    if (typeof sessionStorage !== 'undefined') sessionStorage.setItem('mesacero_usuario', JSON.stringify(usuario));
  }

  cerrar(): void {
    this.token.set(null);
    this.usuario.set(null);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('mesacero_token');
      sessionStorage.removeItem('mesacero_usuario');
    }
  }

  private leer(key: string): string | null {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
  }

  private leerUsuario(): UsuarioSesion | null {
    const raw = this.leer('mesacero_usuario');
    if (!raw) return null;
    try { return JSON.parse(raw) as UsuarioSesion; } catch { return null; }
  }
}
