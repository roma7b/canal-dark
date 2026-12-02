# Guia: vídeos curtos em motion 2.5D feitos com código

Como produzir Reels/Shorts verticais no estilo "bonequinho 2.5D": personagens 2D desenhados em código dentro de um mundo 3D de desenho animado, câmera sempre em movimento, narração rápida, legenda palavra por palavra e som sincronizado com cada palavra. Tudo é gerado por código, com um agente de IA de programação (como o Claude Code) fazendo o trabalho pesado.

O guia cobre dois formatos que usam o mesmo motor:

- **História com protagonista:** um caso real contado do começo ao fim, com reviravolta e desfecho na última palavra. É o formato principal.
- **Lista no globo:** um voo contínuo sobre um globo de satélite, com bandeiras recortadas no formato dos países e personagens em pé no mapa. É a variante.

---

## 1. Como funciona, em uma frase

Cada vídeo é **uma página web** que desenha o quadro do segundo `t` (`render(t)`). Um navegador sem interface abre a página, pede quadro por quadro e entrega as imagens ao `ffmpeg`, que monta o vídeo. A narração vem com o tempo de cada palavra, e tudo o que acontece na tela (ação, câmera, legenda, som) é amarrado a esses tempos.

Por isso:
- **Trocar a voz re-sincroniza o vídeo inteiro**, sem editar nada à mão.
- **Qualquer quadro pode ser renderizado de novo** e sai sempre igual.
- **Não existe timeline de editor:** a "edição" é o código.

---

## 2. Ferramentas

| Ferramenta | Para quê |
|---|---|
| Agente de programação (ex.: Claude Code) | Escreve e ajusta todo o código, revisa os quadros, checa fatos |
| Node.js 20+ e **three.js** | O mundo 3D e a página do vídeo |
| **Playwright + Chromium** | Abre a página sem interface e captura quadro a quadro |
| **ffmpeg** | Monta o vídeo, mistura o áudio, mede o volume |
| **ElevenLabs** (API) | Narração com o tempo de cada caractere |
| Python (opcional) | Gerar efeitos e trilha por código e masterizar |
| esbuild (opcional) | Juntar a página em um único HTML |

Os assets precisam ter licença clara. Bons pontos de partida, todos livres:
- **NASA Blue Marble:** imagem de satélite, domínio público.
- **Natural Earth / world-atlas:** contornos de países, domínio público.
- **us-atlas:** estados americanos, Census, domínio público.
- **flag-icons:** bandeiras em SVG, licença MIT.

---

## 3. O fluxo completo

| # | Etapa | Resultado |
|---|---|---|
| 1 | Escolher a história e **checar os fatos** | Tabela "afirmação → fonte" |
| 2 | Escrever o roteiro, **uma frase por linha** | `narracao.md` |
| 3 | Gerar a narração com timestamps | `narracao.mp3` + `words.json` |
| 4 | Ajustar o ritmo (cortar silêncios, acelerar) | `narracao-fit.wav` + `fit-words.json` |
| 5 | Desenhar personagens e cenários | Módulos de personagem e de mundo |
| 6 | Amarrar ação, câmera e legenda às palavras | `main.js` + `timeline.json` |
| 7 | **Folha de revisão** com quadros em cada beat | `review.png` |
| 8 | Corrigir e repetir o passo 7 até ficar limpo | — |
| 9 | Trilha e efeitos amarrados às mesmas palavras | `sfx.wav` |
| 10 | Render final 1080×1920 30 fps | `video-silent.mp4` |
| 11 | Mixagem, master em −14 LUFS e mux | `video.mp4` |
| 12 | Capa, legenda do post e comentário fixado | `capa.png` + `post.md` |

---

## 4. Roteiro

### Números que funcionam
- **Duração:** 50 a 70 segundos.
- **Velocidade da narração:** **3,4 a 3,6 palavras por segundo**, rápida e sem respiros longos.
- **Tamanho:** de 180 a 230 palavras em inglês (em português, um pouco menos).
- **Pausas:** nenhuma acima de ~0,25 s entre palavras.

### Estrutura da história
| Tempo | Função | Exemplo de frase |
|---|---|---|
| 0–4 s | **Gancho paradoxal**: uma frase que parece não fazer sentido | "Ele deixou mil libras para a cidade… e proibiu que gastassem por 200 anos." |
| 4–10 s | **Contexto e o que está em jogo** | Quem, onde, quando |
| 10–20 s | **Alguém duvida** ou existe um risco | "Era para ser piada." |
| 20–40 s | **Escalada**: três passos que aumentam a tensão | O tempo passa, tudo dá errado |
| ~70% | **A pergunta que segura até o fim** | "Então… o que sobrou?" |
| final | **Explicação curta** e **desfecho na última palavra** | O número, a revelação |

Regras:
- **Uma frase vira uma imagem.** Se a frase não dá para encenar, reescreva.
- **O personagem faz exatamente o que o narrador diz, na palavra certa.**
- **Termine no clímax.** Nada de "segue para mais" nem pedido de comentário: o vídeo acaba no número ou na revelação. No Facebook, rever o vídeo não conta como visualização paga, então o loop não é meta.
- **O desfecho fica para a última palavra.** Nem a legenda do post nem a capa entregam a resposta.

### Formato lista (variante)
- Um fato por frase, sempre com a mesma fórmula ("O país mais ___ é ___").
- **O gancho quebra um mito:** "Quem tem mais pirâmides não é o Egito."
- Duplas de opostos, como o país mais baixo seguido do mais alto.
- O final é o recorde mais surpreendente, prometido no começo ("fique até o último"). Nada de pedir comentário.

### Fatos
- Cada número tem fonte. Monte a tabela "afirmação → fonte" **antes** de gerar a voz.
- Se as fontes divergem, deixe o detalhe de fora ou use "cerca de" e "mais de".
- Valores que mudam (preço de ação, cripto, população) são datados no roteiro.

---

## 5. Narração

1. **Uma requisição por frase**, mandando junto a frase anterior e a seguinte como contexto (`previous_text` / `next_text`). Narrações longas numa requisição só tendem a ficar robóticas no final.
2. Use o endpoint **com timestamps**. Ele devolve o áudio e o tempo de cada caractere:

```bash
curl -s -X POST "https://api.elevenlabs.io/v1/text-to-speech/$VOICE_ID/with-timestamps?output_format=mp3_44100_128" \
  -H "xi-api-key: $ELEVEN_API_KEY" -H "Content-Type: application/json" \
  -d '{"text":"He owned ten percent of Apple.","model_id":"eleven_multilingual_v2","language_code":"en",
       "voice_settings":{"stability":0.4,"similarity_boost":0.75,"style":0.3,"use_speaker_boost":true,"speed":1.1}}'
```

3. **Juntar caracteres em palavras:** um espaço fecha a palavra. Guarde `{w, a, b, line}`, ou seja, palavra, início, fim e número da frase.
4. **Ajustar o ritmo:**
   - Corte o meio de todo silêncio maior que **0,22 s**.
   - Acelere com `atempo=1.12`, que muda a velocidade sem mudar o tom.
   - **Recalcule os tempos das palavras** com a mesma conta: tempo novo = (tempo − silêncio cortado antes dele) ÷ 1,12.
5. Configurações que funcionaram bem para uma voz masculina americana de "contador de causos": `speed 1.1`, `stability 0.4`, `style 0.3`.

---

## 6. Personagens

### Aparência
- **Cabeça grande e redonda**, cor creme (`#fbf6ec`), contorno grosso cor tinta (`#1d1b2e`), com uns 12 px num canvas de 512×768.
- **Corpo em formato de feijão**, mais estreito em cima, com **listras verticais sutis** (16% de opacidade) para dar textura.
- **Braços e pernas de palito** pretos, mãos de bolinha e um pezinho virado para frente.
- **Rosto mínimo:** olhos ovais pretos com brilho, sobrancelhas grossas e boca de traço.
- **O que diferencia cada personagem:** cabelo, chapéu, barba, bigode, óculos e a roupa (gravata, colete, avental, capuz, vestido).

### Expressões (é aqui que mora a vida)
`neutral` · `grin` (boca aberta com dentes e bochecha rosada) · `laugh` · `smug` (pálpebra meio fechada e sorriso de lado) · `shock` (olho branco grande ⊙ e boca em "o") · `worried` (gota de suor) · `angry` (sobrancelha em V) · `sad` · `think` · `bored` · `serious` · `closed`.

- **Troque a expressão a cada 0,5 a 1 s.**
- **Pisque a cada ~3 s:** `frac((t + fase) / 3.3) < 0.05`.
- **Quem fala mexe a boca:** `talk = 0.5 + 0.5·sin(t·20)`.

### Como implementar
- O personagem é um `<canvas>` que vira textura de um plano no 3D (*billboard*), sempre virado para a câmera.
- `draw(state)` é **pura**: o mesmo estado gera sempre o mesmo desenho. O estado tem `expr, blink, talk, lookX/lookY, armL/armR` (ângulos de ombro e cotovelo), `propL/propR` (objeto na mão), `walk`, `lean`, `squash` e `tilt`.
- **Objetos na mão** são desenhados no próprio canvas: livro, pena, saco de dinheiro, maço de notas, certificado, celular, caneca.
- **Altura no mundo:** ~1,9 unidades. O centro do rosto fica a **~1,45** do chão, e é para lá que a câmera mira nos closes.

```js
// plano com os pés em y = 0, textura = canvas do personagem
const geo = new THREE.PlaneGeometry(4 / 3, 2);
geo.translate(0, 1 - (2 * (768 - 748)) / 768, 0);
const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide}));
// a cada quadro: virar para a câmera
mesh.rotation.y = Math.atan2(camera.position.x - mesh.position.x, camera.position.z - mesh.position.z);
```

---

## 7. Mundo 3D

- **Material toon com 3 tons**: `MeshToonMaterial` com um `gradientMap` de 3 pixels.
- **Contorno de desenho** em todo objeto 3D, feito com a técnica do **casco invertido**: uma cópia da malha, empurrada para fora pelas normais e renderizada só pelo lado de trás (`BackSide`) na cor tinta.
- **Fachadas, placas, quadros e telas** são canvas pintados, como janelas acesas, tijolos e letreiros. É barato e fica bonito.
- **Céu em gradiente** (canvas 8×256 como `scene.background`), mais neblina da cor do horizonte para dar profundidade.
- **Brilhos** (lâmpada, vela, baú aberto) são *sprites* com gradiente radial e blending aditivo. Não use bloom: ele come detalhe.
- **Objetos complicados viram recorte 2D em pé**, como pirâmide, vaca, castelo, montanha, bomba de gasolina e balão de fala. São desenhados em canvas, com contorno tinta, e ficam virados para a câmera, como os personagens. Visto de cima, um cone 3D vira uma "pedrinha", e o recorte 2D continua legível.
- **Moedas e partículas** usam `InstancedMesh`, com as posições calculadas a partir de `t`. Uma explosão de moedas, por exemplo: `y = y0 + v·τ − 4,9·τ²`.
- **Paleta quente**, e só um elemento de destaque por cena.

---

## 8. Câmera

Números de referência:
- **No máximo ~10% de quadros quase parados.** O maior trecho parado não passa de **0,5 s**.
- **Poucos cortes secos:** um a cada 6–8 s, em média. O resto das trocas é a câmera **voando** de um ponto para outro.

Movimentos e quando usar:
| Movimento | Quando |
|---|---|
| Aproximação lenta no rosto | Diálogo, tensão |
| Subida aérea (grua) | Palavras de escala: "10 mil", "100 anos depois" |
| Aproximação rápida | Palavra de revelação |
| Corte para o objeto em close | Explicação ("dentro do baú…") |
| Afastar no final | O número final, com a cena inteira |

Implementação:
- **Keyframes** no formato `[t, posição xyz, alvo xyz, fov]`, com os tempos tirados das palavras. Interpole com *easeInOutCubic*.
- **Tremor leve sempre ligado:** `x += 0.03·sin(0.9t)`, `y += 0.02·sin(1.3t + 1)`.

**Enquadramento vertical (9:16):**
- O topo do quadro é cortado no feed: **nada de texto nos primeiros ~18%** (até ~350 px de 1920).
- O rosto fica logo abaixo dessa faixa.
- A legenda fica a **~71–75% da altura** (caixa começando em ~1360 px), acima da faixa de baixo onde o app mostra nome e legenda do post.
- Os rótulos de número ficam a **~20% da altura** e nunca em cima de um rosto.
- Nada importante a menos de ~120 px da borda direita, onde ficam os botões.

---

## 9. Legenda

- **Uma palavra por vez.** Palavras de até 3 letras vão junto com a seguinte ("the bomb", "it up").
- **Visual:**
  - Fonte bem grossa (Inter Black), uns 100 px num quadro de 1080 de largura.
  - Branca, com contorno de ~20 px cor tinta e sombra deslocada para baixo.
  - Posicionada a **~71–75% da altura**.
- **Palavras-chave em amarelo:** números, nomes, a palavra da revelação.
- **Animação:** "pop" de 0,1 s (escala de 0,75 para 1 com *easeOutBack*). A legenda entra 0,04 s antes da palavra.
- **Renderize como HTML por cima do canvas**, não dentro do 3D, para o texto sair nítido.

---

## 10. Som

- **Trilha:** um *pad* suave com acordes e um **arpejo dedilhado em colcheias**, para dar movimento.
  - A trilha **some** na pergunta dos 70%, deixando só um tique-taque, e volta depois.
- **Efeitos amarrados aos eventos:**
  - *whoosh* em cada corte ou movimento grande de câmera;
  - *pop* quando um elemento aparece (subindo o tom numa sequência);
  - tilintar de moedas nas palavras de dinheiro;
  - **um único riser** terminando no clímax e **um único impacto** na palavra final.
- **Mixagem:** voz normalizada em −16 LUFS e a trilha ~12 dB abaixo da voz.
- **Master final:** **−14 LUFS**, true peak −1,5 dB, LRA de 2 a 3 LU, volume constante como o dos vídeos virais.

```bash
ffmpeg -i voz.wav -af "loudnorm=I=-16:TP=-2:LRA=7" -ac 2 voz-norm.wav
ffmpeg -i voz-norm.wav -i sfx.wav -filter_complex \
  "[1:a]volume=-12dB[b];[0:a][b]amix=inputs=2:normalize=0:duration=longest,loudnorm=I=-14:TP=-1.5:LRA=9[out]" \
  -map "[out]" -ar 48000 mix.wav
```

---

## 11. Render

- **O contrato da página:** a página expõe `render(t)` e **não usa** `Math.random()` solto, `Date` nem estado guardado entre quadros.
  - Para aleatoriedade, use um gerador com semente, sorteado na montagem da cena.
  - Qualquer coisa que se mova por regra própria é simulada uma vez no início e só lida em `render(t)`.
- **A captura:** Playwright abre a página em **1080×1920** e chama `render(t)` para cada quadro de 1/30 s. Os screenshots vão por *pipe* para o `ffmpeg`:

```js
const ff = spawn('ffmpeg', ['-y', '-f', 'image2pipe', '-framerate', '30', '-i', '-', '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', 'video-silent.mp4']);
for (let f = 0; f < Math.round(duracao * 30); f++) {
  await page.evaluate((t) => window.SIM.render(t), f / 30);
  ff.stdin.write(await page.screenshot({type: 'png'}));
}
ff.stdin.end();
```

- **O mux final:**

```bash
ffmpeg -i video-silent.mp4 -i mix.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -movflags +faststart -shortest video.mp4
```

- **Tempo de render:** depende da máquina. Sem GPU, uma cena média leva de 0,3 a 0,7 s por quadro. Faça as revisões em meia resolução e só o render final em resolução cheia.

---

## 12. Revisão (obrigatória)

Antes do render final, gere uma **folha de contato** com um quadro em cada beat (a cada fala e a cada evento) e olhe tile por tile:

- [ ] O **quadro 0 já é forte**: personagem, cor, objeto de destaque. Ele vira a miniatura.
- [ ] Cada quadro tem **um foco só**.
- [ ] O rosto não está cortado e não está embaixo da legenda.
- [ ] Rótulos e números não cobrem rosto nem objeto principal.
- [ ] Nada estourado de brilho e nenhum objeto se perdendo no fundo. Bandeira escura no mar escuro, por exemplo, precisa de borda clara.
- [ ] A ação acontece **na palavra** certa.
- [ ] A câmera não fica parada mais de meio segundo.
- [ ] O texto é legível num celular, mesmo na miniatura.

Depois do render, faça uma folha do **arquivo final** (1 quadro por segundo) e confira o volume (−14 LUFS). Se puder, transcreva a mistura final com uma ferramenta de fala para texto: se a transcrição sai perfeita, a música não está cobrindo a voz.

---

## 13. Variante: lista no globo de satélite

- **Globo:** esfera com a textura de satélite (equiretangular), material com luz suave, um **contorno tinta na silhueta** (casco invertido) e um brilho de atmosfera.
  - Quanto maior a resolução da imagem, mais perto a câmera pode chegar. Com 4096 px, países pequenos ficam borrados.
- **País em destaque:**
  1. Recorte a **bandeira no formato do país** num canvas.
  2. Desenhe uma **borda branca larga por fora** e o **contorno tinta** por cima, efeito de adesivo.
  3. Aplique esse canvas num pedaço de esfera um pouco maior que o globo, que **sobe** com *easeOutBack* quando o nome é dito, com uma sombra borrada embaixo.
  4. Corrija a proporção da bandeira pela latitude (esticando por 1/cos(lat)) para ela não ficar achatada.
- **Países muito pequenos:** use uma bandeira num mastro em pé.
- **Câmera:** keyframes em latitude, longitude e distância, com interpolação esférica (*slerp*) e um **"salto"** (a câmera se afasta no meio) quando a viagem é longa.
  - O país fica um pouco acima do centro da tela.
- **Personagens e recortes em pé no mapa:** a orientação usa o "para cima" **da tela**, não a normal da superfície, para eles nunca aparecerem tortos ou de cabeça para baixo.
- **Números** no terço superior, como rótulo de tela.
- **Final:** todas as bandeiras sobem juntas enquanto a câmera se afasta e o narrador faz a pergunta.

---

## 14. Publicação

- **Capa:**
  - Um quadro **limpo**, sem legenda (renderize com o overlay desligado).
  - Título grande em duas linhas, com contorno tinta. Ele **provoca sem entregar**: "QUEM TEM MAIS PIRÂMIDES NÃO É O EGITO?", e não a resposta.
- **Legenda do post:** curta, entre 10 e 50 caracteres, uma afirmação (sem pergunta) e 2 a 5 hashtags.
- **Nada de pedir engajamento:** "comente A ou B", "marque um amigo", "qual devemos fazer a seguir?" e parecidos são tratados como *engagement bait* pela Meta e derrubam alcance. Um comentário do próprio perfil pode trazer um fato extra, nunca uma pergunta.
- **Público:** veja nos dados do post de que países vem a audiência e adapte (idioma, unidades, temas locais).
- **Medir:** olhe **tempo médio de visualização e curva de retenção**, não só views.
  - Para comparar formatos, **intercale** (história, lista, história…), poste em horários parecidos e só conclua depois de vários vídeos.
  - Em geral, **história com protagonista retém mais do que lista de fatos soltos**.

---

## 15. Cuidados

- **Originalidade:** crie personagens e mundo próprios.
  - Use outros vídeos como referência de **ritmo e estrutura**, nunca copiando personagens, cenários ou artes de outro criador.
  - Repostar vídeos alheios derruba alcance e monetização nas plataformas.
- **Marcas:** cite a marca na narração se a história pede, mas não desenhe logos.
- **Pessoas reais:** retrate figuras públicas de forma fiel aos fatos, sem inventar falas. Citação, só com fonte.
- **Dinheiro:** conteúdo educativo, sem recomendar ativos específicos e sem prometer ganhos.
- **Licenças:** use apenas assets de domínio público ou com licença aberta e confira os termos de cada um.

---

## 16. Pedidos prontos para o agente de IA

**Novo vídeo de história:**
> Quero um vídeo vertical de 55–65 s, em inglês, no estilo 2.5D: personagens 2D em canvas, como billboards num mundo 3D toon com contorno, câmera sempre em movimento e legenda de uma palavra. História: [tema]. Primeiro pesquise e me mostre os fatos com fontes. Depois escreva o roteiro, uma frase por linha, na estrutura gancho paradoxal → contexto → dúvida → escalada → pergunta aos 70% → desfecho na última palavra, com ~3,5 palavras por segundo.

**Montagem:**
> Gere a narração com timestamps (uma requisição por frase), corte silêncios acima de 0,22 s e acelere 1,12×. Monte as cenas amarrando cada ação, movimento de câmera e legenda às palavras. Gere uma folha de revisão com um quadro em cada beat e corrija até passar no checklist.

**Finalização:**
> Faça a trilha (pad + arpejo, some na pergunta de virada) e os efeitos amarrados às palavras. Mixe com a voz em destaque e masterize em −14 LUFS. Renderize em 1080×1920, 30 fps. Entregue o vídeo, uma capa (quadro limpo + título que provoca sem entregar) e a legenda curta do post.
