import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom } from 'rxjs';

interface PublicKeyResponse {
  algorithm: string;
  hash: string;
  publicKey: string;
}

/**
 * Cifra la contraseña con RSA-OAEP (SHA-256) usando la llave pública del Servlet
 * antes de enviarla por red en el login y registro.
 */
@Injectable({ providedIn: 'root' })
export class CryptoService {
  private readonly http = inject(HttpClient);
  private cachedKey: CryptoKey | null = null;

  async encryptPassword(plainPassword: string): Promise<string | null> {
    if (typeof window === 'undefined' || !window.crypto?.subtle) {
      return null;
    }
    try {
      const key = await this.getPublicKey();
      const encoded = new TextEncoder().encode(plainPassword);
      const encrypted = await window.crypto.subtle.encrypt({ name: 'RSA-OAEP' }, key, encoded);
      return this.arrayBufferToBase64(encrypted);
    } catch {
      this.cachedKey = null;
      return null;
    }
  }

  /**
   * Campo de contraseña listo para enviar: { encryptedPassword }. Si el navegador no puede cifrar
   * (por ejemplo, página abierta por HTTP fuera de localhost) lanza un error en vez de mandar la contraseña en claro.
   */
  async campoPassword(plainPassword: string): Promise<{ encryptedPassword: string }> {
    const encryptedPassword = await this.encryptPassword(plainPassword);
    if (!encryptedPassword) {
      throw new Error('Tu navegador no pudo cifrar la contraseña. Abre la aplicación con HTTPS o desde localhost.');
    }
    return { encryptedPassword };
  }

  private async getPublicKey(): Promise<CryptoKey> {
    if (this.cachedKey) return this.cachedKey;
    const res = await firstValueFrom(this.http.get<PublicKeyResponse>('/api/auth/public-key'));
    const binary = this.base64ToArrayBuffer(res.publicKey);
    this.cachedKey = await window.crypto.subtle.importKey(
      'spki',
      binary,
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['encrypt']
    );
    return this.cachedKey;
  }

  private base64ToArrayBuffer(base64: string): ArrayBuffer {
    const bin = atob(base64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes.buffer;
  }

  private arrayBufferToBase64(buffer: ArrayBuffer): string {
    const bytes = new Uint8Array(buffer);
    let bin = '';
    for (const b of bytes) bin += String.fromCharCode(b);
    return btoa(bin);
  }
}
