import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type EstadoPedido =
  | 'pendiente'
  | 'en_preparacion'
  | 'listo'
  | 'entregado'
  | 'completado'
  | 'cancelado';

export interface ItemComandaPayload {
  productoId: number;
  cantidad: number;
}

export interface CrearComandaPayload {
  mesaId: number;
  items: ItemComandaPayload[];
  notas?: string;
}

export interface CuentaPedidoDto {
  pedido_id: number;
  mesa_id: number;
  mesa_numero: number;
  usuario_id: number | null;
  mesero_id: number | null;
  estado: EstadoPedido;
  creado_en: string;
  subtotal: number;
  total: number;
  pagado: number;
  saldo: number;
  estado_pago: 'sin_cargo' | 'sin_pagar' | 'parcial' | 'pagado' | string;
}

export interface PedidoAdminDto {
  id?: number;
  mesa_id: number;
  usuario_id?: number | null;
  mesero_id?: number | null;
  reserva_id?: number | null;
  estado?: EstadoPedido;
  subtotal?: number;
  total?: number;
  notas?: string | null;
  creado_en?: string | null;
  actualizado_en?: string | null;
}

export interface ListaPaginadaPedidos {
  datos: PedidoAdminDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class PedidosService {
  private readonly http = inject(HttpClient);
  private readonly comandasUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/comandas';
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/pedidos';

  crearComanda(payload: CrearComandaPayload): Observable<CuentaPedidoDto> {
    return this.http.post<CuentaPedidoDto>(this.comandasUrl, payload);
  }

  listar(limit = 50, offset = 0): Observable<ListaPaginadaPedidos> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaPedidos>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<PedidoAdminDto> {
    return this.http.get<PedidoAdminDto>(`${this.apiUrl}/${id}`);
  }

  crear(pedido: PedidoAdminDto): Observable<PedidoAdminDto> {
    return this.http.post<PedidoAdminDto>(this.apiUrl, pedido);
  }

  actualizar(id: number, pedido: PedidoAdminDto): Observable<PedidoAdminDto> {
    return this.http.put<PedidoAdminDto>(`${this.apiUrl}/${id}`, pedido);
  }

  actualizarParcial(id: number, cambios: Partial<PedidoAdminDto>): Observable<PedidoAdminDto> {
    return this.http.patch<PedidoAdminDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
