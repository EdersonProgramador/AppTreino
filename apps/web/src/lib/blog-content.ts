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
