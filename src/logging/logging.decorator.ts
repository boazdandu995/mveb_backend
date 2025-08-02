import { SetMetadata } from '@nestjs/common';

export const LOG_METHOD_KEY = 'logMethod';
export const LOG_ERROR_KEY = 'logError';

export interface LogMethodOptions {
  level?: 'log' | 'debug' | 'verbose';
  includeArgs?: boolean;
  includeResult?: boolean;
  excludeSensitiveFields?: string[];
}

export const LogMethod = (options: LogMethodOptions = {}) => {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    const originalMethod = descriptor.value;
    const className = target.constructor.name;

    descriptor.value = async function (...args: any[]) {
      const loggingService = this.loggingService;

      if (!loggingService) {
        return originalMethod.apply(this, args);
      }

      const methodName = propertyKey;
      const sanitizedArgs = options.includeArgs
        ? sanitizeData(args, options.excludeSensitiveFields)
        : undefined;

      try {
        // Log method entry
        loggingService.logServiceMethod(
          className,
          methodName,
          `Method ${methodName} called`,
          {
            args: sanitizedArgs,
          },
        );

        const result = await originalMethod.apply(this, args);

        // Log method success
        if (options.includeResult) {
          loggingService.logServiceMethod(
            className,
            methodName,
            `Method ${methodName} completed successfully`,
            {
              result: sanitizeData(result, options.excludeSensitiveFields),
            },
          );
        } else {
          loggingService.logServiceMethod(
            className,
            methodName,
            `Method ${methodName} completed successfully`,
          );
        }

        return result;
      } catch (error) {
        // Log method error
        loggingService.logServiceError(
          className,
          methodName,
          `Method ${methodName} failed`,
          error,
          {
            args: sanitizedArgs,
          },
        );
        throw error;
      }
    };

    return descriptor;
  };
};

export const LogError = () => {
  return (target: any, propertyKey: string, descriptor: PropertyDescriptor) => {
    const originalMethod = descriptor.value;
    const className = target.constructor.name;

    descriptor.value = async function (...args: any[]) {
      const loggingService = this.loggingService;

      if (!loggingService) {
        return originalMethod.apply(this, args);
      }

      try {
        return await originalMethod.apply(this, args);
      } catch (error) {
        loggingService.logServiceError(
          className,
          propertyKey,
          `Method ${propertyKey} failed`,
          error,
        );
        throw error;
      }
    };

    return descriptor;
  };
};

// Helper method to sanitize sensitive data
export function sanitizeData(data: any, excludeFields: string[] = []): any {
  if (!data) return data;

  if (typeof data === 'object') {
    const sanitized = Array.isArray(data) ? [...data] : { ...data };

    const sensitiveFields = [
      'password',
      'token',
      'secret',
      'key',
      'authorization',
      'refreshToken',
      ...excludeFields,
    ];

    if (Array.isArray(sanitized)) {
      return sanitized.map((item) => sanitizeData(item, excludeFields));
    }

    Object.keys(sanitized).forEach((key) => {
      if (sensitiveFields.includes(key.toLowerCase())) {
        sanitized[key] = '[REDACTED]';
      } else if (typeof sanitized[key] === 'object') {
        sanitized[key] = sanitizeData(sanitized[key], excludeFields);
      }
    });

    return sanitized;
  }

  return data;
}
