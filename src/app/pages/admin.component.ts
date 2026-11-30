import { Component, inject, signal } from '@angular/core';
import { AsyncPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink, ActivatedRoute } from '@angular/router';
import { BehaviorSubject, Observable, catchError, forkJoin, map, of, startWith, switchMap } from 'rxjs';
import { ProductosService, ProductoAdmin } from '../services/productos.service';
import { CategoriasService, CategoriaDto } from '../services/categorias.service';
import { MesasService, MesaAdminDto, MesaEstadoDto, EstadoManualMesa } from '../services/mesas.service';
import { ZonasService, ZonaDto } from '../services/zonas.service';
import { ReservasService, ReservaAdminDto, EstadoReserva } from '../services/reservas.service';
import { PagosService, PagoDto } from '../services/pagos.service';
import { CuentaPedidoDto } from '../services/pedidos.service';
import {
  ReportesService,
  DashboardResumenDto,
  VentaPorHoraVistaDto,
  VentaDiariaVistaDto,
  ProductoMasVendidoVistaDto,
  ReservaDetalleVistaDto,
  CorteCajaVistaDto
} from '../services/reportes.service';
import { EstadoHttpComponent } from '../components/estado-http/estado-http.component';
import { EstadoHttpVisual, crearExitoHttp, mapearErrorHttp } from '../utils/http-status.util';

interface BarraHora {
  hora: number;
  ingresos: number;
  porcentaje: number;
  destacada: boolean;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [AsyncPipe, CurrencyPipe, DatePipe, FormsModule, RouterLink, EstadoHttpComponent],
  template: `
    <div class="admin-page">
      <div class="admin-eyebrow">MESA CERO / CONSOLA CONECTADA A RENDER <span>POSTGRESQL · API REST</span></div>
      <div class="admin-heading">
        <h1>{{ titulo }}</h1>
        <p>{{ subtitulo }}</p>
      </div>

      <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />

      @if (page === 'resumen') {
        @if (resumenVm$ | async; as vm) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargar()" />
          @if (vm.cargando) {
            <div class="glass loading-panel">
              <div class="spinner"></div>
              <strong>Cargando datos...</strong>
              <p>Consultando indicadores operativos desde Render.</p>
            </div>
          } @else if (!vm.error) {
            @if (vm.resumen; as kpi) {
              <div class="admin-stats">
                <div class="glass stat-card">
                  <span>VENTAS CONFIRMADAS</span>
                  <strong>{{ kpi.ventas_confirmadas | currency:'MXN':'symbol':'1.0-0' }}</strong>
                  <small>Pagos confirmados en BD</small>
                </div>
                <div class="glass stat-card">
                  <span>PEDIDOS REGISTRADOS</span>
                  <strong>{{ kpi.pedidos_registrados }}</strong>
                  <small>Órdenes activas e históricas</small>
                </div>
                <div class="glass stat-card">
                  <span>MESAS DISPONIBLES</span>
                  <strong>{{ kpi.mesas_libres }} / {{ kpi.mesas_totales }}</strong>
                  <small>{{ kpi.mesas_ocupadas }} ocupadas · {{ kpi.mesas_reservadas }} reservadas</small>
                </div>
                <div class="glass stat-card">
                  <span>RESERVAS ACTIVAS</span>
                  <strong>{{ kpi.reservas_activas }}</strong>
                  <small>{{ kpi.productos_publicados }} platillos publicados</small>
                </div>
              </div>
            }

            <div class="admin-charts">
              <section class="glass chart-panel">
                <h2>Ventas por horario (vw_ventas_por_hora)</h2>
                <p>Ingresos reales confirmados agrupados por hora local</p>
                @if (vm.barras.length > 0) {
                  <div class="bars" role="img" aria-label="Gráfica real de ventas por hora">
                    @for (b of vm.barras; track b.hora) {
                      <div>
                        <i [style.height.%]="b.porcentaje" [class.gold-bar]="b.destacada"></i>
                        <span>{{ b.hora }}h</span>
                      </div>
                    }
                  </div>
                } @else {
                  <p class="muted" style="margin-top: 38px">No hay datos disponibles de cobros confirmados por hora todavía.</p>
                }
              </section>

              <section class="glass insights">
                <h2>Platillos más vendidos</h2>
                @for (top of vm.masVendidos.slice(0, 3); track top.producto_id) {
                  <p>● {{ top.producto_nombre }}: {{ top.unidades_vendidas }} uds ({{ top.ingreso_por_producto | currency:'MXN' }})</p>
                } @empty {
                  <p>Sin platillos liquidados aún en caja.</p>
                }
                <a routerLink="/admin/ventas" class="btn secondary">Explorar reporte de ventas</a>
              </section>
            </div>

            <section class="glass admin-table">
              <h2>Últimas órdenes en PostgreSQL</h2>
              <div class="admin-row admin-row-head">
                <span>ORDEN</span><span>MESA</span><span>TOTAL</span><span>ESTADO / PAGO</span>
              </div>
              @for (o of vm.ordenes.slice(0, 8); track o.pedido_id) {
                <div class="admin-row">
                  <strong>#ORD-{{ o.pedido_id }}</strong>
                  <span>M{{ o.mesa_numero.toString().padStart(2, '0') }}</span>
                  <span>{{ o.total | currency:'MXN' }}</span>
                  <em>{{ o.estado }} · {{ o.estado_pago }}</em>
                </div>
              } @empty {
                <p class="muted">No hay datos disponibles de órdenes registradas.</p>
              }
            </section>
          }
        }

      } @else if (page === 'mesas') {
        @if (mesasVm$ | async; as vm) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargar()" />
          @if (vm.cargando) {
            <div class="glass loading-panel">
              <div class="spinner"></div>
              <strong>Cargando datos...</strong>
              <p>Consultando mesas y zonas en Render.</p>
            </div>
          } @else if (!vm.error) {
            <div class="admin-stats">
              <div class="glass stat-card"><span>MESAS TOTALES</span><strong>{{ vm.mesas.length }}</strong><small>{{ vm.zonas.length }} zonas activas</small></div>
              <div class="glass stat-card"><span>DISPONIBLES</span><strong>{{ contarEstado(vm.estados, 'disponible') }}</strong><small>Listas para recibir</small></div>
              <div class="glass stat-card"><span>OCUPADAS</span><strong>{{ contarEstado(vm.estados, 'ocupada') }}</strong><small>En servicio o fuera de servicio</small></div>
              <div class="glass stat-card"><span>RESERVADAS</span><strong>{{ contarEstado(vm.estados, 'reservada') }}</strong><small>Con reserva vigente</small></div>
            </div>

            <form class="glass crud-form-panel" (ngSubmit)="guardarMesa()">
              <h2>{{ mesaEditandoId() ? 'Editar Mesa #' + mesaEditandoId() + ' (PUT /admin/mesas/' + mesaEditandoId() + ')' : 'Nueva Mesa (POST /admin/mesas)' }}</h2>
              <div class="crud-grid">
                <div class="crud-field">
                  <label for="m-num">NÚMERO DE MESA</label>
                  <input id="m-num" name="mNum" type="number" min="1" required [(ngModel)]="formMesa.numero">
                </div>
                <div class="crud-field">
                  <label for="m-cap">CAPACIDAD (1–30)</label>
                  <input id="m-cap" name="mCap" type="number" min="1" max="30" required [(ngModel)]="formMesa.capacidad">
                </div>
                <div class="crud-field">
                  <label for="m-zona">ZONA</label>
                  <select id="m-zona" name="mZona" required [(ngModel)]="formMesa.zona_id">
                    @for (z of vm.zonas; track z.id) {
                      <option [ngValue]="z.id">{{ z.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="crud-field">
                  <label for="m-est">ESTADO MANUAL</label>
                  <select id="m-est" name="mEst" [(ngModel)]="formMesa.estado_manual">
                    <option value="activa">Activa</option>
                    <option value="fuera_servicio">Fuera de servicio</option>
                  </select>
                </div>
                <div class="row-actions">
                  <button type="submit" class="btn primary compact-btn" [disabled]="procesando()">
                    {{ mesaEditandoId() ? 'Guardar (PUT)' : 'Crear mesa (POST)' }}
                  </button>
                  @if (mesaEditandoId()) {
                    <button type="button" class="btn secondary compact-btn" (click)="cancelarEdicionMesa(vm.zonas)">Cancelar</button>
                  }
                </div>
              </div>
            </form>

            <form class="glass crud-form-panel" (ngSubmit)="consultarMesaPorId()">
              <div class="crud-grid">
                <div class="crud-field">
                  <label for="buscar-mesa-id">CONSULTAR MESA POR ID (GET /admin/mesas/:id — prueba 200 / 404)</label>
                  <input id="buscar-mesa-id" name="buscarMesaId" type="number" min="1" required [(ngModel)]="busquedaId" placeholder="Ej. 1 o 9999">
                </div>
                <div class="row-actions">
                  <button type="submit" class="btn secondary compact-btn" [disabled]="procesando()">Consultar ID</button>
                </div>
              </div>
            </form>

            <section class="glass admin-table">
              <h2>Catálogo de mesas</h2>
              <div class="admin-row admin-row-5 admin-row-head">
                <span>MESA / ZONA</span><span>CAPACIDAD</span><span>OPERACIÓN</span><span>ESTADO MANUAL (PATCH)</span><span>ACCIONES</span>
              </div>
              @for (m of vm.mesas; track m.id) {
                <div class="admin-row admin-row-5">
                  <strong>M{{ m.numero.toString().padStart(2, '0') }} · {{ nombreZona(vm.zonas, m.zona_id) }}</strong>
                  <span>{{ m.capacidad }} personas</span>
                  <em>{{ estadoCalculado(vm.estados, m.id!) }}</em>
                  <select [value]="m.estado_manual || 'activa'" (change)="parchearEstadoMesa(m.id!, $event)">
                    <option value="activa">Activa</option>
                    <option value="fuera_servicio">Fuera de servicio</option>
                  </select>
                  <div class="row-actions">
                    <button type="button" class="btn-mini" (click)="cargarMesaEnFormulario(m)">Editar</button>
                    <button type="button" class="btn-mini danger" [disabled]="procesando()" (click)="eliminarMesa(m.id!)">Eliminar</button>
                  </div>
                </div>
              } @empty {
                <p class="muted">No hay datos disponibles de mesas registradas.</p>
              }
            </section>
          }
        }

      } @else if (page === 'productos') {
        @if (productosVm$ | async; as vm) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargar()" />
          @if (vm.cargando) {
            <div class="glass loading-panel">
              <div class="spinner"></div>
              <strong>Cargando datos...</strong>
              <p>Consultando productos y categorías desde Render.</p>
            </div>
          } @else if (!vm.error) {
            <div class="admin-stats">
              <div class="glass stat-card"><span>TOTAL PRODUCTOS</span><strong>{{ vm.productos.length }}</strong><small>En base de datos</small></div>
              <div class="glass stat-card"><span>DISPONIBLES</span><strong>{{ contarDisponibles(vm.productos, true) }}</strong><small>Visibles en carta</small></div>
              <div class="glass stat-card"><span>AGOTADOS</span><strong>{{ contarDisponibles(vm.productos, false) }}</strong><small>Pausados temporalmente</small></div>
              <div class="glass stat-card"><span>CATEGORÍAS</span><strong>{{ vm.categorias.length }}</strong><small>Secciones del menú</small></div>
            </div>

            <form class="glass crud-form-panel" (ngSubmit)="guardarProducto()">
              <h2>{{ productoEditandoId() ? 'Editar Producto #' + productoEditandoId() + ' (PUT /admin/productos/' + productoEditandoId() + ')' : 'Nuevo Producto (POST /admin/productos)' }}</h2>
              <div class="crud-grid">
                <div class="crud-field">
                  <label for="p-nom">NOMBRE</label>
                  <input id="p-nom" name="pNom" required maxlength="140" [(ngModel)]="formProducto.nombre" placeholder="Ej. Mole negro">
                </div>
                <div class="crud-field">
                  <label for="p-cat">CATEGORÍA</label>
                  <select id="p-cat" name="pCat" required [(ngModel)]="formProducto.categoria_id">
                    @for (c of vm.categorias; track c.id) {
                      <option [ngValue]="c.id">{{ c.nombre }}</option>
                    }
                  </select>
                </div>
                <div class="crud-field">
                  <label for="p-pre">PRECIO (MXN)</label>
                  <input id="p-pre" name="pPre" type="number" min="0" step="0.5" required [(ngModel)]="formProducto.precio">
                </div>
                <div class="crud-field">
                  <label for="p-foto">RUTA DE FOTO</label>
                  <input id="p-foto" name="pFoto" [(ngModel)]="formProducto.foto_url" placeholder="assets/tlayuda.png">
                </div>
                <div class="crud-field">
                  <label for="p-desc">DESCRIPCIÓN</label>
                  <input id="p-desc" name="pDesc" [(ngModel)]="formProducto.descripcion" placeholder="Ingredientes principales">
                </div>
                <div class="row-actions">
                  <button type="submit" class="btn primary compact-btn" [disabled]="procesando()">
                    {{ productoEditandoId() ? 'Actualizar (PUT)' : 'Agregar (POST)' }}
                  </button>
                  @if (productoEditandoId()) {
                    <button type="button" class="btn secondary compact-btn" (click)="cancelarEdicionProducto(vm.categorias)">Cancelar</button>
                  }
                </div>
              </div>
            </form>

            <form class="glass crud-form-panel" (ngSubmit)="consultarProductoPorId()">
              <div class="crud-grid">
                <div class="crud-field">
                  <label for="buscar-prod-id">CONSULTAR PRODUCTO POR ID (GET /admin/productos/:id — prueba 200 / 404)</label>
                  <input id="buscar-prod-id" name="buscarProdId" type="number" min="1" required [(ngModel)]="busquedaId" placeholder="Ej. 1 o 9999">
                </div>
                <div class="row-actions">
                  <button type="submit" class="btn secondary compact-btn" [disabled]="procesando()">Consultar ID</button>
                </div>
              </div>
            </form>

            <section class="glass admin-table">
              <h2>Carta registrada en PostgreSQL</h2>
              <div class="admin-row admin-row-5 admin-row-head">
                <span>PRODUCTO</span><span>CATEGORÍA</span><span>PRECIO</span><span>ESTADO</span><span>ACCIONES</span>
              </div>
              @for (p of vm.productos; track p.id) {
                <div class="admin-row admin-row-5">
                  <strong>#{{ p.id }} · {{ p.nombre }}</strong>
                  <span>{{ nombreCategoria(vm.categorias, p.categoria_id) }}</span>
                  <span>{{ p.precio | currency:'MXN' }}</span>
                  <em>{{ p.disponible ? 'Disponible' : 'Agotado' }}</em>
                  <div class="row-actions">
                    <button type="button" class="btn-mini" [disabled]="procesando()" (click)="alternarDisponibilidadProducto(p)">
                      {{ p.disponible ? 'Agotar (PATCH)' : 'Activar (PATCH)' }}
                    </button>
                    <button type="button" class="btn-mini" (click)="cargarProductoEnFormulario(p)">Editar</button>
                    <button type="button" class="btn-mini danger" [disabled]="procesando()" (click)="eliminarProducto(p.id!)">Eliminar</button>
                  </div>
                </div>
              } @empty {
                <p class="muted">No hay datos disponibles en el catálogo de productos.</p>
              }
            </section>
          }
        }

      } @else if (page === 'reservas') {
        @if (reservasVm$ | async; as vm) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargar()" />
          @if (vm.cargando) {
            <div class="glass loading-panel">
              <div class="spinner"></div>
              <strong>Cargando datos...</strong>
              <p>Consultando agenda de reservaciones en Render.</p>
            </div>
          } @else if (!vm.error) {
            <form class="glass crud-form-panel" (ngSubmit)="consultarReservaPorId()">
              <div class="crud-grid">
                <div class="crud-field">
                  <label for="buscar-res-id">CONSULTAR RESERVA POR ID (GET /admin/reservas/:id — prueba 200 / 404)</label>
                  <input id="buscar-res-id" name="buscarResId" type="number" min="1" required [(ngModel)]="busquedaId" placeholder="Ej. 1 o 9999">
                </div>
                <div class="row-actions">
                  <button type="submit" class="btn secondary compact-btn" [disabled]="procesando()">Consultar ID</button>
                </div>
              </div>
            </form>

            <section class="glass admin-table">
              <h2>Agenda de reservaciones</h2>
              <div class="admin-row admin-row-5 admin-row-head">
                <span>FOLIO / CLIENTE</span><span>MESA / ZONA</span><span>HORARIO</span><span>ESTADO (PATCH)</span><span>ACCIONES</span>
              </div>
              @for (r of vm.detalles; track r.id) {
                <div class="admin-row admin-row-5">
                  <strong>#{{ r.id }} · {{ r.nombre_contacto }}</strong>
                  <span>M{{ r.numero_mesa }} · {{ r.zona }} ({{ r.personas }}p)</span>
                  <span>{{ r.inicio | date:'short' }}</span>
                  <select [value]="r.estado" (change)="cambiarEstadoReserva(r.id, $event)">
                    <option value="pendiente">Pendiente</option>
                    <option value="confirmada">Confirmada</option>
                    <option value="cumplida">Cumplida</option>
                    <option value="cancelada">Cancelada</option>
                    <option value="no_asistio">No asistió</option>
                  </select>
                  <div class="row-actions">
                    <button type="button" class="btn-mini danger" [disabled]="procesando()" (click)="eliminarReserva(r.id)">
                      Eliminar
                    </button>
                  </div>
                </div>
              } @empty {
                <p class="muted">No hay datos disponibles de reservaciones registradas.</p>
              }
            </section>
          }
        }

      } @else if (page === 'ventas') {
        @if (ventasVm$ | async; as vm) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargar()" />
          @if (vm.cargando) {
            <div class="glass loading-panel">
              <div class="spinner"></div>
              <strong>Cargando datos...</strong>
              <p>Consultando vistas de ingresos, pagos y cortes en Render.</p>
            </div>
          } @else if (!vm.error) {
            <div class="admin-charts">
              <section class="glass admin-table">
                <h2>Ventas diarias (vw_ventas_diarias)</h2>
                <div class="admin-row admin-row-head">
                  <span>FECHA</span><span>PAGOS</span><span>PEDIDOS</span><span>INGRESOS</span>
                </div>
                @for (v of vm.diarias; track v.fecha) {
                  <div class="admin-row">
                    <strong>{{ v.fecha }}</strong>
                    <span>{{ v.numero_pagos }}</span>
                    <span>{{ v.pedidos_cobrados }}</span>
                    <em>{{ v.ingresos_confirmados | currency:'MXN' }}</em>
                  </div>
                } @empty {
                  <p class="muted">No hay datos disponibles de ventas diarias confirmadas.</p>
                }
              </section>

              <section class="glass insights">
                <h2>Ingresos acumulados</h2>
                <strong class="grand-number">{{ sumarPagos(vm.pagos) | currency:'MXN' }}</strong>
                <p>Pagos confirmados: {{ vm.pagos.length }}</p>
                <p>Cortes de caja registrados: {{ vm.cortes.length }}</p>
              </section>
            </div>

            <section class="glass admin-table">
              <h2>Productos con mayores ingresos (vw_productos_mas_vendidos)</h2>
              <div class="admin-row admin-row-head">
                <span>ID</span><span>PRODUCTO</span><span>UNIDADES</span><span>INGRESO</span>
              </div>
              @for (prod of vm.masVendidos; track prod.producto_id) {
                <div class="admin-row">
                  <strong>#{{ prod.producto_id }}</strong>
                  <span>{{ prod.producto_nombre }}</span>
                  <span>{{ prod.unidades_vendidas }}</span>
                  <em>{{ prod.ingreso_por_producto | currency:'MXN' }}</em>
                </div>
              } @empty {
                <p class="muted">No hay datos disponibles de platillos cobrados aún.</p>
              }
            </section>
          }
        }
      }
    </div>
  `
})
export class AdminComponent {
  readonly page = inject(ActivatedRoute).snapshot.data['page'] as string;
  private readonly productosSvc = inject(ProductosService);
  private readonly categoriasSvc = inject(CategoriasService);
  private readonly mesasSvc = inject(MesasService);
  private readonly zonasSvc = inject(ZonasService);
  private readonly reservasSvc = inject(ReservasService);
  private readonly pagosSvc = inject(PagosService);
  private readonly reportesSvc = inject(ReportesService);

  readonly procesando = signal(false);
  readonly estadoHttp = signal<EstadoHttpVisual | null>(null);
  readonly mesaEditandoId = signal<number | null>(null);
  readonly productoEditandoId = signal<number | null>(null);

  busquedaId: number | null = null;

  formMesa: MesaAdminDto = {
    zona_id: 1,
    numero: 7,
    capacidad: 4,
    estado_manual: 'activa'
  };

  formProducto: ProductoAdmin = {
    categoria_id: 1,
    nombre: '',
    descripcion: '',
    precio: 150,
    foto_url: 'assets/tlayuda.png',
    disponible: true,
    activo: true,
    orden: 10
  };

  private readonly recargar$ = new BehaviorSubject<void>(undefined);

  readonly resumenVm$: Observable<{
    cargando: boolean;
    resumen: DashboardResumenDto | null;
    barras: BarraHora[];
    ordenes: CuentaPedidoDto[];
    masVendidos: ProductoMasVendidoVistaDto[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        resumenLista: this.reportesSvc.obtenerDashboardResumen(),
        porHora: this.reportesSvc.obtenerVentasPorHora(),
        ordenes: this.reportesSvc.obtenerCuentasPedidos(),
        masVendidos: this.reportesSvc.obtenerProductosMasVendidos()
      }).pipe(
        map(({ resumenLista, porHora, ordenes, masVendidos }) => {
          const maxIngreso = Math.max(...porHora.map(h => Number(h.ingresos_confirmados) || 0), 0);
          const barras: BarraHora[] = porHora.map(h => {
            const ingresos = Number(h.ingresos_confirmados) || 0;
            return {
              hora: h.hora,
              ingresos,
              porcentaje: maxIngreso > 0 ? Math.max(12, Math.round((ingresos / maxIngreso) * 100)) : 12,
              destacada: maxIngreso > 0 && ingresos === maxIngreso
            };
          });
          return {
            cargando: false,
            resumen: resumenLista[0] ?? null,
            barras,
            ordenes: [...ordenes].sort((a, b) => b.pedido_id - a.pedido_id),
            masVendidos,
            error: null
          };
        }),
        startWith({ cargando: true, resumen: null, barras: [], ordenes: [], masVendidos: [], error: null }),
        catchError(err =>
          of({
            cargando: false,
            resumen: null,
            barras: [],
            ordenes: [],
            masVendidos: [],
            error: mapearErrorHttp(err)
          })
        )
      )
    )
  );

  readonly mesasVm$: Observable<{
    cargando: boolean;
    mesas: MesaAdminDto[];
    estados: MesaEstadoDto[];
    zonas: ZonaDto[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        mesasRes: this.mesasSvc.listar(100, 0),
        estados: this.mesasSvc.obtenerEstadoMesas(),
        zonasRes: this.zonasSvc.listar(50, 0)
      }).pipe(
        map(({ mesasRes, estados, zonasRes }) => {
          if (zonasRes.datos.length > 0 && !this.mesaEditandoId()) {
            this.formMesa.zona_id = zonasRes.datos[0].id ?? 1;
          }
          return { cargando: false, mesas: mesasRes.datos, estados, zonas: zonasRes.datos, error: null };
        }),
        startWith({ cargando: true, mesas: [], estados: [], zonas: [], error: null }),
        catchError(err => of({ cargando: false, mesas: [], estados: [], zonas: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  readonly productosVm$: Observable<{
    cargando: boolean;
    productos: ProductoAdmin[];
    categorias: CategoriaDto[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        prodRes: this.productosSvc.listar(100, 0),
        catRes: this.categoriasSvc.listar(50, 0)
      }).pipe(
        map(({ prodRes, catRes }) => {
          if (catRes.datos.length > 0 && !this.productoEditandoId()) {
            this.formProducto.categoria_id = catRes.datos[0].id ?? 1;
          }
          return { cargando: false, productos: prodRes.datos, categorias: catRes.datos, error: null };
        }),
        startWith({ cargando: true, productos: [], categorias: [], error: null }),
        catchError(err => of({ cargando: false, productos: [], categorias: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  readonly reservasVm$: Observable<{
    cargando: boolean;
    reservas: ReservaAdminDto[];
    detalles: ReservaDetalleVistaDto[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        resLista: this.reservasSvc.listar(100, 0),
        detalles: this.reportesSvc.obtenerReservasDetalle()
      }).pipe(
        map(({ resLista, detalles }) => ({
          cargando: false,
          reservas: resLista.datos,
          detalles: [...detalles].sort((a, b) => b.id - a.id),
          error: null
        })),
        startWith({ cargando: true, reservas: [], detalles: [], error: null }),
        catchError(err => of({ cargando: false, reservas: [], detalles: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  readonly ventasVm$: Observable<{
    cargando: boolean;
    diarias: VentaDiariaVistaDto[];
    masVendidos: ProductoMasVendidoVistaDto[];
    cortes: CorteCajaVistaDto[];
    pagos: PagoDto[];
    error: EstadoHttpVisual | null;
  }> = this.recargar$.pipe(
    switchMap(() =>
      forkJoin({
        diarias: this.reportesSvc.obtenerVentasDiarias(),
        masVendidos: this.reportesSvc.obtenerProductosMasVendidos(),
        cortes: this.reportesSvc.obtenerCortesCaja(),
        pagos: this.pagosSvc.listar()
      }).pipe(
        map(res => ({ cargando: false, ...res, error: null })),
        startWith({ cargando: true, diarias: [], masVendidos: [], cortes: [], pagos: [], error: null }),
        catchError(err =>
          of({ cargando: false, diarias: [], masVendidos: [], cortes: [], pagos: [], error: mapearErrorHttp(err) })
        )
      )
    )
  );

  get titulo(): string {
    return (
      {
        resumen: 'Dashboard en Vivo',
        mesas: 'Gestión CRUD de Mesas',
        productos: 'Gestión CRUD de Productos',
        reservas: 'Administración de Reservaciones',
        ventas: 'Reporte de Ventas y Caja'
      } as Record<string, string>
    )[this.page];
  }

  get subtitulo(): string {
    return (
      {
        resumen: 'Indicadores consultados directamente desde las vistas analíticas de PostgreSQL',
        mesas: 'Alta, consulta por ID, edición completa (PUT), cambio de estado (PATCH) y baja (DELETE)',
        productos: 'Administra platillos, precios y disponibilidad sobre /api/admin/productos',
        reservas: 'Supervisa, confirma, cancela o elimina reservaciones registradas',
        ventas: 'Ingresos confirmados, platillos con mayor demanda y cortes de turno'
      } as Record<string, string>
    )[this.page];
  }

  recargar(): void {
    this.estadoHttp.set(null);
    this.recargar$.next();
  }

  contarEstado(estados: MesaEstadoDto[], buscado: string): number {
    return estados.filter(x => x.estado === buscado).length;
  }

  estadoCalculado(estados: MesaEstadoDto[], mesaId: number): string {
    return estados.find(e => e.id === mesaId)?.estado ?? 'disponible';
  }

  nombreZona(zonas: ZonaDto[], zonaId: number): string {
    return zonas.find(z => z.id === zonaId)?.nombre ?? `Zona #${zonaId}`;
  }

  nombreCategoria(categorias: CategoriaDto[], catId: number): string {
    return categorias.find(c => c.id === catId)?.nombre ?? `Categoría #${catId}`;
  }

  contarDisponibles(productos: ProductoAdmin[], disp: boolean): number {
    return productos.filter(p => Boolean(p.disponible) === disp).length;
  }

  sumarPagos(pagos: PagoDto[]): number {
    return pagos.reduce((acc, p) => acc + (Number(p.monto) || 0), 0);
  }

  // --- CRUD Mesas ---
  guardarMesa(): void {
    this.procesando.set(true);
    this.estadoHttp.set(null);
    const idEdit = this.mesaEditandoId();
    const obs$ = idEdit
      ? this.mesasSvc.actualizar(idEdit, this.formMesa)
      : this.mesasSvc.crear(this.formMesa);

    obs$.subscribe({
      next: m => {
        this.procesando.set(false);
        this.mesaEditandoId.set(null);
        this.estadoHttp.set(
          crearExitoHttp(idEdit ? 200 : 201, `Mesa M${m.numero} (ID #${m.id}) guardada exitosamente en PostgreSQL.`)
        );
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  cargarMesaEnFormulario(m: MesaAdminDto): void {
    this.mesaEditandoId.set(m.id ?? null);
    this.formMesa = {
      zona_id: m.zona_id,
      numero: m.numero,
      capacidad: m.capacidad,
      estado_manual: m.estado_manual ?? 'activa'
    };
  }

  cancelarEdicionMesa(zonas: ZonaDto[]): void {
    this.mesaEditandoId.set(null);
    this.formMesa = { zona_id: zonas[0]?.id ?? 1, numero: 7, capacidad: 4, estado_manual: 'activa' };
  }

  parchearEstadoMesa(id: number, event: Event): void {
    const estado_manual = (event.target as HTMLSelectElement).value as EstadoManualMesa;
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.mesasSvc.actualizarParcial(id, { estado_manual }).subscribe({
      next: m => {
        this.procesando.set(false);
        this.estadoHttp.set(crearExitoHttp(200, `Mesa M${m.numero} actualizada a "${m.estado_manual}".`));
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  eliminarMesa(id: number): void {
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.mesasSvc.eliminar(id).subscribe({
      next: () => {
        this.procesando.set(false);
        this.estadoHttp.set(crearExitoHttp(204, `Mesa #${id} eliminada correctamente.`, 'Registro eliminado'));
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  consultarMesaPorId(): void {
    if (!this.busquedaId) return;
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.mesasSvc.obtenerPorId(this.busquedaId).subscribe({
      next: m => {
        this.procesando.set(false);
        this.estadoHttp.set(
          crearExitoHttp(200, `Mesa encontrada: ID #${m.id}, Número M${m.numero}, capacidad ${m.capacidad}, estado "${m.estado_manual}".`)
        );
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  // --- CRUD Productos ---
  guardarProducto(): void {
    this.procesando.set(true);
    this.estadoHttp.set(null);
    const idEdit = this.productoEditandoId();
    const obs$ = idEdit
      ? this.productosSvc.actualizar(idEdit, this.formProducto)
      : this.productosSvc.crear(this.formProducto);

    obs$.subscribe({
      next: p => {
        this.procesando.set(false);
        this.productoEditandoId.set(null);
        this.formProducto = {
          categoria_id: p.categoria_id,
          nombre: '',
          descripcion: '',
          precio: 150,
          foto_url: 'assets/tlayuda.png',
          disponible: true,
          activo: true,
          orden: 10
        };
        this.estadoHttp.set(
          crearExitoHttp(idEdit ? 200 : 201, `Producto "${p.nombre}" (ID #${p.id}) guardado correctamente.`)
        );
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  cargarProductoEnFormulario(p: ProductoAdmin): void {
    this.productoEditandoId.set(p.id ?? null);
    this.formProducto = {
      categoria_id: p.categoria_id,
      nombre: p.nombre,
      descripcion: p.descripcion ?? '',
      precio: Number(p.precio),
      foto_url: p.foto_url ?? 'assets/tlayuda.png',
      etiqueta: p.etiqueta ?? null,
      disponible: p.disponible ?? true,
      activo: p.activo ?? true,
      orden: p.orden ?? 0
    };
  }

  cancelarEdicionProducto(categorias: CategoriaDto[]): void {
    this.productoEditandoId.set(null);
    this.formProducto = {
      categoria_id: categorias[0]?.id ?? 1,
      nombre: '',
      descripcion: '',
      precio: 150,
      foto_url: 'assets/tlayuda.png',
      disponible: true,
      activo: true,
      orden: 10
    };
  }

  alternarDisponibilidadProducto(p: ProductoAdmin): void {
    if (!p.id) return;
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.productosSvc.actualizarParcial(p.id, { disponible: !p.disponible }).subscribe({
      next: act => {
        this.procesando.set(false);
        this.estadoHttp.set(
          crearExitoHttp(200, `"${act.nombre}" ahora está ${act.disponible ? 'disponible' : 'agotado'}.`)
        );
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  eliminarProducto(id: number): void {
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.productosSvc.eliminar(id).subscribe({
      next: () => {
        this.procesando.set(false);
        this.estadoHttp.set(crearExitoHttp(204, `Producto #${id} eliminado de PostgreSQL.`, 'Registro eliminado'));
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  consultarProductoPorId(): void {
    if (!this.busquedaId) return;
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.productosSvc.obtenerPorId(this.busquedaId).subscribe({
      next: p => {
        this.procesando.set(false);
        this.estadoHttp.set(crearExitoHttp(200, `Producto encontrado: #${p.id} "${p.nombre}" ($${p.precio} MXN).`));
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  // --- CRUD Reservas ---
  cambiarEstadoReserva(id: number, event: Event): void {
    const estado = (event.target as HTMLSelectElement).value as EstadoReserva;
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.reservasSvc.actualizarParcial(id, { estado }).subscribe({
      next: r => {
        this.procesando.set(false);
        this.estadoHttp.set(crearExitoHttp(200, `Reserva #${r.id} actualizada a "${r.estado}".`));
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  eliminarReserva(id: number): void {
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.reservasSvc.eliminar(id).subscribe({
      next: () => {
        this.procesando.set(false);
        this.estadoHttp.set(crearExitoHttp(204, `Reserva #${id} eliminada correctamente.`, 'Registro eliminado'));
        this.recargar$.next();
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  consultarReservaPorId(): void {
    if (!this.busquedaId) return;
    this.procesando.set(true);
    this.estadoHttp.set(null);
    this.reservasSvc.obtenerPorId(this.busquedaId).subscribe({
      next: r => {
        this.procesando.set(false);
        this.estadoHttp.set(
          crearExitoHttp(200, `Reserva #${r.id}: ${r.nombre_contacto}, Mesa #${r.mesa_id}, ${r.personas} personas (${r.estado}).`)
        );
      },
      error: err => {
        this.procesando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }
}
