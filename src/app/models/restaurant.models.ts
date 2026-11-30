export type { UsuarioSesion, RolUsuario, AuthResponse, SesionActualDto } from '../services/auth.service';
export type { ProductoCatalogo, ProductoCatalogo as Producto } from '../services/catalogo.service';
export type { ProductoAdmin, ListaPaginadaProductos } from '../services/productos.service';
export type { CategoriaDto, ListaPaginadaCategorias } from '../services/categorias.service';
export type { EstadoMesa, EstadoManualMesa, MesaEstadoDto, MesaEstadoDto as Mesa, MesaAdminDto } from '../services/mesas.service';
export type { ZonaDto } from '../services/zonas.service';
export type { EstadoReserva, ReservaPublicaPayload, ReservaPublicaRespuesta, ReservaAdminDto } from '../services/reservas.service';
export type { EstadoPedido, ItemComandaPayload, ItemComandaPayload as ItemComanda, CrearComandaPayload, CuentaPedidoDto, PedidoAdminDto } from '../services/pedidos.service';
export type { PedidoDetalleDto } from '../services/pedido-detalles.service';
export type { MetodoPago, PagoDto, NuevoPagoPayload } from '../services/pagos.service';
export type { TurnoCajaDto } from '../services/turnos-caja.service';
export type { RolDto } from '../services/roles.service';
export type { CarritoDto } from '../services/carritos.service';
export type { CarritoItemDto } from '../services/carrito-items.service';
export type {
  DashboardResumenDto,
  ReservaDetalleVistaDto,
  PedidoDetalleVistaDto,
  VentaDiariaVistaDto,
  VentaPorHoraVistaDto,
  ProductoMasVendidoVistaDto,
  CorteCajaVistaDto
} from '../services/reportes.service';

export interface ReservaConfirmadaCliente {
  id: number;
  mesaId: number;
  mesaNumero: number;
  fecha: string;
  hora: string;
  personas: number;
  zona: string;
  estado: string;
  mensaje: string;
}
