# Gabriel MP

| Arquivo | O que é |
|---|---|
| `gabriel-mp.mjs` | Motor do ChatGPT, V.02, sem alterações (só o `export` no fim). **Candidato a oficial, aguarda o ok do Gabriel** |
| `textura.js` | Ponte para os cenários 3D: `createGabriel(THREE)` devolve `{mesh, draw(estado)}`, igual ao `stick.js` |
| `gabriel.js`, `folha.mjs`, `folha.png`, `cena-teste.png`, `teste-andando.mp4` | Versão do Claude (V2). Sai se a do ChatGPT for aprovada |

## Regras

- O desenho tem um dono só: mudança em `gabriel-mp.mjs` é pedida ao ChatGPT e entra como versão nova. Não editar aqui.
- Objetos (martelo etc.) são desenhados por fora, no 2º argumento de `draw(estado, extra)`, na posição passada em `target`.
- Dentro do carro, usar `crop: 'bust'`, senão as pernas aparecem embaixo.
- **Não usar a mão `point` virada para cima:** parece o dedo do meio. De lado está certa.
- Usar um `id` por personagem quando houver mais de um na mesma página SVG.

## Teste feito em 22/12/2026

9.900 combinações de expressão, roupa, óculos, ângulo e ação: sem erro e sempre o mesmo desenho. SVG contra textura: 0,004% de pixels diferentes
no pior de 6 casos, 2,5 ms por quadro.
