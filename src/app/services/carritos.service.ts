import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface CarritoDto {
  id?: number;
  usuario_id?: number | null;
  sesion_anonima_hash?: string | null;
  estado?: 'abierto' | 'convertido' | 'abandonado';
  creado_en?: string | null;
  actualizado_en?: string | null;
}

export interface ListaPaginadaCarritos {
  datos: CarritoDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class CarritosService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/carritos';

  listar(limit = 50, offset = 0): Observable<ListaPaginadaCarritos> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaCarritos>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<CarritoDto> {
    return this.http.get<CarritoDto>(`${this.apiUrl}/${id}`);
  }

  crear(carrito: CarritoDto): Observable<CarritoDto> {
    return this.http.post<CarritoDto>(this.apiUrl, carrito);
  }

  actualizar(id: number, carrito: CarritoDto): Observable<CarritoDto> {
    return this.http.put<CarritoDto>(`${this.apiUrl}/${id}`, carrito);
  }

  actualizarParcial(id: number, cambios: Partial<CarritoDto>): Observable<CarritoDto> {
    return this.http.patch<CarritoDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
