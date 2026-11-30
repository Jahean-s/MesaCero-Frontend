import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';

export interface HealthRespuesta {
  estado: string;
  servicio: string;
}

@Injectable({ providedIn: 'root' })
export class HealthService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/health';

  verificarEstado(): Observable<HealthRespuesta> {
    return this.http.get<HealthRespuesta>(this.apiUrl);
  }
}
