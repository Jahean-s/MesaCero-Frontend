import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface ProductoAdmin {
  id?: number;
  categoria_id: number;
  nombre: string;
  descripcion?: string | null;
  precio: number;
  foto_url?: string | null;
  etiqueta?: string | null;
  disponible?: boolean;
  activo?: boolean;
  orden?: number;
  creado_en?: string | null;
  actualizado_en?: string | null;
}

export interface ListaPaginadaProductos {
  datos: ProductoAdmin[];
  limit: number;
  offset: number;
}

@Injectable({ providedIn: 'root' })
export class ProductosService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/productos';

  listar(limit = 50, offset = 0): Observable<ListaPaginadaProductos> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.http.get<ListaPaginadaProductos>(this.apiUrl, { params });
  }

  obtenerPorId(id: number): Observable<ProductoAdmin> {
    return this.http.get<ProductoAdmin>(`${this.apiUrl}/${id}`);
  }

  crear(producto: ProductoAdmin): Observable<ProductoAdmin> {
    return this.http.post<ProductoAdmin>(this.apiUrl, producto);
  }

  actualizar(id: number, producto: ProductoAdmin): Observable<ProductoAdmin> {
    return this.http.put<ProductoAdmin>(`${this.apiUrl}/${id}`, producto);
  }

  actualizarParcial(id: number, cambios: Partial<ProductoAdmin>): Observable<ProductoAdmin> {
    return this.http.patch<ProductoAdmin>(`${this.apiUrl}/${id}`, cambios);
  }

  eliminar(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }
}
