import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';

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


  async encryptPassword(plainPassword: string): Promise<string> {
    if (typeof window === 'undefined' || !window.crypto?.subtle) {
      throw new Error('No se pudo cifrar la contraseña. Usa HTTPS y vuelve a intentarlo.');
    }
    try {
      const key = await this.getPublicKey();
      const encoded = new TextEncoder().encode(plainPassword);
      const encrypted = await window.crypto.subtle.encrypt({ name: 'RSA-OAEP' }, key, encoded);
      return this.arrayBufferToBase64(encrypted);
    } catch {
      throw new Error('No se pudo cifrar la contraseña. Usa HTTPS y vuelve a intentarlo.');
    }
  }

  private async getPublicKey(): Promise<CryptoKey> {
    const res = await firstValueFrom(this.http.get<PublicKeyResponse>(`${API_BASE_URL}/auth/public-key`).pipe(timeout(30000)));
    if (res.algorithm !== 'RSA-OAEP' || res.hash !== 'SHA-256' || !res.publicKey) throw new Error('Llave pública inválida');
    const binary = this.base64ToArrayBuffer(res.publicKey);
    return await window.crypto.subtle.importKey(
      'spki',
      binary,
      { name: 'RSA-OAEP', hash: 'SHA-256' },
      false,
      ['encrypt']
    );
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
