import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

interface ResolvedError {
  status: number;
  message: string;
  errors?: string[];
}

function resolveHttpException(exception: HttpException): ResolvedError {
  const status = exception.getStatus();
  const payload = exception.getResponse();

  if (typeof payload === 'string') {
    return { status, message: payload };
  }

  if (payload && typeof payload === 'object' && 'message' in payload) {
    const rawMessage = (payload as { message?: string | string[] }).message;
    if (Array.isArray(rawMessage) && rawMessage.length > 0) {
      return {
        status,
        message: rawMessage.join('. '),
        errors: rawMessage,
      };
    }
    if (typeof rawMessage === 'string' && rawMessage.length > 0) {
      return { status, message: rawMessage };
    }
  }

  return { status, message: exception.message };
}

function resolvePrismaKnownError(
  exception: Prisma.PrismaClientKnownRequestError,
): ResolvedError {
  switch (exception.code) {
    case 'P2002':
      return {
        status: HttpStatus.CONFLICT,
        message: 'Ya existe un registro con los mismos datos únicos.',
      };
    case 'P2003':
      return {
        status: HttpStatus.BAD_REQUEST,
        message: 'La referencia relacionada no existe o no es válida.',
      };
    case 'P2025':
      return {
        status: HttpStatus.NOT_FOUND,
        message: 'El registro solicitado no fue encontrado.',
      };
    default:
      return {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Error interno al procesar la operación en base de datos.',
      };
  }
}

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    let resolved: ResolvedError;

    if (exception instanceof HttpException) {
      resolved = resolveHttpException(exception);
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      resolved = resolvePrismaKnownError(exception);
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      resolved = {
        status: HttpStatus.BAD_REQUEST,
        message: 'Los datos enviados a la consulta son inválidos.',
      };
    } else {
      this.logger.error(
        'Unhandled exception',
        exception instanceof Error ? exception.stack : String(exception),
      );
      resolved = {
        status: HttpStatus.INTERNAL_SERVER_ERROR,
        message: 'Error interno del servidor.',
      };
    }

    response.status(resolved.status).json({
      success: false,
      message: resolved.message,
      ...(resolved.errors ? { errors: resolved.errors } : {}),
      timestamp: new Date().toISOString(),
    });
  }
}
