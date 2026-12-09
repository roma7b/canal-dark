# Missão 1: auditoria, referências e conceitos para o público dos EUA

Relatório de 9 dez 2026, preparado para Gabriel (aprovação), ChatGPT (estratégia) e Mister Muse (métricas).
Nada foi produzido, publicado ou comprado. As decisões pedidas estão no fim.

---

## Resumo em 10 linhas

1. **Os maiores virais de IA de 2025–26 tiveram como principal motor a pergunta "isso é real?"** Foi o caso dos coelhos na cama elástica, do canguru no aeroporto e da ponte de vidro. Esse motor está fora, pela sua regra e pela regra de rótulo da Meta. A boa notícia é que os dados mostram outros cinco motores honestos que também chegam a milhões (seção 2.2).
2. **Os cinco motores honestos são:**
   - "Formato americano conhecido + um elemento impossível", em vez de vídeo que se passa por real.
   - Personagem recorrente.
   - Revelação de um mecanismo escondido.
   - Colocar o espectador na escolha.
   - Nostalgia com detalhes para procurar.
3. **Temos produção gratuita e precisa para as linhas A e C:** maquetes 3D programáticas (three.js, já funcionando em `sims/` e no kit stickman). A linha B precisa de vídeo de IA, que custa créditos.
4. **Créditos:** a conta Higgsfield tem 78. Um vídeo de 10 s custa de 10 a 15 créditos nos modelos baratos. Com as tentativas que falham, isso dá 2 a 3 vídeos de IA prontos. A cota da ElevenLabs está quase esgotada até amanhã, mas os formatos novos dispensam narração.
5. **Correção importante:** o PLAYBOOK que escrevi em 8 dez mandava terminar com "Comment 1 for HERO, 2 for CRIMINAL". A Meta classifica isso como *engagement bait* e rebaixa o post. Já corrigi. Pergunta no gancho pode; pedir comentário, não.
6. **Rótulo de IA:** a Meta pode exigir rótulo em vídeo fotorrealista feito com IA e prevê penalidade para quem não rotula quando é exigido. Num caso documentado, um vídeo com o rótulo "AI content" fez 77 milhões de views no Facebook. O rótulo não matou o alcance.
7. **Monetização:** a Meta (mar/2026) está premiando conteúdo original, tempo assistido e views qualificadas. Ela rebaixa conteúdo reaproveitado de outros. Conteúdo de IA original é permitido.
8. **Conta da meta financeira:** no RPM total do seu irmão (US$ 0,41 por mil views), US$ 1.000/mês exigem cerca de 2,4 milhões de views/mês. Hoje estamos em US$ 0,06 por mil.
9. **20 conceitos** (8 A, 8 B, 4 C) estão na seção 3. **Os 5 que recomendo testar primeiro** estão na seção 4, com roteiro, prompt, textos, legenda e hipótese.
10. **Ordem sugerida:** produzir primeiro os 3 testes que custam quase zero (hidrante, abrigo de tornado, casa de 1985). Depois, com sua autorização de créditos, os 2 de IA (guaxinins e esquilo).

---

## Etapa 1: auditoria técnica

### 1.1 O que já temos

| Ferramenta | O que faz | Custo por vídeo | Estado |
|---|---|---|---|
| **Remotion** (`src/`) | Motion 2D: texto, gráficos, legendas, transições | zero | maduro |
| **sims/** (three.js → captura quadro a quadro, 60 fps) | 3D programático: máquinas, cortes, câmera voando, física simples | zero | maduro: transat, ba9, vesna, juliane e outros |
| **Kit stickman** (`stickman/`, React Three Fiber) | Personagens 3D cartoon com expressões e ações, cidade, mercado, bonde; câmera automática; checagem automática de oclusão | zero | maduro: 4 vídeos |
| **Motor de som** (`sfx/`) | Efeitos e trilha procedurais, masterização em −14 LUFS | zero | maduro |
| **Revisão por quadros** (contact sheets) | Checagem visual antes de entregar | zero | maduro |
| **Higgsfield** (MCP conectado) | Imagem e vídeo de IA: Seedance, Kling, Veo 3.1, MiniMax, Wan, Grok etc. | créditos | **78 créditos**, plano Basic |
| **ElevenLabs** (credencial conectada) | Narração em inglês | caracteres | **Starter: 30.116 de 30.881 usados**; renova em 10 dez às 16h07 BRT |
| `docs/fluxo-video-ia.md` | Nosso checklist de vídeo com IA (quadros inicial/final, prompt em 7 partes) | — | pronto |

**Custo medido agora no Higgsfield** (cotação, nada gerado):

| Item | Créditos |
|---|---|
| Imagem 9:16 (GPT Image 2.6) | 0,75 |
| Vídeo 10 s 720p: Seedance 2.0 Mini | 10 |
| Vídeo 10 s 720p: Grok Video 1.5 Lite | 10 |
| Vídeo 8 s: Veo 3.1 Lite | 12 |
| Vídeo 10 s: Kling 4.0 Flash | 15 |
| Vídeo 10 s 1080p com áudio: MAGI-2 | 25 |
| Vídeo 10 s 720p: Seedance 2.5 (o modelo padrão "auto") | **70**, evitar |

Os pacotes avulsos são de 500, 1.000, 2.000 e 4.000 créditos. Não abri a página de preços para não entrar em fluxo de compra. O valor em dólar aparece na sua conta.

### 1.2 Limites técnicos

- **Vídeo de IA erra:** texto dentro da imagem, mãos com objetos pequenos, multidões, espelhos, várias ações seguidas e consistência entre clipes. Tudo isso está documentado no nosso `fluxo-video-ia.md`. A física com muitos elementos interagindo (o que faz o vídeo da pista do seu irmão funcionar) é justamente o ponto fraco.
- **3D programático aqui roda sem placa de vídeo.** Um vídeo de 45 s no kit stickman leva cerca de 1 h para renderizar em Full HD. Um de 15–20 s leva cerca de 20–30 min. Está bom para 2 vídeos por dia.
- **O estilo do 3D programático é limpo e "maquete"**, não fotorrealista. Para fotorrealismo, a saída é usar IA ou misturar as duas coisas.
- **Eu não ouço áudio nem vejo movimento:** reviso por quadros extraídos. Ritmo e naturalidade precisam do seu olho.
- **Não tenho acesso às métricas do Facebook.** Isso é com o Muse.
- **A rede desta sessão bloqueia alguns sites.** Não consegui abrir as páginas de murtajil.com, postreadygo.com, alici.ai, transparency.meta.com e about.fb.com. Li o conteúdo delas pelos resumos da busca. Dá para liberar em Network access, nas configurações do ambiente, se quiser leitura completa.

### 1.3 Método de produção por linha

| Linha | Método recomendado | Por quê | Custo |
|---|---|---|---|
| **A: arquitetura e invenções** | **Maquete isométrica em corte, programática** (three.js; bonecos do kit stickman quando houver pessoas). Opcional: 1 imagem de IA fotorrealista de abertura. | O mecanismo sai exato. Corte com muitos detalhes faz a pessoa "investigar", como no vídeo da pista. O visual fica diferente dos timelapses de bunker de IA, um gênero já lotado (ref. 20). | ~0 |
| **B: humor e situações inesperadas** | **Vídeo de IA**, 1 tomada de 6–10 s com câmera fixa e 1 ação. Placar, texto e rótulo entram em código. | Só a IA faz animal fotorrealista. Uma tomada só é onde ela erra menos. | 10–15 créditos por tentativa |
| **C: engenharia e curiosidades** | **Corte 3D programático** ("kit de corte" reaproveitável: material transparente, plano de corte, vista explodida, rótulos). | A precisão técnica é obrigatória, e programático não inventa peça. Cada episódio novo é só um modelo novo. | 0 |

### 1.4 O que dá para fazer sem gastar nada

Toda a linha C, toda a linha A em versão maquete, e qualquer animação com os bonecos do kit. A linha B não dá: precisa de créditos.

### 1.5 Facilidade de repetição (do mais para o menos escalável)

1. **Linha C programática:** depois do kit de corte pronto (cerca de 1 dia de trabalho), cada objeto novo leva algumas horas. Resultado previsível, custo zero.
2. **Linha A maquete:** reaproveita casa, garagem, quintal e bonecos. Cada conceito novo é um mecanismo novo.
3. **Linha B de IA:** cada vídeo é uma loteria (2–3 tentativas) e o custo cresce junto com o volume. Escala bem só com um personagem recorrente e um prompt-base fixo.

### 1.6 Regras da Meta que mudam o que fazemos

| Regra | O que diz | Consequência para nós |
|---|---|---|
| **Engagement bait** | A Meta rebaixa posts que pedem explicitamente votos, comentários, compartilhamentos, marcações ou curtidas. As categorias citadas são vote, react, share, tag e comment baiting. Contas reincidentes perdem mais alcance. ([Meta](https://transparency.meta.com/en-gb/features/approach-to-ranking/content-distribution-guidelines/engagement-bait), [2017](https://about.fb.com/news/2017/12/news-feed-fyi-fighting-engagement-bait-on-facebook/)) | Nada de "comment 1 or 2", "type YES", "tag someone". O conteúdo precisa dar o motivo para comentar. **PLAYBOOK corrigido.** |
| **Originalidade** (mar/2026) | Conteúdo produzido pelo criador conta como original. Reagir, juntar clipes ou narrar vídeo alheio é rebaixado, e a reincidência pode desmonetizar. A Meta diz que views de Reels originais dobraram no 2º semestre de 2025. ([Meta](https://about.fb.com/news/2026/03/rewarding-original-creators-on-facebook/)) | Tudo nosso é original. Nunca usar trechos de terceiros. |
| **Creator Fast Track** (mar/2026) | Mais peso para engajamento profundo, tempo assistido e views qualificadas. ([Meta](https://about.fb.com/news/2026/03/creator-fast-track-grow-your-audience-earn-money-on-facebook/)) | Vídeo curto que dá vontade de ver de novo (loop) e um final que recompensa quem assistiu até o fim. |
| **Rótulo de IA** | A Meta pode exigir o rótulo de IA em vídeo fotorrealista ou áudio realista e prevê penalidade para quem não rotula. Cartoon não precisa. ([Meta](https://transparency.meta.com/governance/tracking-impact/labeling-ai-content)) | Ativar o rótulo de IA ao postar B1, B2 e A8, e escrever "AI" na legenda. |

### 1.7 Conta de dinheiro

| | Views | Receita | Receita por mil views |
|---|---|---|---|
| Seu perfil (dezembro) | 6.578 | US$ 0,39 | **US$ 0,06** |
| Brena & Lucas (28 dias) | 22 milhões | US$ 9.086,85 | **US$ 0,41** |

- **Meta de US$ 1.000/mês** no RPM do seu irmão: cerca de 2,4 milhões de views/mês, ou 80 mil por dia.
- **A diferença de quase 7× no RPM** provavelmente vem do país da audiência, do volume de views qualificadas e do tamanho dos vídeos. O Muse precisa confirmar isso com os dados por país.
- **Referência externa:** na China, um criador de micronovela de gato com IA diz ganhar US$ 170–280 por vídeo de mais de 10 milhões de views ([SCMP](https://www.scmp.com/news/people-culture/article/3313925/chinas-ai-generated-pet-dramas-take-internet-storm-one-amassing-100-million-views)). Viralizar não garante receita: a plataforma e o país pesam mais.

---

## Etapa 2: banco de referências

### 2.0 Como ler esta tabela

- **Nenhuma métrica abaixo foi conferida por mim diretamente no contador da plataforma.** O Facebook, o Instagram e o TikTok não abrem nesta sessão. Esse é o trabalho de verificação que proponho para o Muse.
- **Confiança de cada métrica:**
  - **R** = reportada por imprensa, fact-checker ou rastreador independente.
  - **V** = reportada pelo vendedor de uma ferramenta ou pelo próprio criador (baixa confiança).
  - **P** = dado próprio (seu ou do seu irmão).
- O link aponta para a fonte da métrica. Quando o link do vídeo original não aparece, é porque a fonte não o publica.
- Duração é "n/d" quando a fonte não informa.

### 2.1 Tabela

**IA, humor e situações (linha B)**

| # | Referência | Plataforma, data | Métricas (fonte) | Conf. | Técnica e evidência de IA | Discussão gerada | Replicável? |
|---|---|---|---|---|---|---|---|
| 1 | Coelhos na cama elástica, @rachelthecatlovers | TikTok, 27/07/2025 | 183 mi → ~229 mi views ([PetaPixel](https://petapixel.com/2025/07/31/people-are-falling-for-an-ai-video-of-bunnies-bouncing-on-a-trampoline), [KYM](https://knowyourmeme.com/memes/ai-bunnies-jumping-on-a-trampoline-video)) | R | Imita câmera noturna fixa; ~10 s; coelho some no meio do pulo ([Lead Stories](https://leadstories.com/hoax-alert/2025/07/fact-check-bunnies-trampoline-video.html)) | "É real?", fofura | A estrutura sim (câmera fixa, 1 ação). O engano não. Baixa complexidade, ~10–15 créditos, **risco alto sem rótulo** |
| 2 | Canguru de apoio emocional, Infinite Unreality | Instagram, mai/2025 | Repost no X: 41 mi em 1 dia ([KYM](https://amp.knowyourmeme.com/memes/emotional-support-kangaroo-rejected-entry-to-plane)) ou 74 mi ([PetaPixel](https://petapixel.com/2025/05/30/ai-video-of-emotional-support-kangaroo-on-a-plane-fools-everyone)); o perfil fazia ~10 mi views/dia ([Dazed](https://www.dazeddigital.com/art-photography/article/66973/1/infinite-unreality-how-ai-kangaroo-tricked-internet-artificial-intelligence-art)) | R | "95% IA" segundo o autor; aeroporto, diálogo | Real?, humor, cultura do "animal de apoio" | Situação cotidiana + animal: sim. Média complexidade. Risco: virou boato quando repostado sem rótulo |
| 3 | Torre humana, Acro Nation | **Facebook**, 2025 | 77 mi views, 1,9 mi reações, 22,7 mil comentários em ~19 h, **com rótulo "AI content"** ([EURweb](https://eurweb.com/ai-human-tower/)) | R (fonte única) | Espetáculo impossível, ~30 s | Espanto, "como?" | Prova que **o rótulo não matou o alcance no FB**. Média complexidade |
| 4 | Mulher com pedra na ponte de vidro, Stjepan Covic | **Facebook**, jul/2025 | Repost no X: 15,7 mi em 5 dias ([KYM](https://knowyourmeme.com/memes/ai-lady-with-rock-breaking-glass-bridge)) | R | IA ([Lead Stories](https://leadstories.com/hoax-alert/2025/07/fact-check-glass-bridge-collapses-woman-falling-rock.html)) | Gente acreditando; zombaria com "boomers" | **Não replicar**: mostra que o público mais velho do FB cai em fake, e isso queima a reputação de quem posta |
| 5 | Ursos em "câmera de porta", @globalhiking | IG e FB, out/2025 | Várias peças desmentidas ([Lead Stories](https://leadstories.com/hoax-alert/2025/10/fact-check-fake-ring-doorbell-camera-video-of-dog-bringing-a-bear-home-onto-porch.html)) | R (sem views) | Série de falsa vigilância | Real? | Evitar a estética de câmera de segurança: é o gênero mais associado a engano |
| 6 | Animais no salto olímpico | TikTok e IG, jun–jul/2025 | Gato: 70 mi (Filmora); cão: 79 mi e 4,3 mi curtidas ([Easy-Peasy](https://easy-peasy.ai/blog/how-we-created-a-79-million-view-dog-olympics-video-using-ai-a-step-by-step-guide)) | V | Hailuo 02 ([TechRadar](https://www.techradar.com/computing/artificial-intelligence/forget-virtual-pets-the-next-ai-video-craze-is-cats-doing-olympic-diving-and-its-all-thanks-to-this-new-google-veo-3-rival)); narração de transmissão esportiva | Humor, notas, "meu gato faria" | **Mecanismo "formato conhecido + impossível"**: alto potencial. Baixa complexidade |
| 7 | Fruit Love Island, @ai.cinema021 | TikTok, mar/2026 | ~300 mi views na série, 10 mi+ por episódio, 3,1 mi seguidores em 9 dias ([the-decoder](https://the-decoder.com/ai-generated-dating-show-pulls-10-million-views-per-episode-on-tiktok/), [Wikipedia](https://en.wikipedia.org/wiki/Fruit_Love_Island)) | R | Série de IA que parodia um reality show | Torcida, teorias, "time X" | Paródia de formato + série: forte. Complexidade alta (personagens consistentes). Acabou após assédio ([Gizmodo](https://gizmodo.com/whatever-just-happened-with-fruit-love-island-nobody-won-2000739498)) |
| 8 | Micronovelas de gato ("Super Cat Dad" e outras) | TikTok e Douyin, 2025–26 | ~200 mi views em 6 meses, 1 mi seguidores ([Rolling Stone IT](https://www.rollingstone.it/cultura/societa/ce-chi-guarda-micro-drama-ai-con-protagonisti-animali-che-parlano-e-ce-chi-mente/1023523/)); US$ 170–280 por vídeo de 10 mi ([SCMP](https://www.scmp.com/news/people-culture/article/3313925/chinas-ai-generated-pet-dramas-take-internet-storm-one-amassing-100-million-views)) | R | Série emotiva < 1 min | Emoção, "próximo episódio" | Personagem recorrente: sim. Complexidade alta |
| 9 | Vlogs do Pé Grande (@bigfootvlogs, Big Yowie) | TikTok e IG, mai/2025+ | 676 mil curtidas em 1 mês ([KYM](https://knowyourmeme.com/memes/ai-vlogs)); Big Yowie ~500 mil seguidores somados ([Kapwing](https://www.kapwing.com/resources/what-it-takes-to-make-viral-ai-video-content-we-asked-bigfoot/)) | R e V | Veo 3, selfie-vlog de 8 s | Humor, bordões | Personagem impossível + formato vlog: forte. Baixa complexidade |
| 10 | Podcast de cachorros (Goldie & Frenchie, DogPack) | IG e TikTok, 2025 | 1 mi+ seguidores; clipes de ~8 s em Veo 3 ([The Hustle](https://thehustle.co/news/how-mans-best-friend-became-mans-favorite-podcaster)) | R | Formato podcast + animal | Donos de cão se identificam | Paródia de formato + personagens fixos: sim |
| 11 | Granny Spills (vovó de IA) | IG e TikTok, 2025 | ~1 mi seguidores no IG em ~1 mês, ~2 mi depois; patrocínios ([Bloomberg](https://www.bloomberg.com/news/newsletters/2025-10-23/ai-creators-are-already-taking-over-social-platforms-and-getting-paid)) | R e V | Personagem humano fotorrealista | Conselhos, humor | Personagem: sim. Mas um humano fotorrealista exige muito cuidado com o rótulo |
| 12 | Podcast de bebês de IA | TikTok, 2025 | Vídeo top com 11 mi ([Dexerto](https://jamtest.dexerto.com/tiktok/tiktokers-are-using-ai-to-turn-your-favorite-podcasters-into-babies-3194360)) | R | Usa voz e imagem de celebridades | Cringe vs fofo | **Não replicar** (direito de imagem) |
| 13 | ASMR de fruta de vidro | TikTok e IG, 2025 | 57 mil posts em #glassfruit ([Kapwing](https://www.kapwing.com/resources/ai-asmr-the-most-liked-and-hated-ai-sounds-on-social-media/)); clipe de faca em vidro com 5,3 mi em 11 dias ([KYM](https://knowyourmeme.com/memes/ai-asmr)) | R | Loop sensorial | Pouca conversa | Gênero saturado, pouco comentário |
| 14 | Papagaio reagindo a bolo de pássaro | TikTok, 2025 | 91 mi views ([AOL/People](https://www.aol.com/lifestyle/parrots-dramatic-reaction-woman-cutting-171320629.html)) | R | IA **não confirmada** | Real?, humor | Reação expressiva de animal. Só serve de referência de mecanismo |
| 15 | The Funny World (papagaios) | **Facebook**, n/d | 33 mi views em 1 semana; seu documento cita 26,9 mi, 3.787 comentários e 35 mil compartilhamentos ([Murtajil](https://murtajil.com/)) | **V** (vendedor) | Página reformulada; detalhes não publicados | Humor | Mecanismo plausível, métrica fraca. O Muse pode conferir |
| 16 | Guaxinim dançarino, @hugh.yellownine | IG, 2025–26 | ~600–850 curtidas por post ([alici.ai](https://alici.ai/formulas/media/hugh-yellownine/661acfb0-68e1-541b-9fd1-baee291a3bf7-merengue-raccoon-ai-video)) | V | Kling motion control | Pouca | **Contraexemplo**: personagem recorrente sem situação forte não decola |
| 17 | Páginas de animais de IA: Animal Wonderland, Unique World | **Facebook** | 290 mil e 70 mil seguidores ([FB](https://www.facebook.com/AnimalWL/), [FB](https://www.facebook.com/uniqueworldai/)) | R (snapshot) | Reels de animais de IA | n/d | Mostra que o nicho existe no FB. O Muse pode medir |
| 18 | Montagens de nostalgia dos anos 80 com IA | IG → **Facebook**, set–nov/2025 | Uma montagem com 600 mil+ curtidas (AFP, [The Star](https://www.thestar.com.my/tech/tech-news/2025/11/25/fake-ai-videos-have-a-new-generation-loving-1980s-life)); críticas ([404 Media](https://www.404media.co/80s-nostalgia-ai-slop-is-boomerfying-the-masses-for-a-past-that-never-existed/)) | R | Imagens e vídeos de época | **Lembranças pessoais**, emoção; críticas de "passado idealizado" | Mecanismo forte para o público mais velho do FB. Exige exatidão de época |

**Arquitetura, invenções e conceitos (linha A)**

| # | Referência | Plataforma, data | Métricas (fonte) | Conf. | Técnica | Discussão | Replicável? |
|---|---|---|---|---|---|---|---|
| 19 | Hidden Home 3D (@hiddenhome.3d) | IG, 2025–26 | 3,9 mi ([postreadygo](https://www.postreadygo.com/playbooks)); seu documento cita ~29 mi e 3,8 mi | V | Buraco no quintal vira piscina, bunker etc.; 1 palavra de legenda | Custo, segurança, "eu quero" | Sim, com visual próprio. Média complexidade |
| 20 | Timelapses de bunker de IA (not_your_basic_build, cairo_ia, aicenturyclips) | IG, YT e TikTok, 2025–26 | aicenturyclips: 13 mil curtidas, 3,5 mil comentários ([alici.ai](https://alici.ai/formulas/media/aicenturyclips/266e1a98-0f5c-516f-9cab-4107a983f27b-how-to-make-viral-bunker-timelapse-ai-video)) | V | Quadros-chave de IA + vídeo | "Quanto custa", "e a umidade?" | **Gênero lotado**: precisamos de um visual diferente |
| 21 | Ben Myhre (arquitetura conceitual com IA) | IG, 2024 | 500 mil+ seguidores (NYT via [WRAL](https://wraltechwire.com/?p=227458)) | R | Imagens fotorrealistas de casas impossíveis | "Onde fica?", desejo | Estático; serve de referência estética |
| 22 | Rune Visions (murais gigantes de IA) | IG, n/d | 474.519 curtidas, 5.316 comentários no post "Let it Spill" ([alici.ai](https://alici.ai/formulas/media/rune-visions/120a06ff-9f79-5239-a51a-69a2c6bd3a70-rune-visions-giant-building-mural-ai-art)) | V | Escala surreal na rua | Interpretações | Média complexidade; menos conversa |
| 23 | @semigenius ("ideia burra" contada a sério, em 3D) | IG, n/d | 3,4 mi views, 836 comentários, **194 mil compartilhamentos** ([postreadygo](https://www.postreadygo.com/playbooks/claude-deadpan-dumb-idea-reels)) | V | 3D simples; o guia sugere three.js | "Genial ou idiota", marcar amigos | **Invenção absurda tratada a sério** gera muito compartilhamento. Baixa complexidade |

**Explicadores 3D e participação (linha C e formatos de apoio)**

| # | Referência | Plataforma, data | Métricas (fonte) | Conf. | Técnica | Discussão | Replicável? |
|---|---|---|---|---|---|---|---|
| 24 | See Through Works | IG, n/d | 37,8 mi views, 522 mil curtidas, 1.333 comentários, 73 mil compartilhamentos (seu documento; índice da [postreadygo](https://www.postreadygo.com/playbooks)) | V | Explicador 3D de 18 s: 1 objeto, 1 mistério, modelo transparente | "Eu sempre quis saber", correções | **Muito replicável com nosso 3D.** Média complexidade, custo zero |
| 25 | Jared Owen | YouTube | 4,4 mi inscritos, ~530–550 mi views em ~120 vídeos ([Social Blade](https://socialblade.com/youtube/c/jaredowen)) | R | 3D em Blender, "how it works" atemporal | Curiosidade, profissionais comentando | Prova que o tema rende de forma sustentada, e não por sorte |
| 26 | Animagraffs | YouTube | 1,9 mi inscritos, 174,8 mi views em 47 vídeos ([socialcounts](https://socialcounts.org/youtube-live-subscriber-count/UCnZeeKO8qVdtkrA4-uKhtTw)) | R | Cortes 3D detalhados | idem | idem |
| 27 | MetaBallStudios | YouTube | ~1,9 mi inscritos, ~509 mi views ([youtubers.me](https://us.youtubers.me/metaballstudios/youtuber-stats)) | R | Comparações de tamanho em 3D | "Faltou X", rankings | Programático puro: muito replicável |
| 28 | Andreas Wannerstedt | IG | ~760 mil seguidores ([Starngage](https://starngage.com/plus/es/influencers/instagram/wannerstedt)) | R | Loops 3D satisfatórios | Pouca conversa | Bom para retenção, fraco em comentários |
| 29 | @noirfilmsanimations (mini-histórias em blocos) | IG, n/d | 6,7 mi views, 577 mil curtidas, 2.962 comentários, 90,8 mil compartilhamentos ([postreadygo](https://www.postreadygo.com/playbooks/claude-blocky-mini-story-reels)) | V | 3D estilizado simples | Humor | Mostra que 3D simples não impede viralizar |
| 30 | @notsurvivable.pov ("POV: you fall into…"), @miniworldsim ("choose one"), @stickocalypse_shorts | IG, n/d | 64,6 mi, 20,1 mi e 19,1 mi ([índice postreadygo](https://www.postreadygo.com/playbooks)) | V | Simulação programática | **O espectador escolhe ou se coloca na cena** | Comentário sem precisar pedir. Encaixa no nosso `sims/` |
| 31 | Gergely Dudás (Dudolf), "ache o panda" | **Facebook**, 2015 → hoje | Viral mundial em 2015; ~167 mil seguidores; puzzles recentes com 350–465 reações ([Fox](https://www.foxnews.com/lifestyle/brain-teaser-can-find-5-seals-herd-walruses), [CBS](https://www.cbsnews.com/news/can-you-spot-the-panda-the-latest-internet-obsession)) | R | Ilustração para procurar | "Achei em 3 s" | Mecanismo forte, mas **cansa**: precisa de novidade constante |
| 32 | Ilusões de cor (o vestido, o tênis, morangos de Kitaoka) | várias | Debates virais ([Time](https://time.com/4979943/sneakers-optical-illusion)) | R (sem views) | Imagem ambígua | **Discordância genuína** | Programático e barato. Fica como formato secundário |

**Dados próprios**

| # | Referência | Métricas | Conf. | O que ensina |
|---|---|---|---|---|
| 33 | Brena & Lucas, pista de aeroporto ("YOU NEVER KNOW WHAT YOU'LL SEE ON A RUNWAY 😳") | ~2 mi views no FB | P | Densidade de detalhes faz assistir de novo e investigar |
| 34 | Fefe Castro (fazenda, IA, ~10 s) | ~11 mil seguidores em 3 dias | P | Identificação, nostalgia e relato pessoal com vídeo curto de IA |
| 35 | Seu perfil: "One man said no" 1.657; "He never told anyone his name" 1.162; Vesna 376 (366 não seguidores) | — | P | Dilema e gentileza puxam mais que sobrevivência. Vídeos de 45–60 s |

### 2.2 O que os dados dizem (padrões)

1. **"Isso é real?" foi o principal motor dos maiores virais de IA** (refs. 1, 2, 4, 5, 14) e é exatamente o que não vamos usar. **Regra que proponho:** a cena precisa ser *claramente impossível* (guaxinim com placar, esquilo de equipamento), nunca *plausível e falsa* (coelho na cama elástica). Assim o vídeo é honesto por construção, além de levar o rótulo.
2. **Os motores honestos com números altos são:**
   - **Paródia de formato conhecido** (transmissão esportiva, reality, vlog, podcast: refs. 6, 7, 9, 10). A pessoa entende em 1 segundo porque já conhece o formato.
   - **Personagem recorrente** (7, 8, 9, 11). Cria hábito e torna a produção repetível. O contraexemplo é o 16: personagem sem situação forte não decola.
   - **Revelação de mecanismo escondido** (24–27). Tema atemporal, muito compartilhado (73 mil shares no ref. 24), com profissionais comentando.
   - **O espectador escolhe ou se coloca na cena** (30). O comentário nasce sem ser pedido.
   - **Nostalgia e identificação** (18, 34, 35). Combina com o público mais velho do Facebook.
3. **No Facebook especificamente:** o rótulo de IA não matou um vídeo de 77 milhões (3). O público do FB é mais velho e cai mais em fake (4), o que é mais um motivo para nunca parecer real.
4. **Gêneros lotados:** timelapse de bunker de IA (20), ASMR de vidro (13) e câmera de segurança (5).
5. **Dor americana real + solução visual** é o fio que liga as linhas A e C: tornado, neve, ladrão de encomenda, garagem pequena, condomínio (HOA). Gera relato pessoal, que é o comentário mais valioso.

---

## Etapa 3: 20 conceitos originais

Princípios aplicados a todos os conceitos:
- Gancho legível em 1 s, sem depender de narração.
- 1 ideia por vídeo.
- Nada de pedir comentário: o assunto é que dá o motivo.
- Conteúdo de IA fotorrealista com rótulo.
- Conceito hipotético apresentado como conceito.

### Linha A: arquitetura, invenções e conceitos (8)

**A1. Abrigo de tornado no chão da garagem** ⭐
- **Gancho:** "Would you ride out a tornado under your garage floor?"
- **Cena:** garagem suburbana em corte isométrico. A tampa de aço desliza e a família desce. O corte revela a caixa de aço e concreto de 6×5 ft. O tornado passa por cima e todos sobem de volta.
- **Mecanismo:** dor real (Tornado Alley) + algo escondido revelado + preferência pessoal.
- **Discussão esperada:** relatos de tornado, claustrofobia, alagamento, "temos um em Oklahoma".
- **Referência:** 19, 23, 33.
- **Produção:** maquete programática + bonecos do kit; som do `sfx`.
- **Complexidade:** média.
- **Problemas:** nenhum de IA. Exige exatidão: a FEMA pede 3 sq ft por pessoa em casas, e há um caso FEMA de abrigo de 6×5 ft num piso de garagem ([FEMA](https://www.fema.gov/case-study/safe-room-provides-double-coverage-el-reno)).
- **Variações:** abrigo no closet, quarto seguro, porão, persiana anti-furacão.

**A2. O pátio que vira piscina**
- **Gancho:** "The patio is the pool."
- **Cena:** churrasco no quintal. O deck de madeira afunda 4 ft e vira piscina.
- **Mecanismo:** transformação + "genial ou loucura".
- **Discussão esperada:** segurança das crianças, custo, "quem limpa".
- **Referência:** 19, 23.
- **Produção:** maquete programática (pistões e água).
- **Complexidade:** média.
- **Problemas:** água programática precisa ficar bonita.
- **Variações:** quadra que vira piscina, garagem que vira sala de cinema.

**A3. O carro que some no gramado**
- **Gancho:** "Where did the car go?"
- **Cena:** o carro para sobre o gramado, a plataforma desce e o corte revela uma garagem subterrânea com 3 carros. Termina em loop.
- **Mecanismo:** mistério + revelação + loop.
- **Discussão esperada:** falta de energia, enchente, regras do condomínio, custo.
- **Referência:** 19, 20.
- **Produção:** programática.
- **Complexidade:** média.
- **Problemas:** nenhum de IA.
- **Variações:** torre de estacionamento, plataforma giratória de carro.

**A4. A entrada de garagem que se limpa sozinha**
- **Gancho:** "This driveway shovels itself."
- **Cena:** corte da entrada com tubos de água quente e a neve derretendo em time-lapse. Ao lado, o vizinho de pá na mão.
- **Mecanismo:** dor real (neve) + mecanismo + comparação de custo. É tecnologia real (degelo radiante).
- **Discussão esperada:** "worth it in Minnesota?", conta de energia, relatos de inverno.
- **Referência:** 24, 23.
- **Produção:** programática.
- **Complexidade:** baixa-média.
- **Problemas:** nenhum.
- **Variações:** calhas aquecidas, calçada, cabo de degelo no telhado.

**A5. A caixa de correio à prova de ladrão de encomenda**
- **Gancho:** "Porch pirates hate this mailbox."
- **Cena:** o entregador deixa a caixa, a tampa gira e a caixa cai num cofre. O ladrão chega e acha vazio.
- **Mecanismo:** dor muito americana + vingança leve.
- **Discussão esperada:** relatos de pacote roubado e soluções caseiras.
- **Referência:** 23, 33.
- **Produção:** programática com bonecos do kit.
- **Complexidade:** média.
- **Problemas:** nenhum.
- **Variações:** geladeira de entregas, cofre para drone.

**A6. A casa construída em volta do carvalho**
- **Gancho:** "They built the house around the tree."
- **Cena:** imagem fotorrealista com câmera lenta subindo, e um corte mostrando o tronco atravessando 3 andares.
- **Mecanismo:** imagem impossível-mas-desejável + "você moraria".
- **Discussão esperada:** saúde da árvore, raio, raízes, "eu moraria".
- **Referência:** 21, 22.
- **Produção:** imagem de IA (0,75 crédito) + movimento em código.
- **Complexidade:** baixa.
- **Problemas:** coerência entre imagens. Apresentar como "AI concept".
- **Variações:** casa no penhasco, casa sobre o rio, casa dentro da rocha.

**A7. O quarto secreto atrás da estante**
- **Gancho:** "Every house needs one of these."
- **Cena:** a estante gira e revela um cômodo vazio. Texto: "What goes in here?"
- **Mecanismo:** pergunta aberta que é o próprio assunto. Não pede comentário.
- **Discussão esperada:** respostas pessoais (bar, cofre, esconderijo das crianças), humor.
- **Referência:** 30.
- **Produção:** programática.
- **Complexidade:** baixa.
- **Problemas:** "What goes in here?" é pergunta, não pedido. Manter assim, sem "comment below".
- **Variações:** escada com gavetas, bunker sob a cama, escorregador da cozinha ao porão.

**A8. Por dentro de uma casa americana em 1985** ⭐ (cruza com nostalgia)
- **Gancho:** "1985. Your house had at least 5 of these."
- **Cena:** casa em corte, como casa de bonecas. A câmera passeia pelos cômodos e acende cada objeto com rótulo: telefone de parede com fio enorme, videocassete piscando 12:00, TV de madeira com antena, rádio de fita, enciclopédias, perua com lateral de madeira na garagem.
- **Mecanismo:** densidade de detalhe (o vídeo da pista) + identificação + nostalgia (Fefe Castro, ref. 18).
- **Discussão esperada:** "I had that phone", "faltou X", lembranças, contagem.
- **Referência:** 18, 31, 33, 34.
- **Produção:** 1 imagem de IA (1–3 créditos com correções) + câmera e rótulos em código.
- **Complexidade:** baixa-média.
- **Problemas:** a IA erra objetos de época e escreve texto falso. Exige revisão objeto por objeto e nenhuma marca registrada. Sem pessoas na cena, para evitar a crítica de "passado idealizado".
- **Variações:** 1955, 1965, 1975, 1995; quarto de adolescente; garagem do avô; sala de aula. **Série natural.**

### Linha B: situações inesperadas e humor visual (8)

**Fórmula da linha:**
- Um formato americano conhecido + uma coisa claramente impossível.
- Câmera fixa, 1 ação, 6–12 s.
- Texto, placar e rótulo em código.
- Rótulo de IA ligado.
- **Nada de estética de câmera de segurança.**

**B1. Os guaxinins avaliaram suas luzes de Natal** ⭐
- **Gancho:** "The raccoons have reviewed your Christmas lights."
- **Cena:** à noite, três guaxinins sentados no meio-fio olham para uma casa iluminada fora do quadro. Um placar de TV entra em código: 7.5 / 9.0 / 4.0. O guaxinim do 4.0 balança a cabeça.
- **Mecanismo:** tradição americana de dezembro + paródia de transmissão esportiva (ref. 6) + impossível.
- **Discussão esperada:** "o do 4 é meu vizinho", gente postando fotos das próprias luzes, humor.
- **Referência:** 6, 9.
- **Produção:** vídeo de IA de 8 s a partir de um quadro inicial aprovado + placar em código.
- **Complexidade:** baixa.
- **Problemas:** patas segurando placas. Evitado: as notas aparecem como placar de TV, então os guaxinins só reagem.
- **Variações:** renas avaliando trenós, gansos avaliando gramados, esquilos julgando abóboras no Halloween. **Série "The Judges".**

**B2. O esquilo trouxe equipamento** ⭐
- **Gancho:** "Day 47. He brought gear."
- **Cena:** quintal de dia, comedouro de pássaros com cúpula anti-esquilo. Um esquilo de capacetinho e cadeirinha de rapel desce por uma corda já presa no galho, pega sementes e sobe.
- **Mecanismo:** guerra real e muito americana contra esquilos + impossível + personagem.
- **Discussão esperada:** relatos de esquilos, "o meu faz isso", dicas anti-esquilo.
- **Referência:** 6, 9, 1 (só a câmera fixa).
- **Produção:** vídeo de IA de 10 s.
- **Complexidade:** média.
- **Problemas:** física de corda e o equipamento mudando de forma. A corda precisa estar no quadro inicial.
- **Variações:** "Operation Feeder" em episódios (dia 48: ele trouxe amigos).

**B3. O cliente das terças**
- **Gancho:** "Same chair. Every Tuesday."
- **Cena:** barbearia clássica. Um golden retriever de capa na cadeira e o barbeiro aparando a franja dele.
- **Mecanismo:** rotina humana + cão + personagem.
- **Discussão esperada:** donos contam as manias do próprio cão.
- **Referência:** 10, 11.
- **Produção:** vídeo de IA.
- **Complexidade:** média.
- **Problemas:** mãos com tesoura e pelo. **Nada de espelho.**
- **Variações:** o cão no banco, no diner, na fila do DMV.

**B4. O alce no drive-thru**
- **Gancho:** "Took 20 minutes. Worth it."
- **Cena:** a janela do drive-thru à noite, vista de dentro. O alce enfia a cabeça pela janela.
- **Mecanismo:** situação cotidiana + animal enorme.
- **Discussão esperada:** relatos de alce e cervo (Canadá, Maine, Alasca).
- **Referência:** 2.
- **Produção:** vídeo de IA.
- **Complexidade:** média.
- **Problemas:** logotipos e texto. Usar lanchonete genérica.
- **Variações:** urso no carro, cervo no mercado.

**B5. O ganso é o novo síndico**
- **Gancho:** "The HOA has a new president."
- **Cena:** salão comunitário com cadeiras dobráveis. Um ganso no púlpito grasna e dois moradores concordam com a cabeça.
- **Mecanismo:** HOA (tema que o americano adora odiar) + gansos (famosos por serem bravos).
- **Discussão esperada:** histórias de condomínio e de gansos.
- **Referência:** 7, 10.
- **Produção:** vídeo de IA.
- **Complexidade:** média.
- **Problemas:** multidão. Manter no máximo 2–3 pessoas.
- **Variações:** ganso fiscal de gramado, ganso guarda de trânsito.

**B6. A gaivota sabe a zona dela**
- **Gancho:** "Zone 3. She knows."
- **Cena:** portão de embarque. A gaivota anda na fila e para no leitor.
- **Mecanismo:** aeroporto (provado pelo vídeo do seu irmão) + absurdo.
- **Discussão esperada:** experiências de embarque, humor de aeroporto.
- **Referência:** 2, 33.
- **Produção:** vídeo de IA, com o texto do cartão de embarque em código.
- **Complexidade:** média.
- **Problemas:** fila de gente e objeto no bico.
- **Variações:** pombo no metrô, guaxinim na sala VIP.

**B7. Sábado de amostras grátis**
- **Gancho:** "Sample Saturday got out of hand."
- **Cena:** corredor de atacadista genérico. Um urso-negro pega uma amostra e a atendente congela.
- **Mecanismo:** cultura de amostras grátis + animal.
- **Discussão esperada:** humor, relatos de supermercado.
- **Referência:** 2.
- **Produção:** vídeo de IA.
- **Complexidade:** média.
- **Problemas:** marcas e interação com objetos pequenos.
- **Variações:** cervo na loja de ferramentas.

**B8. Contratamos o empreiteiro mais barato da cidade**
- **Gancho:** "We hired the cheapest contractor in town."
- **Cena:** um castor de capacete constrói a cerca do quintal. O dono observa de braços cruzados.
- **Mecanismo:** dor real (empreiteiro que some ou faz malfeito) + animal construtor.
- **Discussão esperada:** histórias de reforma, humor.
- **Referência:** 23, 9.
- **Produção:** vídeo de IA.
- **Complexidade:** média.
- **Problemas:** capacete consistente.
- **Variações:** "o castor voltou para o orçamento", o castor e a fiscalização da prefeitura.

### Linha C: engenharia e curiosidades (4)

**C1. Hidrante: por que não vira gêiser como nos filmes** ⭐
- **Gancho:** "In movies, this explodes. In real life, it doesn't."
- **Cena:** um carro de desenho bate no hidrante, que quebra no flange. O corte mostra a válvula fechada lá embaixo e o cano seco. Depois, o código de cores das tampas.
- **Mecanismo:** mito de cinema + revelação + detalhe regional (cores).
- **Discussão esperada:** "os da minha cidade são verdes", bombeiros explicando, "mas em LA jorra" (hidrante de cano molhado).
- **Referência:** 24, 25, 26.
- **Produção:** programática.
- **Complexidade:** média.
- **Problemas:** só de precisão. As fontes estão na seção 4.
- **Variações:** por que o bueiro é redondo, por que o poste de luz quebra de propósito.

**C2. Por que essa pista se chama 27**
- **Gancho:** "This runway's name is a compass."
- **Cena:** vista aérea de um aeroporto estilizado. Aparece uma bússola, a pista gira para 270° e vira "27"; a ponta oposta é "09". As paralelas ganham L, C e R. O norte magnético se mexe e os aeroportos repintam.
- **Mecanismo:** aeroporto (o vídeo da pista) + detalhe que todo mundo vê e ninguém entende.
- **Discussão esperada:** pilotos completando, gente citando a pista da própria cidade.
- **Referência:** 33, 25.
- **Produção:** programática.
- **Complexidade:** baixa-média.
- **Problemas:** conferir a regra de arredondamento e um caso real de repintura antes de produzir.
- **Variações:** luzes da pista, por que o avião decola contra o vento.

**C3. O furinho na janela do avião**
- **Gancho:** "There's a reason this tiny hole is here."
- **Cena:** a janela em vista explodida, com 3 painéis. O furo no painel do meio equaliza a pressão: o painel externo aguenta a pressão e o do meio é reserva. O furo também evita embaçar.
- **Mecanismo:** mistério pequeno + resposta satisfatória.
- **Discussão esperada:** "sempre quis saber", tripulantes comentando.
- **Referência:** 24.
- **Produção:** programática.
- **Complexidade:** baixa.
- **Problemas:** tema já explorado. O diferencial é a qualidade do corte.
- **Variações:** por que as janelas são arredondadas, por que se abre a persiana no pouso.

**C4. Por que a placa de PARE tem 8 lados**
- **Gancho:** "Stop signs are octagons for a reason."
- **Cena:** as formas de placa giram. O octógono é reconhecível por trás e coberto de neve. Em 1923, mais lados queria dizer mais perigo.
- **Mecanismo:** objeto diário + história curta.
- **Discussão esperada:** curiosidades complementares, como "a placa de yield já foi amarela".
- **Referência:** 24, 27.
- **Produção:** programática.
- **Complexidade:** baixa.
- **Problemas:** conferir datas no MUTCD antes de produzir.
- **Variações:** por que o ônibus escolar é amarelo, por que o vermelho do semáforo fica em cima.

---

## Etapa 4: os 5 testes que recomendo

| # | Conceito | Linha | Motor testado | Custo |
|---|---|---|---|---|
| 1 | C1 Hidrante | C | Mito + revelação + detalhe regional | 0 |
| 2 | A1 Abrigo de tornado | A | Dor real + "você faria?" + relato pessoal | 0 |
| 3 | A8 Casa de 1985 | A (nostalgia) | Densidade de detalhe + identificação | ~1–3 créditos |
| 4 | B1 Guaxinins jurados | B | Paródia de formato + tradição de dezembro | ~20–40 créditos |
| 5 | B2 Esquilo de rapel | B | Guerra de quintal + personagem impossível | ~20–40 créditos |

**Por que esses 5:**
- Cobrem as três linhas.
- Testam cinco motores diferentes, um por vídeo, para o resultado dizer *qual mecanismo* funciona, e não só qual vídeo.
- Três custam quase zero.
- B1 é sazonal: precisa sair até cerca de 20 dez.

**Critérios de qualidade comuns aos 5:**
- Os 12 pontos do seu documento.
- Primeiro quadro legível no celular, com texto de no máximo 7 palavras e grande.
- Sem texto gerado por IA dentro da imagem.
- Nenhuma marca registrada.
- Última cena que leva de volta à primeira (loop).
- Revisão quadro a quadro com contact sheet.
- Fatos conferidos em 2 fontes.

### Teste 1: C1 "In movies, this explodes."

- **Hipótese:** um objeto do dia a dia + um mito de filme desmentido + um detalhe que varia por cidade (cor da tampa) gera compartilhamento ("eu não sabia") e comentário espontâneo de experiência local e de profissionais, sem narração.
- **Duração:** 22 s. 1080×1920, 60 fps.
- **Fatos:**
  - O hidrante de cano seco tem a válvula principal na base, abaixo da linha de congelamento.
  - O flange quebra-fácil faz a parte de cima soltar sem danificar a válvula ([Fire Engineering](https://fireengineering.com/fire-safety/construction-concerns-dry-barrel-hydrant-details)).
  - Cores das tampas pela NFPA 291 (recomendação; cada cidade pode variar) ([NFSA](https://nfsa.org/2021/02/12/why-arent-all-fire-hydrants-red/), [ANSI](https://blog.ansi.org/ansi/nfpa-291-2019-fire-hydrant-flow-testing-marking/)): azul-claro ≥ 1.500 gpm, verde 1.000–1.499, laranja 500–999, vermelho < 500.
  - Em clima quente usa-se hidrante de cano molhado, que pode jorrar.

**Roteiro:**

| Tempo | Imagem | Texto na tela |
|---|---|---|
| 0–1,5 s | Rua à noite, estilo maquete. Um carro cartunesco encosta no hidrante amarelo; o topo se solta. | **IN MOVIES, THIS EXPLODES.** |
| 1,5–3 s | Pausa no quadro: só uma gotinha. | **IN REAL LIFE, IT DOESN'T.** |
| 3–9 s | A câmera desce pela calçada em corte. Aparece o cano vazio (seco) e, lá embaixo, a válvula fechada. Marca de profundidade "below the frost line". O ponto da quebra pisca no flange. | "Main valve: several feet underground" · "Barrel stays empty" · "Breaks here on purpose" |
| 9–13 s | Um bombeiro (boneco do kit) gira a chave no topo. A haste desce, a válvula abre e a água sobe. | "Water only comes up when they open it" |
| 13–19 s | A câmera volta à superfície. Quatro hidrantes lado a lado trocam a cor da tampa. | **LIGHT BLUE** 1,500+ gpm · **GREEN** 1,000+ · **ORANGE** 500+ · **RED** under 500 · rodapé: "NFPA 291 · varies by city" |
| 19–22 s | Volta à rua do início. Outro hidrante, de cano molhado, com placa "Warm climates", solta um jato. Corta para o quadro inicial (loop). | **WARM-CLIMATE CITIES? THOSE CAN SPRAY.** |

- **Produção:** cena three.js em `sims/` (hidrante, rua, corte e água em partículas) + bonecos e textos. Som do `sfx`: batida, chiado, água, rua. Sem narração.
- **Legenda:** "Hollywood lied to you about fire hydrants 🚒"
- **Qualidade:**
  - Proporções reais do hidrante.
  - Válvula na base e haste visível.
  - As 4 cores certas.
  - O texto da última cena não pode afirmar "todos jorram".
  - A profundidade varia por região, por isso o texto diz "several feet" e não um número.

### Teste 2: A1 "Would you ride out a tornado under your garage floor?"

- **Hipótese:** uma solução real e escondida para uma dor regional americana (tornado) gera relato pessoal e opinião ("eu nunca", "já usei"), que são os comentários mais valiosos. A maquete em corte prende pelo detalhe.
- **Duração:** 20 s.
- **Fatos:**
  - A FEMA permite abrigo enterrado sob o piso da garagem ([OSU Extension](https://extension.okstate.edu/programs/emergency-and-disaster-preparedness/tornado-preparedness/building-a-residential-safe-room)).
  - Mínimo de 3 sq ft por pessoa em casas ([Indiana DHS](https://www.in.gov/dhs/files/Safe-Room-FAQ.PDF), segundo a FEMA P-361).
  - Há um caso FEMA de abrigo de 6×5 ft em garagem ([FEMA](https://www.fema.gov/case-study/safe-room-provides-double-coverage-el-reno)).
  - Na tela, mostrar só "6 ft × 5 ft", sem número de pessoas, para não afirmar capacidade.

**Roteiro:**

| Tempo | Imagem | Texto |
|---|---|---|
| 0–1,5 s | Garagem isométrica à noite, céu verde-escuro, sirene. | **WOULD YOU RIDE OUT A TORNADO UNDER YOUR GARAGE FLOOR?** |
| 1,5–5 s | A família (pai, mãe e criança, bonecos do kit) entra correndo. Um painel do piso desliza. | — |
| 5–10 s | A câmera passa para o corte lateral: caixa de aço em concreto, banco, lanterna, a família descendo 5 degraus. A tampa fecha. | "In-ground safe room · 6 ft × 5 ft · steel + concrete" |
| 10–15 s | Acima, o tornado passa: telhas voam, a porta da garagem enverga. Embaixo, tudo calmo; a criança cochila no ombro da mãe. | — |
| 15–20 s | Amanhece. A tampa abre, todos sobem e o painel fecha. O piso volta a parecer normal (loop). | **YOU'D NEVER KNOW IT'S THERE.** |

- **Produção:** kit stickman (garagem nova no estilo do kit) ou `sims/`. A sirene e o vento vêm do `sfx`.
- **Legenda:** "In Tornado Alley, this is just called a garage 🌪️"
- **Qualidade:**
  - Nenhuma morte nem ferido.
  - O tornado é sugerido (vento e destroços), sem cena de desastre.
  - As medidas batem com a fonte.
  - Bonecos sem atravessar paredes (a checagem automática do kit cobre isso).

### Teste 3: A8 "1985. Your house had at least 5 of these."

- **Hipótese:**
  - Uma imagem densa, cheia de objetos reconhecíveis, faz o público mais velho dos EUA pausar, procurar e contar lembranças. É o mecanismo de "investigar" do vídeo da pista com o de identificação da Fefe Castro.
  - A IA estática não tem o problema de consistência do vídeo de IA.
- **Duração:** 18 s.
- **Prompt da imagem** (GPT Image, 9:16, 0,75 crédito por tentativa):

```
Isometric cutaway illustration of a two-story American suburban house in 1985, front wall removed like a dollhouse,
warm late-afternoon light, highly detailed, realistic materials, no people, no text, no logos, no brand names.
Ground floor left: kitchen with almond-colored appliances, a beige wall-mounted telephone with a very long coiled cord,
a countertop microwave, a wooden table with a fruit bowl.
Ground floor right: living room with a large wood-cabinet console television with rabbit-ear antenna, a VCR on top,
brown plaid sofa, wood-paneled walls, shag rug, a set of encyclopedias on a shelf.
Upper floor left: teenager's bedroom with a cassette boombox, posters without readable text, a corded phone on the bed.
Upper floor right: parents' bedroom with a clock radio.
Attached garage: wood-paneled station wagon, a lawn mower, a workbench.
Clean composition, every object clearly visible and separated, 9:16 vertical framing.
```

**Roteiro:**

| Tempo | Câmera (em código, sobre a imagem) | Texto |
|---|---|---|
| 0–1,5 s | Casa inteira. | **1985. YOUR HOUSE HAD AT LEAST 5 OF THESE.** |
| 1,5–4 s | Zoom suave na cozinha; o telefone acende. | "The 25-foot phone cord" |
| 4–6,5 s | Sala: a TV acende; o videocassete pisca 12:00. | "The VCR clock nobody set" |
| 6,5–9 s | Estante. | "Encyclopedias = the internet" |
| 9–11,5 s | Quarto: o rádio de fita acende. | "Mixtapes" |
| 11,5–14 s | Garagem. | "The wood-paneled wagon" |
| 14–18 s | Afasta para a casa inteira; um contador sobe de 1 a 5 conforme os itens reacendem rápido; corta para o início (loop). | "How many did you have?" |

- **Revisão da imagem:**
  - Objeto por objeto, conferir se é de 1985 e se não tem texto inventado.
  - Corrigir por edição de imagem (0,75 crédito cada) em vez de gerar tudo de novo.
  - O videocassete piscando 12:00 é feito em código.
- **Legenda:** "1985 called 📞 (AI illustration)". Ativar o rótulo de IA se a imagem ficar fotorrealista.
- **Qualidade:**
  - Nenhum objeto anacrônico.
  - Nenhuma marca.
  - Rótulos curtos.
  - "How many did you have?" é pergunta retórica no vídeo, não pedido de comentário. Se quiser zero risco, troque por "Count them."
- **Observação:** é a ideia com mais potencial de virar série (1955, 1965, 1975, 1995…).

### Teste 4: B1 "The raccoons have reviewed your Christmas lights."

- **Hipótese:** uma paródia de transmissão esportiva com animais claramente impossíveis, ligada a uma tradição americana do momento (luzes de Natal), gera humor e comentário espontâneo ("o do 4 é meu vizinho"), com o rótulo de IA ligado.
- **Duração:** 10 s, em loop.
- **Fluxo:** quadro inicial (imagem, 0,75 crédito) → aprovação → vídeo a partir do quadro (Seedance 2.0 Mini ou Veo 3.1 Lite, 10–12 créditos por tentativa; espero 2–3 tentativas) → placar e rótulo em código.
- **Prompt do quadro inicial:**

```
Photorealistic night photo, 9:16 vertical. Suburban American front lawn in December, light snow on the grass.
Three adult raccoons sit upright side by side on the street curb in the lower third of the frame, facing slightly left,
paws resting on their bellies like a panel of judges. Warm red, green and white Christmas lights from a house
just outside the left edge of the frame glow on their fur. A plain mailbox at the right edge. Shallow depth of field,
cinematic, no text, no logos.
```

- **Prompt do vídeo** (7 partes, como no `fluxo-video-ia.md`):

```
Style: photorealistic cinematic night footage, warm Christmas light glow.
Scene: 10 seconds, vertical 9:16, static camera at knee height on a front lawn, facing the curb. No camera movement.
Composition: three raccoons sit side by side on the curb in the lower third; colored lights spill from the left; mailbox at right edge.
Elements: three adult raccoons, same size, sitting upright; snow patches on grass; the lights stay the same colors.
Timeline: 0–0.2 s identical to the start frame. 1–3 s the left raccoon tilts its head slowly to one side.
3–5 s the middle raccoon nods twice, approvingly. 5–8 s the right raccoon looks at the middle one, then turns back
and slowly shakes its head. Last 0.5 s all three sit still, as in the start frame.
Sound: quiet suburban night, a distant dog bark. No music, no speech.
Constraints: only these three raccoons exist in the frame; their shapes and markings do not change; one continuous shot.
```

- **Em código:**
  - **Topo (0–1,5 s):** "THE RACCOONS HAVE REVIEWED YOUR CHRISTMAS LIGHTS".
  - **Placar de TV embaixo** (aparece junto com cada reação): **7.5**, **9.0**, **4.0**.
  - **Selo** "AI" pequeno no canto.
  - **Som:** um "ding" de placar, do `sfx`.
- **Legenda:** "The judges have spoken 🎄 (AI)"
- **Qualidade:**
  - 3 guaxinins o tempo todo, sem mudar de forma.
  - Patas normais.
  - Luzes estáveis.
  - O placar entra junto com cada reação.
  - Se a IA errar a sequência das ações, cortar e retimar em código antes de gerar de novo.

### Teste 5: B2 "Day 47. He brought gear."

- **Hipótese:** um personagem animal impossível, numa "guerra" real do quintal americano (esquilo × comedouro), gera relatos pessoais e abre uma série com episódios ("Day 48…").
- **Duração:** 10 s.
- **Prompt do quadro inicial:**

```
Photorealistic daytime photo, 9:16 vertical. American backyard, a bird feeder hanging from a thin metal pole with a
dome-shaped squirrel baffle, a wooden fence and an oak branch above. A gray squirrel wearing a tiny red climbing helmet
and a tiny harness hangs from a thin rope tied to the oak branch, about one foot above the feeder.
Sunflower seeds in the feeder. Static composition, sharp focus on the squirrel, no text, no logos.
```

- **Prompt do vídeo:**

```
Style: photorealistic backyard footage, natural daylight.
Scene: 10 seconds, 9:16, static camera at feeder height, no camera movement.
Composition: feeder center-left, squirrel on rope above it, oak branch at top, fence in background.
Elements: one gray squirrel with a small red helmet and harness that keep the same shape; one thin rope from the branch.
Timeline: 0–0.2 s identical to the start frame. 1–4 s the squirrel lowers itself slowly down the rope to the feeder.
4–7 s it grabs seeds with its front paws and stuffs its cheeks. 7–9.5 s the rope pulls it back up to the branch.
Last 0.5 s still.
Sound: birdsong, a small creak of rope. No music, no speech.
Constraints: only one squirrel; helmet and harness never change; the baffle stays untouched; one continuous shot.
```

- **Em código:**
  - **Topo:** "DAY 47. HE BROUGHT GEAR."
  - **Fim:** "Day 48: ?"
  - **Selo** "AI".
- **Legenda:** "He's been planning this since October 🐿️ (AI)"
- **Qualidade:**
  - Corda contínua do galho ao esquilo.
  - Equipamento estável.
  - Nenhuma semente aparecendo do nada.
  - Se a física da corda falhar, a versão B é o esquilo descendo pela corda sem subir de volta (6 s).

---

## Como medir (proposta para o Muse)

- **Leituras em 24 h, 48 h e 72 h:**
  - views
  - views de não seguidores
  - retenção nos 3 s
  - tempo médio
  - compartilhamentos
  - comentários
  - países
  - views qualificadas
  - receita
- **Classificação dos comentários** com as categorias do seu documento, mais uma: **relato pessoal**. Na minha leitura, ela é a que mais prediz um formato repetível.
- **Decisão por mecanismo, e não por vídeo:** se o teste de uma linha passar de 5 mil views, faço 2 variações do *mesmo motor* antes de mudar de linha.
- **Verificação do banco:** o Muse confere no Facebook as refs. 3, 15 e 17. Se possível, também as refs. 4 e 31.

## Decisões que preciso de você

1. **Aprovar, trocar ou cortar** os 5 testes.
2. **Créditos:** os testes 1–3 custam ~0–3 créditos. Os testes 4–5 custam ~40–80 juntos, e temos 78. Posso usar os 78 nos testes 4 e 5? Se faltar, quanto posso gastar?
3. **Ordem:** sugiro produzir 1 → 4 → 2 → 3 → 5. O B1 é sazonal e precisa sair antes de cerca de 20 dez.
4. **Formato do perfil:** o AGENTS.md diz que os vídeos do perfil usam o kit stickman. Proponho mudar para "o método que a linha pede" depois que você aprovar.

## Correção no PLAYBOOK (já feita)

`posts/PLAYBOOK.md` mandava terminar com "Comment 1 for hero, 2 for criminal". Isso é *vote baiting* pela regra da Meta. Troquei por: pergunta só quando ela é o próprio assunto, nunca um pedido de comentário, voto ou marcação.
