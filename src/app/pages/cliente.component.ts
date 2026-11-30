import { Component, OnInit, inject, signal } from '@angular/core';
import { AsyncPipe, CurrencyPipe, DatePipe } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { BehaviorSubject, Observable, catchError, map, of, startWith, switchMap } from 'rxjs';
import { RestauranteService } from '../services/restaurante.service';
import { AuthService } from '../services/auth.service';
import { ProductoCatalogo } from '../services/catalogo.service';
import { MesaEstadoDto } from '../services/mesas.service';
import { ReservasService, ReservaAdminDto } from '../services/reservas.service';
import { ReportesService } from '../services/reportes.service';
import { CuentaPedidoDto } from '../services/pedidos.service';
import { CascadaComponent } from '../components/cascada/cascada.component';
import { EstadoHttpComponent } from '../components/estado-http/estado-http.component';
import { EstadoHttpVisual, crearExitoHttp, mapearErrorHttp } from '../utils/http-status.util';

interface VistaCatalogo {
  cargando: boolean;
  productos: ProductoCatalogo[];
  categorias: string[];
  error: EstadoHttpVisual | null;
}

interface VistaMesas {
  cargando: boolean;
  mesas: MesaEstadoDto[];
  zonas: string[];
  error: EstadoHttpVisual | null;
}

interface VistaReservasServidor {
  cargando: boolean;
  reservas: ReservaAdminDto[];
  error: EstadoHttpVisual | null;
}

interface VistaPedidosServidor {
  cargando: boolean;
  pedidos: CuentaPedidoDto[];
  error: EstadoHttpVisual | null;
}

@Component({
  selector: 'app-cliente',
  standalone: true,
  imports: [AsyncPipe, CurrencyPipe, DatePipe, FormsModule, RouterLink, CascadaComponent, EstadoHttpComponent],
  template: `
    @if (page === 'bienvenida') {
      <div class="welcome-grid">
        <div class="welcome-copy">
          <h1>Sabor que inspira.<br>Momentos que permanecen.</h1>
          <p>Conoce una nueva forma de disfrutar la cocina oaxaqueña conectada en tiempo real.</p>
        </div>
        <div class="heritage-art" role="img" aria-label="Emblema decorativo de cocina tradicional">
          <div class="plate"><div class="plate-center"><span></span><i></i><b></b></div></div>
          <span>TRADICIÓN · ELEGANCIA · INNOVACIÓN</span>
        </div>
        <div class="welcome-cta">
          <h2>La mejor mesa empieza aquí.</h2>
          <a class="btn primary" routerLink="/inicio">Explorar carta en vivo</a>
          <a class="btn secondary" routerLink="/acceso">Iniciar sesión</a>
          <a class="btn tiny" routerLink="/personal/acceso">Acceso para personal y administración →</a>
        </div>
      </div>

    } @else if (page === 'inicio') {
      @if (catalogoVm$ | async; as vm) {
        <div class="discovery">
          <div class="search-wrap">
            <span>⌕</span>
            <input aria-label="Buscar platillos y bebidas" placeholder="Buscar platillos y bebidas..." [ngModel]="busqueda()" (ngModelChange)="busqueda.set($event)">
            <a routerLink="/carta" aria-label="Abrir carta">☷</a>
          </div>
          @if (vm.categorias.length > 1) {
            <div class="pills">
              @for (c of vm.categorias; track c) {
                <button [class.active]="categoria() === c" (click)="categoria.set(c)">{{ c }}</button>
              }
            </div>
          }
          <a class="explore-banner" routerLink="/carta"><span>▣ &nbsp; Explorar menú completo</span><b>→</b></a>
          <h2 class="section-title">Selección del chef</h2>

          <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargarDatos()" (cerrar)="estadoHttp.set(null)" />

          @if (vm.cargando) {
            <div class="glass loading-panel">
              <div class="spinner"></div>
              <strong>Cargando datos...</strong>
              <p>Consultando catálogo publicado en Render.</p>
            </div>
          } @else if (!vm.error) {
            @if (filtrarInicio(vm.productos); as filtrados) {
              @if (filtrados.length > 0) {
                <app-cascada [productos]="filtrados"></app-cascada>
              } @else {
                <div class="glass empty-state">
                  <h2>No hay datos disponibles</h2>
                  <p>No encontramos platillos que coincidan con tu filtro actual.</p>
                  <button type="button" class="btn secondary" (click)="categoria.set('Todos'); busqueda.set('')">Mostrar todos</button>
                </div>
              }
            }
          }
        </div>
      }

    } @else if (page === 'carta' || page === 'bebidas') {
      @if (catalogoVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">{{ page === 'bebidas' ? 'BARRA DE LA CASA' : 'MENÚ EN TIEMPO REAL' }}</span>
          <h1>{{ page === 'bebidas' ? 'Bebidas y maridaje' : 'Nuestra carta' }}</h1>
          <p>{{ page === 'bebidas' ? 'Una selección para acompañar cada momento.' : 'Platillos consultados directamente desde PostgreSQL en Render.' }}</p>
        </div>

        @if (page === 'carta' && vm.categorias.length > 1) {
          <div class="pills menu-pills">
            @for (c of vm.categorias; track c) {
              @if (c !== 'Bebidas') {
                <button [class.active]="categoria() === c" (click)="categoria.set(c)">{{ c }}</button>
              }
            }
            <a class="pill-link" routerLink="/bebidas">Bebidas</a>
          </div>
        }
        @if (page === 'bebidas') {
          <a class="btn secondary compact" routerLink="/carta">← Ver platillos de la carta</a>
        }

        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargarDatos()" (cerrar)="estadoHttp.set(null)" />

        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Obteniendo productos disponibles desde el servidor.</p>
          </div>
        } @else if (!vm.error) {
          <div class="menu-list">
            @for (p of filtrarCarta(vm.productos); track p.id) {
              <a class="menu-item glass" [routerLink]="['/detalle', p.id]">
                <img [src]="p.foto || 'assets/tlayuda.png'" [alt]="p.nombre">
                <div>
                  <h3>{{ p.nombre }}</h3>
                  <p>{{ p.descripcion }}</p>
                  <strong>{{ p.precio | currency:'MXN':'symbol':'1.0-0' }} MXN</strong>
                </div>
              </a>
            } @empty {
              <div class="glass empty-state" style="grid-column: 1 / -1">
                <h2>No hay datos disponibles</h2>
                <p>No existen productos registrados en esta sección por el momento.</p>
              </div>
            }
          </div>
        }
        <a class="btn secondary cart-action" routerLink="/carrito">
          Ir a mi pedido @if (datos.cantidadCarrito() > 0) { ({{ datos.cantidadCarrito() }}) }
        </a>
      }

    } @else if (page === 'detalle') {
      @if (catalogoVm$ | async; as vm) {
        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Buscando información del platillo.</p>
          </div>
        } @else if (vm.error) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargarDatos()" />
        } @else {
          @if (buscarProducto(vm.productos); as p) {
            <div class="page-heading">
              <span class="eyebrow">{{ p.categoria }}</span>
              <h1>{{ p.nombre }}</h1>
            </div>
            <div class="detail-layout">
              <img class="detail-photo" [src]="p.foto || 'assets/tlayuda.png'" [alt]="p.nombre">
              <div class="detail-copy">
                <h2>{{ p.nombre }}</h2>
                <p>{{ p.descripcion }}</p>
                <strong class="gold-price">{{ p.precio | currency:'MXN':'symbol':'1.0-0' }} MXN</strong>
                <div class="quantity">
                  <button type="button" (click)="datos.cambiarCantidad(p.id, -1)" [disabled]="datos.cantidad(p.id) === 0">−</button>
                  <span>{{ datos.cantidad(p.id) }}</span>
                  <button type="button" (click)="datos.cambiarCantidad(p.id, 1)" [disabled]="!p.disponible">+</button>
                </div>
                <button type="button" class="btn primary" [disabled]="!p.disponible" (click)="agregarConAviso(p)">
                  {{ p.disponible ? 'Agregar al pedido' : 'Producto agotado' }}
                </button>
                <a class="btn secondary" routerLink="/carrito">Ver mi carrito</a>
                <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />
              </div>
            </div>
          } @else {
            <div class="glass error-card">
              <span class="eyebrow">HTTP 404 · NO ENCONTRADO</span>
              <h1>Platillo no encontrado</h1>
              <p>El identificador solicitado no existe en el catálogo actual del servidor.</p>
              <a class="btn primary" routerLink="/carta">Volver a la carta</a>
            </div>
          }
        }
      }

    } @else if (page === 'carrito') {
      @if (catalogoVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">TU SELECCIÓN</span>
          <h1>Tu pedido</h1>
          <p>Revisa los productos seleccionados con precios reales del catálogo.</p>
        </div>
        @if (vm.cargando && datos.carrito().length > 0) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
          </div>
        } @else {
          <div class="checkout-layout">
            <div class="menu-list">
              @for (item of datos.carrito(); track item.productoId) {
                @if (encontrarEnLista(vm.productos, item.productoId); as p) {
                  <div class="menu-item glass">
                    <img [src]="p.foto || 'assets/tlayuda.png'" [alt]="p.nombre">
                    <div>
                      <h3>{{ p.nombre }}</h3>
                      <p>{{ item.cantidad }} {{ item.cantidad === 1 ? 'unidad' : 'unidades' }}</p>
                      <strong>{{ p.precio * item.cantidad | currency:'MXN':'symbol':'1.0-0' }} MXN</strong>
                      <div class="inline-qty">
                        <button type="button" (click)="datos.cambiarCantidad(p.id, -1)">−</button>
                        <span>{{ item.cantidad }}</span>
                        <button type="button" (click)="datos.cambiarCantidad(p.id, 1)">+</button>
                      </div>
                    </div>
                  </div>
                }
              } @empty {
                <div class="glass empty-state">
                  <h2>No hay datos disponibles en tu carrito</h2>
                  <p>Explora nuestra carta y agrega los platillos que desees ordenar.</p>
                  <a class="btn secondary" routerLink="/carta">Explorar carta</a>
                </div>
              }
            </div>
            <aside class="glass total-panel">
              <div><span>Subtotal</span><strong>{{ datos.totalCarrito() | currency:'MXN':'symbol':'1.0-0' }}</strong></div>
              <div class="grand-total"><b>Total estimado</b><strong>{{ datos.totalCarrito() | currency:'MXN':'symbol':'1.0-0' }}</strong></div>
            </aside>
          </div>
          <button type="button" class="btn primary bottom-action" [disabled]="!datos.cantidadCarrito()" (click)="continuarPedido()">
            Continuar con el pedido
          </button>
        }
      }

    } @else if (page === 'finalizar') {
      @if (mesasVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">CONFIRMACIÓN DE COMANDA</span>
          <h1>Enviar comanda al servidor</h1>
          <p>Selecciona la mesa destino para registrar la orden en PostgreSQL.</p>
        </div>
        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargarDatos()" (cerrar)="estadoHttp.set(null)" />
        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Consultando estado operativo de mesas.</p>
          </div>
        } @else {
          <div class="glass form-panel">
            <label for="mesa-orden">MESA DE DESTINO</label>
            <select id="mesa-orden" [ngModel]="datos.mesaElegida() || ''" (ngModelChange)="datos.mesaElegida.set($event ? +$event : null)">
              <option value="">Selecciona una mesa</option>
              @for (m of vm.mesas; track m.id) {
                <option [value]="m.id">Mesa M{{ m.numero }} · {{ m.zona }} ({{ m.capacidad }} personas · {{ m.estado }})</option>
              }
            </select>
            <label for="notas-orden">OBSERVACIONES PARA COCINA (OPCIONAL)</label>
            <input id="notas-orden" name="notasOrden" [(ngModel)]="notasPedido" maxlength="300" placeholder="Ej. Sin cebolla, término medio...">
            <p class="form-note">Importe estimado: {{ datos.totalCarrito() | currency:'MXN' }}. El alta de comanda en cocina requiere sesión autorizada de personal/admin.</p>
            <button type="button" class="btn primary" [disabled]="!datos.mesaElegida() || !datos.cantidadCarrito() || enviando()" (click)="finalizarPedido()">
              {{ enviando() ? 'Enviando al servidor...' : 'Confirmar y enviar comanda' }}
            </button>
            <a class="btn secondary" routerLink="/carrito">Volver a mi carrito</a>
          </div>
        }
      }

    } @else if (page === 'reserva') {
      @if (mesasVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">RESERVACIONES</span>
          <h1>Reserva tu mesa</h1>
          <p>Escoge la fecha, la hora y el número de invitados.</p>
        </div>
        <form class="glass form-panel" (ngSubmit)="consultarMesa()">
          <label for="fecha">FECHA DE VISITA</label>
          <input id="fecha" type="date" required [min]="hoy" [ngModel]="datos.reservaPendiente().fecha" (ngModelChange)="actualizarReserva('fecha', $event)" name="fecha">
          <label for="hora">HORA DE LLEGADA</label>
          <input id="hora" type="time" required [ngModel]="datos.reservaPendiente().hora" (ngModelChange)="actualizarReserva('hora', $event)" name="hora">
          <label>NÚMERO DE PERSONAS</label>
          <div class="guest-counter">
            <button type="button" (click)="personas(-1)" aria-label="Reducir invitados">−</button>
            <span>{{ datos.reservaPendiente().personas }} invitados</span>
            <button type="button" (click)="personas(1)" aria-label="Aumentar invitados">+</button>
          </div>
          <label for="zona">ZONA PREFERIDA</label>
          <select id="zona" name="zona" [ngModel]="datos.reservaPendiente().zona" (ngModelChange)="actualizarReserva('zona', $event)">
            @for (z of vm.zonas; track z) {
              <option [value]="z">{{ z }}</option>
            }
          </select>
          <p class="form-note">En el siguiente paso verás en vivo las mesas disponibles en Render.</p>
          <button type="submit" class="btn primary" [disabled]="!datos.reservaPendiente().fecha">Consultar disponibilidad</button>
        </form>
      }

    } @else if (page === 'mapa') {
      @if (mesasVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">DISPONIBILIDAD EN VIVO</span>
          <h1>Elige tu mesa</h1>
          <p>Verde: disponible · Vino: ocupada o reservada actualmente.</p>
        </div>
        <app-estado-http [estado]="vm.error || estadoHttp()" [mostrarReintentar]="Boolean(vm.error)" (reintentar)="recargarDatos()" (cerrar)="estadoHttp.set(null)" />
        @if (vm.cargando) {
          <div class="glass loading-panel">
            <div class="spinner"></div>
            <strong>Cargando datos...</strong>
            <p>Consultando estado de mesas en Render.</p>
          </div>
        } @else if (!vm.error) {
          <div class="glass map-panel">
            <span class="entrance">ENTRADA</span>
            <div class="map-grid">
              @for (m of filtrarMesasPorZona(vm.mesas); track m.id) {
                <button type="button" class="map-table"
                        [class.busy]="m.estado !== 'disponible' || m.fueraServicio"
                        [class.selected]="datos.mesaElegida() === m.id"
                        [disabled]="m.estado !== 'disponible' || m.fueraServicio || m.capacidad < datos.reservaPendiente().personas"
                        (click)="datos.mesaElegida.set(m.id)">
                  <b>M{{ m.numero }}</b>
                  <small>{{ m.estado === 'disponible' ? (m.capacidad + 'p · Libre') : m.estado }}</small>
                </button>
              } @empty {
                <p class="muted" style="grid-column: 1 / -1">No hay datos disponibles para la zona seleccionada.</p>
              }
            </div>
            <div class="legend"><span>● Disponible</span><span>● Ocupada / Capacidad menor</span><span>● Seleccionada</span></div>
          </div>
          <div class="glass selected-summary">
            <strong>{{ datos.reservaPendiente().fecha || 'Fecha pendiente' }} · {{ datos.reservaPendiente().hora }} · {{ datos.reservaPendiente().personas }} PERSONAS</strong>
            <p>{{ datos.mesaElegida() ? 'Mesa #' + datos.mesaElegida() + ' seleccionada.' : 'Toca una mesa disponible con capacidad suficiente para continuar.' }}</p>
          </div>
          <button type="button" class="btn primary bottom-action" [disabled]="!datos.mesaElegida() || !datos.reservaPendiente().fecha" (click)="router.navigate(['/mesa', datos.mesaElegida()])">
            Continuar con mesa elegida
          </button>
          <a class="btn secondary bottom-action" routerLink="/reserva">Cambiar fecha u horario</a>
        }
      }

    } @else if (page === 'mesa') {
      @if (mesasVm$ | async; as vm) {
        <div class="page-heading">
          <span class="eyebrow">CONFIRMAR RESERVACIÓN</span>
          <h1>Mesa M{{ numeroMesaSeleccionada(vm.mesas) }}</h1>
          <p>Completa tus datos de contacto para registrar tu reservación en PostgreSQL.</p>
        </div>
        <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />
        <form class="glass form-panel" (ngSubmit)="confirmarReserva()">
          <div class="selected-summary">
            <strong>{{ datos.reservaPendiente().fecha }} · {{ datos.reservaPendiente().hora }} (duración: 2 h)</strong>
            <p>{{ datos.reservaPendiente().personas }} invitados · {{ datos.reservaPendiente().zona }}</p>
          </div>
          <label for="contacto-nombre">NOMBRE DEL TITULAR</label>
          <input id="contacto-nombre" name="contactoNombre" required minlength="2" maxlength="120" [(ngModel)]="nombreContacto" placeholder="Nombre completo">
          <label for="contacto-tel">TELÉFONO DE CONTACTO (OPCIONAL)</label>
          <input id="contacto-tel" name="contactoTel" maxlength="25" [(ngModel)]="telefonoContacto" placeholder="+52 951 000 0000">
          <button type="submit" class="btn primary" [disabled]="enviando()">
            {{ enviando() ? 'Registrando en Render...' : 'Confirmar reservación (POST /reservas)' }}
          </button>
          <a routerLink="/mapa" class="btn secondary">Elegir otra mesa</a>
        </form>
      }

    } @else if (page === 'confirmacion') {
      <div class="page-heading">
        <span class="eyebrow">HTTP 201 · RESERVACIÓN CREADA</span>
        <h1>¡Te esperamos!</h1>
        <p>Tu reservación quedó almacenada en la base de datos de Mesa Cero.</p>
      </div>
      <div class="glass form-panel celebration">
        <span class="success-orb">✓</span>
        <h2>Gracias por reservar en Mesa Cero</h2>
        @if ( datos.reservasConfirmadas()[0]; as ultima ) {
          <p>Folio #{{ ultima.id }} · Mesa M{{ ultima.mesaNumero }} · {{ ultima.fecha }} {{ ultima.hora }} ({{ ultima.estado }})</p>
        }
        <a class="btn primary" routerLink="/reservas">Ver mis reservas</a>
        <a class="btn secondary" routerLink="/inicio">Volver al inicio</a>
      </div>

    } @else if (page === 'acceso' || page === 'registro') {
      <div class="page-heading">
        <span class="eyebrow">IDENTIFICACIÓN SEGURA</span>
        <h1>{{ page === 'acceso' ? 'Accede a tu cuenta' : 'Crea tu cuenta' }}</h1>
        <p>Tu contraseña se cifra con RSA-OAEP (SHA-256) antes de enviarse al backend en Render.</p>
      </div>
      <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />
      <form class="glass form-panel" (ngSubmit)="enviarAcceso()">
        @if (page === 'registro') {
          <label for="nombre">NOMBRE COMPLETO</label>
          <input id="nombre" name="nombre" required minlength="2" maxlength="120" [(ngModel)]="nombre" placeholder="Tu nombre">
          <label for="correo">CORREO ELECTRÓNICO</label>
          <input id="correo" name="correo" type="email" required [(ngModel)]="correo" placeholder="correo@ejemplo.com">
        }
        <label for="telefono">{{ page === 'acceso' ? 'CORREO O TELÉFONO' : 'TELÉFONO' }}</label>
        <input id="telefono" name="telefono" [type]="page === 'acceso' ? 'text' : 'tel'" required [(ngModel)]="telefono"
               [placeholder]="page === 'acceso' ? 'correo@ejemplo.com o +52 951 000 0000' : '+52 951 000 0000'">
        <label for="password">CONTRASEÑA</label>
        <input id="password" name="password" type="password" minlength="6" required [(ngModel)]="password" placeholder="••••••••••••">
        @if (page === 'acceso') {
          <a routerLink="/recuperar" class="recover-link">¿Olvidaste tu contraseña?</a>
        }
        <button class="btn primary" type="submit" [disabled]="enviando()">
          {{ enviando() ? 'Procesando en Render...' : (page === 'acceso' ? 'Entrar a mi cuenta' : 'Crear cuenta') }}
        </button>
        <a class="btn secondary" [routerLink]="page === 'acceso' ? '/registro' : '/acceso'">
          {{ page === 'acceso' ? 'Crear cuenta' : 'Ya tengo cuenta' }}
        </a>
      </form>
      <p class="section-subtitle extra-space">También puedes explorar la carta o reservar sin iniciar sesión.</p>
      <a class="btn secondary bottom-action" routerLink="/inicio">Volver al inicio</a>

    } @else if (page === 'perfil') {
      <div class="page-heading">
        <span class="eyebrow">TU CUENTA</span>
        <h1>Mi perfil</h1>
        <p>Estado actual de tu sesión frente al backend en Render.</p>
      </div>
      <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />
      <div class="glass profile-panel">
        <div class="avatar">{{ datos.usuarioActual()?.nombre?.slice(0, 2)?.toUpperCase() || 'MC' }}</div>
        <h2>{{ datos.usuarioActual()?.nombre || 'Invitado Mesa Cero' }}</h2>
        <p>
          {{ datos.usuarioActual()
            ? ((datos.usuarioActual()!.correo || datos.usuarioActual()!.telefono) + ' · Rol: ' + datos.usuarioActual()!.rol)
            : 'Sin sesión iniciada' }}
        </p>
        <a class="profile-link" routerLink="/reservas">Mis reservaciones <span>→</span></a>
        <a class="profile-link" routerLink="/pedidos">Mis pedidos <span>→</span></a>
        @if (auth.esPersonal()) {
          <a class="profile-link" routerLink="/admin/resumen">Consola de administración <span>→</span></a>
        }
        @if (datos.usuarioActual()) {
          <button type="button" class="btn secondary" style="margin-top: 14px" (click)="verificarSesion()" [disabled]="enviando()">
            {{ enviando() ? 'Verificando token...' : 'Validar token con servidor (GET /auth/me)' }}
          </button>
          <button type="button" class="btn secondary" style="margin-top: 10px" (click)="cerrarSesionPerfil()">Cerrar sesión</button>
        } @else {
          <a class="profile-link" routerLink="/acceso">Acceder a mi cuenta <span>→</span></a>
        }
      </div>

    } @else if (page === 'reservas') {
      <div class="page-heading">
        <span class="eyebrow">HISTORIAL DE RESERVACIONES</span>
        <h1>Reservaciones registradas</h1>
        <p>{{ auth.esPersonal() ? 'Listado completo obtenido desde PostgreSQL (/admin/reservas).' : 'Reservaciones confirmadas por el servidor durante tu visita.' }}</p>
      </div>
      @if (auth.esPersonal()) {
        @if (reservasServidorVm$ | async; as vm) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargarDatos()" />
          @if (vm.cargando) {
            <div class="glass loading-panel"><div class="spinner"></div><strong>Cargando datos...</strong></div>
          } @else if (!vm.error) {
            <div class="menu-list">
              @for (r of vm.reservas; track r.id) {
                <div class="glass simple-record">
                  <h3>Reserva #{{ r.id }} · Mesa M{{ r.mesa_id }}</h3>
                  <span>{{ r.inicio | date:'short' }} — {{ r.fin | date:'shortTime' }}</span>
                  <p>{{ r.nombre_contacto }} · {{ r.personas }} personas · Estado: {{ r.estado }}</p>
                </div>
              } @empty {
                <div class="glass empty-state" style="grid-column: 1 / -1">
                  <h2>No hay datos disponibles</h2>
                  <p>No existen reservaciones registradas en el servidor.</p>
                  <a class="btn primary" routerLink="/reserva">Reservar ahora</a>
                </div>
              }
            </div>
          }
        }
      } @else {
        <div class="menu-list">
          @for (r of datos.reservasConfirmadas(); track r.id) {
            <div class="glass simple-record">
              <h3>Folio #{{ r.id }} · Mesa M{{ r.mesaNumero }}</h3>
              <span>{{ r.fecha }} · {{ r.hora }}</span>
              <p>{{ r.personas }} personas · {{ r.zona }} · Estado: {{ r.estado }}</p>
            </div>
          } @empty {
            <div class="glass empty-state" style="grid-column: 1 / -1">
              <h2>No hay datos disponibles</h2>
              <p>Registra una reservación y aparecerá aquí con su folio oficial del servidor.</p>
              <a class="btn primary" routerLink="/reserva">Reservar ahora</a>
            </div>
          }
        </div>
      }

    } @else if (page === 'pedidos') {
      <div class="page-heading">
        <span class="eyebrow">HISTORIAL DE PEDIDOS</span>
        <h1>Pedidos registrados</h1>
        <p>{{ auth.esPersonal() ? 'Órdenes reales consultadas desde PostgreSQL.' : 'Comandas confirmadas durante esta sesión.' }}</p>
      </div>
      <app-estado-http [estado]="estadoHttp()" (cerrar)="estadoHttp.set(null)" />
      @if (auth.esPersonal()) {
        @if (pedidosServidorVm$ | async; as vm) {
          <app-estado-http [estado]="vm.error" [mostrarReintentar]="true" (reintentar)="recargarDatos()" />
          @if (vm.cargando) {
            <div class="glass loading-panel"><div class="spinner"></div><strong>Cargando datos...</strong></div>
          } @else if (!vm.error) {
            <div class="menu-list">
              @for (o of vm.pedidos; track o.pedido_id) {
                <div class="glass simple-record">
                  <h3>Pedido #{{ o.pedido_id }} · Mesa M{{ o.mesa_numero }}</h3>
                  <span>{{ o.total | currency:'MXN' }} · {{ o.creado_en | date:'short' }}</span>
                  <p>Estado: {{ o.estado }} · Pago: {{ o.estado_pago }}</p>
                </div>
              } @empty {
                <div class="glass empty-state" style="grid-column: 1 / -1">
                  <h2>No hay datos disponibles</h2>
                  <p>Todavía no hay pedidos registrados en la base de datos.</p>
                  <a class="btn primary" routerLink="/carta">Explorar nuestra carta</a>
                </div>
              }
            </div>
          }
        }
      } @else {
        <div class="menu-list">
          @for (o of datos.pedidosConfirmados(); track o.pedido_id) {
            <div class="glass simple-record">
              <h3>Pedido #{{ o.pedido_id }} · Mesa M{{ o.mesa_numero }}</h3>
              <span>{{ o.total | currency:'MXN' }}</span>
              <p>Estado: {{ o.estado }} · Pago: {{ o.estado_pago }}</p>
            </div>
          } @empty {
            <div class="glass empty-state" style="grid-column: 1 / -1">
              <h2>No hay datos disponibles</h2>
              <p>Explora nuestra carta para armar tu pedido.</p>
              <a class="btn primary" routerLink="/carta">Explorar nuestra carta</a>
            </div>
          }
        </div>
      }
    }
  `
})
export class ClienteComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  readonly router = inject(Router);
  readonly datos = inject(RestauranteService);
  readonly auth = inject(AuthService);
  private readonly reservasSvc = inject(ReservasService);
  private readonly reportesSvc = inject(ReportesService);

  readonly Boolean = Boolean;
  readonly page = this.route.snapshot.data['page'] as string;
  readonly hoy = new Date().toISOString().slice(0, 10);

  readonly categoria = signal('Todos');
  readonly busqueda = signal('');
  readonly enviando = signal(false);
  readonly estadoHttp = signal<EstadoHttpVisual | null>(null);

  nombre = '';
  correo = '';
  telefono = '';
  password = '';
  nombreContacto = '';
  telefonoContacto = '';
  notasPedido = '';

  private readonly recargar$ = new BehaviorSubject<void>(undefined);

  readonly catalogoVm$: Observable<VistaCatalogo> = this.recargar$.pipe(
    switchMap(() =>
      this.datos.cargarCatalogo().pipe(
        map(productos => ({
          cargando: false,
          productos,
          categorias: ['Todos', ...Array.from(new Set(productos.map(p => p.categoria)))],
          error: null
        })),
        startWith({ cargando: true, productos: [], categorias: ['Todos'], error: null }),
        catchError(err =>
          of({
            cargando: false,
            productos: [],
            categorias: ['Todos'],
            error: mapearErrorHttp(err, 'No se pudo cargar el catálogo de productos desde Render.')
          })
        )
      )
    )
  );

  readonly mesasVm$: Observable<VistaMesas> = this.recargar$.pipe(
    switchMap(() =>
      this.datos.cargarEstadoMesas().pipe(
        map(mesas => ({
          cargando: false,
          mesas,
          zonas: ['Todas', ...Array.from(new Set(mesas.map(m => m.zona)))],
          error: null
        })),
        startWith({ cargando: true, mesas: [], zonas: ['Todas'], error: null }),
        catchError(err =>
          of({
            cargando: false,
            mesas: [],
            zonas: ['Todas'],
            error: mapearErrorHttp(err, 'No se pudo consultar el estado de mesas en Render.')
          })
        )
      )
    )
  );

  readonly reservasServidorVm$: Observable<VistaReservasServidor> = this.recargar$.pipe(
    switchMap(() =>
      this.reservasSvc.listar(50, 0).pipe(
        map(res => ({ cargando: false, reservas: res.datos, error: null })),
        startWith({ cargando: true, reservas: [], error: null }),
        catchError(err => of({ cargando: false, reservas: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  readonly pedidosServidorVm$: Observable<VistaPedidosServidor> = this.recargar$.pipe(
    switchMap(() =>
      this.reportesSvc.obtenerCuentasPedidos().pipe(
        map(pedidos => ({ cargando: false, pedidos, error: null })),
        startWith({ cargando: true, pedidos: [], error: null }),
        catchError(err => of({ cargando: false, pedidos: [], error: mapearErrorHttp(err) }))
      )
    )
  );

  ngOnInit(): void {
    const u = this.datos.usuarioActual();
    if (u) {
      this.nombreContacto = u.nombre || '';
      this.telefonoContacto = u.telefono || '';
    }
    if (this.page === 'mesa') {
      const idRuta = Number(this.route.snapshot.paramMap.get('id'));
      if (idRuta > 0 && !this.datos.mesaElegida()) {
        this.datos.mesaElegida.set(idRuta);
      } else if (!idRuta || Number.isNaN(idRuta)) {
        this.router.navigateByUrl('/error/404');
      }
    }
    if (this.page === 'detalle') {
      const idProd = Number(this.route.snapshot.paramMap.get('id'));
      if (!idProd || Number.isNaN(idProd) || idProd <= 0) {
        this.router.navigateByUrl('/error/404');
      }
    }
    if (!this.datos.reservaPendiente().fecha) {
      this.actualizarReserva('fecha', this.hoy);
    }
  }

  recargarDatos(): void {
    this.estadoHttp.set(null);
    this.recargar$.next();
  }

  filtrarInicio(productos: ProductoCatalogo[]): ProductoCatalogo[] {
    const q = this.busqueda().trim().toLowerCase();
    const cat = this.categoria();
    return productos.filter(
      p => p.disponible && (cat === 'Todos' || p.categoria === cat) && (!q || p.nombre.toLowerCase().includes(q))
    );
  }

  filtrarCarta(productos: ProductoCatalogo[]): ProductoCatalogo[] {
    const cat = this.categoria();
    return productos.filter(
      p =>
        p.disponible &&
        (this.page === 'bebidas'
          ? p.categoria === 'Bebidas'
          : cat === 'Todos'
          ? p.categoria !== 'Bebidas'
          : p.categoria === cat)
    );
  }

  buscarProducto(productos: ProductoCatalogo[]): ProductoCatalogo | undefined {
    const id = Number(this.route.snapshot.paramMap.get('id'));
    return productos.find(p => p.id === id);
  }

  encontrarEnLista(productos: ProductoCatalogo[], id: number): ProductoCatalogo | undefined {
    return productos.find(p => p.id === id);
  }

  filtrarMesasPorZona(mesas: MesaEstadoDto[]): MesaEstadoDto[] {
    const zona = this.datos.reservaPendiente().zona;
    if (!zona || zona === 'Todas') return mesas;
    return mesas.filter(m => m.zona === zona);
  }

  numeroMesaSeleccionada(mesas: MesaEstadoDto[]): number {
    const elegida = this.datos.mesaElegida();
    if (!elegida) return 0;
    return mesas.find(m => m.id === elegida)?.numero ?? elegida;
  }

  agregarConAviso(p: ProductoCatalogo): void {
    this.datos.cambiarCantidad(p.id, 1);
    this.estadoHttp.set(crearExitoHttp(200, `"${p.nombre}" se agregó a tu carrito.`, 'Producto agregado'));
  }

  actualizarReserva(key: 'fecha' | 'hora' | 'zona', value: string): void {
    this.datos.reservaPendiente.update(x => ({ ...x, [key]: value }));
  }

  personas(delta: number): void {
    this.datos.reservaPendiente.update(x => ({ ...x, personas: Math.min(30, Math.max(1, x.personas + delta)) }));
  }

  consultarMesa(): void {
    this.datos.mesaElegida.set(null);
    this.router.navigateByUrl('/mapa');
  }

  confirmarReserva(): void {
    this.estadoHttp.set(null);
    this.enviando.set(true);
    try {
      this.datos.enviarReservaCliente(this.nombreContacto, this.telefonoContacto).subscribe({
        next: () => {
          this.enviando.set(false);
          this.router.navigateByUrl('/confirmacion');
        },
        error: (err: unknown) => {
          this.enviando.set(false);
          if (err instanceof HttpErrorResponse && err.status === 404) {
            this.router.navigateByUrl('/error/404');
            return;
          }
          this.estadoHttp.set(mapearErrorHttp(err, 'No fue posible registrar la reservación.'));
        }
      });
    } catch (err) {
      this.enviando.set(false);
      this.estadoHttp.set(mapearErrorHttp(err));
    }
  }

  continuarPedido(): void {
    if (this.datos.cantidadCarrito()) {
      this.router.navigateByUrl('/finalizar');
    }
  }

  finalizarPedido(): void {
    if (!this.datos.mesaElegida()) return;
    this.estadoHttp.set(null);
    this.enviando.set(true);
    try {
      this.datos.enviarPedidoCarrito(this.notasPedido).subscribe({
        next: cuenta => {
          this.enviando.set(false);
          this.notasPedido = '';
          this.estadoHttp.set(crearExitoHttp(201, `Comanda #${cuenta.pedido_id} creada en cocina.`));
          this.router.navigateByUrl('/pedidos');
        },
        error: err => {
          this.enviando.set(false);
          this.estadoHttp.set(mapearErrorHttp(err, 'No se pudo registrar la comanda en el servidor.'));
        }
      });
    } catch (err) {
      this.enviando.set(false);
      this.estadoHttp.set(mapearErrorHttp(err));
    }
  }

  enviarAcceso(): void {
    this.estadoHttp.set(null);
    this.enviando.set(true);
    const peticion$ =
      this.page === 'registro'
        ? this.auth.registrar({
            nombre: this.nombre,
            correo: this.correo,
            telefono: this.telefono,
            password: this.password
          })
        : this.auth.login(this.telefono, this.password);

    const codigoExito: 200 | 201 = this.page === 'registro' ? 201 : 200;

    peticion$.subscribe({
      next: res => {
        this.enviando.set(false);
        this.estadoHttp.set(crearExitoHttp(codigoExito, `Bienvenido, ${res.usuario.nombre}.`));
        this.router.navigateByUrl('/perfil');
      },
      error: err => {
        this.enviando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err, 'No fue posible autenticar tu cuenta.'));
      }
    });
  }

  verificarSesion(): void {
    this.enviando.set(true);
    this.estadoHttp.set(null);
    this.auth.obtenerPerfilActual().subscribe({
      next: perfil => {
        this.enviando.set(false);
        this.estadoHttp.set(
          crearExitoHttp(200, `Sesión activa confirmada por Render: ${perfil.nombre} (ID #${perfil.id}, rol: ${perfil.rol}).`)
        );
      },
      error: err => {
        this.enviando.set(false);
        this.estadoHttp.set(mapearErrorHttp(err));
      }
    });
  }

  cerrarSesionPerfil(): void {
    this.datos.cerrarSesion();
    this.estadoHttp.set(crearExitoHttp(200, 'Has cerrado tu sesión correctamente.', 'Sesión finalizada'));
  }
}
