import { describe, expect, it } from 'vitest';
import { buildProductFilter } from '../src/utils/query-builders';

describe('buildProductFilter', () => {
  it('aplica igualdade booleana', () => {
    expect(buildProductFilter({ ativo: 'true' })).toEqual({ ativo: true });
  });

  it('aplica comparação e intervalo', () => {
    expect(buildProductFilter({ estoqueMax: '10', precoMin: '100', precoMax: '500' })).toEqual({
      $and: [{ estoque: { $lte: 10 } }, { preco: { $gte: 100, $lte: 500 } }],
    });
  });

  it('escapa caracteres especiais da regex', () => {
    const filter = buildProductFilter({ termo: '.*' }) as {
      $or: Array<{ nome: RegExp }>;
    };
    expect(filter.$or[0].nome.test('qualquer texto')).toBe(false);
    expect(filter.$or[0].nome.test('.*')).toBe(true);
  });

  it('combina condições com $or quando modo=ou', () => {
    expect(buildProductFilter({ ativo: 'true', precoMin: '100', modo: 'ou' })).toEqual({
      $or: [{ ativo: true }, { preco: { $gte: 100 } }],
    });
  });

  it('usa $exists em somenteComDescricao', () => {
    expect(buildProductFilter({ somenteComDescricao: 'true' })).toEqual({
      descricao: { $exists: true },
    });
  });

  it('recusa parâmetros não permitidos', () => {
    expect(() => buildProductFilter({ $where: '1' })).toThrow('Parâmetro não permitido');
  });

  it('recusa termo acima do limite', () => {
    expect(() => buildProductFilter({ termo: 'a'.repeat(51) })).toThrow('no máximo 50');
  });
});
