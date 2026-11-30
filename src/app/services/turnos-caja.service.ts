import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface TurnoCajaDto {
  id?: number;
  cajero_id: number;
  apertura_efectivo?: number;
  cierre_declarado?: number | null;
  abierto_en?: string | null;
  cerrado_en?: string | null;
  estado?: 'abierto' | 'cerrado';
  actualizado_en?: string | null;
}

export interface ListaPaginadaTurnosCaja {
  datos: TurnoCajaDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class TurnosCajaService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/turnos-caja';

  listar(limit = 50, offset = 0): Observable<ListaPaginadaTurnosCaja> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaTurnosCaja>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<TurnoCajaDto> {
    return this.http.get<TurnoCajaDto>(`${this.apiUrl}/${id}`);
  }

  crear(turno: TurnoCajaDto): Observable<TurnoCajaDto> {
    return this.http.post<TurnoCajaDto>(this.apiUrl, turno);
  }

  actualizar(id: number, turno: TurnoCajaDto): Observable<TurnoCajaDto> {
    return this.http.put<TurnoCajaDto>(`${this.apiUrl}/${id}`, turno);
  }

  actualizarParcial(id: number, cambios: Partial<TurnoCajaDto>): Observable<TurnoCajaDto> {
    return this.http.patch<TurnoCajaDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
