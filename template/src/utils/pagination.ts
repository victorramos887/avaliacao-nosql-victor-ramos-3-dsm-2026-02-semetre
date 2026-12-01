import { HttpError } from './http-error';

export interface PaginationParams {
  page: number;
  limit: number;
  skip: number;
}

const DEFAULT_PAGE = 1;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;

/** Valida page/limit, aplica o máximo de 50 e calcula o skip.
 * Paginação por cursor é preferível quando os dados mudam com frequência,
 * pois skip/limit pode repetir ou pular documentos entre páginas.
 */
export function parsePagination(page?: string, limit?: string): PaginationParams {
  const parsedPage = page === undefined ? DEFAULT_PAGE : Number(page);
  const parsedLimit = limit === undefined ? DEFAULT_LIMIT : Number(limit);

  if (!Number.isInteger(parsedPage) || parsedPage < 1) {
    throw new HttpError(400, 'page deve ser um número inteiro maior ou igual a 1.');
  }
  if (!Number.isInteger(parsedLimit) || parsedLimit < 1) {
    throw new HttpError(400, 'limit deve ser um número inteiro maior ou igual a 1.');
  }

  const safeLimit = Math.min(parsedLimit, MAX_LIMIT);
  return { page: parsedPage, limit: safeLimit, skip: (parsedPage - 1) * safeLimit };
}
