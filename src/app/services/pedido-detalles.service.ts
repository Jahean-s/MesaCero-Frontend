import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface PedidoDetalleDto {
  id?: number;
  pedido_id: number;
  producto_id: number;
  cantidad: number;
  precio_unitario?: number;
  subtotal?: number;
  observaciones?: string | null;
}

export interface ListaPaginadaPedidoDetalles {
  datos: PedidoDetalleDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class PedidoDetallesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/pedido-detalles';

  listar(limit = 50, offset = 0): Observable<ListaPaginadaPedidoDetalles> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaPedidoDetalles>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<PedidoDetalleDto> {
    return this.http.get<PedidoDetalleDto>(`${this.apiUrl}/${id}`);
  }

  crear(detalle: PedidoDetalleDto): Observable<PedidoDetalleDto> {
    return this.http.post<PedidoDetalleDto>(this.apiUrl, detalle);
  }

  actualizar(id: number, detalle: PedidoDetalleDto): Observable<PedidoDetalleDto> {
    return this.http.put<PedidoDetalleDto>(`${this.apiUrl}/${id}`, detalle);
  }

  actualizarParcial(id: number, cambios: Partial<PedidoDetalleDto>): Observable<PedidoDetalleDto> {
    return this.http.patch<PedidoDetalleDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
