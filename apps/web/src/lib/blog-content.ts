export type BlogBlock =
  | { type: "p"; text: string }
  | { type: "h2"; text: string }
  | { type: "h3"; text: string }
  | { type: "ul"; items: string[] };

export type BlogArticle = {
  slug: string;
  title: string;
  description: string;
  category: string;
  publishedAt: string;
  readingMinutes: number;
  guideMention?: string;
  blocks: BlogBlock[];
};

export const blogArticles: BlogArticle[] = [
  {
    slug: "creatina-dose-saturacao-horario-evidencia",
    title: "Creatina: dose certa, saturação ou não, horário e o que a evidência sustenta",
    description:
      "Creatina monohidratada sem mito: dose de 3 a 5 g, saturação opcional, melhor horário, formas que valem o preço e segurança renal segundo a literatura.",
    category: "Nutrição esportiva",
    publishedAt: "2026-12-31",
    readingMinutes: 6,
    guideMention:
      "Creatina potencializa o treino, não substitui o treino. Para fichas prontas com imagens de cada exercício, os Guias de Musculação Masculina e Feminina da loja ATLLY custam R$ 37 cada e um inclui o outro como bônus: atlly.com.br/aluno",
    blocks: [
      { type: "p", text: "Resposta direta: para a maioria dos adultos que treinam, 3 a 5 g por dia de creatina monohidratada, todos os dias, é a dose que a evidência sustenta. Saturação acelera o enchimento dos estoques musculares, mas não é obrigatória. Horário importa pouco; constância importa muito. E nenhuma forma cara demonstrou superar a monohidratada comum." },
      { type: "h2", text: "O conceito: creatina é estoque, não estimulante" },
      { type: "p", text: "Creatina não funciona como cafeína, que age na hora. Ela funciona como um reservatório: ao suplementar por dias e semanas, você aumenta a creatina e a fosfocreatina dentro do músculo. Esse estoque maior ajuda a regenerar energia rápida (ATP) em esforços curtos e intensos — as últimas repetições de uma série pesada, um sprint, um salto. O efeito prático é conseguir um pouco mais de trabalho de qualidade por sessão, e é esse trabalho extra, acumulado, que vira força e massa ao longo dos meses. Quem espera efeito no primeiro dia está usando a régua errada: o mecanismo é de saturação gradual." },
      { type: "h2", text: "O que a evidência mostra sobre resultado" },
      { type: "ul", items: [
        "O posicionamento da International Society of Sports Nutrition (Kreider e colaboradores, 2017) conclui que a creatina monohidratada é o suplemento ergogênico mais eficaz disponível para aumentar capacidade de exercício de alta intensidade e massa magra durante o treino.",
        "Na meta-análise de Delpino e colaboradores (2022), com 35 ensaios randomizados, creatina associada ao treino de força rendeu cerca de 1,10 kg a mais de massa magra que o placebo; sem treino, o efeito foi praticamente nulo (0,03 kg). Suplemento sem estímulo não constrói nada.",
        "Quando a hipertrofia é medida diretamente por imagem (ultrassom, ressonância), o ganho extra é pequeno: a meta-análise de Burke e colaboradores (2023) estimou algo em torno de 0,10 a 0,16 cm a mais de espessura muscular. Parte do ganho inicial na balança é água dentro do músculo — o que é esperado e não é gordura.",
        "A revisão de Antonio e colaboradores (2021), dedicada a mitos comuns, reforça que os benefícios são consistentes, mas modestos: creatina é um empurrão de alguns por cento, não um atalho."
      ]},
      { type: "h2", text: "Dose: quanto tomar por dia" },
      { type: "ul", items: [
        "Dose padrão: 3 a 5 g/dia de monohidratada. Pessoas menores ou com dieta rica em carne tendem a saturar com o piso da faixa; pessoas maiores, vegetarianas ou com treino muito volumoso ficam melhor perto de 5 g.",
        "Todos os dias, inclusive nos de descanso: o estoque se mantém com uso contínuo e volta ao nível basal em cerca de 4 a 6 semanas após parar.",
        "Não há necessidade de ciclar (parar e voltar periodicamente). Nenhuma evidência mostra vantagem em interromper o uso de quem tolera bem.",
        "Doses muito acima de 5 g/dia em manutenção não aumentam o estoque além do teto muscular; o excedente é em grande parte excretado."
      ]},
      { type: "h2", text: "Saturação: fazer ou não fazer?" },
      { type: "p", text: "A saturação clássica é de aproximadamente 0,3 g/kg/dia por 5 a 7 dias — para 70 kg, cerca de 20 g/dia divididas em quatro doses de 5 g — seguida da manutenção de 3 a 5 g/dia. Ela enche os estoques em cerca de uma semana. Sem saturação, 3 a 5 g/dia chegam ao mesmo nível em aproximadamente 3 a 4 semanas. A escolha é de calendário e tolerância: saturação faz sentido para quem tem uma competição ou bloco importante próximo; para quem treina o ano inteiro, a dose diária simples entrega o mesmo destino com menos desconforto gastrointestinal, que é o efeito colateral mais comum das doses altas de uma vez." },
      { type: "h2", text: "Horário e forma: onde o marketing cobra caro" },
      { type: "p", text: "Como o mecanismo é estoque, o horário do dia tem impacto pequeno. Estudos que compararam tomar antes versus depois do treino encontraram diferenças mínimas e inconsistentes; a revisão de Antonio e colaboradores (2021) conclui que o essencial é a ingestão diária. Na prática, escolha o momento que você não esquece — junto ao café da manhã ou ao shake pós-treino, tanto faz. Quanto à forma: alcalina, etil éster, cloridrato e outras variantes mais caras não demonstraram superioridade sobre a monohidratada, que é a forma usada na imensa maioria dos estudos e a mais barata por grama. Se o orçamento é curto, monohidratada pura ganha de qualquer blend com nome sofisticado." },
      { type: "h2", text: "Segurança: rins, retenção e o exame de creatinina" },
      { type: "p", text: "Em pessoas saudáveis, a literatura revisada pela ISSN não encontrou evidência convincente de dano renal nas doses recomendadas, mesmo em uso prolongado. Dois cuidados honestos: primeiro, a creatina pode elevar a creatinina no exame de sangue sem que isso signifique lesão renal — avise seu médico que você suplementa antes de interpretar o exame. Segundo, quem já tem doença renal ou outra condição clínica deve decidir com acompanhamento profissional, não por artigo de blog. O ganho de peso inicial de 0,5 a 1,5 kg, quando acontece, é predominantemente água intramuscular, não inchaço subcutâneo." },
      { type: "h2", text: "Aplicação prática: protocolo de 4 semanas" },
      { type: "ul", items: [
        "Semanas 1 a 4: 5 g de monohidratada por dia, no mesmo horário, com água ou junto a uma refeição. Sem saturação, para simplificar e evitar desconforto.",
        "Registre cargas e repetições dos exercícios principais. O sinal de que a creatina está ajudando é progressão um pouco mais fácil — uma ou duas repetições extras nas séries duras —, não uma sensação aguda.",
        "Combine com volume e progressão adequados: nosso artigo sobre volume semanal (atlly.com.br/blog/volume-semanal-musculacao-hipertrofia-ciencia) mostra quanto treinar por grupo muscular para o suplemento ter onde agir.",
        "Reavalie em 8 a 12 semanas pela performance registrada, não pela balança da primeira semana."
      ]},
      { type: "h2", text: "Erros comuns" },
      { type: "ul", items: [
        "Tomar só nos dias de treino e esperar saturação.",
        "Pagar o triplo por uma forma exótica sem evidência de superioridade.",
        "Esperar resultado sem treino progressivo e proteína suficiente.",
        "Parar na primeira semana por causa do peso na balança, que é água no músculo.",
        "Fazer saturação com dose única de 20 g e culpar a creatina pelo desconforto intestinal."
      ]},
      { type: "h2", text: "Resumo acionável" },
      { type: "p", text: "Compre monohidratada, tome 3 a 5 g todos os dias, esqueça o relógio e invista a energia no que realmente constrói: treino com progressão, proteína e sono, como nos nossos guias de musculação masculina (atlly.com.br/blog/musculacao-masculina-guia-completo) e feminina (atlly.com.br/blog/musculacao-feminina-guia-completo). Para registrar cargas, volume e recuperação e enxergar se a progressão está acontecendo, ative o ATLLY Pro em atlly.com.br/ativar." },
      { type: "h2", text: "Perguntas frequentes" },
      { type: "h3", text: "Qual a dose certa de creatina por dia?" },
      { type: "p", text: "Para a maioria, 3 a 5 g/dia de creatina monohidratada, todos os dias. É a faixa de manutenção recomendada pelo posicionamento da ISSN (Kreider e colaboradores, 2017)." },
      { type: "h3", text: "Precisa fazer saturação de creatina?" },
      { type: "p", text: "Não. A saturação (cerca de 20 g/dia por 5 a 7 dias) só acelera o enchimento dos estoques; com 3 a 5 g/dia você chega ao mesmo nível em 3 a 4 semanas." },
      { type: "h3", text: "Creatina faz mal para os rins?" },
      { type: "p", text: "Em pessoas saudáveis e nas doses estudadas, não há evidência convincente de dano renal. Ela pode elevar a creatinina do exame sem lesão; quem tem doença renal deve decidir com o médico." },
      { type: "h3", text: "Qual o melhor horário para tomar creatina?" },
      { type: "p", text: "O que você consegue repetir todos os dias. Antes ou depois do treino faz pouca diferença, porque o efeito depende do estoque muscular acumulado." },
      { type: "h2", text: "Referências" },
      { type: "ul", items: [
        "Kreider RB et al. International Society of Sports Nutrition position stand: safety and efficacy of creatine supplementation in exercise, sport, and medicine. Journal of the International Society of Sports Nutrition, 2017. DOI: 10.1186/s12970-017-0173-z",
        "Antonio J et al. Common questions and misconceptions about creatine supplementation: what does the scientific evidence really show? Journal of the International Society of Sports Nutrition, 2021. DOI: 10.1186/s12970-021-00412-w",
        "Delpino FM et al. Influence of age, sex, and type of exercise on the efficacy of creatine supplementation on lean body mass: a systematic review and meta-analysis of randomized clinical trials. Nutrition, 2022. DOI: 10.1016/j.nut.2022.111791",
        "Burke R et al. The Effects of Creatine Supplementation Combined with Resistance Training on Regional Measures of Muscle Hypertrophy: A Systematic Review with Meta-Analysis. Nutrients, 2023. DOI: 10.3390/nu15092116"
      ]}
    ]
  },
  {
    slug: "zona-2-corrida-como-achar-ritmo-sem-laboratorio",
    title: "Zona 2 na corrida: como achar seu ritmo sem laboratório",
    description:
      "Zona 2 explicada sem confusão de modelos: primeiro limiar, teste da conversa, faixa de frequência cardíaca, protocolo prático e erros que anulam o treino leve.",
    category: "Corrida",
    publishedAt: "2026-12-31",
    readingMinutes: 6,
    blocks: [
      { type: "p", text: "Resposta direta: zona 2 é o ritmo leve em que você consegue falar frases completas, respirando com algum esforço, mas sem precisar pausar entre as palavras. Para a maioria dos corredores, isso cai perto de 65 a 75% da frequência cardíaca máxima — mas o teste da conversa manda mais que o relógio. Se você não consegue conversar, não é zona 2, por mais que o aplicativo diga o contrário." },
      { type: "h2", text: "O conceito: primeiro limiar e a confusão dos modelos" },
      { type: "p", text: "Boa parte da confusão vem de dois modelos com o mesmo nome. No modelo de três zonas usado em muita pesquisa, a zona 1 fica abaixo do primeiro limiar de lactato, a zona 2 é a faixa intermediária entre os dois limiares e a zona 3 é o esforço alto. No modelo de cinco zonas dos relógios e treinadores, a zona 2 é justamente o trabalho aeróbio leve, logo abaixo desse primeiro limiar. Neste artigo, zona 2 é a do relógio: intensidade baixa e sustentável, com lactato próximo ao repouso, em torno de 2 mmol/L ou menos nos atletas estudados. É o ritmo que constrói base aeróbica sem cobrar recuperação de treino duro." },
      { type: "h2", text: "Por que treinar tão leve funciona" },
      { type: "p", text: "Atletas de endurance de elite passam a maior parte do tempo exatamente aí. Na revisão de Seiler (2010), atletas nacionais e internacionais que treinavam de 10 a 13 vezes por semana convergiam para cerca de 80% das sessões em baixa intensidade, em torno de 2 mmol/L de lactato, e cerca de 20% dominadas por trabalho intenso. San-Millán e Brooks (2018) mostraram o mecanismo por trás: em atletas profissionais, moderadamente ativos e pacientes com síndrome metabólica, quanto maior a oxidação de gordura durante o exercício, menor o lactato — correlações de -0,97 a -0,98 nos grupos treinados. Treinar abaixo do primeiro limiar é treinar a capacidade de oxidar gordura e poupar glicogênio, a base que sustenta tanto o longão quanto a recuperação entre treinos fortes. Vale a honestidade: o estudo de San-Millán é transversal, compara pessoas diferentes num mesmo momento; ele explica o mecanismo, não prova sozinho que um protocolo específico transforma qualquer pessoa." },
      { type: "h2", text: "O que as comparações de distribuição mostram" },
      { type: "ul", items: [
        "Stöggl e Sperlich (2014) randomizaram 48 atletas bem treinados por 9 semanas: o grupo polarizado, com maioria do treino leve e uma dose de intensidade alta, foi o que mais elevou o VO2 de pico, cerca de 11,7%.",
        "A meta-análise de Rosenblat, Perrotta e Vicenzino (2019) encontrou vantagem moderada da distribuição polarizada sobre a de limiar, mas com poucos estudos incluídos — direção consistente, amostra pequena.",
        "A leitura prática para o amador não é copiar o 80/20 de quem treina 12 vezes por semana, e sim o princípio: a maior parte do volume leve de verdade, uma minoria dura de verdade, e pouco tempo na zona cinzenta do meio, que cansa sem entregar o melhor de nenhum dos dois mundos."
      ]},
      { type: "h2", text: "Como achar seu ritmo de zona 2 sem laboratório" },
      { type: "ul", items: [
        "Teste da conversa: corra 10 minutos em ritmo confortável e fale uma frase longa em voz alta. Se sair completa, com respiração perceptível mas controlada, você está perto. Se precisar cortar a frase para respirar, desacelere 10 a 20 segundos por quilômetro e teste de novo.",
        "Frequência cardíaca como referência, não como lei: comece mirando 65 a 75% da sua FC máxima real (medida, não estimada por fórmula). Se a conversa falha dentro dessa faixa, a faixa está errada para você, não a conversa.",
        "Teste de deriva: em uma sessão de 45 a 60 minutos em ritmo constante, compare a FC média da primeira e da segunda metade. Se a FC sobe muito com o mesmo ritmo (deriva acima de cerca de 5%), o ritmo estava acima do seu limiar ou o calor e a fadiga cobraram — ajuste para baixo na próxima.",
        "Percepção de esforço: zona 2 é 3 a 4 em 10. Você termina com a sensação de que poderia continuar por muito tempo. Se termina aliviado por ter acabado, foi forte demais."
      ]},
      { type: "h2", text: "Protocolo prático para montar a semana" },
      { type: "ul", items: [
        "Iniciante: 2 sessões de 30 a 40 minutos em zona 2 por semana, mais um treino um pouco mais longo no fim de semana, progredindo 5 minutos por semana. Nosso guia de corrida para iniciantes (atlly.com.br/blog/corrida-para-iniciantes-guia) ajuda a construir essa base.",
        "Intermediário: 2 a 3 sessões leves somando a maior parte do volume semanal, 1 sessão de qualidade (intervalos ou ritmo) e o longão também em zona 2 na maior parte do tempo.",
        "Subida e calor mudam o ritmo, não a zona: em ladeira ou dia quente, o pace da zona 2 cai. Quem força o pace do dia frio transforma treino leve em treino de limiar sem perceber.",
        "Combine com força: duas sessões semanais de força melhoram a economia de corrida, como mostramos no artigo de treino de força para corredores (atlly.com.br/blog/treino-de-forca-para-corredores-economia-lesao), e a zona 2 é o cardio que menos interfere nessa adaptação."
      ]},
      { type: "h2", text: "Erros comuns" },
      { type: "ul", items: [
        "Correr o leve no ritmo do ego: a zona cinzenta é o erro número um de quem estagna.",
        "Confiar na zona automática do relógio calculada por idade, sem calibrar pela conversa.",
        "Achar que zona 2 é perda de tempo por não queimar o máximo de calorias na sessão: o objetivo é adaptação aeróbica acumulada, não gasto agudo.",
        "Transformar todo longão em teste de ritmo e chegar destruído na semana seguinte.",
        "Ignorar sono e recuperação: base aeróbica também se constrói entre os treinos, como no nosso artigo de recuperação e readiness (atlly.com.br/blog/recuperacao-readiness-treinar-melhor)."
      ]},
      { type: "h2", text: "Resumo acionável" },
      { type: "p", text: "Na próxima corrida leve, faça o teste da conversa aos 10 minutos e ajuste o ritmo até a frase sair completa. Registre pace, frequência cardíaca e percepção desse dia: esse é o seu ponto de partida real de zona 2, que vai melhorar com as semanas — o mesmo esforço passará a render um ritmo mais rápido, e é assim que você sabe que a base está crescendo. Para acompanhar ritmo, FC, carga semanal e recuperação num só sistema, ative o ATLLY Pro em atlly.com.br/ativar. E para entender o teto que essa base ajuda a elevar, leia nosso artigo sobre VO2máx (atlly.com.br/blog/vo2max-o-que-e-como-estimar-como-treinar)." },
      { type: "h2", text: "Perguntas frequentes" },
      { type: "h3", text: "Qual frequência cardíaca é zona 2?" },
      { type: "p", text: "Como ponto de partida, cerca de 65 a 75% da FC máxima real. Mas a definição fisiológica é ficar abaixo do primeiro limiar de lactato, então o teste da conversa prevalece sobre qualquer faixa genérica." },
      { type: "h3", text: "Zona 2 é o mesmo que corrida leve?" },
      { type: "p", text: "Quase: é a parte alta do leve, logo abaixo do primeiro limiar. Caminhada muito fácil fica abaixo; o ritmo em que a conversa quebra já passou. O alvo é o topo do confortável." },
      { type: "h3", text: "Quanto tempo de zona 2 por semana?" },
      { type: "p", text: "Para a maioria dos amadores, que a maior parte do volume semanal seja leve: por exemplo, 2 a 3 sessões de 30 a 60 minutos, conforme seu nível, além do longão. Consistência por meses vale mais que uma semana heroica." },
      { type: "h3", text: "Posso fazer zona 2 na bike ou na esteira inclinada?" },
      { type: "p", text: "Sim. A adaptação é do sistema aeróbico; bike, remo e caminhada inclinada entregam o estímulo com menos impacto, úteis em semanas de carga alta de corrida ou retorno de lesão." },
      { type: "h2", text: "Referências" },
      { type: "ul", items: [
        "Seiler S. What is best practice for training intensity and duration distribution in endurance athletes? International Journal of Sports Physiology and Performance, 2010;5(3):276-291.",
        "San-Millán I, Brooks GA. Assessment of Metabolic Flexibility by Means of Measuring Blood Lactate, Fat, and Carbohydrate Oxidation Responses to Exercise in Professional Endurance Athletes and Less-Fit Individuals. Sports Medicine, 2018. DOI: 10.1007/s40279-017-0751-x",
        "Stöggl T, Sperlich B. Polarized training has greater impact on key endurance variables than threshold, high intensity, or high volume training. Frontiers in Physiology, 2014;5:33.",
        "Rosenblat MA, Perrotta AS, Vicenzino B. Polarized vs. Threshold Training Intensity Distribution on Endurance Sport Performance: A Systematic Review and Meta-Analysis of Randomized Controlled Trials. Journal of Strength and Conditioning Research, 2019. DOI: 10.1519/JSC.0000000000002618"
      ]}
    ]
  },
  {
    slug: "vo2max-o-que-e-como-estimar-como-treinar",
    title: "VO2máx: o que é, como estimar sem laboratório e como treinar para elevar",
    description:
      "VO2máx sem mistério: o que o número significa, teste de Cooper e fórmula por frequência cardíaca para estimar, e o treino que a evidência apoia para melhorar.",
    category: "Performance e dados",
    publishedAt: "2026-12-31",
    readingMinutes: 6,
    blocks: [
      { type: "p", text: "Resposta direta: VO2máx é a maior taxa com que seu corpo consegue captar e usar oxigênio durante esforço máximo, medida em mililitros por quilo por minuto (ml/kg/min). Dá para estimar sem laboratório com o teste de Cooper de 12 minutos ou, de forma mais grosseira, pela razão entre frequência cardíaca máxima e de repouso. E dá para elevar com a combinação de base aeróbica leve e intervalos intensos — nenhum dos dois sozinho entrega tudo." },
      { type: "h2", text: "O conceito: o teto do seu motor aeróbico" },
      { type: "p", text: "Pense no VO2máx como o tamanho do motor. Ele depende de quanto sangue o coração bombeia por minuto e de quanto oxigênio os músculos extraem desse sangue. Não é o único determinante de performance — economia de movimento e o limiar que você sustenta pesam muito, como mostramos no artigo de força para corredores (atlly.com.br/blog/treino-de-forca-para-corredores-economia-lesao) — mas é o teto sobre o qual todo o resto se apoia. Também é um marcador de saúde: a aptidão cardiorrespiratória está entre os preditores mais fortes de longevidade já medidos." },
      { type: "h2", text: "Por que o número importa além da performance" },
      { type: "ul", items: [
        "Na meta-análise de Kodama e colaboradores (2009), com 33 coortes e mais de 100 mil adultos, cada 1 MET a mais de aptidão cardiorrespiratória (3,5 ml/kg/min) se associou a cerca de 13% menos mortalidade por todas as causas e 15% menos eventos cardiovasculares.",
        "Mandsager e colaboradores (2018) acompanharam 122.007 adultos que fizeram teste de esteira: a mortalidade caiu de forma contínua conforme a aptidão subia, sem teto de benefício observado, e o grupo de menor aptidão teve risco comparável ou maior que o associado a tabagismo e diabetes na mesma análise.",
        "A ressalva honesta: são estudos observacionais. Eles mostram associação forte e consistente, não provam que elevar seu número por treino reduz seu risco exatamente na mesma proporção. Ainda assim, sair do grupo menos apto é onde o ganho potencial é maior."
      ]},
      { type: "h2", text: "Como estimar sem laboratório" },
      { type: "h3", text: "Teste de Cooper: 12 minutos" },
      { type: "p", text: "Kenneth Cooper publicou em 1968 um teste de campo simples: correr a maior distância possível em 12 minutos, em percurso plano e medido. A estimativa é VO2máx = (distância em metros - 504,9) / 44,73. Exemplo: quem cobre 2.400 m em 12 minutos tem VO2máx estimado de cerca de 42,4 ml/kg/min; cada 45 m a mais somam aproximadamente 1 ml/kg/min. No estudo original, com militares da Força Aérea americana, a correlação com a medida de laboratório foi de cerca de 0,90. É um esforço máximo de verdade: aqueça bem, escolha um dia descansado e só faça se já treina e não tem contraindicação para esforço intenso." },
      { type: "h3", text: "Razão entre FC máxima e FC de repouso" },
      { type: "p", text: "Uth e colaboradores (2004) mostraram que, em homens treinados, o VO2máx se aproxima de 15,3 vezes a razão entre frequência cardíaca máxima e de repouso. Exemplo: FC máxima de 190 e repouso de 60 dão 15,3 x 3,17, cerca de 48,5 ml/kg/min. É conveniente porque não exige esforço, mas é a estimativa mais grosseira: depende de uma FC máxima real (fórmula por idade erra bastante) e de um repouso medido com calma, e tende a superestimar em pessoas muito treinadas. Use como triagem, não como veredito." },
      { type: "h3", text: "E o número do relógio?" },
      { type: "p", text: "Relógios estimam VO2máx a partir de ritmo e frequência cardíaca em corridas registradas, com algoritmos próprios. O valor absoluto pode errar vários ml/kg/min para uma pessoa específica, mas a tendência ao longo de meses, no mesmo aparelho e em condições parecidas, costuma ser informativa. Trate o relógio como termômetro de evolução, e um teste de campo padronizado, repetido a cada 8 a 12 semanas, como sua referência comparável." },
      { type: "h2", text: "Como treinar para elevar o VO2máx" },
      { type: "ul", items: [
        "Base leve consistente: sessões em zona 2 constroem o volume aeróbico que sustenta o teto. Nosso artigo de zona 2 na corrida (atlly.com.br/blog/zona-2-corrida-como-achar-ritmo-sem-laboratorio) ensina a achar esse ritmo sem laboratório.",
        "Intervalos intensos 1 a 2 vezes por semana: tiros longos como 4 x 4 minutos fortes, com 3 minutos leves entre eles, acumulam tempo perto do teto. A meta-análise de Milanović, Sporiš e Weston (2015) mostrou que o HIIT eleva o VO2máx em média 5,5 ml/kg/min em adultos saudáveis, um pouco acima do treino contínuo; os protocolos estão detalhados no nosso artigo de HIIT e CrossFit para VO2máx (atlly.com.br/blog/hiit-crossfit-vo2max-evidencias-protocolos).",
        "Progressão com recuperação: intensidade alta todo dia vira intensidade média com fadiga alta. Dias duros precisam de dias leves de verdade entre eles, e o readiness ajuda a decidir, como no artigo de recuperação (atlly.com.br/blog/recuperacao-readiness-treinar-melhor).",
        "Expectativa realista: iniciantes sobem rápido nos primeiros meses; quem já treina há anos ganha devagar, e manter o número com a idade já é vitória. Genética define parte importante do teto, e comparar seu número com o de outra pessoa diz menos que acompanhar o seu ao longo do tempo."
      ]},
      { type: "h2", text: "Erros comuns" },
      { type: "ul", items: [
        "Fazer teste máximo sem base de treino ou sem aquecimento, e tirar conclusões de um dia ruim.",
        "Comparar estimativas de métodos diferentes como se fossem o mesmo número: Cooper, relógio e fórmula de FC podem divergir vários pontos na mesma pessoa.",
        "Treinar só intervalado e negligenciar o volume leve que sustenta a adaptação.",
        "Perseguir o número do relógio semana a semana, quando ele oscila com calor, sono e fadiga.",
        "Ignorar força e economia: dois atletas com o mesmo VO2máx podem ter performances bem diferentes."
      ]},
      { type: "h2", text: "Resumo acionável" },
      { type: "p", text: "Estime seu ponto de partida com um método só — Cooper se você já corre, razão de FC como triagem se não — e repita o mesmo teste em 8 a 12 semanas. Nesse intervalo, some base leve consistente com 1 a 2 sessões intensas por semana e registre tudo: no ATLLY Pro (atlly.com.br/ativar), corrida, força, frequência cardíaca e recuperação ficam no mesmo sistema para você enxergar a tendência real, não o ruído de um dia. Se o objetivo é condicionamento com estrutura pronta, o Guia Funcional + HIIT + CrossFit da loja ATLLY custa R$ 37 em atlly.com.br/aluno." },
      { type: "h2", text: "Perguntas frequentes" },
      { type: "h3", text: "Qual é um bom VO2máx?" },
      { type: "p", text: "Depende de idade e sexo. Como referência grosseira para adultos de 30 a 39 anos, valores perto de 40 ml/kg/min já são bons para homens e muito bons para mulheres, e acima de 50 indicam aptidão alta. Mais útil que a faixa é sua evolução pessoal." },
      { type: "h3", text: "Como calcular o VO2máx pelo teste de Cooper?" },
      { type: "p", text: "Corra o máximo que conseguir em 12 minutos e aplique: VO2máx = (distância em metros - 504,9) / 44,73. Cobrir 2.400 m estima cerca de 42,4 ml/kg/min." },
      { type: "h3", text: "O VO2máx do relógio é confiável?" },
      { type: "p", text: "Como tendência, sim; como valor absoluto, com cautela. Ele é uma estimativa por algoritmo e pode errar vários ml/kg/min. Confirme com um teste de campo padronizado de tempos em tempos." },
      { type: "h3", text: "Quanto tempo para aumentar o VO2máx?" },
      { type: "p", text: "Com treino consistente, mudanças mensuráveis costumam aparecer em 8 a 12 semanas, mais rápido em iniciantes. É o intervalo razoável para repetir o teste e comparar." },
      { type: "h2", text: "Referências" },
      { type: "ul", items: [
        "Cooper KH. A means of assessing maximal oxygen intake: correlation between field and treadmill testing. JAMA, 1968;203(3):201-204.",
        "Uth N, Sørensen H, Overgaard K, Pedersen PK. Estimation of VO2max from the ratio between HRmax and HRrest: the Heart Rate Ratio Method. European Journal of Applied Physiology, 2004. DOI: 10.1007/s00421-003-0988-y",
        "Kodama S et al. Cardiorespiratory fitness as a quantitative predictor of all-cause mortality and cardiovascular events in healthy men and women: a meta-analysis. JAMA, 2009. DOI: 10.1001/jama.2009.681",
        "Mandsager K et al. Association of Cardiorespiratory Fitness With Long-term Mortality Among Adults Undergoing Exercise Treadmill Testing. JAMA Network Open, 2018. DOI: 10.1001/jamanetworkopen.2018.3605",
        "Milanović Z, Sporiš G, Weston M. Effectiveness of High-Intensity Interval Training (HIT) and Continuous Endurance Training for VO2max Improvements. Sports Medicine, 2015. DOI: 10.1007/s40279-015-0365-0"
      ]}
    ]
  },
  {
    slug: "volume-semanal-musculacao-hipertrofia-ciencia",
    title: "Volume semanal na musculação: quantas séries por músculo para hipertrofia?",
    description:
      "O que meta-análises dizem sobre séries semanais por grupo muscular: dose-resposta, retornos decrescentes, como montar a semana e quando o volume vira excesso.",
    category: "Musculação",
    publishedAt: "2026-12-30",
    readingMinutes: 6,
    guideMention:
      "Quer sair da teoria com fichas prontas e imagens de cada exercício? Os Guias de Musculação Masculina e Feminina da loja ATLLY custam R$ 37 cada e um inclui o outro como bônus: atlly.com.br/aluno",
    blocks: [
      { type: "p", text: "Quantas séries por semana um músculo precisa para crescer? É uma das perguntas mais discutidas da musculação — e uma das poucas com resposta quantitativa razoável na literatura. A boa notícia: você não precisa de volume extremo para evoluir. A notícia honesta: mais volume tende a render mais, mas cada série extra rende menos que a anterior." },
      { type: "h2", text: "O conceito: volume é dose, e dose tem retorno decrescente" },
      { type: "p", text: "Volume semanal é o número de séries duras por grupo muscular na semana — séries de trabalho próximas da falha, não aquecimento. Pense nele como dose de um remédio: abaixo de um mínimo, o efeito é pequeno; subindo a dose, o efeito cresce; mas a curva achata. A meta-regressão mais completa até aqui, de Pelland e colaboradores (2026), reuniu 67 estudos e 2.058 participantes e encontrou exatamente isso: o melhor modelo para hipertrofia foi o de raiz quadrada, ou seja, retornos decrescentes sem um platô claro. Na média dos estudos, cada série semanal adicional se associou a cerca de 0,24% a mais de tamanho muscular — e esse ganho marginal diminui conforme o volume sobe." },
      { type: "h2", text: "O que a evidência mostra, em números" },
      { type: "ul", items: [
        "Pouco já funciona: a dose mínima com ganho detectável estimada por Pelland et al. (2026) é de apenas 4 séries semanais por grupo muscular.",
        "A referência clássica de Schoenfeld, Ogborn e Krieger (2017), com 15 estudos, achou ganhos médios de 5,4% com menos de 5 séries semanais, 6,6% com 5 a 9 e 9,8% com 10 ou mais — uma tendência consistente, embora a comparação por faixas não tenha atingido significância convencional (p = 0,074).",
        "Em homens treinados, a revisão de Baz-Valle e colaboradores (2022) não encontrou vantagem clara de passar de 20 séries semanais: 12 a 20 séries por grupo apareceram como faixa prática suficiente para a maioria.",
        "No experimento de Schoenfeld e colaboradores (2019), homens treinados que fizeram 5 séries por exercício cresceram mais que os de 1 série em coxa e flexores do cotovelo — mas força e resistência muscular foram iguais entre os grupos."
      ]},
      { type: "p", text: "Juntando as peças: existe dose-resposta, ela é mais inclinada no começo e achata depois. Para a maioria das pessoas, algo entre 8 e 16 séries semanais bem executadas por grupo muscular captura a maior parte do benefício. Acima de 20, o ganho extra existe em média, mas é pequeno, custa tempo e cobra recuperação." },
      { type: "h2", text: "Como contar séries sem se enganar" },
      { type: "p", text: "Um detalhe que muda qualquer comparação: séries indiretas. No supino, o tríceps trabalha junto; na remada, o bíceps também. Pelland e colaboradores testaram contar essas séries como 1, como 0 ou como meia série — e a contagem fracionada (0,5) foi a que melhor explicou os resultados. Na prática: se você faz 12 séries semanais de supino e desenvolvimento, seu tríceps já recebeu algo como 6 séries indiretas; ele não precisa de outras 16 diretas para completar a dose." },
      { type: "h2", text: "Aplicação: montando a semana" },
      { type: "ul", items: [
        "Iniciante (até 1 ano): 6 a 10 séries semanais por grupo, divididas em 2 sessões. Técnica e constância valem mais que volume.",
        "Intermediário: 10 a 16 séries semanais por grupo, em 2 sessões, com progressão de carga registrada.",
        "Avançado ou músculo prioritário: 16 a 22 séries por período limitado, aceitando que o retorno por série cai — e reduzindo o volume dos demais grupos.",
        "Séries duras: termine a maioria a 1–3 repetições da falha. A meta-regressão de Robinson e colaboradores (2024) mostrou que, para hipertrofia, quanto mais perto da falha, maior o ganho; série leve demais não conta como dose."
      ]},
      { type: "p", text: "Frequência, aliás, é ferramenta e não motor: equalizado o volume semanal, treinar o grupo mais vezes por semana teve efeito pequeno e incerto sobre hipertrofia na análise de Pelland. Dividir em duas sessões serve principalmente para manter a qualidade das séries — 16 séries de peito num dia só costumam virar 8 boas e 8 arrastadas." },
      { type: "h2", text: "Quando o volume vira excesso" },
      { type: "p", text: "A ciência ainda não definiu um teto a partir do qual mais volume prejudica o crescimento — acima de 30 a 40 séries semanais os dados são escassos. Mas os sinais práticos de excesso aparecem antes: cargas estagnadas ou caindo por semanas, dor muscular que não passa, sono pior, queda de disposição. Se isso acontece, o problema raramente é falta de volume; é recuperação insuficiente para a dose atual. É aqui que acompanhar readiness ajuda: nosso artigo sobre recuperação e readiness (atlly.com.br/blog/recuperacao-readiness-treinar-melhor) mostra como ajustar o dia sem abandonar o plano." },
      { type: "h2", text: "Erros comuns" },
      { type: "ul", items: [
        "Copiar o volume de atleta avançado sendo iniciante.",
        "Contar aquecimento e séries leves como volume.",
        "Somar séries diretas ignorando o trabalho indireto de braços e ombros.",
        "Aumentar volume sem registrar carga e repetições — sem registro, não há como saber se a dose está funcionando.",
        "Tratar 10 séries como piso obrigatório: abaixo disso ainda há crescimento, só que menor."
      ]},
      { type: "h2", text: "Resumo acionável" },
      { type: "p", text: "Comece com 8 a 12 séries semanais duras por grupo, divididas em duas sessões. Registre tudo. Se estiver recuperando bem e a progressão travar por algumas semanas, adicione 2 séries ao grupo prioritário — não a todos de uma vez. Volume é uma alavanca, não uma identidade: a dose certa é a maior que você recupera, sustenta e progride. Para estruturar isso em fichas completas, veja também nosso guia de musculação masculina (atlly.com.br/blog/musculacao-masculina-guia-completo) e o guia feminino (atlly.com.br/blog/musculacao-feminina-guia-completo). E para registrar cargas, volume e recuperação num só sistema, ative o ATLLY Pro em atlly.com.br/ativar." },
      { type: "h2", text: "Perguntas frequentes" },
      { type: "h3", text: "Quantas séries por semana para hipertrofia?" },
      { type: "p", text: "Para a maioria, 8 a 16 séries duras por grupo muscular por semana. Iniciantes evoluem bem com 6 a 10; avançados podem testar 16 a 22 em músculos prioritários, com retorno decrescente." },
      { type: "h3", text: "Mais volume sempre significa mais músculo?" },
      { type: "p", text: "Em média, sim, mas cada série extra rende menos. Passar de 20 séries semanais raramente mostrou vantagem clara em treinados, e cobra tempo e recuperação." },
      { type: "h3", text: "Treinar o músculo 2x por semana é melhor que 1x?" },
      { type: "p", text: "Com o mesmo volume total, a diferença para hipertrofia é pequena. Dividir em duas sessões ajuda a manter a qualidade das séries e acomodar volumes maiores." },
      { type: "h2", text: "Referências" },
      { type: "ul", items: [
        "Pelland JC et al. The Resistance Training Dose Response: Meta-Regressions Exploring the Effects of Weekly Volume and Frequency on Muscle Hypertrophy and Strength Gains. Sports Medicine, 2026. DOI: 10.1007/s40279-025-02344-w",
        "Schoenfeld BJ, Ogborn D, Krieger JW. Dose-response relationship between weekly resistance training volume and increases in muscle mass. Journal of Sports Sciences, 2017. DOI: 10.1080/02640414.2016.1210197",
        "Baz-Valle E et al. A Systematic Review of the Effects of Different Resistance Training Volumes on Muscle Hypertrophy. Journal of Human Kinetics, 2022. DOI: 10.2478/hukin-2022-0017",
        "Schoenfeld BJ et al. Resistance Training Volume Enhances Muscle Hypertrophy but Not Strength in Trained Men. Medicine & Science in Sports & Exercise, 2019. DOI: 10.1249/MSS.0000000000001764",
        "Robinson ZP et al. Exploring the Dose-Response Relationship Between Estimated Resistance Training Proximity to Failure, Strength Gain, and Muscle Hypertrophy. Sports Medicine, 2024. DOI: 10.1007/s40279-024-02069-2"
      ]}
    ]
  },
  {
    slug: "hiit-crossfit-vo2max-evidencias-protocolos",
    title: "HIIT e CrossFit para VO2máx: o que a ciência sustenta (e como aplicar)",
    description:
      "Meta-análises de HIIT, protocolo 4x4, o Tabata original e a evidência real do CrossFit: quanto o VO2máx melhora, protocolos prontos e como não quebrar.",
    category: "Funcional e HIIT",
    publishedAt: "2026-12-30",
    readingMinutes: 6,
    guideMention:
      "Quer protocolos prontos e WODs escalados? O Guia Funcional + HIIT + CrossFit da loja ATLLY custa R$ 37, com exercícios ilustrados: atlly.com.br/aluno",
    blocks: [
      { type: "p", text: "Treino intervalado de alta intensidade promete muito condicionamento em pouco tempo. A pergunta que importa é quanto dessa promessa a ciência confirma — e como aplicar sem transformar cada sessão num teste de sobrevivência. A resposta curta: HIIT melhora o VO2máx de forma consistente, ganha do treino contínuo por margem modesta, e o CrossFit, especificamente, tem evidência controlada bem mais fina do que o marketing sugere." },
      { type: "h2", text: "O conceito: VO2máx e por que intervalos funcionam" },
      { type: "p", text: "VO2máx é a capacidade máxima do corpo de captar e usar oxigênio — um dos melhores marcadores de condicionamento e saúde cardiovascular. Intervalos intensos empurram o coração a trabalhar perto do teto por minutos acumulados, estímulo que o treino moderado raramente entrega. É esse tempo em intensidade alta que parece dirigir a adaptação." },
      { type: "h2", text: "O que as meta-análises mostram" },
      { type: "ul", items: [
        "Milanović, Sporiš e Weston (2015) reuniram 28 estudos e 723 adultos saudáveis: o HIIT elevou o VO2máx em média 5,5 ml/kg/min e o treino contínuo, 4,9 — vantagem direta pequena do HIIT, de 1,2 ml/kg/min. Ou seja: os dois funcionam muito; o intervalo ganha por pouco, não por goleada.",
        "Em pacientes cardiometabólicos, Weston, Wisløff e Coombes (2014) acharam ganho de VO2pico 3,03 ml/kg/min maior com HIIT que com treino moderado — resultado de protocolos supervisionados em população clínica, não um número para transferir direto ao aluno saudável.",
        "Tiro longo ou sprint curto? A meta-análise de Oliveira-Nunes e colaboradores (2021), com 19 estudos comparando HIIT e SIT (tiros supramáximos curtos), não encontrou diferença significativa de ganho de VO2máx. A escolha é por tolerância, modalidade e risco articular — não por superioridade comprovada."
      ]},
      { type: "h2", text: "Protocolos com nome e sobrenome" },
      { type: "h3", text: "4x4 norueguês" },
      { type: "p", text: "No estudo de Helgerud e colaboradores (2007), 40 homens moderadamente treinados treinaram 3x por semana por 8 semanas, com o mesmo trabalho total. Quem fez 4 tiros de 4 minutos a 90–95% da frequência cardíaca máxima, com 3 minutos ativos entre eles, aumentou o VO2máx em 7,2% — significativamente mais que os grupos de treino contínuo. É o protocolo mais defensável para quem quer condicionamento sério: tiros longos o bastante para acumular tempo perto do teto, pausas que permitem repetir com qualidade." },
      { type: "h3", text: "Tabata: o original não é o da academia" },
      { type: "p", text: "O estudo de Tabata e colaboradores (1996) usou 7 a 8 tiros de 20 segundos a cerca de 170% do VO2máx em cicloergômetro, 5 dias por semana, em apenas 7 sujeitos treinados. Resultado: VO2máx +7 ml/kg/min e capacidade anaeróbia +28%. O formato 20/10 com agachamento e burpee em intensidade qualquer é só um cronômetro inspirado no estudo — pode ser um bom treino, mas não carrega a evidência do original, e ninguém precisa de 5 sessões exaustivas por semana para evoluir." },
      { type: "h3", text: "EMOM e AMRAP no CrossFit" },
      { type: "p", text: "Formatos como EMOM (um movimento a cada minuto) e AMRAP (máximo de repetições num tempo) organizam densidade e esforço. A revisão sistemática de Claudino e colaboradores (2018) mediu a demanda aguda dos WODs: frequência cardíaca de 54% a 98% da máxima e percepção de esforço de 8 a 9 em 10 — alguns WODs são realmente alta intensidade, outros são moderados. Mas, na meta-análise de intervenções, nenhuma variável atingiu resultado significativo: prometer um ganho específico de VO2máx com CrossFit seria extrapolar além dos dados. O ganho aeróbio plausível vem do componente intervalado, o mesmo estudado no HIIT." },
      { type: "h2", text: "Aplicação: uma semana que funciona sem quebrar" },
      { type: "ul", items: [
        "2 a 3 sessões intensas por semana, em dias não consecutivos — é a frequência dos protocolos que geraram os números acima.",
        "Sessão A (VO2máx): 4x4 minutos forte (percepção 8–9/10, falando só palavras soltas), 3 minutos leve entre tiros. Comece com 3 tiros se for iniciante.",
        "Sessão B (densidade): EMOM de 12 a 16 minutos alternando movimentos simples e escalados, terminando cada minuto com 15–20 segundos de folga.",
        "Nos outros dias: musculação, técnica e cardio leve. Empilhar HIIT, WOD pesado e perna máxima no mesmo microciclo soma estressores que nenhum estudo testou juntos.",
        "Escale sem vergonha: carga, volume, complexidade e impacto são as alavancas. Técnica sob fadiga é onde ombro e lombar pagam a conta — são os locais de lesão mais citados na literatura de CrossFit, com incidência de 1,9 a 3,1 lesões por 1.000 horas."
      ]},
      { type: "p", text: "Interferência existe, mas é administrável: a meta-análise de Wilson e colaboradores (2012) mostrou que somar aeróbio ao treino de força atenua principalmente a potência, e que o efeito cresce com frequência e duração do aeróbio. Separar os estímulos mais duros em dias diferentes e controlar o volume de impacto resolve a maior parte do problema. Para começar do zero com segurança, veja nosso guia de funcional, HIIT e CrossFit para iniciantes (atlly.com.br/blog/treino-funcional-hiit-crossfit-iniciantes)." },
      { type: "h2", text: "Erros comuns" },
      { type: "ul", items: [
        "Transformar todo treino em teste máximo: intensidade alta todo dia vira intensidade média com fadiga alta.",
        "Achar que HIIT dispensa base aeróbia — o treino contínuo quase empata no VO2máx e sustenta a recuperação entre sessões duras.",
        "Copiar WOD de atleta sem escalar carga e ginástica sob fadiga.",
        "Subir volume e intensidade ao mesmo tempo, semana após semana, sem semana leve."
      ]},
      { type: "h2", text: "Resumo acionável" },
      { type: "p", text: "Duas sessões intervaladas bem feitas por semana — um 4x4 e um EMOM escalado — entregam a maior parte do benefício comprovado. O resto é constância, técnica e recuperação, que você pode acompanhar junto do treino de força e do readiness no ATLLY Pro (atlly.com.br/ativar). Condicionamento de verdade é o que você sustenta por meses, não o que sobrevive por duas semanas." },
      { type: "h2", text: "Perguntas frequentes" },
      { type: "h3", text: "HIIT é melhor que corrida contínua para o VO2máx?" },
      { type: "p", text: "Um pouco, em média: cerca de 1,2 ml/kg/min a mais nas comparações diretas em adultos saudáveis. Os dois melhoram muito em relação ao sedentarismo; combine os dois em vez de escolher um time." },
      { type: "h3", text: "Quantas vezes por semana fazer HIIT?" },
      { type: "p", text: "Para a maioria, 2 a 3 sessões intensas em dias não consecutivos. É a frequência usada nos estudos que demonstraram os ganhos." },
      { type: "h3", text: "CrossFit melhora o VO2máx?" },
      { type: "p", text: "Provavelmente ajuda pelo componente intervalado, mas a meta-análise específica de CrossFit não encontrou resultado significativo nas intervenções analisadas. A evidência forte é do HIIT em geral, não da marca." },
      { type: "h2", text: "Referências" },
      { type: "ul", items: [
        "Milanović Z, Sporiš G, Weston M. Effectiveness of High-Intensity Interval Training (HIT) and Continuous Endurance Training for VO2max Improvements. Sports Medicine, 2015. DOI: 10.1007/s40279-015-0365-0",
        "Helgerud J et al. Aerobic high-intensity intervals improve VO2max more than moderate training. Medicine & Science in Sports & Exercise, 2007. DOI: 10.1249/mss.0b013e3180304570",
        "Tabata I et al. Effects of moderate-intensity endurance and high-intensity intermittent training on anaerobic capacity and VO2max. Medicine & Science in Sports & Exercise, 1996. DOI: 10.1097/00005768-199610000-00018",
        "de Oliveira-Nunes SG et al. HIIT vs. SIT: What Is the Better to Improve VO2max? International Journal of Environmental Research and Public Health, 2021. DOI: 10.3390/ijerph182413120",
        "Claudino JG et al. CrossFit Overview: Systematic Review and Meta-analysis. Sports Medicine – Open, 2018. DOI: 10.1186/s40798-018-0124-5",
        "Weston KS, Wisløff U, Coombes JS. High-intensity interval training in patients with lifestyle-induced cardiometabolic disease. British Journal of Sports Medicine, 2014. DOI: 10.1136/bjsports-2013-092576"
      ]}
    ]
  },
  {
    slug: "treino-de-forca-para-corredores-economia-lesao",
    title: "Treino de força para corredores: economia de corrida, performance e lesão",
    description:
      "O que meta-análises dizem sobre força para corredores: economia de corrida, carga pesada vs pliometria, lesão e um protocolo prático de 2x por semana.",
    category: "Corrida",
    publishedAt: "2026-12-30",
    readingMinutes: 6,
    guideMention:
      "Quer a base de força estruturada? Os Guias de Musculação da loja ATLLY custam R$ 37 e um inclui o outro como bônus: atlly.com.br/aluno",
    blocks: [
      { type: "p", text: "Corredor que só corre deixa performance na mesa — e, talvez, proteção também. O treino de força é hoje uma das intervenções com melhor suporte científico para quem corre: melhora a economia de corrida, tende a melhorar tempos até 10 km e não deixa ninguém pesado ou lento, como diz o folclore. Este artigo separa o que a evidência sustenta do que ela ainda não provou." },
      { type: "h2", text: "O conceito: economia de corrida" },
      { type: "p", text: "Economia de corrida é o custo de oxigênio para sustentar um ritmo. Dois corredores com o mesmo VO2máx podem ter performances bem diferentes se um gasta menos energia por quilômetro. É aí que a força atua: músculos e tendões mais fortes e rígidos devolvem energia elástica a cada passada e recrutam menos fibras para o mesmo ritmo. O VO2máx em si quase não muda com treino de força — o que muda é o quanto você rende com o motor que já tem." },
      { type: "h2", text: "O que as meta-análises mostram" },
      { type: "ul", items: [
        "Blagrove, Howatson e Hayes (2018) revisaram 24 estudos em corredores de meio-fundo e fundo: economia de corrida melhorou de 2% a 8% entre os estudos que a mediram, com tendência de melhora em provas de 1,5 a 10 km — e composição corporal tipicamente inalterada. Nada de ficar pesado.",
        "Em corredores de alto nível (VO2máx acima de 60), Balsalobre-Fernández e colaboradores (2016) encontraram efeito grande sobre a economia, com programas de 2 a 3 sessões semanais por 8 a 12 semanas combinando força, saltos e sprints curtos.",
        "Comparando métodos, Eihara e colaboradores (2022) acharam vantagem da força pesada (acima de 70% de 1RM) sobre a pliometria isolada para economia de corrida, com benefício maior em programas de 10 semanas ou mais.",
        "Llanos-Lagos e colaboradores (2024) reforçaram: carga alta (80% de 1RM ou mais) e métodos combinados melhoraram a economia; carga submáxima isolada e isometria isolada, não. Traduzindo: circuitinho leve com pesinho rosa não é o estímulo que os estudos testaram."
      ]},
      { type: "h2", text: "E a prevenção de lesão? A parte honesta" },
      { type: "p", text: "Aqui é preciso separar duas afirmações. No esporte em geral, as meta-análises de Lauersen e colaboradores (2014; atualização em 2018) mostraram que treino de força reduziu o risco de lesão para cerca de um terço — mas esses estudos são majoritariamente de esportes coletivos e de contato, com lesões agudas. Já na única meta-análise específica em corredores de endurance, Wu e colaboradores (2024) não encontraram redução significativa de lesão com programas de exercício — embora os programas fossem mistos, geralmente leves, sem supervisão e de baixa qualidade metodológica. A frase segura é: força protege no esporte em geral; em corredores especificamente, a evidência direta ainda é inconclusiva. Quem promete que musculação elimina lesão de corrida está vendendo certeza que a ciência não tem — mas força bem dosada segue sendo a aposta mais razoável, e o benefício de performance, esse sim, está bem documentado." },
      { type: "h2", text: "Aplicação: protocolo de 2x por semana" },
      { type: "p", text: "Duas sessões curtas bastam para colher o efeito estudado. Um modelo prático, de 35 a 45 minutos:" },
      { type: "ul", items: [
        "Sessão A: agachamento ou leg press pesado (4 séries de 4–6 repetições), stiff (3x6), panturrilha em pé com carga (3x8) e prancha lateral (2x30–45s por lado).",
        "Sessão B: levantamento terra ou hip thrust (4x4–6), afundo ou búlgaro (3x6 por perna), panturrilha sentado (3x10) e 3 séries de 6 saltos baixos com aterrissagem controlada, se suas articulações toleram impacto.",
        "Carga: pesada de verdade nas séries principais, terminando a 1–3 repetições da falha, com técnica impecável. Progrida a carga aos poucos, como na musculação.",
        "Duração do bloco: comprometa-se com 10 a 12 semanas antes de julgar o resultado — é o prazo em que os estudos medem o efeito."
      ]},
      { type: "h2", text: "Como encaixar sem atrapalhar a corrida" },
      { type: "p", text: "O medo da interferência é maior que o fenômeno. A meta-análise de Schumann e colaboradores (2022), com 43 estudos, não encontrou prejuízo para força máxima nem hipertrofia ao combinar aeróbio e força; quem sofre um pouco é a potência explosiva, principalmente quando as duas sessões são coladas. Na prática: separe força e corrida-chave por pelo menos 3 horas quando forem no mesmo dia, evite perna pesada na véspera do longão ou do treino de qualidade, e aceite que nas primeiras duas semanas a perna pode ficar mais pesada nos tiros — é adaptação, não regressão. Nenhum estudo definiu o dia perfeito da semana; isso é gestão de fadiga, e acompanhar readiness e carga total ajuda a decidir, como mostramos no artigo de recuperação (atlly.com.br/blog/recuperacao-readiness-treinar-melhor)." },
      { type: "h2", text: "Erros comuns" },
      { type: "ul", items: [
        "Fazer só exercícios leves de core e elástico esperando o efeito dos estudos de carga pesada.",
        "Estrear força pesada na semana da prova ou no pico de volume de corrida.",
        "Treinar perna até a falha e destruir os dois treinos de corrida seguintes.",
        "Desistir na terceira semana porque o ritmo ainda não mudou — o efeito é de bloco, não de sessão."
      ]},
      { type: "h2", text: "Resumo acionável" },
      { type: "p", text: "Duas sessões semanais de força pesada e bem executadas, por 10 a 12 semanas, tendem a deixar sua corrida mais econômica e seus tempos até 10 km melhores, sem custo de massa corporal. Comece leve na carga, pesado na intenção, e registre tudo junto da corrida: no ATLLY Pro (atlly.com.br/ativar), força, corrida e recuperação vivem no mesmo sistema, para a carga total da semana nunca sair do seu controle. Se você ainda está construindo a base, comece pelo nosso guia de corrida para iniciantes (atlly.com.br/blog/corrida-para-iniciantes-guia)." },
      { type: "h2", text: "Perguntas frequentes" },
      { type: "h3", text: "Musculação deixa o corredor pesado e lento?" },
      { type: "p", text: "Nos estudos revisados, composição corporal e VO2máx tipicamente não mudaram, e a economia de corrida melhorou. O efeito observado é o oposto do medo clássico." },
      { type: "h3", text: "Quantas vezes por semana um corredor deve fazer força?" },
      { type: "p", text: "A dose com suporte é de 2 a 3 sessões semanais por 8 a 12 semanas. Para a maioria dos corredores amadores, 2 sessões bem feitas já entregam o benefício." },
      { type: "h3", text: "Força previne lesão de corrida?" },
      { type: "p", text: "No esporte em geral, a redução de risco é grande e consistente. Em corredores especificamente, a evidência direta ainda é inconclusiva — força é uma aposta razoável, não uma garantia." },
      { type: "h2", text: "Referências" },
      { type: "ul", items: [
        "Blagrove RC, Howatson G, Hayes PR. Effects of Strength Training on the Physiological Determinants of Middle- and Long-Distance Running Performance. Sports Medicine, 2018. DOI: 10.1007/s40279-017-0835-7",
        "Balsalobre-Fernández C, Santos-Concejero J, Grivas GV. Effects of Strength Training on Running Economy in Highly Trained Runners. Journal of Strength and Conditioning Research, 2016. DOI: 10.1519/JSC.0000000000001316",
        "Eihara Y et al. Heavy Resistance Training Versus Plyometric Training for Improving Running Economy and Running Time Trial Performance. Sports Medicine – Open, 2022. DOI: 10.1186/s40798-022-00511-1",
        "Llanos-Lagos C et al. Effect of Strength Training Programs in Middle- and Long-Distance Runners' Economy at Different Running Speeds. Sports Medicine, 2024. DOI: 10.1007/s40279-023-01978-y",
        "Lauersen JB, Andersen TE, Andersen LB. Strength training as superior, dose-dependent and safe prevention of acute and overuse sports injuries. British Journal of Sports Medicine, 2018. DOI: 10.1136/bjsports-2018-099078",
        "Wu H et al. Do Exercise-Based Prevention Programs Reduce Injury in Endurance Runners? Sports Medicine, 2024. DOI: 10.1007/s40279-024-01993-7",
        "Schumann M et al. Compatibility of Concurrent Aerobic and Strength Training for Skeletal Muscle Size and Function. Sports Medicine, 2022. DOI: 10.1007/s40279-021-01587-7"
      ]}
    ]
  },
  {
    slug: "musculacao-masculina-guia-completo",
    title: "Musculação masculina: guia completo para treinar com método",
    description:
      "Guia completo de musculação masculina: divisão de treino, exercícios-base, progressão de carga, alimentação e recuperação para evoluir com consistência.",
    category: "Musculação",
    publishedAt: "2026-12-30",
    readingMinutes: 7,
    guideMention:
      "Quer as fichas prontas, com imagens de cada exercício? O Guia de Musculação Masculina da loja ATLLY custa R$ 37 e ainda inclui o Guia Feminino como bônus.",
    blocks: [
      { type: "p", text: "Musculação não é só levantar peso: é aplicar estímulo, recuperar e repetir com progressão. Quem treina sem método até sua, mas demora a ver resultado. Este guia organiza o essencial para você montar uma rotina masculina eficiente, seja iniciante ou intermediário." },
      { type: "h2", text: "1. Defina a divisão de treino pela sua semana real" },
      { type: "p", text: "A melhor divisão é a que você consegue cumprir toda semana. Para a maioria dos homens, três a cinco sessões semanais funcionam bem:" },
      { type: "ul", items: [
        "3 dias: corpo inteiro (full body) com exercícios compostos.",
        "4 dias: superior / inferior, repetindo cada um duas vezes.",
        "5 dias: push, pull, legs, superior e inferior, ou um grupo muscular por dia com um dia de reforço."
      ]},
      { type: "p", text: "Frequência importa: treinar cada grupo muscular duas vezes por semana costuma render mais do que destruí-lo uma única vez e passar seis dias esperando." },
      { type: "h2", text: "2. Priorize os exercícios-base" },
      { type: "p", text: "Construa a sessão em torno de movimentos compostos, que recrutam vários músculos e permitem progredir carga por anos:" },
      { type: "ul", items: [
        "Agachamento ou leg press para pernas completas.",
        "Levantamento terra ou stiff para cadeia posterior.",
        "Supino reto e inclinado para peito, ombros e tríceps.",
        "Remada e puxada para costas e bíceps.",
        "Desenvolvimento para ombros."
      ]},
      { type: "p", text: "Depois dos básicos, complete com isoladores (rosca, tríceps na polia, elevação lateral, panturrilha) em séries de 10 a 15 repetições." },
      { type: "h2", text: "3. Progressão: o motor do resultado" },
      { type: "p", text: "Anote carga e repetições de cada exercício. Quando completar o topo da faixa de repetições em todas as séries com boa técnica, aumente a carga na próxima sessão (2,5 kg nos básicos, o menor incremento possível nos isoladores). Sem registro, você treina no escuro." },
      { type: "h3", text: "Volume semanal de referência" },
      { type: "p", text: "Para hipertrofia, uma referência prática é de 10 a 20 séries semanais por grupo muscular, ajustando pela sua recuperação. Comece no piso da faixa e suba só se estiver recuperando bem entre as sessões." },
      { type: "h2", text: "4. Alimentação sem complicação" },
      { type: "ul", items: [
        "Proteína: mire cerca de 1,6 a 2,2 g por kg de peso corporal ao dia.",
        "Energia: para ganhar massa, um leve superávit; para perder gordura, déficit moderado mantendo a proteína alta.",
        "Sono: 7 a 9 horas. É dormindo que o estímulo vira músculo."
      ]},
      { type: "h2", text: "5. Recuperação também é treino" },
      { type: "p", text: "Dor muscular constante, queda de performance e sono ruim são sinais de que o estímulo passou da recuperação. Nesses dias, reduza volume ou troque a sessão pesada por técnica e mobilidade. Na ATLLY, o painel de Readiness e Recovery ajuda a decidir a intensidade do dia com dados, não com achismo." },
      { type: "h2", text: "Erros comuns que travam a evolução" },
      { type: "ul", items: [
        "Trocar de treino toda semana por novidade.",
        "Treinar sempre até a falha em todos os exercícios.",
        "Ignorar pernas e cadeia posterior.",
        "Não registrar cargas e repetir o mesmo estímulo por meses."
      ]},
      { type: "p", text: "Com divisão clara, exercícios-base, progressão registrada e recuperação respeitada, a musculação vira um sistema previsível de evolução." }
    ]
  },
  {
    slug: "musculacao-feminina-guia-completo",
    title: "Musculação feminina: guia completo de treino e evolução",
    description:
      "Guia de musculação feminina: divisão semanal, foco em glúteos e pernas, progressão, mitos sobre ficar musculosa e como acompanhar a evolução.",
    category: "Musculação",
    publishedAt: "2026-12-30",
    readingMinutes: 7,
    guideMention:
      "Quer fichas completas com imagens de cada exercício? O Guia de Musculação Feminina da loja ATLLY custa R$ 37 e ainda inclui o Guia Masculino como bônus.",
    blocks: [
      { type: "p", text: "Musculação feminina não precisa de treino leve nem de medo de carga. Precisa de método: estímulo progressivo, técnica e constância. Este guia mostra como estruturar a semana e evoluir com segurança." },
      { type: "h2", text: "Musculação deixa a mulher musculosa?" },
      { type: "p", text: "Não por acidente. Ganhar muita massa muscular exige anos de treino pesado, dieta específica e, em geral, uma genética favorável. O que a musculação entrega para a maioria das mulheres é firmeza, curvas mais definidas, força para o dia a dia e um metabolismo mais ativo." },
      { type: "h2", text: "Como dividir a semana" },
      { type: "ul", items: [
        "3 dias: corpo inteiro, com ênfase alternada em pernas e glúteos.",
        "4 dias: inferior / superior / inferior / superior.",
        "5 dias: glúteos e posterior, costas e bíceps, quadríceps, ombros e tríceps, glúteos de novo."
      ]},
      { type: "p", text: "Glúteos respondem bem a frequência: duas sessões semanais com exercícios diferentes (um dia mais pesado, outro mais metabólico) costumam funcionar melhor do que um único dia exaustivo." },
      { type: "h2", text: "Exercícios que não podem faltar" },
      { type: "ul", items: [
        "Elevação pélvica (hip thrust) para glúteos.",
        "Agachamento e suas variações para pernas completas.",
        "Stiff e mesa flexora para posterior de coxa.",
        "Afundo e búlgaro para força unilateral e equilíbrio.",
        "Remada, puxada e desenvolvimento para costas e ombros definidos."
      ]},
      { type: "h2", text: "Progressão e registro" },
      { type: "p", text: "Anote cargas e repetições. Subiu repetições com boa técnica? Aumente a carga na próxima sessão. É essa progressão pequena e constante que muda o corpo em meses, não o treino mirabolante da semana." },
      { type: "h3", text: "Ciclo menstrual e treino" },
      { type: "p", text: "Energia e força variam ao longo do ciclo para muitas mulheres. Em dias de baixa disposição, reduza a carga e mantenha a técnica; nos dias bons, aproveite para progredir. Ouvir o corpo e ajustar a intensidade é parte do método, e acompanhar readiness na ATLLY ajuda a enxergar esse padrão." },
      { type: "h2", text: "Alimentação e recuperação" },
      { type: "ul", items: [
        "Proteína em torno de 1,6 a 2,2 g por kg de peso ao dia.",
        "Não tema carboidrato: ele sustenta o treino pesado.",
        "Sono de 7 a 9 horas para consolidar o resultado."
      ]},
      { type: "h2", text: "Como acompanhar a evolução" },
      { type: "p", text: "Balança sozinha engana. Combine fotos padronizadas, medidas, roupas e performance nos exercícios. Na ATLLY, o BioCore organiza medidas, avaliações e fotos de evolução num só lugar para você ver o progresso real." }
    ]
  },
  {
    slug: "treino-funcional-hiit-crossfit-iniciantes",
    title: "Treino funcional, HIIT e CrossFit para iniciantes: por onde começar",
    description:
      "Diferenças entre funcional, HIIT e CrossFit, como começar sem se machucar, exemplos de WODs para iniciantes e como progredir com segurança.",
    category: "Funcional e HIIT",
    publishedAt: "2026-12-30",
    readingMinutes: 6,
    guideMention:
      "O Guia Funcional + HIIT + CrossFit da loja ATLLY traz exercícios ilustrados e WODs prontos por R$ 37, para você começar com estrutura.",
    blocks: [
      { type: "p", text: "Funcional, HIIT e CrossFit aparecem juntos em quase toda academia, mas não são a mesma coisa. Entender a diferença ajuda a escolher o formato certo para o seu momento e a começar sem se machucar." },
      { type: "h2", text: "Qual a diferença?" },
      { type: "ul", items: [
        "Treino funcional: movimentos do dia a dia (agachar, empurrar, puxar, carregar) com peso corporal, elásticos, kettlebells e acessórios.",
        "HIIT: intervalos curtos de esforço alto alternados com pausa, para condicionamento em pouco tempo.",
        "CrossFit: metodologia que mistura levantamento de peso, ginástica e condicionamento em treinos do dia (WODs), geralmente em box com coach."
      ]},
      { type: "h2", text: "Como começar sem se machucar" },
      { type: "ul", items: [
        "Domine o básico antes da intensidade: agachamento, flexão adaptada, remada e prancha com boa técnica.",
        "Escale o treino: menos repetições, menos carga, movimentos mais simples. Escalar não é fraqueza, é método.",
        "Progrida uma variável por vez: ou carga, ou volume, ou complexidade.",
        "Respeite dias de descanso. Condicionamento também se constrói recuperando."
      ]},
      { type: "h2", text: "Exemplo de WOD para iniciante" },
      { type: "p", text: "Um formato simples e eficiente é o EMOM (a cada minuto, um movimento). Exemplo de 12 minutos:" },
      { type: "ul", items: [
        "Minuto 1: 8 agachamentos com peso corporal.",
        "Minuto 2: 6 flexões adaptadas (joelhos no chão se precisar).",
        "Minuto 3: 10 remadas com elástico ou mochila.",
        "Minuto 4: descanso. Repita o ciclo 3 vezes."
      ]},
      { type: "p", text: "Termine com a sensação de que conseguiria fazer mais um pouco. Nas primeiras semanas, constância vale mais do que exaustão." },
      { type: "h2", text: "Quantas vezes por semana?" },
      { type: "p", text: "Para iniciantes, duas a três sessões semanais bem executadas já geram adaptação. Combine com musculação ou corrida nos outros dias conforme seu objetivo, sempre com pelo menos um dia de descanso total." },
      { type: "h2", text: "Acompanhe seu condicionamento" },
      { type: "p", text: "Registre tempos, repetições e percepção de esforço. Repetir o mesmo WOD depois de algumas semanas e comparar o resultado é a prova mais clara de evolução. Na ATLLY, treinos, WODs e dados de recuperação ficam no mesmo sistema, para você ajustar a intensidade pelo seu readiness do dia." }
    ]
  }
,
  {
    slug: "recuperacao-readiness-treinar-melhor",
    title: "Recuperação e readiness: por que você treina forte e não evolui",
    description:
      "Entenda readiness, sono, HRV e carga de treino: como saber se hoje é dia de forçar ou de recuperar, e evoluir sem estagnar nem se machucar.",
    category: "Recuperação",
    publishedAt: "2026-12-30",
    readingMinutes: 6,
    blocks: [
      { type: "p", text: "Você treina forte, não falta, e mesmo assim o resultado não vem. Na maioria das vezes o problema não é disciplina: é recuperação. O corpo evolui entre os treinos, não durante eles. Readiness é o nome dado a essa prontidão do corpo para receber carga hoje." },
      { type: "h2", text: "O que é readiness" },
      { type: "p", text: "Readiness combina sinais como qualidade do sono, frequência cardíaca de repouso, variabilidade da frequência cardíaca (HRV), dor muscular, estresse e carga acumulada dos últimos dias. Nenhum sinal isolado manda no treino, mas juntos eles mostram se o sistema está pronto para intensidade ou pedindo ajuste." },
      { type: "h2", text: "Sinais de que você está sub-recuperado" },
      { type: "ul", items: [
        "Performance caindo em cargas que antes eram fáceis.",
        "Sono leve, acordar cansado por vários dias seguidos.",
        "Dor muscular que não passa entre as sessões.",
        "Irritabilidade, falta de vontade de treinar e queda de concentração.",
        "Resfriados e pequenas lesões frequentes."
      ]},
      { type: "h2", text: "Como ajustar o treino pelo dia" },
      { type: "ul", items: [
        "Readiness alto: dia de progredir carga, bater recorde ou fazer o treino-chave da semana.",
        "Readiness médio: treine o planejado, sem forçar além do programado.",
        "Readiness baixo: reduza volume e intensidade, priorize técnica, mobilidade ou cardio leve. Isso não é perder o dia, é proteger os próximos."
      ]},
      { type: "h2", text: "Sono: o recuperador mais barato" },
      { type: "p", text: "Sete a nove horas de sono, horário regular e quarto escuro fazem mais pela sua evolução do que qualquer suplemento. Cafeína tarde da tarde e telas até a hora de deitar cobram o preço no treino do dia seguinte." },
      { type: "h2", text: "Carga aguda versus carga crônica" },
      { type: "p", text: "Lesões e estagnação costumam aparecer quando a carga da semana salta muito acima do que você vinha fazendo. Aumente volume e intensidade aos poucos, em torno de 5 a 10 por cento por semana, e programe semanas mais leves a cada quatro a seis semanas." },
      { type: "h2", text: "Dados no lugar do achismo" },
      { type: "p", text: "Na ATLLY, o Command Center cruza Readiness, Recovery, BioCore e Performance para indicar a intensidade certa do dia. Em vez de adivinhar se está pronto, você decide com dados e mantém a evolução andando sem quebrar no caminho." }
    ]
  },
  {
    slug: "corrida-para-iniciantes-guia",
    title: "Corrida para iniciantes: do zero aos primeiros 5 km",
    description:
      "Plano de corrida para iniciantes: alternância corrida e caminhada, ritmo certo, tênis, respiração e progressão segura até os primeiros 5 km.",
    category: "Corrida",
    publishedAt: "2026-12-30",
    readingMinutes: 6,
    blocks: [
      { type: "p", text: "Começar a correr é simples, mas começar do jeito certo evita dor no joelho, canelite e desistência na segunda semana. Este guia leva você do zero aos primeiros 5 km com progressão segura." },
      { type: "h2", text: "Comece alternando corrida e caminhada" },
      { type: "p", text: "Ninguém precisa correr 30 minutos seguidos no primeiro dia. Um ponto de partida clássico, três vezes por semana:" },
      { type: "ul", items: [
        "Semana 1: 1 minuto correndo leve + 2 minutos caminhando, repetir 8 vezes.",
        "Semana 2: 2 minutos correndo + 2 minutos caminhando, repetir 7 vezes.",
        "Semana 3: 3 minutos correndo + 1 minuto caminhando, repetir 6 vezes.",
        "Semana 4: 5 minutos correndo + 1 minuto caminhando, repetir 4 vezes.",
        "Daí em diante, aumente o bloco de corrida até sustentar 25 a 30 minutos contínuos."
      ]},
      { type: "h2", text: "O ritmo certo é o que você sustenta conversando" },
      { type: "p", text: "Se não consegue falar uma frase curta correndo, está rápido demais para a fase inicial. A maior parte do treino de um iniciante deve ser leve. Velocidade vem depois que a base aeróbica existe." },
      { type: "h2", text: "Tênis, superfície e técnica" },
      { type: "ul", items: [
        "Use um tênis de corrida confortável, sem precisar ser o mais caro.",
        "Prefira superfícies regulares no início; evite desníveis grandes.",
        "Passadas curtas e cadência confortável reduzem impacto.",
        "Fortaleça pernas e glúteos duas vezes por semana: corredor forte lesiona menos."
      ]},
      { type: "h2", text: "Respiração e dor lateral" },
      { type: "p", text: "Respire pelo nariz e pela boca, sem forçar padrão. A dor lateral costuma aparecer quando você sai rápido demais ou come pouco antes de correr; desacelere, expire fundo algumas vezes e ela tende a passar." },
      { type: "h2", text: "Progressão sem lesão" },
      { type: "p", text: "Aumente o volume semanal aos poucos, em torno de 10 por cento, e intercale semanas mais leves. Dor que muda sua pisada é sinal para parar e avaliar, não para insistir." },
      { type: "h2", text: "Registre cada corrida" },
      { type: "p", text: "Distância, ritmo, frequência cardíaca e sensação do dia contam a história da sua evolução. Na ATLLY, a corrida entra no mesmo sistema do treino de força e da recuperação, para você enxergar a carga total da semana e progredir sem exagero." }
    ]
  },
  {
    slug: "coach-organizar-alunos-com-dados",
    title: "Como um coach organiza alunos com dados (e para de apagar incêndio)",
    description:
      "Para personal trainers e coaches: como organizar alunos, prescrição, acompanhamento e retenção com dados de treino, recuperação e evolução num só sistema.",
    category: "Para coaches",
    publishedAt: "2026-12-30",
    readingMinutes: 6,
    blocks: [
      { type: "p", text: "Planilha para cada aluno, foto de evolução perdida no WhatsApp, prescrição refeita do zero toda semana. A maioria dos coaches não perde aluno por falta de conhecimento técnico: perde por falta de organização. Dados bem estruturados mudam esse jogo." },
      { type: "h2", text: "O problema da gestão no improviso" },
      { type: "ul", items: [
        "Você não sabe quem treinou, quem faltou e quem está prestes a desistir.",
        "Ajustar o treino vira achismo, sem histórico de carga e recuperação.",
        "O aluno não enxerga a própria evolução e perde motivação.",
        "Seu tempo vai para tarefas repetitivas em vez de coaching de verdade."
      ]},
      { type: "h2", text: "O que acompanhar de cada aluno" },
      { type: "ul", items: [
        "Prescrição atual e histórico de cargas por exercício.",
        "Frequência real de treinos e aderência semanal.",
        "Medidas, avaliações e fotos de evolução padronizadas.",
        "Sinais de recuperação: sono, dor, disposição e readiness.",
        "Modalidades paralelas, como corrida e ciclismo, que somam carga."
      ]},
      { type: "h2", text: "Prescrição com progressão, não com memória" },
      { type: "p", text: "Quando o histórico está registrado, progredir carga deixa de depender da sua memória ou da do aluno. Você enxerga o que foi feito, decide o próximo passo e o aluno executa com clareza, mesmo nos dias em que treina sozinho." },
      { type: "h2", text: "Retenção: aluno que vê evolução, fica" },
      { type: "p", text: "Mostrar gráficos de força, medidas e fotos comparativas transforma sensação em prova. Aluno que percebe progresso renova. E você identifica cedo quem está sumindo, antes de virar cancelamento." },
      { type: "h2", text: "Escala sem perder qualidade" },
      { type: "p", text: "Com modelos de treino reutilizáveis, biblioteca de exercícios e acompanhamento centralizado, atender mais alunos não significa trabalhar o dobro. Significa gastar seu tempo onde ele vale: avaliação, ajuste fino e relacionamento." },
      { type: "h2", text: "Coach Pro na ATLLY" },
      { type: "p", text: "O Coach ATLLY Profissional reúne prescrição, acompanhamento de alunos, dados de performance e recuperação e a comunidade num só sistema. Você organiza a operação, o aluno enxerga a evolução e os dois param de apagar incêndio." }
    ]
  }
];

export function getBlogArticle(slug: string): BlogArticle | undefined {
  return blogArticles.find((article) => article.slug === slug);
}

export function blogArticlePath(slug: string): string {
  return `/blog/${slug}`;
}
