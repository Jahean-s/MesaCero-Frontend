import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Rol, UsuarioAdmin } from '../models/restaurant.models';
import { CryptoService } from './crypto.service';

const URL = '/api/admin/usuarios';

/** Alta y mantenimiento de cuentas (solo el administrador; el servidor lo exige). */
@Injectable({ providedIn: 'root' })
export class UsuariosService {
  private readonly http = inject(HttpClient);
  private readonly crypto = inject(CryptoService);
  readonly usuarios = signal<UsuarioAdmin[]>([]);

  async cargar(): Promise<void> {
    const r = await firstValueFrom(this.http.get<{ datos: UsuarioAdmin[] }>(`${URL}?limit=100`));
    this.usuarios.set(r.datos);
  }

  async crear(d: { nombre: string; correo: string; telefono?: string; rol: Rol; password: string }): Promise<UsuarioAdmin> {
    const campo = await this.crypto.campoPassword(d.password);
    const u = await firstValueFrom(this.http.post<UsuarioAdmin>(URL, {
      nombre: d.nombre, correo: d.correo, rol: d.rol, ...(d.telefono ? { telefono: d.telefono } : {}), ...campo
    }));
    this.usuarios.update(l => [...l, u]);
    return u;
  }

  async cambiarActivo(id: number, activo: boolean): Promise<void> {
    const u = await firstValueFrom(this.http.patch<UsuarioAdmin>(`${URL}/${id}`, { activo }));
    this.usuarios.update(l => l.map(x => x.id === id ? u : x));
  }
}
