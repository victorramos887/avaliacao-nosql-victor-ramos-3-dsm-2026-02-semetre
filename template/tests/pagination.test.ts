import { describe, expect, it } from 'vitest';
import { parsePagination } from '../src/utils/pagination';

describe('parsePagination', () => {
  it('usa page=1 e limit=10 por padrão', () => {
    expect(parsePagination()).toEqual({ page: 1, limit: 10, skip: 0 });
  });

  it('calcula o skip', () => {
    expect(parsePagination('3', '5')).toEqual({ page: 3, limit: 5, skip: 10 });
  });

  it('limita o máximo a 50', () => {
    expect(parsePagination('1', '100').limit).toBe(50);
  });

  it('recusa page inválida', () => {
    expect(() => parsePagination('0')).toThrow();
  });

  it('recusa limit inválido', () => {
    expect(() => parsePagination(undefined, 'abc')).toThrow();
  });
});
