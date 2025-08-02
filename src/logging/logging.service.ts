import { Injectable, Logger, LoggerService } from '@nestjs/common';

export interface LogContext {
  service?: string;
  method?: string;
  userId?: string;
  requestId?: string;
  [key: string]: any;
}

@Injectable()
export class LoggingService implements LoggerService {
  private readonly logger = new Logger(LoggingService.name);

  log(message: string, context?: LogContext) {
    const logMessage = this.formatMessage(message, context);
    this.logger.log(logMessage);
  }

  error(message: string, trace?: string, context?: LogContext) {
    const logMessage = this.formatMessage(message, context);
    this.logger.error(logMessage, trace);
  }

  warn(message: string, context?: LogContext) {
    const logMessage = this.formatMessage(message, context);
    this.logger.warn(logMessage);
  }

  debug(message: string, context?: LogContext) {
    const logMessage = this.formatMessage(message, context);
    this.logger.debug(logMessage);
  }

  verbose(message: string, context?: LogContext) {
    const logMessage = this.formatMessage(message, context);
    this.logger.verbose(logMessage);
  }

  private formatMessage(message: string, context?: LogContext): string {
    if (!context) {
      return message;
    }

    const contextParts = Object.entries(context)
      .filter(([_, value]) => value !== undefined)
      .map(([key, value]) => `${key}=${value}`)
      .join(' | ');

    return contextParts ? `${message} | ${contextParts}` : message;
  }

  // Service-specific logging methods
  logServiceMethod(
    service: string,
    method: string,
    message: string,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.log(message, { service, method, ...context });
  }

  logServiceError(
    service: string,
    method: string,
    message: string,
    error?: Error,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.error(message, error?.stack, { service, method, ...context });
  }

  logControllerMethod(
    controller: string,
    method: string,
    message: string,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.log(message, { service: controller, method, ...context });
  }

  logControllerError(
    controller: string,
    method: string,
    message: string,
    error?: Error,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.error(message, error?.stack, {
      service: controller,
      method,
      ...context,
    });
  }

  logDatabaseOperation(
    operation: string,
    table: string,
    message: string,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.log(message, {
      service: 'Database',
      method: operation,
      table,
      ...context,
    });
  }

  logDatabaseError(
    operation: string,
    table: string,
    message: string,
    error?: Error,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.error(message, error?.stack, {
      service: 'Database',
      method: operation,
      table,
      ...context,
    });
  }

  logAuthEvent(
    event: string,
    message: string,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.log(message, { service: 'Auth', method: event, ...context });
  }

  logAuthError(
    event: string,
    message: string,
    error?: Error,
    context?: Omit<LogContext, 'service' | 'method'>,
  ) {
    this.error(message, error?.stack, {
      service: 'Auth',
      method: event,
      ...context,
    });
  }
}
