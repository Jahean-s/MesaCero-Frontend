export type EstadoMesa = 'disponible' | 'ocupada' | 'reservada';
export interface Mesa { id: number; numero: number; capacidad: number; estado: EstadoMesa; }
export interface Producto { id: number; nombre: string; categoria: 'Oaxaqueños' | 'Fuertes' | 'Bebidas' | 'Postres'; precio: number; disponible: boolean; descripcion: string; foto: string; etiqueta?: string; }
export interface ItemComanda { productoId: number; cantidad: number; }
export interface Reserva { id: number; mesaId: number; fecha: string; hora: string; personas: number; zona: string; }
export type Rol = 'cliente' | 'mesero' | 'cajero' | 'administrador';
export interface UsuarioSesion { id: number; nombre: string; correo?: string; telefono?: string; rol: Rol | string; }

export type EstadoPedido = 'pendiente' | 'en_preparacion' | 'listo' | 'entregado' | 'completado' | 'cancelado';

/** Renglón de un pedido, tal como lo devuelve la API (snake_case). */
export interface DetallePedido {
  id: number; pedido_id: number; producto_id: number; producto_nombre: string;
  cantidad: number; precio_unitario: number | string; subtotal: number | string; observaciones?: string | null;
}

/** Fila de vw_cuenta_pedidos más sus renglones. Los importes los calcula la base de datos. */
export interface PedidoServidor {
  pedido_id: number; mesa_id: number; mesa_numero: number; usuario_id: number | null; mesero_id: number | null;
  estado: EstadoPedido; creado_en: string;
  subtotal: number | string; total: number | string; pagado: number | string; saldo: number | string;
  estado_pago: string; detalles: DetallePedido[];
}

export interface ReservaServidor {
  id: number; mesa_id: number; nombre_contacto: string; telefono_contacto?: string | null; personas: number;
  inicio: string; fin: string; estado: string; notas?: string | null; creado_en: string;
}

export interface TurnoCaja {
  id: number; cajero_id: number; apertura_efectivo: number | string; cierre_declarado: number | string | null;
  abierto_en: string; cerrado_en: string | null; estado: 'abierto' | 'cerrado';
}

export interface CorteCaja {
  turno_id: number; cajero: string; apertura_efectivo: number | string; ingresos_efectivo: number | string;
  efectivo_esperado: number | string; cierre_declarado: number | string | null; diferencia: number | string | null; estado: string;
}

export interface PagoCreado {
  id: number; pedido_id: number; turno_caja_id: number | null; metodo: string; monto: number | string;
  cuenta?: { total: number | string; pagado: number | string; saldo: number | string; estado_pago: string };
}

/** Usuario administrable (nunca trae contraseña ni hash). */
export interface UsuarioAdmin {
  id: number; rol: Rol; nombre: string; correo: string; telefono: string | null; activo: boolean; creado_en: string;
}

export const dinero = (v: number | string | null | undefined): number => Number(v ?? 0);
