import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, from, switchMap, tap } from 'rxjs';
import { CryptoService, PublicKeyResponse } from './crypto.service';

export type RolUsuario = 'cliente' | 'mesero' | 'cajero' | 'administrador';

export interface UsuarioSesion {
  id: number;
  nombre: string;
  correo: string | null;
  telefono: string | null;
  rol: RolUsuario | string;
}

export interface AuthResponse {
  token: string;
  usuario: UsuarioSesion;
}

export interface SesionActualDto {
  id: number;
  nombre: string;
  rol: RolUsuario | string;
}

export interface LoginPayload {
  identificador: string;
  password?: string;
  encryptedPassword?: string;
}

export interface RegisterPayload {
  nombre: string;
  correo?: string;
  telefono?: string;
  password?: string;
  encryptedPassword?: string;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly crypto = inject(CryptoService);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/auth';

  readonly token = signal<string | null>(this.leerStorage('mesacero_token'));
  readonly adminKey = signal<string | null>(this.leerStorage('mesacero_admin_key'));
  readonly usuarioActual = signal<UsuarioSesion | null>(this.leerUsuarioStorage());

  readonly autenticado = computed(() => Boolean(this.token() || this.adminKey()));
  readonly esPersonal = computed(() => {
    if (this.adminKey()) return true;
    const rol = this.usuarioActual()?.rol;
    return rol === 'administrador' || rol === 'mesero' || rol === 'cajero';
  });

  obtenerLlavePublica(): Observable<PublicKeyResponse> {
    return this.http.get<PublicKeyResponse>(`${this.apiUrl}/public-key`);
  }

  obtenerPerfilActual(): Observable<SesionActualDto> {
    return this.http.get<SesionActualDto>(`${this.apiUrl}/me`);
  }

  enviarLogin(payload: LoginPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/login`, payload).pipe(
      tap(res => this.guardarSesion(res))
    );
  }

  enviarRegistro(payload: RegisterPayload): Observable<AuthResponse> {
    return this.http.post<AuthResponse>(`${this.apiUrl}/register`, payload).pipe(
      tap(res => this.guardarSesion(res))
    );
  }

  login(identificador: string, password: string): Observable<AuthResponse> {
    return from(this.crypto.encryptPassword(password)).pipe(
      switchMap(encryptedPassword =>
        this.enviarLogin(
          encryptedPassword
            ? { identificador, encryptedPassword }
            : { identificador, password }
        )
      )
    );
  }

  registrar(datos: { nombre: string; correo?: string; telefono?: string; password: string }): Observable<AuthResponse> {
    return from(this.crypto.encryptPassword(datos.password)).pipe(
      switchMap(encryptedPassword =>
        this.enviarRegistro({
          nombre: datos.nombre,
          correo: datos.correo,
          telefono: datos.telefono,
          ...(encryptedPassword ? { encryptedPassword } : { password: datos.password })
        })
      )
    );
  }

  guardarAdminKey(clave: string): void {
    const limpia = clave.trim();
    this.adminKey.set(limpia || null);
    if (typeof sessionStorage !== 'undefined') {
      if (limpia) sessionStorage.setItem('mesacero_admin_key', limpia);
      else sessionStorage.removeItem('mesacero_admin_key');
    }
  }

  cerrarSesion(): void {
    this.token.set(null);
    this.adminKey.set(null);
    this.usuarioActual.set(null);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('mesacero_token');
      sessionStorage.removeItem('mesacero_usuario');
      sessionStorage.removeItem('mesacero_admin_key');
    }
  }

  private guardarSesion(res: AuthResponse): void {
    this.token.set(res.token);
    this.usuarioActual.set(res.usuario);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('mesacero_token', res.token);
      sessionStorage.setItem('mesacero_usuario', JSON.stringify(res.usuario));
    }
  }

  private leerStorage(key: string): string | null {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
  }

  private leerUsuarioStorage(): UsuarioSesion | null {
    const raw = this.leerStorage('mesacero_usuario');
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UsuarioSesion;
    } catch {
      return null;
    }
  }
}
