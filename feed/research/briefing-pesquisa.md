# Briefing: pesquisa de posts de imagem que performam no Facebook

Para uma sessão do Claude rodando no computador do usuário, com acesso a um navegador
logado no Facebook (Claude in Chrome ou o navegador do app Claude Desktop).

## Objetivo
Achar o que faz um **post de imagem** (não Reel) de página sem rosto ir bem hoje, para
ajustar os modelos e os temas em `feed/` (veja `feed/README.md` e `feed/config.json`).
O público-alvo do perfil é 76,5 % EUA, 8,6 % Canadá, 5,3 % Reino Unido, em inglês.

## Onde procurar
- Páginas sem rosto em inglês de: curiosidades ("did you know", "facts"), história,
  dinheiro/finanças pessoais (educativo), geografia, recordes, perguntas/"would you rather".
- Pela busca do Facebook com esses termos, filtrando por Páginas e por Posts recentes.
- Só páginas públicas. Nada de perfis pessoais de pessoas comuns.

## O que coletar: 20 posts
Critério: post de imagem (ou texto) dos **últimos 30 dias**, com engajamento alto para o
tamanho da página. De preferência, 4 a 6 páginas diferentes.

Para cada post, anotar:
- página, número de seguidores, data, link do post;
- reações, comentários, compartilhamentos;
- tipo: card de fato, pergunta, would you rather, mito × fato, meme, print de tweet, gráfico,
  foto com texto, lista, outro;
- texto na imagem (copiar) e número aproximado de palavras;
- legenda (copiar) e número de caracteres;
- visual: cores, fonte, tem personagem/ilustração/foto, proporção (quadrado, 4:5, vertical);
- tema e o "gancho" (o que faz parar o dedo);
- parece original ou repost/print de outra fonte?;
- o que os comentários fazem (respondem pergunta, discutem, marcam amigos).

## Regras
- **Só leitura.** Não curtir, comentar, seguir, compartilhar nem mandar mensagem.
- Navegar em ritmo humano, sem raspagem em massa nem scripts.
- Não baixar imagens de terceiros para o repositório. Anotações e links bastam.
- Se o Facebook pedir verificação, login ou mostrar aviso, parar e avisar o usuário.

## Entrega
Salvar `feed/research/<data>-posts.md` com uma tabela dos 20 posts e, no fim:
1. os 5 padrões mais claros (formato, tamanho de texto, tema, visual, legenda);
2. o que os posts de pior desempenho dessas mesmas páginas têm de diferente;
3. 10 ideias de post no nosso estilo, cada uma com o fato a checar e a fonte provável.
Fazer commit e push no branch `claude/charming-shannon-z3rmq3`.
