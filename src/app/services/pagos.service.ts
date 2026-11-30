import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type MetodoPago = 'efectivo' | 'tarjeta' | 'transferencia';

export interface PagoDto {
  id: number;
  pedido_id: number;
  turno_caja_id: number | null;
  metodo: MetodoPago;
  estado: 'pendiente' | 'confirmado' | 'rechazado' | 'reembolsado' | string;
  monto: number;
  creado_en: string;
}

export interface NuevoPagoPayload {
  pedidoId: number;
  monto: number;
  metodo: MetodoPago;
  turnoCajaId?: number | null;
}

@Injectable({ providedIn: 'root' })
export class PagosService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/pagos';

  listar(): Observable<PagoDto[]> {
    return this.http.get<PagoDto[]>(this.apiUrl);
  }

  registrarPago(payload: NuevoPagoPayload): Observable<PagoDto> {
    return this.http.post<PagoDto>(this.apiUrl, payload);
  }
}
