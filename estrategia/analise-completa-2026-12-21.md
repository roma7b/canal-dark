# Análise completa do perfil: 21/12/2026

Base: 6 exportações do Insights (13 a 21/12), 42 reels, 21 fotos com texto e os vídeos que estão no repositório (os do GPT não estão, então deles só há números).
"Nossos" = os 18 cortes 3D publicados desde 09/12 (hidrante até correnteza).

## Resumo

1. O perfil depende de um vídeo: o carro afundando fez 47% das views (68,5 mil de 146,8 mil) e 71% do dinheiro (US$ 10,95 de US$ 15,49).
2. A retenção dos nossos vídeos caiu a cada lote, enquanto o volume subiu.
3. A partir de 15/12 o Facebook também passou a entregar menos para retenções parecidas. Há indício, não prova.
4. O lote 3 inteiro copiou a forma de um único acerto. Foi um erro de estratégia.
5. O ganho por view acompanha os segundos assistidos. Vídeo de 12 s quase não paga.

## 1. Retenção por lote (nossos 3D)

| Lote | Vídeos | Média assistida |
|---|---|---|
| Primeiros, feitos aos poucos | hidrante 50, elevador 50, abrigo 44, porta de avião 51 | 49% |
| Lote 1 (13/12, 6 vídeos em ~40 min) | porão 50, desfibrilador 49, trem 42, dutos 37, assalto 36, afogamento 31 | 41% |
| Lote 2 (15/12, 6 vídeos em ~3h20) | carro 78, tomada 45, quatro carros 32, janela 30, poste 27, ônibus 18 | 38% (30% sem o carro) |
| Lote 3 (17–18/12), só 2 publicados | incêndio 34, correnteza 24 | 29% |

Ressalva: os vídeos travados foram medidos em ~230 pessoas e os outros em ~5 mil. O público inicial pode reter menos por natureza,
então parte da queda pode vir de quem assistiu, não do vídeo.

## 2. Distribuição

O alcance cai em degraus: ~230, ~1 mil, ~5 mil e, uma vez, 46 mil impressões.

| | Passaram de 800 impressões |
|---|---|
| Reels desde 09/12 com 40% ou mais assistido | 12 de 13 |
| Reels desde 09/12 abaixo de 40% | 2 de 14 |

Mudança em 15/12, comparando só quem reteve 40% ou mais: antes, 8 de 9 passaram de 4 mil impressões; depois, 1 de 4 (p ≈ 0,05).
A amostra é pequena. O estudo anterior de hoje tratou isso como fato; o certo é "provável".

Não explicam o alcance: horário (correlação 0,05) e volume no dia (14/12 teve 4 reels, todos acima de 4 mil).

## 3. O que as medidas dos vídeos dizem

Movimento, cortes, brilho, cor e duração não têm relação com a retenção (todas as correlações entre −0,11 e 0,14, 20 vídeos).

Perigo já no frame 0 (classificação a olho, feita depois de ver o resultado): mediana 47% com perigo, 34% sem.
Mas afogamento (31%) e incêndio (34%) abrem com perigo e foram mal; porão (50%) e desfibrilador (49%) abrem calmos e foram bem.
É um indício fraco. Não garante que as aberturas refeitas hoje resolvam.

## 4. Defeitos de execução encontrados nos vídeos

| Vídeo | Defeito |
|---|---|
| Incêndio | O telhado é um triângulo marrom na frente da cena; o homem começa cortado na borda; metade do vídeo é escura demais |
| Ônibus | Letreiro "SCHOOL BUS" cortado dos dois lados; ~3 s de parede vazia; faixa do fundo atrás do título |
| Dutos | Boneco pequeno, com metade da tela preta |
| Quatro carros | ~2 s com tudo parado logo na abertura |
| Correnteza | A onda gigante parece uma fileira de pedras |
| Poste | A primeira frase já dá a resposta; não sobra curiosidade |
| Água fria (não publicado) | A respiração parecia um cone branco sólido (corrigido no mesmo dia) |

O carro afundando é o contrário: uma pessoa, um lugar, um problema, e a água subindo o tempo todo.

### Texto fora de sincronia com a voz (achado depois, ao fazer o vídeo do gelo)

O `scripts/voice_fit.py` descartava parte das pausas no áudio, mas contava com elas no tempo do texto. O texto corria à frente da voz,
e o atraso crescia até o fim do vídeo.

| Vídeo | Adiantamento do texto no fim |
|---|---|
| Ônibus | 1,1 s |
| Quatro carros | 1,0 s |
| Poste | 0,7 s |
| Carro, porta de avião, incêndio, afogamento, correnteza, tomada, janela | cerca de 0,2 s |
| Hidrante, elevador, porão, desfibrilador, trem, dutos, assalto | nenhum |

Os três piores são também os de pior retenção do lote 2 (18%, 32%, 27%), mas há vídeos fracos sem o defeito, então ele não explica tudo.
Corrigido no script, que agora para se voz e texto não baterem. Raio, terremoto, CO e água fria (0,6 a 0,9 s) foram refeitos antes de publicar.

## 5. Dinheiro

Entre os 14 reels com mais de 800 impressões, ganho por mil views e segundos assistidos andam juntos (correlação 0,88).

| Segundos assistidos | US$ por mil views |
|---|---|
| 4 a 7 s (vídeos de 11 a 13 s) | 0,003 a 0,02 |
| 7 a 9 s | 0,03 a 0,05 |
| 11 a 13 s | 0,08 a 0,11 |
| 19,5 s (carro) | 0,16 |

Exceção: "closed my eyes", 9,5 s assistidos e US$ 0,008; tem 12 s e é recente.
Na taxa do carro, US$ 100 pedem ~625 mil views, ou 9 vídeos iguais a ele.

## 6. Correções do que foi dito antes

- **Horário:** o CSV usa a hora do Pacífico. Brasília = CSV + 5 h. O carro saiu às 23h01, não às 18h01.
- **"78% assistido":** conta replays. É o tempo por pessoa, e cada pessoa viu o carro 1,48 vez. Por reprodução foram 52%.
- **"A barra subiu em 15/12":** provável, não certo.
- **"O problema é a abertura calma":** indício fraco (seção 3).
- **Público:** em 13/12, 49% era do Reino Unido e 4,6% dos EUA. Mesmo assim o lote 2 teve três temas muito americanos (poste, quatro carros, ônibus: 27%, 32%, 18%). **Corrigido em 22/12:** o carro afundando teve 55,7% de público dos EUA, então tema americano não era o erro; ver `universo-gabriel-analise-2026-12-22.md`.

## 7. Plano

1. Parar os lotes de 6. Um vídeo nosso por vez, com revisão do vídeo inteiro antes de entregar.
2. Ficar no assunto que funcionou: carro e emergência ao volante, em vez de seis assuntos diferentes. Três vídeos: derrapar no gelo, água de enchente na estrada, freio que falha.
3. Publicar o que está pronto nesta ordem: areia movediça (não aparece em nenhum CSV), raio no carro, terremoto, CO. Água fria já corrigida.
4. Final que emenda no começo, para ganhar replay.
5. Duração de 22 a 30 s. Os de 12 s servem só para testar alcance.
6. Fotos com texto: não voltar (21 fotos, 6 a 19 views cada, US$ 0).

**Como decidir:** se 2 dos 3 vídeos de carro passarem de 40% assistido e de 800 impressões, a linha continua. Se nenhum passar, o carro foi sorte
de tema, e o próximo teste é o visual (o desenho 2D dos testes do GPT contra o nosso 3D, com o mesmo roteiro).

**O que falta medir:** a curva de retenção do carro e da correnteza, a divisão seguidores/não seguidores de um vídeo travado e os países do carro.

## Limites

- Regras da Meta: as páginas oficiais não abrem nesta sessão; só foram lidos resumos de busca, na maioria de blogs.
- Os vídeos do GPT não foram vistos, só os números e um print.
- Um único viral não permite afirmar por que ele viralizou.
