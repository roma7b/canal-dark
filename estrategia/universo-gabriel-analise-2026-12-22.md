# Universo animado do Gabriel MP: análise crítica (22/12/2026)

Resposta ao documento "Estudos, resultados e proposta de evolução do perfil". Só análise; nada foi desenvolvido.
Contas refeitas com o CSV de 21/12 (42 reels) e com o painel de 28 dias.

## Conclusão

O personagem vale a pena, mas como camada barata sobre vídeos que já seguram o público. Ele não resolve o problema atual, que é distribuição:
100% de quem viu o carro afundando não seguia o perfil, então mais seguidores não trazem mais alcance por si só.
Ordem recomendada: (1) responder com vídeos ao que o público do carro pediu, (2) testar o personagem na versão mais simples possível,
(3) só construir a biblioteca se o teste passar.

## O que os números corrigem no diagnóstico

| Afirmação | O que os dados mostram |
|---|---|
| "Queda após Sinking Cars" | A queda começou antes: três reels do mesmo dia 15, publicados antes dele, já tinham parado em 229 a 271 impressões |
| "Reações caíram de 8 para 0,78 por reel" | Por mil espectadores foram 4,6 antes, 4,6 no carro e 5,9 depois. As pessoas reagem igual; o que caiu foi quantas viram |
| "Audiência americana mais velha" | É a audiência de um vídeo. Desfibrilador teve 73% entre 25 e 44 anos e 37% do Reino Unido. O perfil ainda não tem um público, cada vídeo encontra o seu |
| "Metade do público é britânica" (dito por mim em 21/12) | Era verdade em 13/12. O carro trouxe 55,7% dos EUA. A tomada britânica teve mais americanos (31,5%) que britânicos (14,8%): o tema não define o país |
| Participação, como no vídeo do aeroporto | Lá é filmagem real, com aviões de verdade para identificar. Animação não tem isso. O equivalente nosso é o detalhe técnico que o especialista corrige |

### O funil dos 28 dias (inferência, a conferir no painel)

105 mil pessoas → 65,5 mil passam de 3 s (62%) → 51,7 mil contam como qualificadas (49%).
As 94 mil não qualificadas fecham se somarmos ~47 mil que saem antes de 5 s e ~41 mil reproduções repetidas. Se for isso, **replay não paga**: ajuda a
distribuir, mas o dinheiro vem de gente nova que passa de 5 s. Quem passa de 3 s quase sempre qualifica (79%). O gargalo são os 3 primeiros segundos.

### Comparação com as outras operações

| | Ganho por mil views | Engajamento | Seguidores por mil views |
|---|---|---|---|
| Gabriel MP | US$ 0,11 | 0,5% | não medido |
| Brena & Lucas | US$ 0,41 | 3,8% | 1,1 |
| Fernando Castro | ? | ? | 27 |

O melhor argumento a favor do personagem é o Fernando: converte ~24 vezes mais que a operação do irmão. Mas lá ele é o assunto. Num vídeo
educativo ele seria o ator. São papéis diferentes, e o resultado não se transfere sozinho.

## Direção artística

- **Função:** é quem acredita no mito. Confiante, faz a coisa errada, e o vídeo mostra a certa. O narrador continua sendo a voz séria.
- **Três marcas, não dez:** cabelo para trás, barba e armação preta grossa. Reconhecível em 100 px e em silhueta.
- **Lente transparente.** Wayfarer escuro esconde os olhos, que fazem a emoção. Óculos escuro só como piada.
- **O cabelo nunca desmancha**, por pior que seja o desastre. É a piada recorrente e combina "old money" com "azarado".
- **Cores tiradas da foto do perfil** (barba, óculos azul-petróleo, laranja), para o avatar, a grade e o personagem serem a mesma pessoa.
- **Elenco de apoio:** o gato e o boneco de neve já funcionam. O gato pode ficar tão reconhecível quanto ele.
- **Limite:** ele não morre nem se machuca de verdade em tema de segurança.

## Técnica: uma fonte só

1. `personagem/gabriel/gabriel.svg`: peças separadas com nome e pivô (cabeça, cabelo, barba, armação, olhos, pupilas, sobrancelhas, bocas, tronco, braços, mãos, pernas).
2. `rig.json`: pivôs, ordem, limites, cores, espessura do traço. `expressoes.json`: 8 expressões. `poses.json`: 8 poses.
3. `referencia.png`: folha com ângulos, expressões e silhueta.
4. Teste de igualdade: a mesma pose desenhada pelos dois lados e comparada por sobreposição.
5. Versão travada (v1). Um só responsável por mudar; os outros pedem.

Do meu lado, o SVG entra no lugar do desenho atual (`sims/franklin/stick.js`) e fica dentro dos cenários 3D, como hoje.
**Exatamente igual só é possível se o ChatGPT também montar por código.** Se ele usa gerador de imagem ou vídeo, a folha de referência dá um personagem
parecido, que varia de cena para cena.
2D e 3D: um rig 2D dentro de cenário 3D atende aos dois. Um modelo 3D completo custa mais e tem rosto menos expressivo; não agora.

## Experimento (21 dias)

- Até 1 vídeo por dia, 16 no total: 8 com ele e 8 sem. O sorteio é feito antes, em pares do mesmo tipo (carro, casa, corpo, humor). Todos com 20 a 30 s.
- Versão simples dele: um visual, uma roupa, 8 expressões. Sem biblioteca.
- Medir em 48 h: % que passa de 3 s, % assistido, seguidores por mil espectadores (só nos que passarem de 1 mil), comentários que falam dele.
- **Adota** se a retenção não cair mais de 10 pontos e os seguidores por mil pelo menos dobrarem. **Para** se os 4 primeiros com ele ficarem abaixo de 25% assistido.
- Limite honesto: com 8 contra 8 só dá para enxergar diferença de ~14 pontos de retenção. O teste mostra se ele atrapalha, não prova que ajuda.

## Oportunidades perdidas

1. **Os comentários do carro são pauta pronta**: vidro laminado, martelo de emergência, Tesla sem energia, ordem das crianças. 46 mil pessoas viram e nunca houve parte 2.
2. **YouTube Shorts com os mesmos arquivos.** Se um vídeo travado no Facebook andar lá, o problema é distribuição; se travar nos dois, é o vídeo.
3. **Fixar o carro afundando** no topo do perfil.
4. **Juntar as duas frentes** em vez de dividir por IA: a situação do dia a dia (ideia do ChatGPT) com a explicação útil. O "cair dormindo" já é isso.
5. **Custo de oportunidade:** o Fernando fez 520 mil views em 6 dias. Se monetiza, merece comparação séria com este perfil antes de investir numa biblioteca aqui.

## Atualização (mesmo dia): respostas do Gabriel

- **Carro afundando:** 30 a 40 seguidores, o melhor do perfil. São ~0,5 por mil views (68,5 mil).
- **Fefe Castro:** página criada do zero, em português, com bio e rótulo dizendo que é personagem de IA. 21 mil seguidores. Não monetiza. Dois vídeos (278 mil e
  263 mil) fazem ~76% das views visíveis nos prints. Taxa de ~27 seguidores por mil views, cerca de 50 vezes a do carro.
- **ChatGPT produz por código.** Um SVG com peças e um JSON de poses dá exatamente o mesmo personagem nos dois lados.

### O que muda na recomendação

1. **Ele fala em primeira pessoa.** O Fernando converte porque é alguém olhando para a câmera e conversando, não só um rosto repetido. O personagem deixa de ser apenas
   a cobaia e passa a contar o que aconteceu com ele. Nicho, idioma e público são outros, então a taxa não vai se repetir; o mecanismo é o que se testa.
2. **Personagem e parte 2 do carro no mesmo vídeo.** Só um vídeo com alcance mede seguidores, e o carro é o único assunto que teve alcance e tem linha de base (0,5 por mil).
   Meta: 1,5 por mil ou mais, com pelo menos 5 mil views.
3. **Pedir a monetização do Fefe.** Na taxa do irmão (US$ 0,41 por mil), as ~714 mil views visíveis dariam perto de US$ 295; o perfil fez US$ 15,40 em 28 dias.
   É conta de ordem de grandeza: a taxa de outra página não é garantia.
