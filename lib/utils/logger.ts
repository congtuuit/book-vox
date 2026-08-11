type LogLevel = 'info' | 'warn' | 'error' | 'debug';

interface LogPayload {
  message: string;
  level: LogLevel;
  timestamp: string;
  context?: string;
  error?: unknown;
  metadata?: Record<string, unknown>;
}

/**
 * Sanitize log metadata to prevent leaking sensitive information
 * Like API keys, passwords, or authentication tokens
 */
function sanitize(data: Record<string, unknown>): Record<string, unknown> {
  const SENSITIVE_KEYS = [
    'key',
    'apikey',
    'secret',
    'password',
    'token',
    'auth',
    'credential',
    'uri',
    'connectionstring',
  ];

  const sanitized = { ...data };

  for (const key of Object.keys(sanitized)) {
    const lowerKey = key.toLowerCase();
    if (SENSITIVE_KEYS.some((s) => lowerKey.includes(s))) {
      sanitized[key] = '[REDACTED]';
    } else if (typeof sanitized[key] === 'object' && sanitized[key] !== null) {
      sanitized[key] = sanitize(sanitized[key] as Record<string, unknown>);
    }
  }

  return sanitized;
}

export const logger = {
  log(payload: LogPayload) {
    const { level, message, timestamp, context, error, metadata } = payload;
    const cleanMeta = metadata ? sanitize(metadata) : {};

    let formattedError = '';
    if (error) {
      if (error instanceof Error) {
        formattedError = `\nError: ${error.message}\nStack: ${error.stack}`;
      } else {
        formattedError = `\nError: ${JSON.stringify(error)}`;
      }
    }

    const contextStr = context ? ` [${context}]` : '';
    const metaStr = Object.keys(cleanMeta).length ? ` | Meta: ${JSON.stringify(cleanMeta)}` : '';

    const output = `[${timestamp}] ${level.toUpperCase()}${contextStr}: ${message}${metaStr}${formattedError}`;

    switch (level) {
      case 'error':
        console.error(output);
        break;
      case 'warn':
        console.warn(output);
        break;
      case 'info':
        console.log(output);
        break;
      case 'debug':
        if (process.env.NODE_ENV !== 'production') {
          console.log(output);
        }
        break;
    }
  },

  info(message: string, context?: string, metadata?: Record<string, unknown>) {
    this.log({
      level: 'info',
      message,
      context,
      metadata,
      timestamp: new Date().toISOString(),
    });
  },

  warn(message: string, context?: string, metadata?: Record<string, unknown>) {
    this.log({
      level: 'warn',
      message,
      context,
      metadata,
      timestamp: new Date().toISOString(),
    });
  },

  error(message: string, error?: unknown, context?: string, metadata?: Record<string, unknown>) {
    this.log({
      level: 'error',
      message,
      error,
      context,
      metadata,
      timestamp: new Date().toISOString(),
    });
  },

  debug(message: string, context?: string, metadata?: Record<string, unknown>) {
    this.log({
      level: 'debug',
      message,
      context,
      metadata,
      timestamp: new Date().toISOString(),
    });
  },
};

export default logger;
