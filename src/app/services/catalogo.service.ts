import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface ProductoCatalogo {
  id: number;
  nombre: string;
  categoria: string;
  precio: number;
  disponible: boolean;
  descripcion: string;
  foto: string;
  etiqueta?: string | null;
}

@Injectable({ providedIn: 'root' })
export class CatalogoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/catalogo';

  obtenerCatalogo(): Observable<ProductoCatalogo[]> {
    return this.http.get<ProductoCatalogo[]>(this.apiUrl);
  }
}
