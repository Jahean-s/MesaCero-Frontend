import { Component, inject, signal } from '@angular/core';
import { AsyncPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { map } from 'rxjs';
import { HealthService } from '../services/health.service';
import { EstadoHttpComponent } from '../components/estado-http/estado-http.component';
import { EstadoHttpVisual, crearExitoHttp, mapearErrorHttp } from '../utils/http-status.util';

interface InfoErrorSistema {
  label: string;
  titulo: string;
  mensaje: string;
  boton: string;
  ruta: string;
}

const ESTADOS_ERROR: Record<string, InfoErrorSistema> = {
  '400': {
    label: 'HTTP 400 · SOLICITUD INCORRECTA',
    titulo: 'Los datos enviados no son válidos',
    mensaje: 'El servidor rechazó la solicitud porque faltan campos obligatorios o algún valor está fuera de rango.',
    boton: 'Volver al inicio',
    ruta: '/inicio'
  },
  '401': {
    label: 'HTTP 401 · NO AUTORIZADO',
    titulo: 'Autenticación requerida',
    mensaje: 'Debes iniciar sesión con credenciales válidas para consultar o modificar este recurso.',
    boton: 'Iniciar sesión',
    ruta: '/acceso'
  },
  '403': {
    label: 'HTTP 403 · ACCESO DENEGADO',
    titulo: 'No tienes permisos para esta sección',
    mensaje: 'Tu cuenta no cuenta con el rol necesario para realizar esta operación.',
    boton: 'Cambiar de cuenta',
    ruta: '/personal/acceso'
  },
  '404': {
    label: 'HTTP 404 · NO ENCONTRADO',
    titulo: 'Esta página o registro no está disponible',
    mensaje: 'El recurso solicitado no existe en el servidor o la dirección ingresada es incorrecta.',
    boton: 'Explorar carta',
    ruta: '/carta'
  },
  '409': {
    label: 'HTTP 409 · CONFLICTO',
    titulo: 'Conflicto con un registro existente',
    mensaje: 'La operación entró en conflicto con otra reservación o registro previo en PostgreSQL.',
    boton: 'Revisar disponibilidad',
    ruta: '/mapa'
  },
  '500': {
    label: 'HTTP 500 · ERROR DEL SERVIDOR',
    titulo: 'Algo no salió como esperábamos',
    mensaje: 'El servidor en Render reportó un inconveniente interno. Verifica el estado del servicio e inténtalo nuevamente.',
    boton: 'Volver al inicio',
    ruta: '/inicio'
  },
  'sin-conexion': {
    label: 'CONEXIÓN INTERRUMPIDA',
    titulo: 'No pudimos conectar con el servidor',
    mensaje: 'Revisa tu conexión a internet o el estado del servicio en Render y vuelve a intentarlo.',
    boton: 'Volver al inicio',
    ruta: '/inicio'
  },
  'mesa-no-disponible': {
    label: 'HTTP 409 · RESERVACIONES',
    titulo: 'Esta mesa ya no está disponible en ese horario',
    mensaje: 'Ya existe una reservación activa para esa mesa y horario. Elige otra mesa o cambia la hora.',
    boton: 'Elegir otra mesa',
    ruta: '/mapa'
  },
  'producto-agotado': {
    label: 'CARTA',
    titulo: 'Este platillo no está disponible',
    mensaje: 'Explora otros sabores publicados actualmente en nuestra carta.',
    boton: 'Volver a la carta',
    ruta: '/carta'
  },
  'pedido-no-confirmado': {
    label: 'PEDIDOS',
    titulo: 'No pudimos confirmar tu pedido',
    mensaje: 'Conserva tu selección e inténtalo nuevamente con autorización del salón.',
    boton: 'Ver mi carrito',
    ruta: '/carrito'
  },
  'cobro-no-confirmado': {
    label: 'PAGOS',
    titulo: 'No pudimos confirmar el cobro',
    mensaje: 'Verifica el turno de caja abierto y el saldo pendiente antes de reintentar.',
    boton: 'Volver a caja',
    ruta: '/personal/cobrar'
  },
  'sesion-expirada': {
    label: 'HTTP 401 · SESIÓN',
    titulo: 'Tu sesión ha terminado',
    mensaje: 'Por seguridad, inicia sesión nuevamente para continuar.',
    boton: 'Iniciar sesión',
    ruta: '/acceso'
  },
  'acceso-denegado': {
    label: 'HTTP 403 · ACCESO',
    titulo: 'No tienes acceso a esta sección',
    mensaje: 'Se requiere una cuenta con rol de personal o administrador.',
    boton: 'Acceso de personal',
    ruta: '/personal/acceso'
  },
  'credenciales': {
    label: 'HTTP 401 · IDENTIFICACIÓN',
    titulo: 'Revisa tus datos de acceso',
    mensaje: 'No pudimos verificar tus credenciales en el servidor.',
    boton: 'Volver a iniciar sesión',
    ruta: '/acceso'
  },
  'campos': {
    label: 'HTTP 400 · FORMULARIO',
    titulo: 'Faltan datos obligatorios',
    mensaje: 'Comprueba los campos requeridos y vuelve a enviar el formulario.',
    boton: 'Volver al registro',
    ruta: '/registro'
  }
};

@Component({
  selector: 'app-sistema',
  standalone: true,
  imports: [AsyncPipe, FormsModule, RouterLink, EstadoHttpComponent],
  template: `
    @if (page === 'error') {
      @if (estado$ | async; as est) {
        <div class="glass error-card">
          <span class="eyebrow">{{ est.label }}</span>
          <h1>{{ est.titulo }}</h1>
          <p>{{ est.mensaje }}</p>
          <a class="btn primary" [routerLink]="est.ruta">{{ est.boton }}</a>
          <button type="button" class="btn secondary" style="margin-top: 12px" (click)="comprobarServidor()" [disabled]="verificando()">
            {{ verificando() ? 'Consultando servidor en Render...' : 'Comprobar conexión con Render (/health)' }}
          </button>
          <app-estado-http [estado]="estadoHttp()" [mostrarCerrar]="true" (cerrar)="estadoHttp.set(null)" />
        </div>
      }
    } @else {
      <div class="page-heading">
        <span class="eyebrow">SOPORTE DE CUENTA</span>
        <h1>{{ page === 'recuperar' ? '¿Olvidaste tu contraseña?' : page === 'identidad' ? 'Verificación de cuenta' : 'Actualizar acceso' }}</h1>
        <p>Por seguridad, el restablecimiento de credenciales es validado por la administración del restaurante.</p>
      </div>
      <form class="glass form-panel recovery-card" (ngSubmit)="siguiente()">
        <label for="dato">{{ page === 'recuperar' ? 'CORREO O TELÉFONO REGISTRADO' : page === 'identidad' ? 'FOLIO DE ATENCIÓN' : 'NUEVA CONTRASEÑA' }}</label>
        <input id="dato" [type]="page === 'nueva-clave' ? 'password' : 'text'" name="dato" [(ngModel)]="dato"
               [placeholder]="page === 'recuperar' ? 'correo@ejemplo.com o +52 951 000 0000' : page === 'identidad' ? 'Código proporcionado en salón' : '••••••••'" required>
        <p class="form-note">Comprobaremos la disponibilidad del servidor de autenticación en Render antes de continuar.</p>
        <button type="submit" class="btn primary" [disabled]="verificando()">
          {{ verificando() ? 'Verificando servicio...' : (page === 'recuperar' ? 'Validar conexión y continuar' : page === 'identidad' ? 'Continuar' : 'Solicitar cambio en recepción') }}
        </button>
        <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />
      </form>
      <a class="btn secondary bottom-action" routerLink="/acceso">Volver a iniciar sesión</a>
    }
  `
})
export class SistemaComponent {
  private readonly ruta = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly healthSvc = inject(HealthService);

  readonly page = this.ruta.snapshot.data['page'] as string;
  readonly estado$ = this.ruta.paramMap.pipe(
    map(params => {
      const tipo = params.get('tipo') ?? '404';
      return ESTADOS_ERROR[tipo] ?? ESTADOS_ERROR['404'];
    })
  );

  readonly verificando = signal(false);
  readonly estadoHttp = signal<EstadoHttpVisual | null>(null);
  dato = '';

  comprobarServidor(): void {
    this.verificando.set(true);
    this.estadoHttp.set(null);
    this.healthSvc.verificarEstado().subscribe({
      next: res => {
        this.verificando.set(false);
        this.estadoHttp.set(crearExitoHttp(200, `${res.servicio}: estado "${res.estado}" en Render.`, 'Servidor en línea'));
      },
      error: err => {
        this.verificando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  siguiente(): void {
    this.verificando.set(true);
    this.estadoHttp.set(null);
    this.healthSvc.verificarEstado().subscribe({
      next: () => {
        this.verificando.set(false);
        if (this.page === 'recuperar') {
          this.router.navigateByUrl('/identidad');
        } else if (this.page === 'identidad') {
          this.router.navigateByUrl('/nueva-clave');
        } else {
          this.estadoHttp.set(
            crearExitoHttp(
              200,
              'Servicio en línea. Solicita al administrador del restaurante la actualización de tu contraseña o crea una cuenta nueva.',
              'Solicitud validada'
            )
          );
        }
      },
      error: err => {
        this.verificando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }
}
