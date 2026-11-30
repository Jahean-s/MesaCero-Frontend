export type EstadoMesa = 'disponible' | 'ocupada' | 'reservada';
export interface Mesa { id: number; numero: number; capacidad: number; estado: EstadoMesa; zona?: string; fueraServicio?: boolean; }
export interface Producto { id: number; nombre: string; categoria: string; precio: number; disponible: boolean; descripcion: string; foto: string; etiqueta?: string; }
export interface ItemComanda { productoId: number; cantidad: number; }
export interface Comanda { id: number; mesaId: number; items: ItemComanda[]; total: number; fecha: string; estado: string; saldo?: number; }
export interface Reserva { id: number; mesaId: number; fecha: string; hora: string; personas: number; zona: string; estado?: string; }
export interface UsuarioSesion { id: number; nombre: string; correo?: string; telefono?: string; rol: string; }
