import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface CarritoItemDto {
  carrito_id: number;
  producto_id: number;
  cantidad: number;
}

export interface NuevoCarritoItemPayload {
  carritoId: number;
  productoId: number;
  cantidad: number;
}

@Injectable({ providedIn: 'root' })
export class CarritoItemsService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/carrito-items';

  listar(): Observable<CarritoItemDto[]> {
    return this.http.get<CarritoItemDto[]>(this.apiUrl);
  }

  obtenerPorClave(carritoId: number, productoId: number): Observable<CarritoItemDto> {
    return this.http.get<CarritoItemDto>(`${this.apiUrl}/${carritoId}/${productoId}`);
  }

  crear(payload: NuevoCarritoItemPayload): Observable<CarritoItemDto> {
    return this.http.post<CarritoItemDto>(this.apiUrl, payload);
  }

  actualizar(carritoId: number, productoId: number, cantidad: number): Observable<CarritoItemDto> {
    return this.http.put<CarritoItemDto>(`${this.apiUrl}/${carritoId}/${productoId}`, { cantidad });
  }

  actualizarParcial(carritoId: number, productoId: number, cantidad: number): Observable<CarritoItemDto> {
    return this.http.patch<CarritoItemDto>(`${this.apiUrl}/${carritoId}/${productoId}`, { cantidad });
  }

  eliminar(carritoId: number, productoId: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${carritoId}/${productoId}`);
  }
}
