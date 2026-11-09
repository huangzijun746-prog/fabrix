import pino from 'pino';
import { date } from './dayjs.js';

const isDev = process.env.NODE_ENV === 'development';

export const logger = pino({
  level: process.env.LOG_LEVEL || (isDev ? 'debug' : 'info'),
  redact: ['req.headers.authorization', 'password', 'user.token', 'data.email'],
  base: {
    env: process.env.NODE_ENV,
    service: 'api',
  },
  serializers: {
    err: pino.stdSerializers.err,
    req: pino.stdSerializers.req,
  },
  transport: {
    targets: [
      {
        target: 'pino-pretty',
        level: isDev ? 'debug' : 'info',
        options: {
          colorize: true,
          translateTime: (date as any)().format('YYYY-MM-DD HH:mm:ss'),
          ignore: 'pid,hostname',
          singleLine: false,
        },
      },
      ...(isDev ? [] : [{
        target: 'pino/file',
        level: 'info',
        options: { destination: './logs/combined.log', mkdir: true }
      }])
    ],
  },
});