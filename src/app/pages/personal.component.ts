import { Component, inject, signal } from '@angular/core';
import { AsyncPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BehaviorSubject, Observable, catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { CatalogoService, ProductoCatalogo } from '../services/catalogo.service';
import { MesasService, MesaEstadoDto } from '../services/mesas.service';
import { PedidosService, CuentaPedidoDto, EstadoPedido } from '../services/pedidos.service';
import { PagosService, MetodoPago, PagoDto } from '../services/pagos.service';
import { TurnosCajaService, TurnoCajaDto } from '../services/turnos-caja.service';
import { ReportesService, CorteCajaVistaDto, PedidoDetalleVistaDto } from '../services/reportes.service';
import { RolesService } from '../services/roles.service';
import { EstadoHttpComponent } from '../components/estado-http/estado-http.component';
import { EstadoHttpVisual, crearExitoHttp, mapearErrorHttp } from '../utils/http-status.util';

interface ComandaCocinaVista extends CuentaPedidoDto {
  renglones: PedidoDetalleVistaDto[];
}

const SIGUIENTE_ESTADO: Partial<Record<EstadoPedido, { destino: EstadoPedido; etiqueta: string }>> = {
  pendiente: { destino: 'en_preparacion', etiqueta: 'Iniciar preparación' },
  en_preparacion: { destino: 'listo', etiqueta: 'Marcar listo' },
  listo: { destino: 'entregado', etiqueta: 'Marcar entregado' },
  entregado: { destino: 'completado', etiqueta: 'Cerrar orden' }
};

@Component({
  selector: 'app-personal',
  standalone: true,
  imports: [AsyncPipe, CurrencyPipe, DatePipe, FormsModule, RouterLink, EstadoHttpComponent],
  template: `
    @if (page === 'acceso') {
      <div class="page-heading">
        <span class="eyebrow">ÁREA OPERATIVA</span>
        <h1>Acceso al salón y administración</h1>
        <p>Inicia sesión con cuenta de personal/administrador o valida tu llave administrativa de Render.</p>
      </div>

      <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />

      <form class="glass form-panel" (ngSubmit)="entrar()">
        <label for="usuario">CORREO O TELÉFONO</label>
        <input id="usuario" name="usuario" [(ngModel)]="usuario" required placeholder="admin@mesacero.mx">
        <label for="pass">CONTRASEÑA</label>
        <input id="pass" name="pass" [(ngModel)]="pass" type="password" required placeholder="••••••••">
        <button type="submit" class="btn primary" [disabled]="ocupado()">
          {{ ocupado() ? 'Autenticando en Render...' : 'Iniciar sesión (POST /auth/login)' }}
        </button>
        <p class="form-note">La contraseña viaja cifrada mediante RSA-OAEP con llave pública del servidor.</p>
      </form>

      <form class="glass form-panel" style="margin-top: 16px" (ngSubmit)="validarAdminKey()">
        <label for="admin-key">ACCESO ALTERNATIVO CON X-ADMIN-KEY (API_ADMIN_KEY)</label>
        <input id="admin-key" name="adminKey" type="password" [(ngModel)]="llaveAdminInput" required placeholder="Ingresa API_ADMIN_KEY configurada en Render">
        <button type="submit" class="btn secondary" [disabled]="ocupado()">
          {{ ocupado() ? 'Verificando llave...' : 'Validar llave administrativa (GET /admin/roles)' }}
        </button>
      </form>

    } @else if (page === 'mesas') {
      @if (mesasVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">GESTIÓN DE SALÓN</span>
          <h1>Estado de mesas en tiempo real</h1>
          <p>Selecciona una mesa para registrar una comanda o revisar su ocupación.</p>
        </div>

        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargar()" (cerrar)="estadoHttp.set(null)" />

        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Consultando mesas operativas en Render.</p>
          </div>
        } @else if (!vm.error) {
          <div class="staff-card-list">
            @for (m of vm.mesas; track m.id) {
              <button type="button" class="staff-table glass" (click)="seleccionarMesa(m.id)">
                <span class="table-number" [class.occupied]="m.estado !== 'disponible'">{{ m.numero.toString().padStart(2, '0') }}</span>
                <span class="staff-table-info">
                  <strong>Mesa M{{ m.numero.toString().padStart(2, '0') }} · {{ m.zona }}</strong>
                  <small [class.gold-text]="m.estado !== 'disponible'">
                    {{ m.estado === 'ocupada' ? 'Orden activa' : m.estado === 'reservada' ? 'Reservada' : 'Disponible' }} · {{ m.capacidad }} personas
                  </small>
                </span>
                <b>→</b>
              </button>
            } @empty {
              <div class="glass empty-state">
                <h2>No hay datos disponibles</h2>
                <p>No existen mesas registradas actualmente en el servidor.</p>
              </div>
            }
          </div>
          <a routerLink="/personal/pedido" class="btn primary bottom-action">Crear nueva comanda</a>
        }
      }

    } @else if (page === 'pedido') {
      @if (pedidoVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">NUEVA COMANDA ATÓMICA</span>
          <h1>Registrar orden para cocina</h1>
          <p>El servidor inserta el pedido y sus detalles en una transacción PostgreSQL.</p>
        </div>

        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargar()" (cerrar)="estadoHttp.set(null)" />

        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Obteniendo mesas y catálogo vigente.</p>
          </div>
        } @else if (!vm.error) {
          <div class="glass form-panel guest-card">
            <span class="eyebrow">ATENCIÓN EN SALÓN</span>
            <h3>{{ auth.usuarioActual()?.nombre || 'Sesión administrativa activa' }}</h3>
            <label for="mesa-comanda">MESA DE DESTINO</label>
            <select id="mesa-comanda" [ngModel]="mesaId()" (ngModelChange)="mesaId.set(+$event)">
              @for (m of vm.mesas; track m.id) {
                <option [value]="m.id">Mesa M{{ m.numero }} · {{ m.zona }} ({{ m.capacidad }} personas · {{ m.estado }})</option>
              }
            </select>
            <label for="notas-cocina">NOTAS PARA COCINA (OPCIONAL)</label>
            <input id="notas-cocina" name="notasCocina" [(ngModel)]="notasCocina" maxlength="300" placeholder="Ej. Sin picante, alergias, término...">
          </div>

          <div class="staff-card-list order-cards">
            @for (p of vm.productos; track p.id) {
              @if (p.disponible) {
                <div class="glass staff-order-line">
                  <div>
                    <h3>{{ p.nombre }}</h3>
                    <strong>{{ p.precio | currency:'MXN':'symbol':'1.0-0' }} · {{ p.categoria }}</strong>
                  </div>
                  <div class="inline-qty">
                    <button type="button" (click)="cambiarCantidad(p.id, -1)" [attr.aria-label]="'Quitar ' + p.nombre">−</button>
                    <span>{{ cantidades()[p.id] || 0 }}</span>
                    <button type="button" (click)="cambiarCantidad(p.id, 1)" [attr.aria-label]="'Agregar ' + p.nombre">+</button>
                  </div>
                </div>
              }
            } @empty {
              <div class="glass empty-state">
                <h2>No hay datos disponibles</h2>
                <p>No hay platillos activos en el catálogo.</p>
              </div>
            }
          </div>

          <button type="button" class="btn primary bottom-action"
                  [disabled]="totalArticulos() === 0 || ocupado()"
                  (click)="enviarComanda(vm.productos)">
            {{ ocupado() ? 'Enviando comanda...' : 'Enviar comanda a cocina · ' + (calcularSubtotal(vm.productos) | currency:'MXN') }}
          </button>
        }
      }

    } @else if (page === 'cocina') {
      @if (cocinaVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">PREPARACIÓN EN COCINA</span>
          <h1>Comandas registradas</h1>
          <p>Actualiza el estado de cada pedido directamente en PostgreSQL (PATCH /admin/pedidos).</p>
        </div>

        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargar()" (cerrar)="estadoHttp.set(null)" />

        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Consultando órdenes y renglones en cocina.</p>
          </div>
        } @else if (!vm.error) {
          <div class="staff-card-list">
            @for (o of vm.comandas; track o.pedido_id) {
              <div class="glass simple-record">
                <h3>Pedido #{{ o.pedido_id }} · Mesa M{{ o.mesa_numero.toString().padStart(2, '0') }}</h3>
                <span>{{ o.creado_en | date:'short' }} · Total: {{ o.total | currency:'MXN' }} ({{ o.estado_pago }})</span>
                <div style="margin: 10px 0">
                  @for (d of o.renglones; track d.detalle_id) {
                    <p>{{ d.cantidad }} × {{ d.producto_nombre }} ({{ d.subtotal | currency:'MXN' }})</p>
                  } @empty {
                    <p>Sin renglones detallados</p>
                  }
                </div>
                <span class="status-pill">{{ o.estado }}</span>
                <div class="row-actions" style="margin-top: 12px">
                  @if (siguienteTransicion(o.estado); as sig) {
                    <button type="button" class="btn-mini" [disabled]="ocupado()" (click)="cambiarEstadoPedido(o.pedido_id, sig.destino)">
                      {{ sig.etiqueta }}
                    </button>
                  }
                  @if (o.estado !== 'cancelado' && o.estado !== 'completado') {
                    <button type="button" class="btn-mini danger" [disabled]="ocupado()" (click)="cambiarEstadoPedido(o.pedido_id, 'cancelado')">
                      Cancelar
                    </button>
                  }
                </div>
              </div>
            } @empty {
              <div class="glass empty-state">
                <h2>No hay datos disponibles</h2>
                <p>No existen comandas activas pendientes de atención.</p>
                <a routerLink="/personal/pedido" class="btn secondary">Crear comanda</a>
              </div>
            }
          </div>
        }
      }

    } @else if (page === 'cobrar') {
      @if (cajaVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">CAJA Y PAGOS</span>
          <h1>Registrar cobro (POST /admin/pagos)</h1>
          <p>Selecciona un pedido con saldo pendiente y registra su pago en PostgreSQL.</p>
        </div>

        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargar()" (cerrar)="estadoHttp.set(null)" />

        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Consultando cuentas pendientes, turnos y pagos.</p>
          </div>
        } @else if (!vm.error) {
          <div class="glass form-panel" style="margin-bottom: 18px">
            <label for="pedido-cobro">CUENTA CON SALDO PENDIENTE</label>
            <select id="pedido-cobro" [ngModel]="pedidoSeleccionadoId() || ''" (ngModelChange)="seleccionarCuenta(+$event, vm.pendientes)">
              <option value="">Selecciona una cuenta por cobrar</option>
              @for (c of vm.pendientes; track c.pedido_id) {
                <option [value]="c.pedido_id">
                  Pedido #{{ c.pedido_id }} · Mesa M{{ c.mesa_numero }} · Saldo: {{ c.saldo | currency:'MXN' }}
                </option>
              }
            </select>

            <label for="forma-pago">MÉTODO DE PAGO</label>
            <select id="forma-pago" name="formaPago" [(ngModel)]="metodoPago">
              <option value="tarjeta">Tarjeta</option>
              <option value="transferencia">Transferencia</option>
              <option value="efectivo">Efectivo (requiere turno de caja abierto)</option>
            </select>

            @if (metodoPago === 'efectivo') {
              <label for="turno-cobro">TURNO DE CAJA ABIERTO</label>
              <select id="turno-cobro" name="turnoCobro" [ngModel]="turnoCajaId() || ''" (ngModelChange)="turnoCajaId.set($event ? +$event : null)">
                <option value="">Selecciona turno abierto</option>
                @for (t of vm.turnosAbiertos; track t.id) {
                  <option [value]="t.id">Turno #{{ t.id }} · Cajero #{{ t.cajero_id }} (Apertura: {{ t.apertura_efectivo | currency:'MXN' }})</option>
                }
              </select>
            }

            <label for="monto-cobro">MONTO A COBRAR (MXN)</label>
            <input id="monto-cobro" name="montoCobro" type="number" step="0.01" min="0.01" [(ngModel)]="montoCobro" placeholder="0.00">

            <button type="button" class="btn primary"
                    [disabled]="!pedidoSeleccionadoId() || !montoCobro || montoCobro <= 0 || ocupado()"
                    (click)="registrarCobro()">
              {{ ocupado() ? 'Registrando pago...' : 'Confirmar pago en Render' }}
            </button>
          </div>

          <section class="glass admin-table" style="max-width: 780px; margin: 0 auto">
            <h2>Últimos pagos confirmados</h2>
            <div class="admin-row admin-row-head">
              <span>PAGO</span><span>PEDIDO</span><span>MÉTODO</span><span>MONTO</span>
            </div>
            @for (p of vm.pagos; track p.id) {
              <div class="admin-row">
                <strong>#{{ p.id }}</strong>
                <span>Pedido #{{ p.pedido_id }}</span>
                <span>{{ p.metodo }}</span>
                <em>{{ p.monto | currency:'MXN' }}</em>
              </div>
            } @empty {
              <p class="muted">No hay datos disponibles de pagos registrados aún.</p>
            }
          </section>
        }
      }

    } @else if (page === 'cierre') {
      @if (cierreVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">TURNOS Y CORTE DE CAJA</span>
          <h1>Control de turnos de caja</h1>
          <p>Abre o cierra turnos reales y consulta la vista analítica vw_cortes_caja.</p>
        </div>

        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargar()" (cerrar)="estadoHttp.set(null)" />

        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Consultando cortes y turnos de caja en Render.</p>
          </div>
        } @else if (!vm.error) {
          <form class="glass form-panel" style="margin-bottom: 18px" (ngSubmit)="abrirTurnoCaja()">
            <h2>Abrir nuevo turno (POST /admin/turnos-caja)</h2>
            @if (!auth.usuarioActual()) {
              <label for="cajero-id">ID DE USUARIO CAJERO</label>
              <input id="cajero-id" name="cajeroId" type="number" min="1" required [(ngModel)]="cajeroIdManual" placeholder="Ej. 1">
            }
            <label for="apertura-ef">FONDO INICIAL EN EFECTIVO (MXN)</label>
            <input id="apertura-ef" name="aperturaEf" type="number" min="0" step="0.01" required [(ngModel)]="aperturaEfectivo">
            <button type="submit" class="btn primary" [disabled]="ocupado()">
              {{ ocupado() ? 'Abriendo turno...' : 'Abrir turno de caja' }}
            </button>
          </form>

          <section class="glass admin-table" style="max-width: 880px; margin: 0 auto">
            <h2>Historial de cortes de caja</h2>
            <div class="admin-row admin-row-5 admin-row-head">
              <span>TURNO / CAJERO</span><span>ESPERADO</span><span>DECLARADO</span><span>ESTADO</span><span>ACCIÓN</span>
            </div>
            @for (c of vm.cortes; track c.turno_id) {
              <div class="admin-row admin-row-5">
                <strong>#{{ c.turno_id }} · {{ c.cajero }}</strong>
                <span>{{ c.efectivo_esperado | currency:'MXN' }}</span>
                <span>{{ c.cierre_declarado !== null ? (c.cierre_declarado | currency:'MXN') : '—' }}</span>
                <em>{{ c.estado }}</em>
                <div class="row-actions">
                  @if (c.estado === 'abierto') {
                    <button type="button" class="btn-mini" [disabled]="ocupado()" (click)="cerrarTurnoCaja(c.turno_id, c.efectivo_esperado)">
                      Cerrar turno
                    </button>
                  } @else {
                    <span>Cerrado</span>
                  }
                </div>
              </div>
            } @empty {
              <p class="muted">No hay datos disponibles de turnos de caja registrados.</p>
            }
          </section>
        }
      }
    }
  `
})
export class PersonalComponent {
  readonly page = inject(ActivatedRoute).snapshot.data['page'] as string;
  readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly catalogoSvc = inject(CatalogoService);
  private readonly mesasSvc = inject(MesasService);
  private readonly pedidosSvc = inject(PedidosService);
  private readonly pagosSvc = inject(PagosService);
  private readonly turnosSvc = inject(TurnosCajaService);
  private readonly reportesSvc = inject(ReportesService);
  private readonly rolesSvc = inject(RolesService);

  readonly Boolean = Boolean;
  readonly mesaId = signal(1);
  readonly cantidades = signal<Record<number, number>>({});
  readonly ocupado = signal(false);
  readonly estadoHttp = signal<EstadoHttpVisual | null>(null);
  readonly pedidoSeleccionadoId = signal<number | null>(null);
  readonly turnoCajaId = signal<number | null>(null);

  usuario = '';
  pass = '';
  llaveAdminInput = '';
  notasCocina = '';
  metodoPago: MetodoPago = 'tarjeta';
  montoCobro: number | null = null;
  aperturaEfectivo = 500;
  cajeroIdManual = 1;

  private readonly recargar$ = new BehaviorSubject<void>(undefined);

  readonly mesasVm$: Observable<{ cargando: boolean; mesas: MesaEstadoDto[]; error: EstadoHttpVisual | null }> =
    this.recargar$.pipe(
      switchMap(() =>
        this.mesasSvc.obtenerEstadoMesas().pipe(
          map(mesas => ({ cargando: false, mesas, error: null })),
          startWith({ cargando: true, mesas: [], error: null }),
          catchError(err => of({ cargando: false, mesas: [], error: mapearErrorHttp(err) }))
        )
      )
    );

  readonly pedidoVm$: Observable<{
    cargando: boolean;
    mesas: MesaEstadoDto[];
    productos: ProductoCatalogo[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        mesas: this.mesasSvc.obtenerEstadoMesas(),
        productos: this.catalogoSvc.obtenerCatalogo()
      }).pipe(
        map(({ mesas, productos }) => ({ cargando: false, mesas, productos, error: null })),
        startWith({ cargando: true, mesas: [], productos: [], error: null }),
        catchError(err => of({ cargando: false, mesas: [], productos: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  readonly cocinaVm$: Observable<{
    cargando: boolean;
    comandas: ComandaCocinaVista[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        cuentas: this.reportesSvc.obtenerCuentasPedidos(),
        detalles: this.reportesSvc.obtenerPedidosDetalle()
      }).pipe(
        map(({ cuentas, detalles }) => {
          const comandas: ComandaCocinaVista[] = cuentas
            .filter(c => c.estado !== 'completado' && c.estado !== 'cancelado')
            .sort((a, b) => b.pedido_id - a.pedido_id)
            .map(c => ({
              ...c,
              renglones: detalles.filter(d => d.pedido_id === c.pedido_id)
            }));
          return { cargando: false, comandas, error: null };
        }),
        startWith({ cargando: true, comandas: [], error: null }),
        catchError(err => of({ cargando: false, comandas: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  readonly cajaVm$: Observable<{
    cargando: boolean;
    pendientes: CuentaPedidoDto[];
    turnosAbiertos: TurnoCajaDto[];
    pagos: PagoDto[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        cuentas: this.reportesSvc.obtenerCuentasPedidos(),
        turnos: this.turnosSvc.listar(50, 0),
        pagos: this.pagosSvc.listar()
      }).pipe(
        map(({ cuentas, turnos, pagos }) => {
          const pendientes = cuentas.filter(c => Number(c.saldo) > 0 && c.estado !== 'cancelado');
          const turnosAbiertos = turnos.datos.filter(t => t.estado === 'abierto');
          if (turnosAbiertos.length > 0 && !this.turnoCajaId()) {
            this.turnoCajaId.set(turnosAbiertos[0].id ?? null);
          }
          return { cargando: false, pendientes, turnosAbiertos, pagos, error: null };
        }),
        startWith({ cargando: true, pendientes: [], turnosAbiertos: [], pagos: [], error: null }),
        catchError(err =>
          of({ cargando: false, pendientes: [], turnosAbiertos: [], pagos: [], error: mapearErrorHttp(err) })
        )
      )
    )
  );

  readonly cierreVm$: Observable<{
    cargando: boolean;
    cortes: CorteCajaVistaDto[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      this.reportesSvc.obtenerCortesCaja().pipe(
        map(cortes => ({ cargando: false, cortes, error: null })),
        startWith({ cargando: true, cortes: [], error: null }),
        catchError(err => of({ cargando: false, cortes: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  recargar(): void {
    this.estadoHttp.set(null);
    this.recargar$.next();
  }

  entrar(): void {
    this.estadoHttp.set(null);
    this.ocupado.set(true);
    this.auth.login(this.usuario, this.pass).subscribe({
      next: res => {
        this.ocupado.set(false);
        if (res.usuario.rol === 'cliente') {
          this.auth.cerrarSesion();
          this.estadoHttp.set({
            codigo: 403,
            tipo: 'error',
            etiqueta: 'HTTP 403 · ACCESO DENEGADO',
            titulo: 'Rol insuficiente para área operativa',
            mensaje: 'Esta cuenta tiene rol "cliente". Inicia sesión con cuenta de mesero, cajero o administrador.'
          });
          return;
        }
        this.router.navigateByUrl(res.usuario.rol === 'administrador' ? '/admin/resumen' : '/personal/mesas');
      },
      error: err => {
        this.ocupado.set(false);
        this.estadoHttp.set(mapearErrorHttp(err, 'Credenciales inválidas o servidor no disponible.'));
      }
    });
  }

  validarAdminKey(): void {
    const clave = this.llaveAdminInput.trim();
    if (!clave) return;
    this.estadoHttp.set(null);
    this.ocupado.set(true);
    this.auth.guardarAdminKey(clave);
    this.rolesSvc.listar(10, 0).subscribe({
      next: () => {
        this.ocupado.set(false);
        this.router.navigateByUrl('/admin/resumen');
      },
      error: err => {
        this.ocupado.set(false);
        this.auth.guardarAdminKey('');
        this.estadoHttp.set(mapearErrorHttp(err, 'La llave X-Admin-Key no coincide con API_ADMIN_KEY en Render.'));
      }
    });
  }

  seleccionarMesa(id: number): void {
    this.mesaId.set(id);
    this.router.navigateByUrl('/personal/pedido');
  }

  cambiarCantidad(id: number, delta: number): void {
    this.cantidades.update(actual => ({
      ...actual,
      [id]: Math.max(0, Math.min(99, (actual[id] || 0) + delta))
    }));
  }

  totalArticulos(): number {
    return Object.values(this.cantidades()).reduce((a, b) => a + b, 0);
  }

  calcularSubtotal(productos: ProductoCatalogo[]): number {
    const mapa = this.cantidades();
    return productos.reduce((acc, p) => acc + Number(p.precio) * (mapa[p.id] || 0), 0);
  }

  enviarComanda(productos: ProductoCatalogo[]): void {
    const itemsValidos = Object.entries(this.cantidades())
      .filter(([id, cant]) => cant > 0 && productos.some(p => p.id === +id))
      .map(([id, cantidad]) => ({ productoId: +id, cantidad }));

    if (!itemsValidos.length) return;

    this.ocupado.set(true);
    this.estadoHttp.set(null);
    this.pedidosSvc
      .crearComanda({
        mesaId: this.mesaId(),
        items: itemsValidos,
        notas: this.notasCocina.trim() || undefined
      })
      .subscribe({
        next: cuenta => {
          this.ocupado.set(false);
          this.cantidades.set({});
          this.notasCocina = '';
          this.estadoHttp.set(
            crearExitoHttp(201, `Comanda #${cuenta.pedido_id} registrada en Mesa M${cuenta.mesa_numero} por $${cuenta.total}.`)
          );
          this.router.navigateByUrl('/personal/cocina');
        },
        error: err => {
          this.ocupado.set(false);
          this.estadoHttp.set(mapearErrorHttp(err));
        }
      });
  }

  siguienteTransicion(estado: EstadoPedido): { destino: EstadoPedido; etiqueta: string } | undefined {
    return SIGUIENTE_ESTADO[estado];
  }

  cambiarEstadoPedido(pedidoId: number, destino: EstadoPedido): void {
    this.ocupado.set(true);
    this.estadoHttp.set(null);
    this.pedidosSvc.actualizarParcial(pedidoId, { estado: destino }).subscribe({
      next: actualizado => {
        this.ocupado.set(false);
        this.estadoHttp.set(crearExitoHttp(200, `Pedido #${actualizado.id} actualizado a "${actualizado.estado}".`));
        this.recargar$.next();
      },
      error: err => {
        this.ocupado.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  seleccionarCuenta(pedidoId: number, pendientes: CuentaPedidoDto[]): void {
    this.pedidoSeleccionadoId.set(pedidoId || null);
    const encontrada = pendientes.find(p => p.pedido_id === pedidoId);
    this.montoCobro = encontrada ? Number(encontrada.saldo) : null;
  }

  registrarCobro(): void {
    const pedidoId = this.pedidoSeleccionadoId();
    if (!pedidoId || !this.montoCobro || this.montoCobro <= 0) return;

    this.ocupado.set(true);
    this.estadoHttp.set(null);
    this.pagosSvc
      .registrarPago({
        pedidoId,
        monto: this.montoCobro,
        metodo: this.metodoPago,
        turnoCajaId: this.metodoPago === 'efectivo' ? this.turnoCajaId() : null
      })
      .subscribe({
        next: pago => {
          this.ocupado.set(false);
          this.pedidoSeleccionadoId.set(null);
          this.montoCobro = null;
          this.estadoHttp.set(
            crearExitoHttp(201, `Pago #${pago.id} por $${pago.monto} (${pago.metodo}) confirmado correctamente.`)
          );
          this.recargar$.next();
        },
        error: err => {
          this.ocupado.set(false);
          this.estadoHttp.set(mapearErrorHttp(err));
        }
      });
  }

  abrirTurnoCaja(): void {
    const cajeroId = this.auth.usuarioActual()?.id ?? this.cajeroIdManual;
    this.ocupado.set(true);
    this.estadoHttp.set(null);
    this.turnosSvc
      .crear({
        cajero_id: cajeroId,
        apertura_efectivo: this.aperturaEfectivo,
        estado: 'abierto'
      })
      .subscribe({
        next: turno => {
          this.ocupado.set(false);
          this.estadoHttp.set(crearExitoHttp(201, `Turno de caja #${turno.id} abierto correctamente.`));
          this.recargar$.next();
        },
        error: err => {
          this.ocupado.set(false);
          this.estadoHttp.set(mapearErrorHttp(err));
        }
      });
  }

  cerrarTurnoCaja(turnoId: number, efectivoEsperado: number): void {
    this.ocupado.set(true);
    this.estadoHttp.set(null);
    this.turnosSvc
      .actualizarParcial(turnoId, {
        estado: 'cerrado',
        cierre_declarado: Number(efectivoEsperado),
        cerrado_en: new Date().toISOString()
      })
      .subscribe({
        next: turno => {
          this.ocupado.set(false);
          this.estadoHttp.set(crearExitoHttp(200, `Turno #${turno.id} cerrado con efectivo declarado $${turno.cierre_declarado}.`));
          this.recargar$.next();
        },
        error: err => {
          this.ocupado.set(false);
          this.estadoHttp.set(mapearErrorHttp(err));
        }
      });
  }
}
