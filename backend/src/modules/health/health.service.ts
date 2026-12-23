import { Injectable } from '@nestjs/common';

@Injectable()
export class HealthService {
  getStatus() {
    return {
      status: 'ok',
      service: 'Siete Colinas API',
      version: '1.0.0',
      timestamp: new Date().toISOString(),
    };
  }
}
