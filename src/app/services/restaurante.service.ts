import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { Comanda, EstadoMesa, Mesa, Producto, Reserva, ItemComanda, UsuarioSesion } from '../models/restaurant.models';
import { CryptoService } from './crypto.service';

import { API_BASE_URL } from '../config/api.config';

const API = API_BASE_URL;

interface AuthResponse {
  token: string;
  usuario: UsuarioSesion;
}

/**
 * Controlador de estado y comunicación HTTP con los Servlets de Mesa Cero.
 * Carga catálogo y mesas desde PostgreSQL al iniciar y mantiene datos de respaldo
 * si el servidor aún no está encendido.
 */
@Injectable({ providedIn: 'root' })
export class RestauranteService {
  private readonly http = inject(HttpClient);
  private readonly crypto = inject(CryptoService);

  readonly apiDisponible = signal(false);
  readonly token = signal<string | null>(this.leerStorage('mesacero_token'));
  readonly usuarioActual = signal<UsuarioSesion | null>(this.leerUsuarioStorage());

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
  readonly totalCarrito = computed(() => this.carrito().reduce((t,i)=>t+(this.productos().find(p=>p.id===i.productoId)?.precio||0)*i.cantidad,0));
  readonly cantidadCarrito = computed(()=>this.carrito().reduce((t,i)=>t+i.cantidad,0));
  readonly comandas = signal<Comanda[]>([]);
  readonly reservas = signal<Reserva[]>([]);
  readonly reservaPendiente = signal({fecha:'',hora:'20:30',personas:2,zona:'Salón interior / Terraza'});
  readonly mesaElegida = signal<number|null>(null);

  constructor() { this.cargarTodo(); }

  cargarTodo(): void {
    this.http.get<Producto[]>(`${API}/catalogo`).subscribe({
      next: p => { if (p?.length) this.productos.set(p); this.apiDisponible.set(true); },
      error: () => this.apiNoDisponible()
    });
    this.http.get<Mesa[]>(`${API}/estado-mesas`).subscribe({
      next: m => { if (m?.length) this.mesas.set(m); this.apiDisponible.set(true); },
      error: () => this.apiNoDisponible()
    });
  }

  async login(identificador: string, password: string): Promise<UsuarioSesion> {
    const encryptedPassword = await this.crypto.encryptPassword(password);
    const payload = encryptedPassword
      ? { identificador, encryptedPassword }
      : { identificador, password };
    const res = await firstValueFrom(this.http.post<AuthResponse>(`${API}/auth/login`, payload));
    this.guardarSesion(res);
    return res.usuario;
  }

  async registrar(datos: { nombre: string; correo?: string; telefono: string; password: string }): Promise<UsuarioSesion> {
    const encryptedPassword = await this.crypto.encryptPassword(datos.password);
    const payload = {
      nombre: datos.nombre,
      correo: datos.correo,
      telefono: datos.telefono,
      ...(encryptedPassword ? { encryptedPassword } : { password: datos.password })
    };
    const res = await firstValueFrom(this.http.post<AuthResponse>(`${API}/auth/register`, payload));
    this.guardarSesion(res);
    return res.usuario;
  }

  cerrarSesion(): void {
    this.token.set(null);
    this.usuarioActual.set(null);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.removeItem('mesacero_token');
      sessionStorage.removeItem('mesacero_usuario');
    }
  }

  private guardarSesion(res: AuthResponse): void {
    this.token.set(res.token);
    this.usuarioActual.set(res.usuario);
    this.apiDisponible.set(true);
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem('mesacero_token', res.token);
      sessionStorage.setItem('mesacero_usuario', JSON.stringify(res.usuario));
    }
  }

  private authHeaders(): HttpHeaders {
    const t = this.token();
    return t ? new HttpHeaders({ Authorization: `Bearer ${t}` }) : new HttpHeaders();
  }

  private apiNoDisponible(): void {
    this.apiDisponible.set(false);
  }

  private leerStorage(key: string): string | null {
    return typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null;
  }

  private leerUsuarioStorage(): UsuarioSesion | null {
    const raw = this.leerStorage('mesacero_usuario');
    if (!raw) return null;
    try { return JSON.parse(raw) as UsuarioSesion; } catch { return null; }
  }

  cantidad(productoId:number):number {return this.carrito().find(i=>i.productoId===productoId)?.cantidad||0;}
  cambiarCantidad(productoId:number, delta:number):void {
    const p=this.productos().find(x=>x.id===productoId);
    if(!p?.disponible)return;
    this.carrito.update(items=>{
      const cantidad=Math.max(0,(items.find(i=>i.productoId===productoId)?.cantidad||0)+delta);
      return [...items.filter(i=>i.productoId!==productoId),...(cantidad?[{productoId,cantidad}]:[])];
    });
  }
  cambiarEstadoMesa(id:number,estado:EstadoMesa):void {this.mesas.update(m=>m.map(x=>x.id===id?{...x,estado}:x));}
  crearComanda(mesaId:number,items:ItemComanda[]):Comanda {
    if(!items.length||!this.mesas().some(m=>m.id===mesaId))throw new Error('Comanda inválida');
    const total=items.reduce((t,i)=>t+(this.productos().find(p=>p.id===i.productoId)?.precio||0)*i.cantidad,0);
    const orden:Comanda={id:Date.now(),mesaId,items:items.map(i=>({...i})),total,fecha:new Date().toISOString(),estado:'en_preparacion'};
    this.comandas.update(c=>[orden,...c]);this.cambiarEstadoMesa(mesaId,'ocupada');
    if (this.token()) {
      this.http.post(`${API}/admin/comandas`, { mesaId, items }, { headers: this.authHeaders() }).subscribe({ error: () => {} });
    }
    return orden;
  }
  confirmarPedido():Comanda {const items=this.carrito(); const mesa=this.mesaElegida();if(!mesa)throw new Error('Selecciona una mesa');const orden=this.crearComanda(mesa,items);this.carrito.set([]);return orden;}
  guardarReserva():Reserva {
    const d=this.reservaPendiente(),mesa=this.mesaElegida();
    if(!mesa||!d.fecha)throw new Error('Selecciona una fecha y mesa');
    const r:Reserva={id:Date.now(),mesaId:mesa,fecha:d.fecha,hora:d.hora,personas:d.personas,zona:d.zona};
    this.reservas.update(rs=>[r,...rs]);this.cambiarEstadoMesa(mesa,'reservada');
    const inicio = `${d.fecha}T${d.hora}:00-06:00`;
    const [hh, mm] = d.hora.split(':').map(Number);
    const finHora = String((hh + 2) % 24).padStart(2, '0');
    const fin = `${d.fecha}T${finHora}:${String(mm).padStart(2, '0')}:00-06:00`;
    const user = this.usuarioActual();
    this.http.post(`${API}/reservas`, {
      mesaId: mesa,
      personas: d.personas,
      nombreContacto: user?.nombre || 'Cliente Web',
      telefonoContacto: user?.telefono || undefined,
      inicio,
      fin
    }).subscribe({ error: () => {} });
    return r;
  }
}
