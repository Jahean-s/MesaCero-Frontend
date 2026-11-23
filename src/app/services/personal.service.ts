import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CorteCaja, EstadoPedido, ItemComanda, PagoCreado, PedidoServidor, ReservaServidor, TurnoCaja } from '../models/restaurant.models';

const ADMIN = '/api/admin';

/**
 * Llamadas del personal (mesero y cajero) a /api/admin. Los permisos los decide el servidor según el rol;
 * si una llamada no corresponde al rol, responde 403 y el interceptor cierra la sesión.
 */
@Injectable({ providedIn: 'root' })
export class PersonalService {
  private readonly http = inject(HttpClient);

  readonly comandas = signal<PedidoServidor[]>([]);
  readonly cuentas = signal<PedidoServidor[]>([]);
  readonly turno = signal<TurnoCaja | null>(null);
  readonly corte = signal<CorteCaja | null>(null);
  readonly reservas = signal<ReservaServidor[]>([]);

  // ---- Mesero ----
  async cargarComandas(estado?: EstadoPedido): Promise<void> {
    const q = estado ? `&estado=${estado}` : '';
    const r = await firstValueFrom(this.http.get<{ datos: PedidoServidor[] }>(`${ADMIN}/comandas?limit=100${q}`));
    this.comandas.set(r.datos);
  }

  /** Pedido + renglones en una sola transacción. mesero_id lo pone el servidor con la sesión. */
  crearComanda(mesaId: number, items: ItemComanda[], notas?: string): Promise<PedidoServidor> {
    return firstValueFrom(this.http.post<PedidoServidor>(`${ADMIN}/comandas`, { mesaId, items, ...(notas ? { notas } : {}) }));
  }

  async cambiarEstado(pedidoId: number, estado: EstadoPedido): Promise<void> {
    await firstValueFrom(this.http.patch(`${ADMIN}/pedidos/${pedidoId}`, { estado }));
  }

  // ---- Caja ----
  async cargarCuentasPorCobrar(): Promise<void> {
    const r = await firstValueFrom(this.http.get<{ datos: PedidoServidor[] }>(`${ADMIN}/pedidos/cuentas?solo_saldo=true&limit=100`));
    this.cuentas.set(r.datos);
  }

  async cargarTurno(): Promise<void> {
    try {
      this.turno.set(await firstValueFrom(this.http.get<TurnoCaja>(`${ADMIN}/turnos-caja/actual`)));
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 404) this.turno.set(null); // no hay turno abierto
      else throw err;
    }
  }

  async abrirTurno(aperturaEfectivo: number): Promise<TurnoCaja> {
    const t = await firstValueFrom(this.http.post<TurnoCaja>(`${ADMIN}/turnos-caja`, { apertura_efectivo: aperturaEfectivo }));
    this.turno.set(t);
    return t;
  }

  async cargarCorte(turnoId: number): Promise<void> {
    this.corte.set(await firstValueFrom(this.http.get<CorteCaja>(`${ADMIN}/turnos-caja/${turnoId}/corte`)));
  }

  async cerrarTurno(turnoId: number, cierreDeclarado: number): Promise<void> {
    await firstValueFrom(this.http.patch(`${ADMIN}/turnos-caja/${turnoId}`, { estado: 'cerrado', cierre_declarado: cierreDeclarado }));
    await this.cargarCorte(turnoId); // el corte (vw_cortes_caja) ya trae efectivo esperado y diferencia
    this.turno.set(null);
  }

  /** El cajero no manda turnoCajaId: el servidor usa su turno abierto para el efectivo. */
  cobrar(pedidoId: number, monto: number, metodo: 'efectivo' | 'tarjeta' | 'transferencia'): Promise<PagoCreado> {
    return firstValueFrom(this.http.post<PagoCreado>(`${ADMIN}/pagos`, { pedidoId, monto, metodo }));
  }

  // ---- Administrador ----
  async cargarReservas(): Promise<void> {
    const r = await firstValueFrom(this.http.get<{ datos: ReservaServidor[] }>(`${ADMIN}/reservas?limit=100`));
    this.reservas.set(r.datos);
  }
}
