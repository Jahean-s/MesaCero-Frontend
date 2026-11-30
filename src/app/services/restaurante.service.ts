import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { AuthService } from './auth.service';
import { CatalogoService, ProductoCatalogo } from './catalogo.service';
import { MesasService, MesaEstadoDto } from './mesas.service';
import { ReservasService, ReservaPublicaRespuesta } from './reservas.service';
import { PedidosService, CuentaPedidoDto, ItemComandaPayload } from './pedidos.service';
import { ReservaConfirmadaCliente } from '../models/restaurant.models';

@Injectable({ providedIn: 'root' })
export class RestauranteService {
  private readonly auth = inject(AuthService);
  private readonly catalogoSvc = inject(CatalogoService);
  private readonly mesasSvc = inject(MesasService);
  private readonly reservasSvc = inject(ReservasService);
  private readonly pedidosSvc = inject(PedidosService);

  readonly usuarioActual = this.auth.usuarioActual;
  readonly token = this.auth.token;

  readonly productosCache = signal<ProductoCatalogo[]>([]);
  readonly mesasCache = signal<MesaEstadoDto[]>([]);
  readonly carrito = signal<ItemComandaPayload[]>([]);

  readonly totalCarrito = computed(() =>
    this.carrito().reduce(
      (acc, item) => acc + (Number(this.productosCache().find(p => p.id === item.productoId)?.precio) || 0) * item.cantidad,
      0
    )
  );
  readonly cantidadCarrito = computed(() => this.carrito().reduce((acc, item) => acc + item.cantidad, 0));

  readonly reservasConfirmadas = signal<ReservaConfirmadaCliente[]>([]);
  readonly pedidosConfirmados = signal<CuentaPedidoDto[]>([]);
  readonly reservaPendiente = signal({ fecha: '', hora: '20:30', personas: 2, zona: 'Todas' });
  readonly mesaElegida = signal<number | null>(null);

  cargarCatalogo(): Observable<ProductoCatalogo[]> {
    return this.catalogoSvc.obtenerCatalogo().pipe(
      tap(lista => this.productosCache.set(lista))
    );
  }

  cargarEstadoMesas(): Observable<MesaEstadoDto[]> {
    return this.mesasSvc.obtenerEstadoMesas().pipe(
      tap(lista => this.mesasCache.set(lista))
    );
  }

  cantidad(productoId: number): number {
    return this.carrito().find(i => i.productoId === productoId)?.cantidad || 0;
  }

  cambiarCantidad(productoId: number, delta: number): void {
    const prod = this.productosCache().find(x => x.id === productoId);
    if (prod && !prod.disponible && delta > 0) return;
    this.carrito.update(items => {
      const actual = items.find(i => i.productoId === productoId)?.cantidad || 0;
      const nueva = Math.max(0, Math.min(99, actual + delta));
      const resto = items.filter(i => i.productoId !== productoId);
      return nueva > 0 ? [...resto, { productoId, cantidad: nueva }] : resto;
    });
  }

  vaciarCarrito(): void {
    this.carrito.set([]);
  }

  enviarReservaCliente(nombreContactoInput?: string, telefonoContactoInput?: string): Observable<ReservaPublicaRespuesta> {
    const borrador = this.reservaPendiente();
    const mesaId = this.mesaElegida();
    if (!mesaId || !borrador.fecha || !borrador.hora) {
      throw new Error('Selecciona una fecha, hora y mesa disponible.');
    }
    const inicioDate = new Date(`${borrador.fecha}T${borrador.hora}:00`);
    const finDate = new Date(inicioDate.getTime() + 2 * 60 * 60 * 1000);
    const usuario = this.usuarioActual();
    const nombreContacto = (nombreContactoInput?.trim() || usuario?.nombre || '').trim();
    const telefonoContacto = (telefonoContactoInput?.trim() || usuario?.telefono || '').trim();

    if (nombreContacto.length < 2) {
      throw new Error('Indica un nombre de contacto válido (mínimo 2 caracteres).');
    }

    const mesaInfo = this.mesasCache().find(m => m.id === mesaId);

    return this.reservasSvc.registrarReservaPublica({
      mesaId,
      nombreContacto,
      telefonoContacto: telefonoContacto || undefined,
      personas: borrador.personas,
      inicio: inicioDate.toISOString(),
      fin: finDate.toISOString()
    }).pipe(
      tap(res => {
        this.reservasConfirmadas.update(actuales => [
          {
            id: res.id,
            mesaId,
            mesaNumero: mesaInfo?.numero ?? mesaId,
            fecha: borrador.fecha,
            hora: borrador.hora,
            personas: borrador.personas,
            zona: mesaInfo?.zona ?? borrador.zona,
            estado: res.estado,
            mensaje: res.mensaje
          },
          ...actuales
        ]);
      })
    );
  }

  enviarPedidoCarrito(notas?: string): Observable<CuentaPedidoDto> {
    const items = this.carrito();
    const mesaId = this.mesaElegida();
    if (!mesaId || items.length === 0) {
      throw new Error('Selecciona una mesa y al menos un producto.');
    }
    return this.pedidosSvc.crearComanda({ mesaId, items, notas: notas?.trim() || undefined }).pipe(
      tap(cuenta => {
        this.pedidosConfirmados.update(actuales => [cuenta, ...actuales]);
        this.carrito.set([]);
      })
    );
  }

  cerrarSesion(): void {
    this.auth.cerrarSesion();
  }
}
