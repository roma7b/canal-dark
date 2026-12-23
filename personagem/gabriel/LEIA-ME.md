# Gabriel MP

| Arquivo | O que é |
|---|---|
| `gabriel-mp.mjs` | Motor do ChatGPT, **V.02.1**, sem alterações (só o `export` no fim). Enviado pelo Gabriel em 22/12/2026 |
| `textura.js` | Ponte para os cenários 3D: `createGabriel(THREE)` devolve `{mesh, draw(estado)}`, igual ao `stick.js` |
| `gabriel.js`, `folha.mjs`, `folha.png`, `cena-teste.png`, `teste-andando.mp4` | Versão do Claude (V2), aposentada. Não usar |

## Regras

- O desenho tem um dono só: mudança em `gabriel-mp.mjs` é pedida ao ChatGPT e entra como versão nova. Não editar aqui.
- Martelo, caneca e celular já vêm no motor (`hold`), com a mão em `target` e a inclinação em `propAngle`. Outros objetos são desenhados por fora, no 2º argumento de `draw(estado, extra)`.
- Gestos prontos: `gesture: 'wave' | 'shrug' | 'startle' | 'hammer' | 'peace'`. Mão aberta: `'open'`.
- Ao virar de costas, não parar entre 105° e 125° nem em 165°: são ângulos de passagem, com partes meio transparentes. Parar em 90°, 135° ou 180°.
- Dentro do carro, usar `crop: 'bust'`, senão as pernas aparecem embaixo.
- **Não usar a mão `point` virada para cima:** parece o dedo do meio. De lado está certa.
- Usar um `id` por personagem quando houver mais de um na mesma página SVG.

## Padrão dos vídeos (escolhido pelo Gabriel em 22/12/2026)

Ele conta e vive a história, em primeira pessoa; o conselho fala com quem assiste ("you"). A boca acompanha a voz:
`python3 scripts/mouth.py sims/<nome>` gera `boca.json`, e `talk()` em `sims/hammer/main.js` mostra como usar. Debaixo d'água a boca fica fechada.

No carro, ele dirige do lado esquerdo (Estados Unidos): a cena é montada com o bico para +x e a imagem é espelhada (`canvas.style.transform = 'scaleX(-1)'`);
textos dentro da cena levam `scale.x = -1`. Carro, fala e utilidades prontos em `sims/gabriel/kit.js`.

Outros personagens com o mesmo motor: `createFigure(THREE, Motor)` em `textura.js`; o 3º argumento de `draw` é desenhado atrás deles.
Os arquivos ficam em `personagem/familia/`, fora do git enquanto o repositório for público.

## Teste da V.02.1 (22/12/2026)

21.069 combinações de expressão, roupa, óculos, ângulo, ação, gesto e objeto: sem erro e sempre o mesmo desenho. De 0° a 90° e em 180° sai idêntica à V.02,
então nada já feito muda. SVG contra textura em 18 casos: 0,33% de pixels diferentes em 165°, no máximo 0,013% no resto. Martelo testado na cena do carro afundando: `teste-martelo.png`.
