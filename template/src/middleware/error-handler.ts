import { ErrorRequestHandler } from 'express';
import mongoose from 'mongoose';
import { HttpError } from '../utils/http-error';

// Não envia stack trace, URI, credenciais ou detalhes internos ao consumidor da API.
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  void _next;
  let status = 500;
  let message = 'Erro interno do servidor.';

  if (err instanceof HttpError) {
    status = err.statusCode;
    message = err.message;
  } else if (err instanceof mongoose.Error.ValidationError) {
    status = 400;
    message = Object.values(err.errors)
      .map((error) => error.message)
      .join(' ');
  } else if (err instanceof mongoose.Error.CastError) {
    status = 400;
    message = 'Identificador ou valor inválido.';
  } else if (typeof err === 'object' && err !== null && 'code' in err && err.code === 11000) {
    status = 409;
    message = 'Registro duplicado.';
  }

  if (status === 500) console.error('Falha interna ao processar requisição.');
  res.status(status).json({ erro: message });
};
