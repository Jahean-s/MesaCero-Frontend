import { isDevMode } from '@angular/core';

export const API_BASE_URL = isDevMode()
  ? '/api'
  : 'https://mesa-cero-api-v2.onrender.com/mesacero-api/api';
