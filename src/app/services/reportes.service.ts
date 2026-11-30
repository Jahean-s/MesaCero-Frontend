import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { CuentaPedidoDto } from './pedidos.service';

export type NombreVistaReporte =
  | 'vw_dashboard_resumen'
  | 'vw_reservas_detalle'
  | 'vw_cuenta_pedidos'
  | 'vw_pedidos_detalle'
  | 'vw_ventas_diarias'
  | 'vw_ventas_por_hora'
  | 'vw_productos_mas_vendidos'
  | 'vw_cortes_caja';

export interface DashboardResumenDto {
  mesas_totales: number;
  mesas_libres: number;
  mesas_ocupadas: number;
  mesas_reservadas: number;
  productos_publicados: number;
  reservas_activas: number;
  pedidos_registrados: number;
  ventas_confirmadas: number;
}

export interface ReservaDetalleVistaDto {
  id: number;
  usuario_id: number | null;
  mesa_id: number;
  numero_mesa: number;
  zona: string;
  nombre_contacto: string;
  telefono_contacto: string | null;
  personas: number;
  inicio: string;
  fin: string;
  estado: string;
  notas: string | null;
  creado_en: string;
}

export interface PedidoDetalleVistaDto {
  detalle_id: number;
  pedido_id: number;
  mesa_id: number;
  mesa_numero: number;
  usuario_id: number | null;
  estado_pedido: string;
  creado_en: string;
  producto_id: number;
  producto_nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  observaciones: string | null;
}

export interface VentaDiariaVistaDto {
  fecha: string;
  numero_pagos: number;
  pedidos_cobrados: number;
  ingresos_confirmados: number;
}

export interface VentaPorHoraVistaDto {
  fecha: string;
  hora: number;
  pagos: number;
  ingresos_confirmados: number;
}

export interface ProductoMasVendidoVistaDto {
  producto_id: number;
  producto_nombre: string;
  unidades_vendidas: number;
  ingreso_por_producto: number;
}

export interface CorteCajaVistaDto {
  turno_id: number;
  cajero_id: number;
  cajero: string;
  abierto_en: string;
  cerrado_en: string | null;
  estado: string;
  apertura_efectivo: number;
  ingresos_efectivo: number;
  efectivo_esperado: number;
  cierre_declarado: number | null;
  diferencia: number | null;
}

@Injectable({ providedIn: 'root' })
export class ReportesService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/admin/reportes';

  consultarVista<T>(vista: NombreVistaReporte): Observable<T[]> {
    const params = new HttpParams().set('vista', vista);
    return this.http.get<T[]>(this.apiUrl, { params });
  }

  obtenerDashboardResumen(): Observable<DashboardResumenDto[]> {
    return this.consultarVista<DashboardResumenDto>('vw_dashboard_resumen');
  }

  obtenerReservasDetalle(): Observable<ReservaDetalleVistaDto[]> {
    return this.consultarVista<ReservaDetalleVistaDto>('vw_reservas_detalle');
  }

  obtenerCuentasPedidos(): Observable<CuentaPedidoDto[]> {
    return this.consultarVista<CuentaPedidoDto>('vw_cuenta_pedidos');
  }

  obtenerPedidosDetalle(): Observable<PedidoDetalleVistaDto[]> {
    return this.consultarVista<PedidoDetalleVistaDto>('vw_pedidos_detalle');
  }

  obtenerVentasDiarias(): Observable<VentaDiariaVistaDto[]> {
    return this.consultarVista<VentaDiariaVistaDto>('vw_ventas_diarias');
  }

  obtenerVentasPorHora(): Observable<VentaPorHoraVistaDto[]> {
    return this.consultarVista<VentaPorHoraVistaDto>('vw_ventas_por_hora');
  }

  obtenerProductosMasVendidos(): Observable<ProductoMasVendidoVistaDto[]> {
    return this.consultarVista<ProductoMasVendidoVistaDto>('vw_productos_mas_vendidos');
  }

  obtenerCortesCaja(): Observable<CorteCajaVistaDto[]> {
    return this.consultarVista<CorteCajaVistaDto>('vw_cortes_caja');
  }
}
