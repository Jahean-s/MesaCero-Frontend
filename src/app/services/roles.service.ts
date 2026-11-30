import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface RolDto {
  id?: number;
  nombre: string;
}

export interface ListaPaginadaRoles {
  datos: RolDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class RolesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/roles';

  listar(limit = 50, offset = 0): Observable<ListaPaginadaRoles> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaRoles>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<RolDto> {
    return this.http.get<RolDto>(`${this.apiUrl}/${id}`);
  }

  crear(rol: RolDto): Observable<RolDto> {
    return this.http.post<RolDto>(this.apiUrl, rol);
  }

  actualizar(id: number, rol: RolDto): Observable<RolDto> {
    return this.http.put<RolDto>(`${this.apiUrl}/${id}`, rol);
  }

  actualizarParcial(id: number, cambios: Partial<RolDto>): Observable<RolDto> {
    return this.http.patch<RolDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
