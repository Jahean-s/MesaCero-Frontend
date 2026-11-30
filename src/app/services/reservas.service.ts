import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export type EstadoReserva = 'pendiente' | 'confirmada' | 'cumplida' | 'cancelada' | 'no_asistio';

export interface ReservaPublicaPayload {
  mesaId: number;
  nombreContacto: string;
  telefonoContacto?: string;
  personas: number;
  inicio: string;
  fin: string;
}

export interface ReservaPublicaRespuesta {
  id: number;
  estado: EstadoReserva | string;
  mensaje: string;
}

export interface ReservaAdminDto {
  id?: number;
  usuario_id?: number | null;
  mesa_id: number;
  nombre_contacto: string;
  telefono_contacto?: string | null;
  personas: number;
  inicio: string;
  fin: string;
  estado?: EstadoReserva;
  notas?: string | null;
  creado_en?: string | null;
  actualizado_en?: string | null;
}

export interface ListaPaginadaReservas {
  datos: ReservaAdminDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class ReservasService {
  private readonly http = inject(HttpClient);
  private readonly publicaUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/reservas';
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/reservas';

  registrarReservaPublica(datos: ReservaPublicaPayload): Observable<ReservaPublicaRespuesta> {
    return this.http.post<ReservaPublicaRespuesta>(this.publicaUrl, datos);
  }

  listar(limit = 50, offset = 0): Observable<ListaPaginadaReservas> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaReservas>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<ReservaAdminDto> {
    return this.http.get<ReservaAdminDto>(`${this.apiUrl}/${id}`);
  }

  crear(reserva: ReservaAdminDto): Observable<ReservaAdminDto> {
    return this.http.post<ReservaAdminDto>(this.apiUrl, reserva);
  }

  actualizar(id: number, reserva: ReservaAdminDto): Observable<ReservaAdminDto> {
    return this.http.put<ReservaAdminDto>(`${this.apiUrl}/${id}`, reserva);
  }

  actualizarParcial(id: number, cambios: Partial<ReservaAdminDto>): Observable<ReservaAdminDto> {
    return this.http.patch<ReservaAdminDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
