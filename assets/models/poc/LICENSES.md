# Licença e Procedência dos Ativos 3D — Prova de Conceito (Marco 03)

Todos os modelos `.glb` abaixo são **ativos externos reais em escala métrica**, sob licença **CC0 1.0 Universal (Domínio Público)** — uso comercial, modificação e redistribuição integralmente liberados sem necessidade de atribuição obrigatória.

| Arquivo Local (Otimizado) | Modelo Original | Fonte Verificada | Licença | Tamanho Bruto → Otimizado | Dimensões Reais (m) | Triângulos | SHA-256 (Otimizado) |
|---|---|---|---|---|---|---|---|
| `poc-office-building.glb` | Three-storey office building (`three-storey-office-building-16b33ce5`) | [Innerscene 3D Parts Library](https://www.innerscene.com/tools/library/3d-parts/three-storey-office-building-16b33ce5) | CC0 1.0 Public Domain | 13,65 MB → **810 KB** (`-94%`) | `30,20 × 11,60 × 20,94 m` | 18.312 | `91c08fc8693720b2c8d145eddb5d911154113c92f7d36f7918ebfd3da7fed49c` |
| `poc-tower-crane.glb` | Tower crane (`tower-crane-898f1b82`) | [Innerscene 3D Parts Library](https://www.innerscene.com/tools/library/3d-parts/tower-crane-898f1b82) | CC0 1.0 Public Domain | 8,18 MB → **627 KB** (`-92%`) | `38,13 × 26,81 × 4,55 m` | 5.948 | `89e7cf028251470b51e2daee3f6002a7c1993bb7d443840acfc38b7b1cc2797e` |

## Pipeline de Otimização Aplicado
- Ferramenta: `@gltf-transform/cli` v4.5.1
- Etapas: `dedup`, `weld`, `prune`, `textureCompress` (PNG → WebP, máx. `512×512 px`), `join + flatten` (no edifício vizinho; na grua preservou-se a separação semântica de mastro estático vs. conjunto giratório de lança para articulação em tempo real sem dependências externas de decodificador WASM).
- Peso combinado dos 2 ativos PoC: **1,40 MB**.
