import { Component, EventEmitter, Input, Output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { EstadoHttpVisual } from '../../utils/http-status.util';

@Component({
  selector: 'app-estado-http',
  standalone: true,
  imports: [RouterLink],
  template: `
    @if (estado) {
      <div class="glass http-status-banner"
           [class.http-exito]="estado.tipo === 'exito'"
           [class.http-advertencia]="estado.tipo === 'advertencia'"
           [class.http-error]="estado.tipo === 'error'"
           role="alert"
           aria-live="polite">
        <div class="http-status-head">
          <span class="http-badge">{{ estado.etiqueta }}</span>
          @if (mostrarCerrar) {
            <button type="button" class="http-close" (click)="cerrar.emit()" aria-label="Cerrar aviso">✕</button>
          }
        </div>
        <h3>{{ estado.titulo }}</h3>
        <p>{{ estado.mensaje }}</p>
        <div class="http-status-actions">
          @if (mostrarReintentar && estado.tipo !== 'exito') {
            <button type="button" class="btn secondary compact-btn" (click)="reintentar.emit()">Reintentar petición</button>
          }
          @if (estado.rutaAccion && estado.textoAccion) {
            <a class="btn primary compact-btn" [routerLink]="estado.rutaAccion">{{ estado.textoAccion }}</a>
          }
        </div>
      </div>
    }
  `
})
export class EstadoHttpComponent {
  @Input() estado: EstadoHttpVisual | null = null;
  @Input() mostrarReintentar = false;
  @Input() mostrarCerrar = true;
  @Output() reintentar = new EventEmitter<void>();
  @Output() cerrar = new EventEmitter<void>();
}
