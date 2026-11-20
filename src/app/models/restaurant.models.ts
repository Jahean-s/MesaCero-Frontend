export type EstadoMesa = 'disponible' | 'ocupada' | 'reservada';
export interface Mesa { id: number; numero: number; capacidad: number; estado: EstadoMesa; }
export interface Producto { id: number; nombre: string; categoria: 'Oaxaqueños' | 'Fuertes' | 'Bebidas' | 'Postres'; precio: number; disponible: boolean; descripcion: string; foto: string; etiqueta?: string; }
export interface ItemComanda { productoId: number; cantidad: number; }
export interface Comanda { id: number; mesaId: number; items: ItemComanda[]; total: number; fecha: string; estado: 'pendiente' | 'en_preparacion' | 'completada'; }
export interface Reserva { id: number; mesaId: number; fecha: string; hora: string; personas: number; zona: string; }
export interface UsuarioSesion { id: number; nombre: string; correo?: string; telefono?: string; rol: string; }
