import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EstadoMesa, ItemComanda, Mesa, PedidoServidor, Producto, ReservaServidor, UsuarioSesion } from '../models/restaurant.models';
import { CryptoService } from './crypto.service';
import { SesionService } from './sesion.service';

const API = '/api';

interface AuthResponse { token: string; usuario: UsuarioSesion; }

/**
 * Estado y llamadas HTTP del lado del cliente. El catálogo y las mesas vienen de PostgreSQL;
 * el pedido y las reservas del cliente se guardan en el servidor (no son simulados).
 * Las llamadas del personal y del administrador están en PersonalService y UsuariosService.
 */
@Injectable({ providedIn: 'root' })
export class RestauranteService {
  private readonly http = inject(HttpClient);
  private readonly crypto = inject(CryptoService);
  private readonly sesion = inject(SesionService);

  readonly apiDisponible = signal(false);
  readonly token = this.sesion.token;
  readonly usuarioActual = this.sesion.usuario;

  readonly mesas = signal<Mesa[]>([
    {id:1,numero:1,capacidad:2,estado:'disponible'}, {id:2,numero:2,capacidad:4,estado:'ocupada'},
    {id:3,numero:3,capacidad:4,estado:'disponible'}, {id:4,numero:4,capacidad:6,estado:'disponible'},
    {id:5,numero:5,capacidad:2,estado:'disponible'}, {id:6,numero:6,capacidad:6,estado:'ocupada'}
  ]);
  readonly productos = signal<Producto[]>([
    {id:1,nombre:'Tlayuda especial',categoria:'Oaxaqueños',precio:185,disponible:true,descripcion:'Tasajo, quesillo, frijol negro y aguacate.',foto:'assets/tlayuda.png',etiqueta:'Popular'},
    {id:2,nombre:'Salmón cítrico',categoria:'Fuertes',precio:245,disponible:true,descripcion:'Salmón asado con cítricos frescos.',foto:'assets/salmon-raw.png',etiqueta:'Nuevo'},
    {id:3,nombre:'Pasta de la casa',categoria:'Fuertes',precio:198,disponible:true,descripcion:'Pasta artesanal con salsa y hierbas.',foto:'assets/pasta.png'},
    {id:4,nombre:'Enchiladas oaxaqueñas',categoria:'Oaxaqueños',precio:165,disponible:true,descripcion:'Pollo, salsa de chile y queso.',foto:'assets/enchiladas.png'},
    {id:5,nombre:'Filete al ajo',categoria:'Fuertes',precio:295,disponible:true,descripcion:'Corte a la parrilla con puré.',foto:'assets/filete.png'},
    {id:6,nombre:'Cheesecake de frutos rojos',categoria:'Postres',precio:135,disponible:true,descripcion:'Postre cremoso y frutos frescos.',foto:'assets/cheesecake.png'},
    {id:7,nombre:'Agua de jamaica',categoria:'Bebidas',precio:55,disponible:true,descripcion:'Refrescante y natural.',foto:'assets/jamaica.png'}
  ]);
  readonly carrito = signal<ItemComanda[]>([]);
  /** Solo para mostrar en el carrito; el total que vale es el que calcula la base al crear el pedido. */
  readonly totalCarrito = computed(() => this.carrito().reduce((t,i)=>t+(this.productos().find(p=>p.id===i.productoId)?.precio||0)*i.cantidad,0));
  readonly cantidadCarrito = computed(()=>this.carrito().reduce((t,i)=>t+i.cantidad,0));
  readonly misPedidos = signal<PedidoServidor[]>([]);
  readonly misReservas = signal<ReservaServidor[]>([]);
  readonly reservaPendiente = signal({fecha:'',hora:'20:30',personas:2,zona:'Salón interior / Terraza'});
  readonly mesaElegida = signal<number|null>(null);

  constructor() { this.cargarTodo(); }

  cargarTodo(): void {
    this.http.get<Producto[]>(`${API}/catalogo`).subscribe({
      next: p => { if (p?.length) this.productos.set(p); this.apiDisponible.set(true); },
      error: () => this.apiDisponible.set(false)
    });
    this.http.get<Mesa[]>(`${API}/estado-mesas`).subscribe({
      next: m => { if (m?.length) this.mesas.set(m); this.apiDisponible.set(true); },
      error: () => this.apiDisponible.set(false)
    });
  }

  async login(identificador: string, password: string): Promise<UsuarioSesion> {
    const campo = await this.crypto.campoPassword(password);
    const res = await firstValueFrom(this.http.post<AuthResponse>(`${API}/auth/login`, { identificador, ...campo }));
    this.sesion.iniciar(res.token, res.usuario);
    this.apiDisponible.set(true);
    return res.usuario;
  }

  async registrar(datos: { nombre: string; correo?: string; telefono: string; password: string }): Promise<UsuarioSesion> {
    const campo = await this.crypto.campoPassword(datos.password);
    const res = await firstValueFrom(this.http.post<AuthResponse>(`${API}/auth/register`,
      { nombre: datos.nombre, correo: datos.correo, telefono: datos.telefono, ...campo }));
    this.sesion.iniciar(res.token, res.usuario);
    this.apiDisponible.set(true);
    return res.usuario;
  }

  cerrarSesion(): void {
    this.sesion.cerrar();
    this.misPedidos.set([]);
    this.misReservas.set([]);
  }

  /** Siempre responde lo mismo, exista o no el correo. */
  async solicitarRecuperacion(correo: string): Promise<string> {
    const r = await firstValueFrom(this.http.post<{ mensaje: string }>(`${API}/auth/forgot-password`, { correo }));
    return r.mensaje;
  }

  async restablecerContrasena(token: string, password: string): Promise<string> {
    const campo = await this.crypto.campoPassword(password);
    const r = await firstValueFrom(this.http.post<{ mensaje: string }>(`${API}/auth/reset-password`, { token, ...campo }));
    return r.mensaje;
  }

  cantidad(productoId:number):number {return this.carrito().find(i=>i.productoId===productoId)?.cantidad||0;}
  cambiarCantidad(productoId:number, delta:number):void {
    const p=this.productos().find(x=>x.id===productoId);
    if(!p?.disponible)return;
    this.carrito.update(items=>{
      const cantidad=Math.max(0,Math.min(99,(items.find(i=>i.productoId===productoId)?.cantidad||0)+delta));
      return [...items.filter(i=>i.productoId!==productoId),...(cantidad?[{productoId,cantidad}]:[])];
    });
  }
  /** Solo afecta la vista local del administrador (el estado real de las mesas lo deciden los pedidos y reservas). */
  cambiarEstadoMesa(id:number,estado:EstadoMesa):void {this.mesas.update(m=>m.map(x=>x.id===id?{...x,estado}:x));}

  /** Crea el pedido real del cliente con sesión. Precios y totales los calcula la base de datos. */
  async confirmarPedido(): Promise<PedidoServidor> {
    const mesa = this.mesaElegida();
    const items = this.carrito();
    if (!mesa) throw new Error('Selecciona una mesa');
    if (!items.length) throw new Error('Tu carrito está vacío');
    const pedido = await firstValueFrom(this.http.post<PedidoServidor>(`${API}/cliente/pedidos`, { mesaId: mesa, items }));
    this.carrito.set([]);
    this.misPedidos.update(p => [pedido, ...p]);
    this.cargarTodo();
    return pedido;
  }

  async cargarMisPedidos(): Promise<void> {
    const r = await firstValueFrom(this.http.get<{ datos: PedidoServidor[] }>(`${API}/cliente/pedidos?limit=50`));
    this.misPedidos.set(r.datos);
  }

  async cargarMisReservas(): Promise<void> {
    const r = await firstValueFrom(this.http.get<{ datos: ReservaServidor[] }>(`${API}/cliente/reservas?limit=50`));
    this.misReservas.set(r.datos);
  }

  /** Envía la reserva al servidor y espera la respuesta (409 si la mesa ya está tomada en ese horario). */
  async guardarReserva(): Promise<void> {
    const d = this.reservaPendiente(), mesa = this.mesaElegida();
    if (!mesa || !d.fecha) throw new Error('Selecciona una fecha y una mesa');
    // Oaxaca está en UTC-6 todo el año. Se calcula con Date para que una reserva cerca de medianoche no quede con fin < inicio.
    const inicio = new Date(`${d.fecha}T${d.hora}:00-06:00`);
    if (isNaN(inicio.getTime())) throw new Error('Fecha u hora inválidas');
    const fin = new Date(inicio.getTime() + 2 * 3600_000);
    const user = this.usuarioActual();
    await firstValueFrom(this.http.post(`${API}/reservas`, {
      mesaId: mesa,
      personas: d.personas,
      nombreContacto: user?.nombre || 'Invitado',
      telefonoContacto: user?.telefono || undefined,
      inicio: inicio.toISOString(),
      fin: fin.toISOString()
    }));
    this.cargarTodo();
  }
}
