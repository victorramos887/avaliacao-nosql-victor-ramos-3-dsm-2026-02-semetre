import mongoose, { FilterQuery, UpdateQuery } from 'mongoose';
import { Category } from '../models/category.model';
import { Product } from '../models/product.model';
import { HttpError } from '../utils/http-error';
import { buildProductFilter as buildFilter } from '../utils/query-builders';
import { parsePagination } from '../utils/pagination';

const PRODUCT_FIELDS = [
  'nome',
  'descricao',
  'preco',
  'estoque',
  'ativo',
  'categoriaId',
  'tags',
] as const;

function assertPlainObject(data: unknown): asserts data is Record<string, unknown> {
  if (typeof data !== 'object' || data === null || Array.isArray(data)) {
    throw new HttpError(400, 'Corpo da requisição deve ser um objeto JSON.');
  }
}

function assertOnlyAllowedFields(data: Record<string, unknown>, allowed: readonly string[]): void {
  const allowedSet = new Set(allowed);
  for (const field of Object.keys(data)) {
    if (!allowedSet.has(field)) {
      throw new HttpError(400, `Campo não permitido: ${field}.`);
    }
  }
}

function assertObjectId(value: unknown, field = 'id'): asserts value is string {
  if (typeof value !== 'string' || !mongoose.isValidObjectId(value)) {
    throw new HttpError(400, `${field} inválido.`);
  }
}

async function assertCategoryExists(categoriaId: unknown): Promise<void> {
  assertObjectId(categoriaId, 'categoriaId');
  const exists = await Category.exists({ _id: categoriaId });
  if (!exists) {
    throw new HttpError(400, 'Categoria informada não existe.');
  }
}

function validateProductPayload(data: Record<string, unknown>, partial = false): void {
  if (!partial || data.nome !== undefined) {
    if (
      typeof data.nome !== 'string' ||
      data.nome.trim().length < 2 ||
      data.nome.trim().length > 100
    ) {
      throw new HttpError(400, 'nome é obrigatório e deve ter entre 2 e 100 caracteres.');
    }
  }

  if (data.descricao !== undefined) {
    if (typeof data.descricao !== 'string' || data.descricao.trim().length > 500) {
      throw new HttpError(400, 'descricao deve ter no máximo 500 caracteres.');
    }
  }

  if (!partial || data.preco !== undefined) {
    if (typeof data.preco !== 'number' || !Number.isFinite(data.preco) || data.preco < 0) {
      throw new HttpError(400, 'preco é obrigatório e deve ser um número maior ou igual a zero.');
    }
  }

  if (!partial || data.estoque !== undefined) {
    if (typeof data.estoque !== 'number' || !Number.isInteger(data.estoque) || data.estoque < 0) {
      throw new HttpError(400, 'estoque é obrigatório e deve ser um inteiro maior ou igual a zero.');
    }
  }

  if (data.ativo !== undefined && typeof data.ativo !== 'boolean') {
    throw new HttpError(400, 'ativo deve ser um valor booleano.');
  }

  if (!partial || data.categoriaId !== undefined) {
    if (typeof data.categoriaId !== 'string' || !mongoose.isValidObjectId(data.categoriaId)) {
      throw new HttpError(400, 'categoriaId é obrigatório e deve ser um ObjectId válido.');
    }
  }

  if (data.tags !== undefined) {
    if (
      !Array.isArray(data.tags) ||
      data.tags.some((tag) => typeof tag !== 'string' || tag.trim().length === 0)
    ) {
      throw new HttpError(400, 'tags deve ser um array de strings não vazias.');
    }
  }
}

function pickProductFields(data: Record<string, unknown>): Record<string, unknown> {
  const payload: Record<string, unknown> = {};
  for (const field of PRODUCT_FIELDS) {
    if (data[field] !== undefined) payload[field] = data[field];
  }
  return payload;
}

export async function createProduct(data: Record<string, unknown>) {
  assertPlainObject(data);
  assertOnlyAllowedFields(data, PRODUCT_FIELDS);
  validateProductPayload(data);
  await assertCategoryExists(data.categoriaId);
  return Product.create(pickProductFields(data));
}

export async function getProductById(id: string) {
  assertObjectId(id);
  const product = await Product.findById(id);
  if (!product) {
    throw new HttpError(404, 'Produto não encontrado.');
  }
  return product;
}

export function buildProductFilter(query: Record<string, unknown>): FilterQuery<unknown> {
  return buildFilter(query);
}

export async function updateProduct(id: string, data: Record<string, unknown>) {
  assertObjectId(id);
  assertPlainObject(data);
  assertOnlyAllowedFields(data, [...PRODUCT_FIELDS, 'estoqueDelta']);
  validateProductPayload(data, true);

  if (data.estoque !== undefined && data.estoqueDelta !== undefined) {
    throw new HttpError(400, 'Informe estoque ou estoqueDelta, não ambos.');
  }

  if (data.categoriaId !== undefined) {
    await assertCategoryExists(data.categoriaId);
  }

  const update: UpdateQuery<unknown> = {};
  const fieldsToSet = pickProductFields(data);
  if (Object.keys(fieldsToSet).length > 0) {
    update.$set = fieldsToSet;
  }

  if (data.estoqueDelta !== undefined) {
    const delta = data.estoqueDelta;
    if (typeof delta !== 'number' || !Number.isInteger(delta)) {
      throw new HttpError(400, 'estoqueDelta deve ser um número inteiro.');
    }
    const current = await Product.findById(id);
    if (!current) {
      throw new HttpError(404, 'Produto não encontrado.');
    }
    if (current.estoque + delta < 0) {
      throw new HttpError(400, 'Estoque não pode ficar negativo.');
    }
    update.$inc = { estoque: delta };
  }

  if (!update.$set && !update.$inc) {
    throw new HttpError(400, 'Nenhum campo válido informado para atualização.');
  }

  const updated = await Product.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  });
  if (!updated) {
    throw new HttpError(404, 'Produto não encontrado.');
  }
  return updated;
}

export async function deleteProduct(id: string) {
  assertObjectId(id);
  const product = await Product.findByIdAndUpdate(
    id,
    { $set: { ativo: false } },
    { new: true, runValidators: true },
  );
  if (!product) {
    throw new HttpError(404, 'Produto não encontrado.');
  }
  return product;
}

export async function listProducts(query: Record<string, unknown>) {
  const filter = buildFilter(query);

  const pageParam = query.page;
  const limitParam = query.limit;
  if (pageParam !== undefined && typeof pageParam !== 'string') {
    throw new HttpError(400, 'page deve ser um valor único.');
  }
  if (limitParam !== undefined && typeof limitParam !== 'string') {
    throw new HttpError(400, 'limit deve ser um valor único.');
  }

  const { page, limit, skip } = parsePagination(pageParam, limitParam);
  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);

  return {
    items,
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

export async function stockByCategory() {
  return Product.aggregate([
    { $match: { ativo: true } },
    {
      $group: {
        _id: '$categoriaId',
        quantidadeProdutos: { $sum: 1 },
        unidadesEstoque: { $sum: '$estoque' },
        valorTotalEstoque: { $sum: { $multiply: ['$preco', '$estoque'] } },
      },
    },
    {
      $lookup: {
        from: 'categories',
        localField: '_id',
        foreignField: '_id',
        as: 'categoria',
      },
    },
    { $unwind: '$categoria' },
    {
      $project: {
        _id: 0,
        categoriaId: '$_id',
        categoria: '$categoria.nome',
        quantidadeProdutos: 1,
        unidadesEstoque: 1,
        valorTotalEstoque: 1,
      },
    },
    { $sort: { valorTotalEstoque: -1, categoria: 1 } },
  ]);
}
