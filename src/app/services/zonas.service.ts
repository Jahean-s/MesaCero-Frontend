import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface ZonaDto {
  id?: number;
  nombre: string;
  descripcion?: string | null;
  activa?: boolean;
  actualizado_en?: string | null;
}

export interface ListaPaginadaZonas {
  datos: ZonaDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class ZonasService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/zonas';

  listar(limit = 50, offset = 0): Observable<ListaPaginadaZonas> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaZonas>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<ZonaDto> {
    return this.http.get<ZonaDto>(`${this.apiUrl}/${id}`);
  }

  crear(zona: ZonaDto): Observable<ZonaDto> {
    return this.http.post<ZonaDto>(this.apiUrl, zona);
  }

  actualizar(id: number, zona: ZonaDto): Observable<ZonaDto> {
    return this.http.put<ZonaDto>(`${this.apiUrl}/${id}`, zona);
  }

  actualizarParcial(id: number, cambios: Partial<ZonaDto>): Observable<ZonaDto> {
    return this.http.patch<ZonaDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
