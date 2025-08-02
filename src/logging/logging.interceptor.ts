import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Logger,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request, Response } from 'express';
import { LoggingService } from './logging.service';
import { UserFromJwt } from '../types/auth.types';

@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  private readonly logger = new Logger(LoggingInterceptor.name);

  constructor(private readonly loggingService: LoggingService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context
      .switchToHttp()
      .getRequest<Request & { user?: UserFromJwt }>();
    const response = context.switchToHttp().getResponse<Response>();
    const { method, url, ip, headers, body, user } = request;
    const userAgent = headers['user-agent'] || '';
    const startTime = Date.now();

    // Generate request ID for tracking
    const requestId = this.generateRequestId();
    request['requestId'] = requestId;

    const controllerName = context.getClass().name;
    const methodName = context.getHandler().name;

    // Log request
    this.loggingService.logControllerMethod(
      controllerName,
      methodName,
      `HTTP ${method} ${url} - Request started`,
      {
        requestId,
        ip,
        userAgent,
        userId: user?.sub,
        body: this.sanitizeBody(body),
      },
    );

    return next.handle().pipe(
      tap((data) => {
        const endTime = Date.now();
        const duration = endTime - startTime;
        const statusCode = response.statusCode;

        // Log successful response
        this.loggingService.logControllerMethod(
          controllerName,
          methodName,
          `HTTP ${method} ${url} - Request completed`,
          {
            requestId,
            statusCode,
            duration: `${duration}ms`,
            userId: user?.sub,
          },
        );
      }),
      catchError((error) => {
        const endTime = Date.now();
        const duration = endTime - startTime;
        const statusCode = error.status || 500;

        // Log error response
        this.loggingService.logControllerError(
          controllerName,
          methodName,
          `HTTP ${method} ${url} - Request failed`,
          error,
          {
            requestId,
            statusCode,
            duration: `${duration}ms`,
            userId: user?.sub,
            errorMessage: error.message,
          },
        );

        throw error;
      }),
    );
  }

  private generateRequestId(): string {
    return `req_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  private sanitizeBody(body: any): any {
    if (!body) return body;

    const sanitized = { ...body };
    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'key',
      'authorization',
    ];

    sensitiveFields.forEach((field) => {
      if (sanitized[field]) {
        sanitized[field] = '[REDACTED]';
      }
    });

    return sanitized;
  }
}
