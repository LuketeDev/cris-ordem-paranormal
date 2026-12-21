# Catálogos em JSON

Os registros editáveis ficam nestes arquivos:

- `ritual-catalog.json`: rituais.
- `ability-catalog.json`: habilidades, poderes, trilhas e habilidades de origem.
- `item-catalog.json`: itens, armas, proteções, modificações e itens amaldiçoados.
- `origins.json`: origens disponíveis na criação de agentes.

Os arquivos `.ts` correspondentes são adaptadores tipados: preservam as funções e os contratos usados pela interface. Não cadastre entradas neles.

## Como adicionar registros

Adicione um novo objeto ao array JSON, respeitando exatamente os nomes dos campos e os valores aceitos pelo registro-modelo existente. Mantenha `id`/`catalogId` únicos. Não remova propriedades opcionais sem confirmar antes se o formulário ou a ficha as utiliza.

Os catálogos são carregados no build do frontend. Alterações nos JSON exigem um novo build/deploy para chegar aos usuários; não são uma edição remota em tempo real.
