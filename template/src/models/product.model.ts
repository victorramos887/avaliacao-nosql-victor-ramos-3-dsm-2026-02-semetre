import { Schema, model } from 'mongoose';

// A referência para Category demonstra o relacionamento referencing.
// Tags ficam embutidas no documento porque são pequenas e lidas junto com o produto.
const productSchema = new Schema(
  {
    nome: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
    descricao: { type: String, trim: true, maxlength: 500 },
    preco: { type: Number, required: true, min: 0 },
    estoque: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: 'estoque deve ser um número inteiro.',
      },
    },
    ativo: { type: Boolean, default: true },
    categoriaId: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
    tags: [{ type: String, trim: true }],
  },
  { timestamps: true },
);

// Consultas recorrentes por categoria e situação (produtos ativos de uma categoria).
productSchema.index({ categoriaId: 1, ativo: 1 });
// Apoia filtros por situação e faixa de preço usados na API e no explain.
productSchema.index({ ativo: 1, preco: 1 });

export const Product = model('Product', productSchema);
