import {
  ArgumentsHost,
  BadRequestException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpExceptionFilter } from './http-exception.filter';

describe('HttpExceptionFilter', () => {
  let filter: HttpExceptionFilter;
  let statusMock: jest.Mock;
  let jsonMock: jest.Mock;
  let host: ArgumentsHost;

  beforeEach(() => {
    filter = new HttpExceptionFilter();
    jsonMock = jest.fn();
    statusMock = jest.fn().mockReturnValue({ json: jsonMock });
    host = {
      switchToHttp: () => ({
        getResponse: () => ({ status: statusMock }),
      }),
    } as unknown as ArgumentsHost;
  });

  it('extracts field validation errors from ValidationPipe BadRequestException instead of generic message', () => {
    const exception = new BadRequestException({
      statusCode: 400,
      message: [
        'El número de identificación es requerido',
        'El email es inválido',
      ],
      error: 'Bad Request',
    });

    filter.catch(exception, host);

    expect(statusMock).toHaveBeenCalledWith(400);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message:
          'El número de identificación es requerido. El email es inválido',
        errors: [
          'El número de identificación es requerido',
          'El email es inválido',
        ],
      }),
    );
  });

  it('preserves explicit HttpException string messages', () => {
    filter.catch(
      new ConflictException('Ya existe un socio con esta identificación.'),
      host,
    );

    expect(statusMock).toHaveBeenCalledWith(409);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Ya existe un socio con esta identificación.',
      }),
    );
  });

  it('preserves ForbiddenException status and message', () => {
    filter.catch(
      new ForbiddenException('No tiene permisos para esta operación.'),
      host,
    );

    expect(statusMock).toHaveBeenCalledWith(403);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'No tiene permisos para esta operación.',
      }),
    );
  });

  it('maps Prisma P2002 unique constraint error to 409 Conflict', () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError(
      'Unique constraint failed',
      {
        code: 'P2002',
        clientVersion: '6.16.0',
        meta: { target: ['identification_number'] },
      },
    );

    filter.catch(prismaError, host);

    expect(statusMock).toHaveBeenCalledWith(409);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: expect.stringContaining('Ya existe un registro'),
      }),
    );
  });

  it('maps Prisma P2003 foreign key violation to 400 Bad Request', () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError(
      'Foreign key constraint failed',
      {
        code: 'P2003',
        clientVersion: '6.16.0',
      },
    );

    filter.catch(prismaError, host);

    expect(statusMock).toHaveBeenCalledWith(400);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: expect.stringContaining('referencia'),
      }),
    );
  });

  it('maps Prisma P2025 record not found to 404 Not Found', () => {
    const prismaError = new Prisma.PrismaClientKnownRequestError(
      'Record not found',
      {
        code: 'P2025',
        clientVersion: '6.16.0',
      },
    );

    filter.catch(prismaError, host);

    expect(statusMock).toHaveBeenCalledWith(404);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: expect.stringContaining('no fue encontrado'),
      }),
    );
  });

  it('maps PrismaClientValidationError to 400 Bad Request', () => {
    const validationError = new Prisma.PrismaClientValidationError(
      'Invalid date',
      {
        clientVersion: '6.16.0',
      },
    );

    filter.catch(validationError, host);

    expect(statusMock).toHaveBeenCalledWith(400);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: expect.stringContaining('inválidos'),
      }),
    );
  });

  it('maps unknown errors to 500 without leaking internal stack or message', () => {
    filter.catch(new Error('secret db connection string'), host);

    expect(statusMock).toHaveBeenCalledWith(500);
    expect(jsonMock).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: 'Error interno del servidor.',
      }),
    );
  });
});
