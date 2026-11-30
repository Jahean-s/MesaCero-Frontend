import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type EstadoMesa = 'disponible' | 'ocupada' | 'reservada';
export type EstadoManualMesa = 'activa' | 'fuera_servicio';

export interface MesaEstadoDto {
  id: number;
  numero: number;
  capacidad: number;
  zona: string;
  fueraServicio: boolean;
  estado: EstadoMesa;
}

export interface MesaAdminDto {
  id?: number;
  zona_id: number;
  numero: number;
  capacidad: number;
  estado_manual?: EstadoManualMesa;
  actualizado_en?: string | null;
}

export interface ListaPaginadaMesas {
  datos: MesaAdminDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class MesasService {
  private readonly http = inject(HttpClient);
  private readonly estadoUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/estado-mesas';
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/mesas';

  obtenerEstadoMesas(): Observable<MesaEstadoDto[]> {
    return this.http.get<MesaEstadoDto[]>(this.estadoUrl);
  }

  listar(limit = 50, offset = 0): Observable<ListaPaginadaMesas> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaMesas>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<MesaAdminDto> {
    return this.http.get<MesaAdminDto>(`${this.apiUrl}/${id}`);
  }

  crear(mesa: MesaAdminDto): Observable<MesaAdminDto> {
    return this.http.post<MesaAdminDto>(this.apiUrl, mesa);
  }

  actualizar(id: number, mesa: MesaAdminDto): Observable<MesaAdminDto> {
    return this.http.put<MesaAdminDto>(`${this.apiUrl}/${id}`, mesa);
  }

  actualizarParcial(id: number, cambios: Partial<MesaAdminDto>): Observable<MesaAdminDto> {
    return this.http.patch<MesaAdminDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
