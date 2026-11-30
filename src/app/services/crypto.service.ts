import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';

export interface PublicKeyResponse {
  algorithm: string;
  hash: string;
  publicKey: string;
}

@Injectable({ providedIn: 'root' })
export class CryptoService {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = 'https://mesa-cero-api.onrender.com/mesacero-api/api/auth/public-key';
  private cachedKey: CryptoKey | null = null;

  obtenerLlavePublica(): Observable<PublicKeyResponse> {
    return this.http.get<PublicKeyResponse>(this.apiUrl);
  }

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

  private async getPublicKey(): Promise<CryptoKey> {
    if (this.cachedKey) return this.cachedKey;
    const res = await firstValueFrom(this.obtenerLlavePublica());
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
