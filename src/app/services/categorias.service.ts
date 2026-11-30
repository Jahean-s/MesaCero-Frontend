import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface CategoriaDto {
  id?: number;
  nombre: string;
  orden?: number;
  activa?: boolean;
  actualizado_en?: string | null;
}

export interface ListaPaginadaCategorias {
  datos: CategoriaDto[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/categorias';

  listar(limit = 50, offset = 0): Observable<ListaPaginadaCategorias> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaCategorias>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<CategoriaDto> {
    return this.http.get<CategoriaDto>(`${this.apiUrl}/${id}`);
  }

  crear(categoria: CategoriaDto): Observable<CategoriaDto> {
    return this.http.post<CategoriaDto>(this.apiUrl, categoria);
  }

  actualizar(id: number, categoria: CategoriaDto): Observable<CategoriaDto> {
    return this.http.put<CategoriaDto>(`${this.apiUrl}/${id}`, categoria);
  }

  actualizarParcial(id: number, cambios: Partial<CategoriaDto>): Observable<CategoriaDto> {
    return this.http.patch<CategoriaDto>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
