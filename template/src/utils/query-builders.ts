import { FilterQuery } from 'mongoose';
import { HttpError } from './http-error';

/** Parâmetros aceitos pela API. Qualquer outro campo é recusado. */
const ALLOWED_PARAMS = new Set([
  'ativo',
  'estoqueMax',
  'precoMin',
  'precoMax',
  'termo',
  'modo',
  'somenteComDescricao',
  'page',
  'limit',
]);

const MAX_TERMO_LENGTH = 50;

function readScalar(value: unknown, field: string): string {
  if (typeof value !== 'string') {
    throw new HttpError(400, `Parâmetro ${field} deve ser um valor único.`);
  }
  return value.trim();
}

function parseBoolean(value: unknown, field: string): boolean {
  const text = readScalar(value, field).toLowerCase();
  if (text === 'true') return true;
  if (text === 'false') return false;
  throw new HttpError(400, `Parâmetro ${field} deve ser true ou false.`);
}

function parseNumber(value: unknown, field: string): number {
  const text = readScalar(value, field);
  const number = Number(text);
  if (text === '' || !Number.isFinite(number)) {
    throw new HttpError(400, `Parâmetro ${field} deve ser numérico.`);
  }
  return number;
}

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Constrói o filtro apenas com campos e operadores previstos.
 * Nunca repassa o objeto de query do cliente diretamente ao MongoDB.
 */
export function buildProductFilter(query: Record<string, unknown>): FilterQuery<unknown> {
  for (const key of Object.keys(query)) {
    if (!ALLOWED_PARAMS.has(key)) {
      throw new HttpError(400, `Parâmetro não permitido: ${key}.`);
    }
  }

  const conditions: FilterQuery<unknown>[] = [];

  if (query.ativo !== undefined) {
    conditions.push({ ativo: parseBoolean(query.ativo, 'ativo') });
  }

  if (query.estoqueMax !== undefined) {
    conditions.push({ estoque: { $lte: parseNumber(query.estoqueMax, 'estoqueMax') } });
  }

  if (query.precoMin !== undefined || query.precoMax !== undefined) {
    const preco: Record<string, number> = {};
    if (query.precoMin !== undefined) preco.$gte = parseNumber(query.precoMin, 'precoMin');
    if (query.precoMax !== undefined) preco.$lte = parseNumber(query.precoMax, 'precoMax');
    if (preco.$gte !== undefined && preco.$lte !== undefined && preco.$gte > preco.$lte) {
      throw new HttpError(400, 'precoMin não pode ser maior que precoMax.');
    }
    conditions.push({ preco });
  }

  if (query.termo !== undefined) {
    const termo = readScalar(query.termo, 'termo');
    if (termo.length > MAX_TERMO_LENGTH) {
      throw new HttpError(400, `Parâmetro termo deve ter no máximo ${MAX_TERMO_LENGTH} caracteres.`);
    }
    if (termo.length > 0) {
      const regex = new RegExp(escapeRegex(termo), 'i');
      conditions.push({ $or: [{ nome: regex }, { descricao: regex }, { tags: regex }] });
    }
  }

  if (query.somenteComDescricao !== undefined) {
    const somente = parseBoolean(query.somenteComDescricao, 'somenteComDescricao');
    conditions.push({ descricao: { $exists: somente } });
  }

  const modo = query.modo === undefined ? 'e' : readScalar(query.modo, 'modo').toLowerCase();
  if (modo !== 'e' && modo !== 'ou') {
    throw new HttpError(400, 'Parâmetro modo deve ser "e" ou "ou".');
  }

  if (conditions.length === 0) return {};
  if (modo === 'ou') return { $or: conditions };
  return conditions.length === 1 ? conditions[0] : { $and: conditions };
}
