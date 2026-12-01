# Evidências do estudante

Nome: Victor Ramos
Turma: 3º DSM
Data: 30/11/2026

## 1. API e CRUD

Base URL utilizada: `http://localhost:3000`

- Health check: `GET /api/health` → HTTP 200
  ```json
  { "status": "ok", "database": true }
  ```
- POST: `POST /api/products` com nome `Monitor 24 Avaliação`, preço `899.90`, estoque `10`, categoria `Periféricos` e tags `["monitor", "fullhd"]` → HTTP 201, documento criado com `_id` `6b0e0d826c7129b5b96c43ff` e timestamps.
- GET por ID: `GET /api/products/6b0e0d826c7129b5b96c43ff` → HTTP 200 com o documento criado.
- PATCH: `PATCH /api/products/6b0e0d826c7129b5b96c43ff` com `{"preco":950,"estoqueDelta":-2,"descricao":"Monitor atualizado"}` → HTTP 200; preço passou para `950`, estoque de `10` para `8` via `$inc` e descrição atualizada via `$set`.
- DELETE: `DELETE /api/products/6b0e0d826c7129b5b96c43ff` → HTTP 200; o documento foi preservado com `ativo: false` (desativação lógica).
- Casos de erro:
  - `POST` com preço negativo → HTTP 400.
  - `POST` com `categoriaId` inexistente → HTTP 400.
  - `GET` com ID inválido (`/api/products/abc`) → HTTP 400.
  - `GET` com ObjectId inexistente → HTTP 404.
  - `PATCH` com `estoqueDelta` que deixaria o estoque negativo → HTTP 400.

## 2. Operadores

- Igualdade: `GET /api/products?ativo=true` → 12 produtos ativos.
- Comparação: `GET /api/products?estoqueMax=10` → 9 produtos com estoque ≤ 10 (`$lte`).
- Intervalo: `GET /api/products?precoMin=100&precoMax=500` → 6 produtos (`$gte` e `$lte`).
- Regex: `GET /api/products?termo=usb` → 5 produtos encontrados em nome, descrição ou tags (regex escapada e case-insensitive).
- Operadores lógicos:
  - `GET /api/products?ativo=true&precoMin=100` (modo padrão `e`) → 9 produtos (`$and`).
  - `GET /api/products?ativo=true&precoMin=100&modo=ou` → 15 produtos (`$or`).
- Existência: `GET /api/products?somenteComDescricao=true` → 16 produtos (`$exists: true`).
- Segurança de filtros: `GET /api/products?$where=1` → HTTP 400, pois o parâmetro não está na lista permitida.
- Regex maliciosa: `GET /api/products?termo=.*` → 0 resultados, pois os caracteres especiais são escapados.

## 3. Paginação e aggregation

- `GET /api/products?page=1&limit=5` → `page: 1`, `limit: 5`, `total: 16`, `totalPages: 4`.
- `GET /api/products?limit=100` → `limit: 50` (máximo aplicado), `total: 16`, `totalPages: 1`.
- Ordenação estável por `createdAt: -1` e `_id: -1`.

Resultado de `GET /api/reports/stock-by-category` (produtos ativos):

```json
[
  { "categoria": "Informática", "quantidadeProdutos": 3, "unidadesEstoque": 16, "valorTotalEstoque": 66500 },
  { "categoria": "Armazenamento", "quantidadeProdutos": 3, "unidadesEstoque": 91, "valorTotalEstoque": 18380 },
  { "categoria": "Periféricos", "quantidadeProdutos": 3, "unidadesEstoque": 62, "valorTotalEstoque": 14959 },
  { "categoria": "Áudio", "quantidadeProdutos": 3, "unidadesEstoque": 46, "valorTotalEstoque": 6947.5 }
]
```

Pipeline utilizado: `$match` (ativo true), `$group` (contagem, soma de estoque e soma de `preco * estoque`), `$lookup` com `categories`, `$unwind`, `$project` e `$sort` por valor total.

## 4. Segurança e monitoramento

- Como as credenciais são protegidas: a URI fica somente no arquivo `.env`, que está listado no `.gitignore`; o código e os logs não exibem a URI.
- Validações/filtros permitidos: o corpo aceita apenas os campos `nome`, `descricao`, `preco`, `estoque`, `ativo`, `categoriaId`, `tags` (e `estoqueDelta` no PATCH); os filtros usam uma lista permitida de parâmetros e operadores construídos no servidor. Operadores arbitrários como `$where` são recusados.
- IDs são validados como ObjectId; erros de validação retornam HTTP 400 e o handler central não devolve stack trace.
- Índices criados: `{ categoriaId: 1, ativo: 1 }` e `{ ativo: 1, preco: 1 }`.

Explain executado no mongosh:

```javascript
db.products.find({
  ativo: true,
  preco: { $gte: 100, $lte: 1000 }
}).explain("executionStats")
```

Valores observados:

- `executionTimeMillis`: 0
- `totalDocsExamined`: 6
- `totalKeysExamined`: 6
- `nReturned`: 6
- Plano: `IXSCAN` usando o índice `ativo_1_preco_1`, seguido de `FETCH`.

O índice reduz o trabalho da consulta porque o MongoDB localiza apenas as chaves que satisfazem `ativo` e a faixa de `preco`, em vez de varrer a coleção inteira.

## 5. Backup e restauração

- Comando de backup (executado no container MongoDB):
  ```bash
  mongodump --uri="mongodb://127.0.0.1:27017/avaliacao_nosql_dsm" --out="/tmp/backup_avaliacao"
  ```
  Resultado: 17 documentos de `products` e 4 de `categories` exportados.
- Comando de restauração em outro banco de teste:
  ```bash
  mongorestore --uri="mongodb://127.0.0.1:27017/avaliacao_nosql_dsm_restore" /tmp/backup_avaliacao/avaliacao_nosql_dsm
  ```
  Resultado: 21 documentos restaurados com sucesso e 0 falhas; índices recriados.
- Como confirmei a restauração:
  ```javascript
  use avaliacao_nosql_dsm_restore
  db.categories.countDocuments() // 4
  db.products.countDocuments()   // 17
  db.products.findOne({}, { nome: 1, preco: 1, estoque: 1, _id: 0 })
  // { nome: "Notebook Pro", preco: 4200, estoque: 8 }
  ```
